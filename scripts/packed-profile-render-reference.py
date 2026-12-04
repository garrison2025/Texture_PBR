"""Actual independent Blender Cycles renders of exported engine profiles.
Original fixtures only; not Unity/Unreal shader certification.
Compare a direct six-map graph with profile-specific unpacking in the same scene.
"""
import bpy, json, pathlib, hashlib, os, math
import numpy as np
import png
from mathutils import Vector
root=pathlib.Path("engine-target-fixtures").resolve()
out=pathlib.Path("packed-render-results").resolve();out.mkdir(exist_ok=True)
report={"schema":1,"commit":os.environ.get("GITHUB_SHA"),"blender":bpy.app.version_string,"scope":"Actual Blender Cycles CPU rendering of representative original Unity/Unreal output textures, using documented unpacking and a common Principled BSDF. AO multiplied into base solely for this diagnostic. No native engine, physical GPU, or shader-equivalence claim.","cases":[],"controls":[]}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def decode(p):
    w,h,rows,info=png.Reader(filename=str(p)).asRGBA8()
    assert (w,h)==(128,128)
    return np.vstack([np.asarray(x,dtype=np.uint8) for x in rows]).reshape(h,w,4)
def point(obj,target):obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=12;sc.cycles.seed=42;sc.cycles.use_denoising=False
    sc.render.threads_mode='FIXED';sc.render.threads=2
    sc.render.resolution_x=sc.render.resolution_y=128;sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='8'
    sc.view_settings.view_transform='Standard'
    sc.world=bpy.data.worlds.new('Reference world');sc.world.use_nodes=True
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.18,.18,.18,1)
    sc.world.node_tree.nodes['Background'].inputs[1].default_value=.45
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1,location=(-.75,0,0));sphere=bpy.context.object;bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_plane_add(size=1.75,location=(.95,0,0),rotation=(math.pi/2,0,0));plane=bpy.context.object
    bpy.ops.object.camera_add(location=(0,-6,2.0));cam=bpy.context.object;point(cam,(0,0,0));cam.data.type='ORTHO';cam.data.ortho_scale=4.0;sc.camera=cam
    lamps=[]
    for loc,power,size in [((-3,-3,3),500,2),((3,-2,2),250,1.2)]:
        bpy.ops.object.light_add(type='AREA',location=loc);lamp=bpy.context.object;lamp.data.energy=power;lamp.data.size=size;point(lamp,(0,0,0));lamps.append(lamp)
    return sc,[sphere,plane],lamps
def material(folder,target,control=None):
    mat=bpy.data.materials.new(target+' '+str(control));mat.use_nodes=True
    n=mat.node_tree.nodes;l=mat.node_tree.links;bs=n.get('Principled BSDF')
    def img(key):
        node=n.new('ShaderNodeTexImage');node.image=bpy.data.images.load(str(folder/(key+'.png')),check_existing=False);node.image.alpha_mode='CHANNEL_PACKED'
        node.image.colorspace_settings.name='sRGB' if key=='base' else 'Non-Color';assert tuple(node.image.size)==(512,512)
        return node
    def split(node):
        a=n.new('ShaderNodeSeparateColor');a.mode='RGB';l.new(node.outputs['Color'],a.inputs['Color']);return a
    def invert(socket):
        a=n.new('ShaderNodeMath');a.operation='SUBTRACT';a.inputs[0].default_value=1;l.new(socket,a.inputs[1]);return a.outputs[0]
    base=img('base');normal=img('normal')
    if target=='direct':
        metallic=img('metallic').outputs['Color'];rough=img('roughness').outputs['Color'];ao=img('ao').outputs['Color']
    elif target=='unreal':
        orm=split(img('orm'));metallic=orm.outputs['Blue'];rough=orm.outputs['Green'];ao=orm.outputs['Red']
        # Convert DX normal to GL for Blender; wrong-flip control omits conversion.
        if control!='wrong-normal-convention':
            sep=split(normal);comb=n.new('ShaderNodeCombineColor');comb.mode='RGB'
            l.new(sep.outputs['Red'],comb.inputs['Red']);l.new(invert(sep.outputs['Green']),comb.inputs['Green']);l.new(sep.outputs['Blue'],comb.inputs['Blue']);normal=comb
    else:
        packed=img('mask' if target=='unity-hdrp' else 'metallicSmoothness');sep=split(packed);metallic=sep.outputs['Red'];rough=invert(packed.outputs['Alpha'])
        ao=sep.outputs['Green'] if target=='unity-hdrp' else img('ao').outputs['Color']
    mix=n.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;l.new(base.outputs['Color'],mix.inputs[1]);l.new(ao,mix.inputs[2]);l.new(mix.outputs['Color'],bs.inputs['Base Color'])
    if control=='wrong-roughness':rough=invert(rough)
    l.new(rough,bs.inputs['Roughness']);l.new(metallic,bs.inputs['Metallic'])
    if control!='normal-off':
        node=n.new('ShaderNodeNormalMap');l.new(normal.outputs['Color'],node.inputs['Color']);l.new(node.outputs['Normal'],bs.inputs['Normal'])
    return mat
