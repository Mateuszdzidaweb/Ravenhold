# Thin a finished, skinned and animated model (a creature GLB) to fewer triangles, keeping its skeleton,
# skin weights, animations and textures: cheaper for the many copies on screen (PERFORMANCE.md).
#   blender -b -P tools/blender_lod.py -- <in.glb> <out.glb> <ratio>       e.g. ratio 0.5 keeps half the triangles
# The original stays in assets/raw/_lod_backup/ (npm run lod does both).
import bpy, sys

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, RATIO = a[0], a[1], float(a[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in [o for o in bpy.context.scene.objects if o.type == 'MESH']:
    before = sum(len(p.vertices) - 2 for p in o.data.polygons)
    dec = o.modifiers.new('thin', 'DECIMATE')
    dec.ratio = RATIO
    dec.use_collapse_triangulate = True
    # before the armature: thin the rest shape
    while o.modifiers[0] != dec:
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_move_up(modifier=dec.name)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=dec.name)
    print('THIN', o.name, before, '->', sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', export_animations=True, export_skins=True, export_animation_mode='ACTIONS',
    export_image_format='AUTO'
)
print('WROTE', OUT)
