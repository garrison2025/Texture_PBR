# Bounded one-time test preparation. No production asset or runtime dependency.
import hashlib, json, pathlib, urllib.request, math, sys, itertools
import numpy as np
import png
from scipy.io import loadmat
root=pathlib.Path('dir-photometric-inputs'); root.mkdir(exist_ok=True)
source=json.loads(pathlib.Path('data/dir-photometric-source.json').read_text())
object_key=sys.argv[1] if len(sys.argv)>1 else 'plaster'
assert object_key in ('plaster','snowman')
balanced='--balanced' in sys.argv
if object_key=='snowman':
    source={**source,'object':'DIR_pms/14_SnowmanPNG','selectionRationale':'Independent second object. Initial same fixed four light indices failed the product exposure limits. Select from calibration metadata only using fixed directions, exposure ratio and conditioning; no ground-truth based selection.'}
    # Pin the previously retrieved research dataset revision and all nine
    # exact source files. Do not select a more favourable capture after scoring.
    source['revision']='0fa9faa5d30a995edc62383c44b0d250ca766e3f'
    expected={'light_directions.txt':'d20868536f1e1ea92c0d6c1f10e04912c830f1222614d9f576e46e14ef5269a8','light_intensities.txt':'00d8fd1f34e00fc7484b3762ebd3e9a6aeebd0c46a8b5cd74aef67f80d369b6d','filenames.txt':'eb00f98b461aad01573ee19823634d8e14e401390245056cfbeb58aac46b2c9d','mask.png':'b30b8d3b183dcf66a7d2bcc456a203a44b41adfa811f899986bf1543d3abf7eb','Normal_gt.mat':'c42cd6fef08ef2c51072f57423ffb07dd86c0200683fa67118c9f52d66408de4','040.png':'9345c4376e2c78cf51d061087f39f640eed531af89ffbb36ea22c4793b8c76a3','130.png':'d8744b8c37cd0b9c1e7a537bbab5e32127c1ca16a85c44a152708e825eaa212a','135.png':'be825f1269e6ad4ccb93ddea0258c6b4c5fdb4df6b33b1028cddf4f9eee5402a','142.png':'79fbc95ce09f5b18435e7cad4c30b6777ed3069fa614d4f44cdfbbd2c657ec44'}
else:
    expected=json.loads(pathlib.Path('reports/dir-real-photo-summary-20261203.json').read_text())['sourceHashes']
    source['revision']='main (original nine source SHA-256 values enforced)'
if balanced:
    source['revision']='0fa9faa5d30a995edc62383c44b0d250ca766e3f'
    source['selectionRationale']='Separate balanced capture protocol fixed before evaluating pixels: minimize directional conditioning times exposure imbalance from calibrated metadata only. No ground-truth based fitting.'
revision=source['revision'] if object_key=='snowman' or balanced else 'main'
base=source['source']+'/resolve/'+revision+'/'+source['object']+'/'
files={}
def download(name):
    assert '/' not in name
    target=root/name
    with urllib.request.urlopen(base+name,timeout=30) as response:
        raw=response.read(32*1024*1024+1)
        assert len(raw)<=32*1024*1024 and len(raw)>0
    if expected and (not balanced or name in expected):
        assert hashlib.sha256(raw).hexdigest()==expected[name], 'Source changed: '+name
    target.write_bytes(raw)
    files[name]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw),'url':base+name}
    return target
directions=np.loadtxt(download('light_directions.txt'))
intensities=np.loadtxt(download('light_intensities.txt'))
names=download('filenames.txt').read_text().split()
assert directions.shape==(144,3) and intensities.shape==(144,3) and len(names)==144
ids=source['selection']
if object_key=='snowman':
    # The original fixed indices exceeded the product's gain range. Choose
    # only from metadata before downloading truth or image pixels.
    valid=[i for i in range(144) if directions[i,2]>=math.cos(math.radians(80))
           and np.isclose(np.linalg.norm(directions[i]),1,atol=.001)
           and intensities[i,0]>0 and np.allclose(intensities[i],intensities[i,0],atol=1e-5)]
    assert len(valid)>=4
    targets=np.asarray([[0,.7071,.7071],[.7071,0,.7071],[0,-.7071,.7071],[-.7071,0,.7071]])
    pools=[sorted(valid,key=lambda i:float(-directions[i]@target))[:16] for target in targets]
    best=None
    for combo in itertools.product(*pools):
        if len(set(combo))!=4: continue
        g=intensities[list(combo),0]
        if g.max()/g.min()>15.95: continue
        a=directions[list(combo)]
        ata=a.T@a
        if np.linalg.det(ata)<1e-7: continue
        condition=np.linalg.cond(ata,np.inf)
        if condition>100: continue
        loss=float(np.sum(1-np.sum(a*targets,axis=1))+.03*np.log(g.max()/g.min())+.002*condition)
        score=(loss,combo)
        if best is None or score<best: best=score
    assert best is not None, 'No well-conditioned exposure-compatible four-light selection'
    ids=list(best[1])
    assert ids==[40,130,135,142], 'Pinned metadata selection changed'
    source['selection']=ids
    source['metadataSelectionScore']=best[0]
