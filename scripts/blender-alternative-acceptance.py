"""Blender Foundation's actual BVH, vector operations and imported texture samples.
Not Architextures, ShaderMap, Unity or Unreal. No third-party material assets."""
import bpy, json, pathlib, hashlib, math, os
import numpy as np
import png
from mathutils import Vector
from mathutils.bvhtree import BVHTree
root=pathlib.Path('alternative-reference-results')
fixture=json.loads((root/'fixtures.json').read_text())
report={'schema':1,'commit':os.environ.get('GITHUB_SHA'),'blenderVersion':bpy.app.version_string,'scope':'Actual Blender mesh ray casts, vector editing and imported channel-packed texture samples using original fixtures. No original proprietary comparator or real Unity/Unreal certification. CPU reference only.','layout':[],'normal':[],'engine':[]}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):
    w,h,rows,info=png.Reader(filename=str(p)).asRGBA8()
    return np.vstack([np.array(row,dtype=np.uint8) for row in rows]).reshape(h,w,4)
def write(p,a):
    h,w,_=a.shape
    with p.open('wb') as f:png.Writer(w,h,greyscale=False,alpha=True,bitdepth=8).write(f,a.reshape(h,w*4).tolist())
    return sha(p)
for case in fixture['layouts']:
    g=case['geometry']; w,h=case['dimensions']; J=case['joint']; W,H=g['widthMm'],g['heightMm']
    rectangles=[]
    def rect(x,y,p,q):
        if x+p>=0 and y+q>=0 and x<=W and y<=H:rectangles.append((x+J/2,y+J/2,x+p-J/2,y+q-J/2))
    if case['layout']=='herringbone':
        pitch=case['unitH']+J; L=round((case['unit']+J)/pitch); period=2*L
        # Explicit rectangle origins, independently enumerate board polygons instead of sampling the site's cell function.
        nx=round(W/pitch);ny=round(H/pitch)
        for j in range(-period,ny+period):
            for i in range(-period,nx+period):
                if (i-j)%period==0:rect(i*pitch,j*pitch,L*pitch,pitch)
                if (j-i-1)%period==0:rect(i*pitch,j*pitch,pitch,L*pitch)
    else:
        px=case['unit']+J;py=case['unitH']+J
        for j in range(-1,round(H/py)+2):
            shift=px/2 if case['layout']=='stagger' and j%2 else 0
            for i in range(-2,round(W/px)+2):rect(i*px-shift,j*py,px,py)
    vertices=[];polys=[]
    for x0,y0,x1,y1 in rectangles:
        k=len(vertices);vertices.extend([(x0,y0,0),(x1,y0,0),(x1,y1,0),(x0,y1,0)]);polys.append((k,k+1,k+2,k+3))
    assert polys
    reps=[]
    for i in range(3):
        tree=BVHTree.FromPolygons(vertices,polys,all_triangles=False)
        mask=np.zeros((h,w,4),dtype=np.uint8);mask[:,:,3]=255
        for y in range(h):
            for x in range(w):
                hit=tree.ray_cast(((x+.5)*W/w,(y+.5)*H/h,1),(0,0,-1),2)[0]
                if hit is not None:mask[y,x,:3]=255
        name=case['name'];local=root/(name+'-mask-%d.png'%i)
        assert sha(local)==case['runs'][i]['maskSHA256']
        original=read(local)
        difference=int(np.count_nonzero(original[:,:,0]!=mask[:,:,0]))
        ref=write(root/(name+'-blender-%d.png'%i),mask)
        reps.append({'localSHA256':sha(local),'referenceSHA256':ref,'maskMismatchPixels':difference,'pixels':w*h})
    report['layout'].append({'name':case['name'],'physicalCoverageMM':[W,H],'bodyMM':[case['unit'],case['unitH']],'jointMM':J,'rectangles':len(rectangles),'repetitions':reps,'pass':all(x['maskMismatchPixels']==0 for x in reps)})
n=fixture['normal'];a=read(root/'normal-input.png');d=read(root/'normal-detail.png');m=read(root/'normal-mask.png')
for key,name in [('base','normal-input'),('detail','normal-detail'),('mask','normal-mask')]:assert sha(root/(name+'.png'))==n['inputs'][key]
p=n['params']; refdx=a.copy();refdx[:,:,1]=255-refdx[:,:,1]
ref=a.copy();zero=0
for y in range(a.shape[0]):
    for x in range(a.shape[1]):
        aa=a[y,x];mm=m[y,x];t=float(mm[0])/255*float(mm[3])/255
        if t==0:zero+=1;continue
        old=Vector(tuple(float(k)/127.5-1 for k in aa[:3]));dv=Vector(tuple(float(k)/127.5-1 for k in d[y,x,:3]))
        v=Vector((-(old.x+p['mix']*dv.x)*p['strength'],-(old.y+p['mix']*dv.y)*p['strength'],old.z))
        if v.length<.01 or (p['repairNormal'] and v.z<0):v=Vector((0,0,1))
        else:v.normalize()
        if t<1:
            basis=old.normalized() if old.length>=.01 else Vector((0,0,1))
            v=basis.lerp(v,t)
            if v.length<.01:v=Vector((0,0,1))
            else:v.normalize()
        ref[y,x,:3]=np.rint(np.clip(np.asarray(v)*.5+.5,0,1)*255).astype(np.uint8)
