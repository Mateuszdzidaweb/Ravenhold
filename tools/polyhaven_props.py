# Poly Haven's scanned models (CC0) cut down for the game (4 Dec 2026, the user: more Poly Haven textures and models).
# The scans are 1.5k-125k triangles each; every part is decimated to a few hundred or thousand triangles (its UVs kept, so the
# scan's own colour, normal and roughness maps still fit), its textures shrunk and written as WEBP inside one .glb per model.
#   blender -b -P tools/polyhaven_props.py -- <folder with <id>/<id>.gltf from Poly Haven's 1k glTF downloads> public/models/ph
# (A greyscale JPEG map breaks Blender's WEBP export: convert it to RGB first, as rock_moss_set_02's roughness was.)
# Each part keeps its name (rock_moss_set_01_rock03 ...); world.js instances them.
import bpy, sys, os
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
# id: (triangles per part, texture size)
SPEC = {
    'rock_moss_set_01': (500, 1024), 'rock_moss_set_02': (500, 1024), 'boulder_01': (1400, 1024),
    'tree_stump_01': (900, 1024), 'tree_stump_02': (900, 1024), 'dead_tree_trunk': (1400, 1024),
    'wicker_basket_01': (700, 512), 'wicker_basket_02': (500, 512), 'jug_01': (400, 512), 'ceramic_pot': (400, 512),
    'vintage_oil_lamp': (500, 512), 'kite_shield': (400, 512),
    # the harbour's rocks (4 Dec 2026, the user: more Poly Haven nature models)
    'coast_rocks_03': (2500, 1024), 'coast_rocks_05': (600, 1024),
    # the harbour's ships and pier (4 Dec 2026): triangles per part by the part's name (the rigging's ropes break up if cut as hard as a hull)
    'dutch_ship_large_01': ({'hull': 6000, 'rigging': 12000, 'sails': 2500}, 1024), 'dutch_ship_medium': ({'hull': 4000, 'rigging': 10000, 'sails': 2500}, 1024),
    'modular_wooden_pier': (3000, 1024),
    # camp clutter round the raiders' and the gate's campfires and tents (4 Dec 2026, the user: camps and chests)
    'wooden_crate_01': (700, 512), 'wooden_crate_02': (700, 512), 'wine_barrel_01': (900, 512), 'wooden_bucket_01': (500, 512),
    'wooden_lantern_01': (500, 512), 'hatchet': (300, 512),
    # the east gate's leaves and the statues outside it (4 Dec 2026, the user: the castle gate)
    'large_castle_door': ({'frame': 300, 'left': 2000, 'right': 2000}, 1024), 'gothic_statue': (3500, 1024),
    # the tavern's tables, candlesticks and bowls (4 Dec 2026, the user: tavern interiors)
    'round_wooden_table_01': ({'bolts': 60, 'round': 1500}, 1024), 'WoodenTable_01': (952, 1024), 'wooden_candlestick': (300, 256), 'wooden_bowl_01': (400, 512),
    # busts on plinths in the Hollow Deep's catacomb and ossuary (4 Dec 2026, the user: dungeon statues)
    'marble_bust_01': (2500, 1024),
    # weapons for the racks (4 Dec 2026, the user: weapons on racks): small in the game, so few triangles
    'ornate_medieval_mace': (900, 512), 'ornate_war_hammer': (700, 512), 'ornate_medieval_dagger': (500, 512),
    # the wilds' big rocks, the farm and the woodcutter's camp, the farmhouse's furniture (9 Dec 2026, the user: a more interesting map outside the town)
    'namaqualand_boulder_02': (1600, 1024), 'namaqualand_boulders_01': (900, 1024), 'rock_face_01': (2200, 1024),
    # the lake, the farm pond, the bog and the ruined shrine (9 Dec 2026, the user: more models round the map, a lake, a pond)
    # (512 px textures: seen from the camera's height they look the same as 1024, at a quarter of the memory)
    'dead_tree_trunk_02': (1500, 512), 'dead_quiver_trunk': (1200, 512), 'root_cluster_01': (1500, 512), 'fern_02': (600, 512),
    'namaqualand_boulder_05': (1400, 512), 'dry_branches_medium_01': (800, 512),
    # ground cover across the wilds (9 Dec 2026, the user: more variety)
    'moss_01': (500, 512), 'nettle_plant': (700, 512),
    'stone_fire_pit': (900, 512), 'wooden_axe_03': (300, 512), 'painted_wooden_table': (800, 512), 'painted_wooden_chair_01': (500, 512), 'wooden_bookshelf_worn': (900, 512),
}
KEEP = {'modular_wooden_pier': 'section_03'}   # only the parts whose name holds this (the pier: one section, repeated by world.js)
os.makedirs(OUT, exist_ok=True)
only = sys.argv[sys.argv.index('--') + 3:]
for id, (tris, tex) in SPEC.items():
    if only and id not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{SRC}/{id}/{id}.gltf')
    if id in KEEP:
        for o in [o for o in bpy.context.scene.objects if o.type == 'MESH' and KEEP[id] not in o.name]: bpy.data.objects.remove(o)
    before = after = 0
    for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0005); bpy.ops.object.mode_set(mode='OBJECT')
        tc = lambda: sum(len(p.vertices) - 2 for p in o.data.polygons)
        n = tc(); before += n
        want = next((v for k, v in tris.items() if k in o.name), max(tris.values())) if isinstance(tris, dict) else tris
        for _ in range(4):   # (a scan with many seams can stop short of the ratio: decimate again)
            if tc() <= want * 1.15: break
            m = o.modifiers.new('dec', 'DECIMATE'); m.ratio = want / tc(); m.use_collapse_triangulate = True
            bpy.ops.object.modifier_apply(modifier=m.name)
        after += sum(len(p.vertices) - 2 for p in o.data.polygons); o.select_set(False)
    for im in bpy.data.images:
        if im.size[0] > tex: im.scale(tex, tex)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{id}.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=82,
                              export_yup=True, export_apply=True, export_animations=False, export_cameras=False, export_lights=False)
    print('PH', id, before, '->', after, 'tris', os.path.getsize(f'{OUT}/{id}.glb') // 1000, 'KB', flush=True)
