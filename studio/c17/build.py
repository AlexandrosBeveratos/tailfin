"""Build the Globemaster and cargo rig in metres."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from _shared.blender import build_args

SHOTS = (
    ("hero", (-47, 68, 21), (0, 0, 2), 0),
    ("side", (-120, 0, 4), (0, 0, 4), 64),
    ("plan", (0, 0, 125), (0, 0, 0), 103),
    ("detail", (-10, 32, 1.45), (-2, 22, 0.38), 0),
    ("tail", (44, -61, 14), (0, 0, 3), 0),
    ("belly", (-12, -62, -21), (0, -1, 1), 0),
)


def main():
    args = build_args(__file__)

    import bpy
    from _shared.export import export_draco_glb, save_blend_file
    from airfoils import wings
    from airlift import empty
    from cargo_bay import cargo_bay
    from flight_deck import flight_deck
    from hull import fuselage
    from occlusion import bake_contact
    from pallet import pallet
    from powerplant import turbofans
    from running_gear import running_gear

    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    exterior = empty("Airframe")
    fuselage(exterior)
    wings(exterior)
    turbofans(exterior)
    running_gear(exterior)
    cargo_bay(exterior)
    load = pallet()
    deck = empty("FlightDeck")
    flight_deck(deck)
    bpy.context.view_layer.update()
    meshes = [obj.data for obj in scene.objects if obj.type == "MESH"]
    tris = sum(len(m.loop_triangles) for m in meshes)
    print(f"C-17 {len(meshes)} meshes, {tris:,} triangles", flush=True)
    if tris > 450000:
        raise ValueError("Unexpected geometry budget")
    bake_contact(exterior, deck, load)
    bpy.context.preferences.filepaths.save_version = 0
    save_blend_file(str(Path(__file__).with_name("c-17.blend")))
    path = Path(__file__).resolve().parents[2] / "public/assets/aircraft/c-17/c-17.glb"
    export_draco_glb(
        str(path),
        position_quantization=16,
        normal_quantization=12,
        texcoord_quantization=14,
        color_quantization=6,
        export_cameras=False,
        export_lights=False,
        export_extras=True,
    )
    print(f"Draco {path.stat().st_size / 1024:.1f} KiB", flush=True)
    if args.renders:
        from _shared.contact_sheet import render_sheet

        hidden = [
            *load.children_recursive,
            *deck.children_recursive,
            *[obj for obj in scene.objects if "retractM" in obj],
        ]
        render_sheet(args.renders, SHOTS, hidden)


if __name__ == "__main__":
    main()
