extends SceneTree

var report: Dictionary = {"engine": Engine.get_version_info().string, "renderer": "GL compatibility", "results": []}
var failed := false

func require(ok: bool, message: String) -> bool:
	if not ok:
		push_error(message)
		failed = true
	return ok

func _initialize() -> void:
	call_deferred("run")

func render_wait() -> void:
	await process_frame
	await process_frame
	await RenderingServer.frame_post_draw

func run() -> void:
	root.size = Vector2i(512, 384)
	var world := Node3D.new()
	root.add_child(world)
	var env := WorldEnvironment.new()
	env.environment = Environment.new()
	env.environment.background_mode = Environment.BG_COLOR
	env.environment.background_color = Color(0.045, 0.05, 0.06)
	env.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.environment.ambient_light_color = Color(0.25, 0.25, 0.25)
	env.environment.ambient_light_energy = 0.4
	world.add_child(env)
	var camera := Camera3D.new()
	world.add_child(camera)
	camera.position = Vector3(0, 2.7, 5.3)
	camera.look_at(Vector3.ZERO)
	camera.current = true
	var light := DirectionalLight3D.new()
	world.add_child(light)
	light.rotation_degrees = Vector3(-42, -25, 0)
	light.light_energy = 1.5
	var ball := MeshInstance3D.new()
	ball.mesh = SphereMesh.new()
	ball.position = Vector3(-1.05, 0.25, 0)
	world.add_child(ball)
	var plane := MeshInstance3D.new()
	var mesh := PlaneMesh.new()
	mesh.size = Vector2(1.8, 1.8)
	plane.mesh = mesh
	plane.position = Vector3(1.05, 0, 0)
	world.add_child(plane)
	for category in ["brick", "metal"]:
		var tex: Dictionary = {}
		for key in ["base", "normal", "height", "roughness", "metallic", "ao"]:
			var path := "res://%s/%s.png" % [category, key]
			var texture := load(path) as Texture2D
			if not require(texture != null, "Texture import failed: " + path):
				quit(1)
				return
			if not require(texture.get_width() == 256 and texture.get_height() == 256, "Imported texture dimensions differ: " + path):
				quit(1)
				return
			tex[key] = texture
		var mat := StandardMaterial3D.new()
		mat.albedo_texture = tex.base
		mat.normal_enabled = true
		mat.normal_texture = tex.normal
		mat.metallic = 1.0
		mat.metallic_texture = tex.metallic
		mat.metallic_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
		mat.roughness = 1.0
		mat.roughness_texture = tex.roughness
		mat.roughness_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
		mat.ao_enabled = true
		mat.ao_texture = tex.ao
		mat.ao_texture_channel = BaseMaterial3D.TEXTURE_CHANNEL_RED
		ball.material_override = mat
		plane.material_override = mat
		# Height is independently imported; parallax is not asserted on the GL renderer.
		var imported := load("res://%s/material.gltf" % category) as PackedScene
		if not require(imported != null, "Actual glTF PackedScene import failed"):
			quit(1)
			return
		light.rotation_degrees = Vector3(-42, -25, 0)
		await render_wait()
		var first := root.get_texture().get_image()
		if not require(not first.is_empty(), "Rendered image empty"):
			quit(1)
			return
		var output := "res://%s/godot-render.png" % category
		if not require(first.save_png(output) == OK, "Failed to save rendered evidence"):
			quit(1)
			return
		light.rotation_degrees = Vector3(-15, 60, 0)
		await render_wait()
		var second := root.get_texture().get_image()
		var delta := 0.0
		var count := 0
		for y in range(0, first.get_height(), 4):
			for x in range(0, first.get_width(), 4):
				var a := first.get_pixel(x, y)
				var b := second.get_pixel(x, y)
				delta += absf(a.r-b.r)+absf(a.g-b.g)+absf(a.b-b.b)
				count += 3
		delta /= max(count, 1)
		require(delta > 0.001, "No material lighting response")
		report.results.append({"category": category, "maps_imported": 6, "lit_maps": 5, "height": "imported independently; parallax not tested", "gltf_packed_scene": true, "lighting_mean_delta": delta, "render": output, "pass": not failed})
	var file := FileAccess.open("res://godot-report.json", FileAccess.WRITE)
	file.store_string(JSON.stringify(report, "  "))
	file.close()
	print(JSON.stringify(report))
	quit(1 if failed else 0)
