"""Independent NumPy SVD/LAPACK reference. Same input and explicit calibration, no product solver code.
Research data and derived images are test only; upload the aggregate report, not the source or images."""
import hashlib,json,math,pathlib,time,os
import numpy as np
import png
root=pathlib.Path('dir-photometric-inputs')
out=pathlib.Path('independent-photo-results')
m=json.loads((root/'manifest.json').read_text())
local=json.loads((out/'local.json').read_text())
w,h=m['width'],m['height']; count=w*h
assert m['source']['license']=='CC BY 4.0'
data=np.stack([np.fromfile(root/('light%d.rgba'%i),dtype=np.uint8).reshape(count,4) for i in range(4)])
assert [hashlib.sha256(a.tobytes()).hexdigest() for a in data]==local['inputs']
truth=np.fromfile(root/'truth.f32',dtype='<f4').reshape(count,3).astype(float)
truthmask=np.fromfile(root/'mask.u8',dtype=np.uint8).astype(bool)
directions=[]; gains=[]; blacks=[]
for key in ['top','right','bottom','left']:
    p=m['params']; theta,phi=np.deg2rad([p[key+'Angle'],p[key+'Azimuth']])
    directions.append([np.sin(theta)*np.cos(phi),np.sin(theta)*np.sin(phi),np.cos(theta)])
    gains.append(p[key+'Gain']); blacks.append(p.get(key+'Black',0))
L=np.asarray(directions); gains=np.asarray(gains)[:,None]; blacks=np.asarray(blacks)[:,None]
def rgba(path):
    x,y,rows,info=png.Reader(filename=str(path)).asRGBA8()
    assert (x,y)==(w,h)
    return np.vstack([np.asarray(row,dtype=np.uint8) for row in rows]).reshape(count,4)
def encode(a,path):
    with path.open('wb') as f:png.Writer(w,h,alpha=True,greyscale=False,bitdepth=8).write(f,a.reshape(h,w*4).tolist())
    return hashlib.sha256(path.read_bytes()).hexdigest()
def solve(encoding,strict):
    rgb=data[:,:,:3].astype(float)/255.
    if encoding=='srgb': rgb=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
    signal=rgb@np.array([.2126,.7152,.0722])-blacks
    valid=(data[:,:,3]>=250)&(np.max(data[:,:,:3],axis=2)<254)&(signal>.002)
    obs=signal/gains
    flags=(valid*np.array([1,2,4,8])[:,None]).sum(axis=0)
    normals=np.zeros((count,4),dtype=np.uint8); normals[:,:3]=[128,128,255]
    confidence=np.zeros(count,dtype=np.uint8)
    for mask in range(16):
        ids=[i for i in range(4) if mask&(1<<i)]
        if len(ids)<(4 if strict else 3):continue
        A=L[ids,:]
        if np.linalg.matrix_rank(A)<3 or np.linalg.cond(A.T@A,np.inf)>400:continue
        where=np.flatnonzero(flags==mask)
        if not len(where):continue
        Y=obs[np.ix_(ids,where)]
        # Independent singular-value solve, not the browser's normal-equation inverse.
        g=np.linalg.lstsq(A,Y,rcond=None)[0].T
        length=np.linalg.norm(g,axis=1)
        residual=np.sqrt(np.mean((A@g.T-Y)**2,axis=0))/np.maximum(.001,np.mean(Y,axis=0))
        keep=(length>.015)&(g[:,2]>0)&(residual<=.20)
        chosen=where[keep]; vectors=g[keep]/length[keep,None]
        normals[chosen,:3]=np.rint(np.clip(vectors*.5+.5,0,1)*255).astype(np.uint8)
        normals[chosen,3]=255;confidence[chosen]=255 if len(ids)==4 else 128
    return normals,confidence
def angular(a,b):
    a=a/np.linalg.norm(a,axis=1)[:,None];b=b/np.linalg.norm(b,axis=1)[:,None]
    return np.degrees(np.arccos(np.clip(np.sum(a*b,axis=1),-1,1)))
def metrics(im):
    q=truthmask&(im[:,3]==255); n=int(q.sum())
    if not n:return {'valid':0,'coverage':0,'meanDegrees':None,'p95Degrees':None}
    a=angular(im[q,:3].astype(float)/127.5-1,truth[q])
    return {'valid':n,'coverage':n/int(truthmask.sum()),'meanDegrees':float(a.mean()),'p95Degrees':float(np.percentile(a,95))}
report={'schema':1,'commit':os.environ.get('GITHUB_SHA'),'reference':'NumPy '+np.__version__+' SVD least-squares (LAPACK)','source':m['source'],'sourceHashes':{k:v['sha256'] for k,v in m['files'].items()},'dimensions':[w,h],'truthPixels':int(truthmask.sum()),'scope':'Same decoded RGB8 samples, same calibrated vectors and gains, both transfer interpretations, strict/partial policies. Real research data, not self-capture or equivalent to NormalMap-Online fixed-cardinal workflow. Report only; no original or derived images distributed.','cases':[]}
failed=False
for case in local['cases']:
    name=case['name']; repetitions=[]; refs=[]
    for i in range(3):
        start=time.perf_counter(); ref,conf=solve(case['encoding'],case['strict']);elapsed=(time.perf_counter()-start)*1000
        refsha=encode(ref,out/(name+'-svd-%d.png'%i));refs.append(refsha)
        p=out/(name+'-%d.png'%i);cp=out/(name+'-%d-confidence.png'%i)
        assert hashlib.sha256(p.read_bytes()).hexdigest()==case['runs'][i]['sha256']
        assert hashlib.sha256(cp.read_bytes()).hexdigest()==case['runs'][i]['confidenceSHA256']
        ours=rgba(p);oc=rgba(cp)[:,0]; shared=(ours[:,3]==255)&(ref[:,3]==255)
        mismatch=int(np.count_nonzero(ours[:,3]!=ref[:,3]))
        cm=int(np.count_nonzero(oc!=conf))
        delta=np.abs(ours[:,:3].astype(int)-ref[:,:3].astype(int))
        maxlsb=int(delta[shared].max()) if np.any(shared) else 0
        angle=angular(ours[shared,:3].astype(float)/127.5-1,ref[shared,:3].astype(float)/127.5-1) if np.any(shared) else np.array([])
        ok=mismatch==0 and cm==0 and maxlsb<=1 and bool(len(angle))
        failed|=not ok
        repetitions.append({'repeat':i,'localSHA256':case['runs'][i]['sha256'],'referenceSHA256':refsha,'localMs':case['runs'][i]['elapsedMs'],'svdMs':elapsed,'maskMismatch':mismatch,'confidenceMismatch':cm,'sharedPixels':int(shared.sum()),'maxChannelLSB':maxlsb,'agreementP95Degrees':float(np.percentile(angle,95)) if len(angle) else None,'localTruth':metrics(ours),'referenceTruth':metrics(ref),'passEquivalentNumerics':ok})
    assert len(set(refs))==1
    report['cases'].append({'name':name,'repetitions':repetitions})
report['state']='FAIL_NUMERICAL_AGREEMENT' if failed else 'PASS_INDEPENDENT_MATCHED_MODEL_NOT_PHYSICAL_CERTIFICATION'
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'object':m['source']['object'],'state':report['state'],'cases':[{**x,'repetitions':x['repetitions'][:1]} for x in report['cases']]}))
assert not failed,'Independent calibrated solver disagrees; inspect report'