def render(scene,objects,mat,path):
    for obj in objects:obj.data.materials.clear();obj.data.materials.append(mat)
    scene.render.filepath=str(path);bpy.ops.render.render(write_still=True)
    assert path.exists() and path.stat().st_size>1000
    return decode(path)
def metric(a,b):
    assert a.shape==b.shape
    d=np.abs(a[:,:,:3].astype(np.int16)-b[:,:,:3].astype(np.int16))
    return {"maxLSB":int(d.max()),"meanLSB":float(d.mean()),"p95LSB":float(np.percentile(d,95)),"changedPixels":int(np.any(d>0,axis=2).sum()),"alphaMismatch":int(np.count_nonzero(a[:,:,3]!=b[:,:,3]))}
for cat in ['brick','metal']:
    scene,objects,lamps=setup()
    direct=material(root/'unity-standard'/cat,'direct')
    targets=['unity-standard','unity-urp','unity-hdrp','unreal']
    mats={t:material(root/t/cat,t) for t in targets}
    for light in ['A','B']:
        if light=='B':
            lamps[0].location=(3,-3,2);point(lamps[0],(0,0,0));lamps[1].location=(-3,-2,3);point(lamps[1],(0,0,0))
        refpath=out/(cat+'-'+light+'-direct.png');ref=render(scene,objects,direct,refpath)
        # Guard against blank or flat images.
        assert np.std(ref[:,:,:3].astype(float))>5 and np.unique(ref[:,:,:3].reshape(-1,3),axis=0).shape[0]>50
        for t in targets:
            p=out/(cat+'-'+light+'-'+t+'.png');a=render(scene,objects,mats[t],p);m=metric(ref,a)
            report['cases'].append({"category":cat,"light":light,"target":t,"directSHA256":sha(refpath),"packedSHA256":sha(p),"metric":m,"pass":m['meanLSB']<=.15 and m['p95LSB']<=1 and m['alphaMismatch']==0})
        if light=='B':
            # Sensitivity controls: demonstrate that a wrong channel or normal convention actually changes the render.
            for ctrl in ['wrong-roughness','normal-off','wrong-normal-convention']:
                p=out/(cat+'-'+light+'-'+ctrl+'.png');a=render(scene,objects,material(root/'unreal'/cat,'unreal',ctrl),p);m=metric(ref,a)
                report['controls'].append({"category":cat,"control":ctrl,"metric":m,"sha256":sha(p),"observedDifference":m['changedPixels']>20 and m['meanLSB']>.01})
report['state']='PASS_REFERENCE_RENDER' if all(x['pass'] for x in report['cases']) and all(x['observedDifference'] for x in report['controls']) else 'FAIL_REFERENCE_RENDER'
(out/'report.json').write_text(json.dumps(report,indent=2)+'\n')
print('PACKED_RENDER '+json.dumps(report))
assert report['state']=='PASS_REFERENCE_RENDER', 'Review render or sensitivity discrepancy'