if balanced:
    valid=[i for i in range(144) if directions[i,2]>=math.cos(math.radians(80)) and np.isclose(np.linalg.norm(directions[i]),1,atol=.001) and intensities[i,0]>0 and np.allclose(intensities[i],intensities[i,0],atol=1e-5)]
    targets=np.asarray([[0,.7071,.7071],[.7071,0,.7071],[0,-.7071,.7071],[-.7071,0,.7071]])
    pools=[sorted(valid,key=lambda i:float(-directions[i]@target))[:28] for target in targets]
    # Preserve different angles; use full calibrated metadata before downloading
    # the truth or any newly selected capture. Search independent gain bands.
    best=None
    for anchor in np.quantile(intensities[valid,0],[.15,.35,.55,.75,.9]):
        options=[sorted(valid,key=lambda i:float(1-directions[i]@target)+.45*abs(np.log(intensities[i,0]/anchor)))[:14] for target in targets]
        combos=np.asarray(list(itertools.product(*options)),dtype=int)
        combos=combos[np.all(np.diff(np.sort(combos,axis=1),axis=1)>0,axis=1)]
        gv=intensities[combos,0];ratio=gv.max(axis=1)/gv.min(axis=1)
        combos=combos[ratio<=4];ratio=ratio[ratio<=4]
        if not len(combos):continue
        d=directions[combos];ata=np.einsum('...ki,...kj->...ij',d,d);eigen=np.linalg.eigvalsh(ata)
        keep=eigen[:,0]>1e-6
        combos=combos[keep];ratio=ratio[keep];eigen=eigen[keep]
        if not len(combos):continue
        score=(eigen[:,2]/eigen[:,0])*ratio**1.5
        for j in np.argsort(score)[:1]:
            cand=(float(score[j]),tuple(int(v) for v in combos[j]))
            if best is None or cand<best:best=cand
    assert best is not None,'No well-conditioned, exposure-balanced four-light configuration'
    ids=list(best[1]);source['selection']=ids;source['balancedMetadataScore']=best[0]
light=directions[ids]; gain=intensities[ids]
assert np.allclose(np.linalg.norm(light,axis=1),1,atol=.001)
assert np.allclose(gain,gain[:,:1],atol=1e-5), 'Expected scalar intensity calibration'
reference=np.sqrt(gain[:,0].min()*gain[:,0].max()) if object_key=='snowman' or balanced else np.median(gain[:,0])
gain=gain[:,0]/reference
assert min(gain)>=.25 and max(gain)<=4
def image(path):
    w,h,rows,info=png.Reader(filename=str(path)).asDirect()
    data=np.vstack([np.asarray(row,dtype=np.uint16) for row in rows]).reshape(h,w,info['planes'])
    return data,info
mask,mi=image(download('mask.png')); mask=mask[:,:,0]>0
mat=loadmat(download('Normal_gt.mat'))
candidates=[(k,v) for k,v in mat.items() if isinstance(v,np.ndarray) and v.ndim==3 and v.shape[-1]==3]
assert len(candidates)==1,[(k,getattr(v,'shape',None)) for k,v in mat.items()]
name,truth=candidates[0]; assert truth.shape[:2]==mask.shape
h,w=mask.shape;assert w*h<=4194304
truth=np.asarray(truth,dtype='<f4'); norm=np.linalg.norm(truth,axis=2)
valid=mask & np.isfinite(truth).all(axis=2) & (norm>.9) & (norm<1.1) & (truth[:,:,2]>0)
assert valid.sum()>1000
truth.tofile(root/'truth.f32');valid.astype('uint8').tofile(root/'mask.u8')
params={}; decoded=[]
for i,idx in enumerate(ids):
    d=light[i]; inclination=math.degrees(math.acos(float(d[2])));azimuth=math.degrees(math.atan2(float(d[1]),float(d[0])))%360
    key=['top','right','bottom','left'][i]
    params.update({key+'Angle':inclination,key+'Azimuth':azimuth,key+'Gain':float(gain[i])})
    data,info=image(download(names[idx]));assert data.shape[:2]==(h,w)
    maxv=(1<<info['bitdepth'])-1
    channels=data[:,:,:3] if data.shape[2]>=3 else np.repeat(data[:,:,:1],3,axis=2)
    rgba=np.zeros((h,w,4),np.uint8);rgba[:,:,:3]=np.rint(channels.astype('float64')*255/maxv).astype('uint8');rgba[:,:,3]=255
    rgba.tofile(root/('light'+str(i)+'.rgba'))
    decoded.append({'file':names[idx],'originalBitDepth':info['bitdepth'],'planes':info['planes'],'width':w,'height':h,'conversion':'round(sample * 255 / source_max), no resize/gamma conversion'})
result={'source':source,'files':files,'width':w,'height':h,'truthVariable':name,'truthCoordinates':'Dataset supplied XYZ, evaluated without fitting axis signs. +Z valid mask.', 'validTruthPixels':int(valid.sum()),'params':params,'decoded':decoded,'selectedVectors':light.tolist(),'relativeGains':gain.tolist()}
(root/'manifest.json').write_text(json.dumps(result,indent=2))
print('DIR_INPUT_SUMMARY '+json.dumps({'width':w,'height':h,'validTruthPixels':int(valid.sum()),'files':len(files),'selection':ids,'params':params,'truthVariable':name}))