for i in range(3):
    dx=root/('normal-dx-%d.png'%i);ed=root/('normal-edited-%d.png'%i)
    assert sha(dx)==n['runs'][i]['dxSHA256'] and sha(ed)==n['runs'][i]['editedSHA256']
    q=read(ed);delta=int(np.abs(q.astype(int)-ref.astype(int)).max());dxMismatch=int(np.count_nonzero(read(dx)!=refdx))
    zeroMismatch=int(np.count_nonzero(q[m[:,:,0]==0]!=a[m[:,:,0]==0]))
    report['normal'].append({'repeat':i,'dxMismatchComponents':dxMismatch,'maxEditLSB':delta,'zeroMaskPixels':zero,'zeroMaskMismatchComponents':zeroMismatch,'localEditSHA256':sha(ed),'referenceEditSHA256':write(root/('normal-blender-edit-%d.png'%i),ref),'pass':dxMismatch==0 and delta<=1 and zeroMismatch==0})
# Actual Blender imports of all four export profiles. CHANNEL_PACKED prevents alpha from being treated as opacity.
def tex(path,key):
    im=bpy.data.images.load(str(path.resolve()),check_existing=False)
    im.alpha_mode='CHANNEL_PACKED'
    im.colorspace_settings.name='sRGB' if key=='base' else 'Non-Color'
    assert tuple(im.size)==(512,512)
    return im
def pixels(im):
    a=np.empty(512*512*4,dtype=np.float32)
    im.pixels.foreach_get(a)
    return a.reshape(-1,4)
def diff(a,b):return float(np.max(np.abs(a-b)))
for category in ['brick','metal']:
    direct=pathlib.Path('engine-target-fixtures/unity-standard')/category
    for target in ['unity-standard','unity-urp','unity-hdrp','unreal']:
        folder=pathlib.Path('engine-target-fixtures')/target/category
        packed='orm' if target=='unreal' else 'mask' if target=='unity-hdrp' else 'metallicSmoothness'
        repeats=[]
        for rep in range(3):
            images={}
            try:
                for k in ['base','normal','height','roughness','metallic','ao',packed]:images[k]=tex(folder/(k+'.png'),k)
                values={k:pixels(v) for k,v in images.items() if k!='base' and k!='height'}
                pval=values[packed];metal=values['metallic'][:,0];rough=values['roughness'][:,0];ao=values['ao'][:,0]
                if target=='unreal':
                    error=max(diff(pval[:,0],ao),diff(pval[:,1],rough),diff(pval[:,2],metal),diff(pval[:,3],1))
                elif target=='unity-hdrp':
                    error=max(diff(pval[:,0],metal),diff(pval[:,1],ao),diff(pval[:,2],1),diff(pval[:,3],1-rough))
                else:error=max(diff(pval[:,0],metal),diff(pval[:,1],0),diff(pval[:,2],0),diff(pval[:,3],1-rough))
                gl=tex(direct/'normal.png','normal')
                try:
                    oracle=pixels(gl);expected=oracle.copy()
                    if target=='unreal':expected[:,1]=1-expected[:,1]
                    ne=diff(values['normal'],expected)
                finally:bpy.data.images.remove(gl)
                repeats.append({'repeat':rep,'importedMaps':len(images),'sampledPixels':512*512,'packedMaxError':error,'normalMaxError':ne,'packedSHA256':sha(folder/(packed+'.png')),'normalSHA256':sha(folder/'normal.png'),'pass':error<=1.1/255 and ne<=1.1/255})
            finally:
                for im in images.values():bpy.data.images.remove(im)
        report['engine'].append({'target':target,'category':category,'repetitions':repeats,'pass':all(x['pass'] for x in repeats),'actualNativeEditorImport':'NOT_RUN','actualReferenceImport':'Blender'})
report['state']='PASS_SUPPLEMENTAL' if all(x['pass'] for k in ['layout','normal','engine'] for x in report[k]) else 'FAIL_SUPPLEMENTAL'
(root/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report))
assert report['state']=='PASS_SUPPLEMENTAL'
