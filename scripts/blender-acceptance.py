"""Run in a real Blender headless process; output actual imports and render evidence."""
import bpy, json, os, math
from mathutils import Vector
from pathlib import Path
root=Path(os.environ.get("ENGINE_EVIDENCE","engine-evidence")).resolve()
report={"blenderVersion":bpy.app.version_string,"results":[]}
def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.device='CPU'
    scene.cycles.samples=16
    scene.cycles.use_denoising=False
    scene.render.resolution_x=160
    scene.render.resolution_y=160
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.world=bpy.data.worlds.new('Acceptance world')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.18,.18,.18,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.5
    return scene
def point(obj,target):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
def render(scene,path):
    bpy.ops.object.camera_add(location=(3,-4,3))
    camera=bpy.context.object; point(camera,(0,0,0));scene.camera=camera
    bpy.ops.object.light_add(type='AREA',location=(1,-2,4))
    lamp=bpy.context.object;lamp.data.energy=500;lamp.data.shape='DISK';lamp.data.size=3;point(lamp,(0,0,0))
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)
    assert path.exists() and path.stat().st_size>100
def load_image(folder,key,nodes,space):
    image=bpy.data.images.load(str(folder/(key+'.png')),check_existing=False)
    image.colorspace_settings.name=space
    assert tuple(image.size)==(256,256)
    node=nodes.new('ShaderNodeTexImage');node.image=image;node.label=key
    return node
for category in ['brick','metal']:
    folder=root/category
    scene=setup()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=1)
    obj=bpy.context.object
    bpy.ops.object.shade_smooth()
    mat=bpy.data.materials.new(category+' actual imported maps');mat.use_nodes=True;obj.data.materials.append(mat)
    nodes=mat.node_tree.nodes;links=mat.node_tree.links
    shader=nodes.get('Principled BSDF')
    images={}
    for key in ['base','normal','height','roughness','metallic','ao']:
        images[key]=load_image(folder,key,nodes,'sRGB' if key=='base' else 'Non-Color')
    multiply=nodes.new('ShaderNodeMixRGB');multiply.blend_type='MULTIPLY';multiply.inputs[0].default_value=1
    links.new(images['base'].outputs['Color'],multiply.inputs[1]);links.new(images['ao'].outputs['Color'],multiply.inputs[2])
    links.new(multiply.outputs['Color'],shader.inputs['Base Color'])
    for key,socket in [('roughness','Roughness'),('metallic','Metallic')]:links.new(images[key].outputs['Color'],shader.inputs[socket])
    normal=nodes.new('ShaderNodeNormalMap');links.new(images['normal'].outputs['Color'],normal.inputs['Color'])
    bump=nodes.new('ShaderNodeBump');bump.inputs['Distance'].default_value=.025;links.new(normal.outputs['Normal'],bump.inputs['Normal']);links.new(images['height'].outputs['Color'],bump.inputs['Height']);links.new(bump.outputs['Normal'],shader.inputs['Normal'])
    for socket in ['Base Color','Roughness','Metallic','Normal']:assert shader.inputs[socket].is_linked
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'blender-import.blend'))
    render(scene,folder/'blender-render.png')
    report['results'].append({'target':'Blender Principled BSDF','category':category,'status':'PASS','maps':{k:{'dimensions':list(v.image.size),'colorSpace':v.image.colorspace_settings.name} for k,v in images.items()},'render':category+'/blender-render.png','note':'Actual six-map import and CPU render; visual review separate'})
    scene=setup()
    bpy.ops.import_scene.gltf(filepath=str(folder/'material.gltf'))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert len(meshes)==1
    assert len(meshes[0].data.materials)==1
    imported=meshes[0].data.materials[0]
    shader=next(n for n in imported.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    for socket in ['Base Color','Roughness','Metallic','Normal']:assert shader.inputs[socket].is_linked,socket
    image_names=[Path(n.image.filepath).name for n in imported.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
    for key in ['base.png','normal.png','orm.png']:assert key in image_names,(key,image_names)
    # glTF Y-up maps to Blender Z-up; rotate the imported plane to face the camera.
    meshes[0].rotation_euler=(0,0,0)
    render(scene,folder/'gltf-render.png')
    report['results'].append({'target':'glTF 2.0 via Blender importer','category':category,'status':'PASS','images':image_names,'render':category+'/gltf-render.png','note':'Actual glTF importer, not a general cross-engine certification'})
    (root/'engine-report.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
