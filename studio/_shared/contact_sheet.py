"""Consistent studio lighting for exterior shape checks."""

from math import radians


def render_sheet(directory, shots, hidden):
    import bpy
    from mathutils import Vector

    directory.mkdir(parents=True, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 6
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1360
    scene.render.resolution_y = 765
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.world = bpy.data.worlds.new("Hangar")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.206, 0.302, 0.46, 1)
    bg.inputs["Strength"].default_value = 0.74
    for loc, energy, angle, col in [
        ((-30, 42, 48), 4.7, 12, (1, 0.88, 0.72)),
        ((27, -38, 15), 2.65, 9, (0.65, 0.83, 1)),
    ]:
        bpy.ops.object.light_add(type="SUN", location=loc)
        light = bpy.context.object
        light.data.energy = energy
        light.data.angle = radians(angle)
        light.data.color = col
        light.rotation_euler = (-light.location).to_track_quat("-Z", "Y").to_euler()
    bpy.ops.object.camera_add()
    camera = bpy.context.object
    scene.camera = camera
    for member in hidden:
        member.hide_render = True
    for name, loc, target, scale in shots:
        camera.data.type = "ORTHO" if scale else "PERSP"
        camera.data.ortho_scale = max(1, scale)
        camera.data.lens = 51
        camera.location = loc
        camera.rotation_euler = (
            (Vector(target) - camera.location).to_track_quat("-Z", "Y").to_euler()
        )
        scene.render.filepath = str(directory / (name + ".png"))
        bpy.ops.render.render(write_still=True)
