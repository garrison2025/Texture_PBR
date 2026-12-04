"""Run in an OPEN, NEW disposable UE 5.x Editor project with Python Editor Script Plugin enabled.
Requires GPU, actual Editor world, and generated fixtures. No license bypass. Never run in a real project.
Set TEXTURE_PBR_FIXTURES and TEXTURE_PBR_OUTPUT before launching editor.
"""
import os, json, hashlib, unreal, uuid
root = os.path.abspath(os.environ["TEXTURE_PBR_FIXTURES"])
out = os.path.abspath(os.environ["TEXTURE_PBR_OUTPUT"])
os.makedirs(out, exist_ok=True)
prefix = "/Game/TexturePbrAcceptance_" + uuid.uuid4().hex[:10]
tools = unreal.AssetToolsHelpers.get_asset_tools()
edit = unreal.MaterialEditingLibrary
actors = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
levels = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
def require(condition, msg):
    if not condition: raise RuntimeError(msg)
def sha(p):
    with open(p, "rb") as f: return hashlib.sha256(f.read()).hexdigest()
def texture(folder, name, source):
    task=unreal.AssetImportTask()
    for key,value in (("filename",source),("destination_path",folder),("destination_name",name),("automated",True),("replace_existing",False),("save",True)):
        task.set_editor_property(key,value)
    tools.import_asset_tasks([task])
    objs=task.get_objects()
    require(len(objs)==1 and isinstance(objs[0],unreal.Texture2D),"Texture import failed: "+name)
    t=objs[0]
    t.set_editor_property("srgb",name=="base")
    expected_compression = unreal.TextureCompressionSettings.TC_NORMALMAP if name=="normal" else unreal.TextureCompressionSettings.TC_MASKS if name=="orm" else unreal.TextureCompressionSettings.TC_DEFAULT if name=="base" else unreal.TextureCompressionSettings.TC_GRAYSCALE
    t.set_editor_property("compression_settings", expected_compression)
    require(t.get_editor_property("compression_settings")==expected_compression,"Unexpected compression "+name)
    if name=="normal": t.set_editor_property("flip_green_channel",False)
    require(t.blueprint_get_size_x()==512 and t.blueprint_get_size_y()==512,"Dimension mismatch "+name)
    require(t.get_editor_property("srgb")==(name=="base"),"sRGB mismatch "+name)
    unreal.EditorAssetLibrary.save_loaded_asset(t)
    return t
def connect(m, t, node_y, sampler, bindings):
    node=edit.create_material_expression(m,unreal.MaterialExpressionTextureSample,-500,node_y)
    node.set_editor_property("texture",t)
    node.set_editor_property("sampler_type",sampler)
    for channel,prop in bindings:
        require(edit.connect_material_property(node,channel,prop),"Material graph connection failed: "+str(prop))
    return node
def capture(world, cap, label):
    component=cap.get_editor_property("capture_component2d")
    rt=unreal.RenderingLibrary.create_render_target2d(world,512,512,unreal.TextureRenderTargetFormat.RTF_RGBA8)
    component.set_editor_property("texture_target",rt)
    component.set_editor_property("capture_source",unreal.SceneCaptureSource.SCS_FINAL_COLOR_LDR)
    component.capture_scene()
    unreal.RenderingLibrary.export_render_target(world,rt,out,label+".png")
    p=os.path.join(out,label+".png")
    require(os.path.isfile(p) and os.path.getsize(p)>1000,"No render export "+label)
    return p
results=[]
try:
    for category in ("brick","metal"):
        source=os.path.join(root,"unreal",category)
        folder=prefix+"/"+category
        ts={name:texture(folder,name,os.path.join(source,name+".png")) for name in ("base","normal","height","roughness","metallic","ao","orm")}
        m=tools.create_asset("Acceptance",folder,unreal.Material,unreal.MaterialFactoryNew())
        require(m is not None,"No material")
        connect(m,ts["base"],0,unreal.MaterialSamplerType.SAMPLERTYPE_COLOR,[("RGB",unreal.MaterialProperty.MP_BASE_COLOR)])
        normal=connect(m,ts["normal"],220,unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL,[("RGB",unreal.MaterialProperty.MP_NORMAL)])
        connect(m,ts["orm"],440,unreal.MaterialSamplerType.SAMPLERTYPE_MASKS,[("R",unreal.MaterialProperty.MP_AMBIENT_OCCLUSION),("G",unreal.MaterialProperty.MP_ROUGHNESS),("B",unreal.MaterialProperty.MP_METALLIC)])
        edit.recompile_material(m)
        unreal.EditorAssetLibrary.save_loaded_asset(m)
        require(levels.new_level(folder+"/AcceptanceLevel"),"Cannot create disposable level")
        world=unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
        sphere=actors.spawn_actor_from_class(unreal.StaticMeshActor,unreal.Vector(0,-65,0))
        mesh=sphere.get_editor_property("static_mesh_component")
        mesh.set_static_mesh(unreal.load_asset("/Engine/BasicShapes/Sphere.Sphere"))
        mesh.set_material(0,m)
        plane=actors.spawn_actor_from_class(unreal.StaticMeshActor,unreal.Vector(0,65,0),unreal.Rotator(0,90,0))
        plane_mesh=plane.get_editor_property("static_mesh_component")
        plane_mesh.set_static_mesh(unreal.load_asset("/Engine/BasicShapes/Cube.Cube"));plane_mesh.set_world_scale3d(unreal.Vector(.08,1,1));plane_mesh.set_material(0,m)
        light=actors.spawn_actor_from_class(unreal.DirectionalLight,unreal.Vector(0,0,160),unreal.Rotator(-35,-45,0))
        light.get_editor_property("light_component").set_editor_property("intensity",5.0)
        cap=actors.spawn_actor_from_class(unreal.SceneCapture2D,unreal.Vector(-380,0,0),unreal.Rotator(0,0,0))
        a=capture(world,cap,category+"-lightA")
        light.set_actor_rotation(unreal.Rotator(-35,45,0),False)
        b=capture(world,cap,category+"-lightB")
        require(sha(a)!=sha(b),"No rendered change under light rotation")
        require(ts["normal"].get_editor_property("flip_green_channel")==False,"DX green flipped twice")
        require(ts["orm"].get_editor_property("compression_settings")==unreal.TextureCompressionSettings.TC_MASKS,"Packed ORM must use mask compression")
        levels.save_current_level()
        results.append({"category":category,"engine":unreal.SystemLibrary.get_engine_version(),"material":m.get_path_name(),"importedTextures":len(ts),"normalGreenFlip":False,"ormSRGB":ts["orm"].get_editor_property("srgb"),"inputSHA256":{n:sha(os.path.join(source,n+".png")) for n in ts},"captures":[a,b],"status":"ACTUAL_IMPORT_RENDER_OBSERVED_VISUAL_REVIEW_PENDING"})
    with open(os.path.join(out,"unreal-evidence.json"),"w",encoding="utf-8") as f:json.dump({"cases":results,"note":"Review render and green channel direction before PASS"},f,indent=2)
except Exception as e:
    with open(os.path.join(out,"unreal-error.txt"),"w",encoding="utf-8") as f:f.write(repr(e))
    raise
