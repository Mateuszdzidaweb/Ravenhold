# The Meshy-made house (houseM in shared/maps/town.json, north-east of the merchant's): joins Meshy's
# parts, cuts off the round ground disc it stands on, turns its door to the given side, scales it to fit a W x D plot,
# shrinks its textures to 1024 px and exports one GLB node named after the building.
# blender -b -P tools/blender_meshy_house.py -- assets/raw/house_meshy/model.glb public/models/house_meshy.glb houseM s
# 9 8
# An optional 7th argument "core" (the windmill) centres it on the middle of its body (the slice between 27 and 45 %
# of its height) instead of its whole footprint, so a tail pole or clutter round the foot don't pull it off its plot:
# blender -b -P tools/blender_meshy_house.py -- assets/raw/windmill/model.glb public/models/windmill.glb windmill s 6.6
# 10.5 core
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix
argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, NAME, FACE = argv[0], argv[1], argv[2], argv[3]
W, D, DISC = float(argv[4]), float(argv[5]), 0.02   # the plot (game x, z) and how much of the height the disc takes
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
bpy.ops.object.select_all(action='DESELECT')
for o in obs:
    o.select_set(True)
bpy.context.view_layer.objects.active = obs[0]
if len(obs) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.context.scene.objects):
    if o != ob:
        bpy.data.objects.remove(o, do_unlink=True)
me = ob.data
bm = bmesh.new()
bm.from_mesh(me)
zs = [v.co.z for v in bm.verts]
z0, z1 = min(zs), max(zs)
cut = z0 + (z1 - z0) * DISC
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < cut], context='VERTS')
pts = [v.co.copy() for v in bm.verts]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
c = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
s = min(W / (hi.x - lo.x), D / (hi.y - lo.y)) * 1.0
TURN = {'s': 0, 'e': math.pi / 2, 'n': math.pi, 'w': -math.pi / 2}[FACE]   # Meshy's door faces Blender -Y = game south
M = Matrix.Scale(s, 4) @ Matrix.Rotation(TURN, 4, 'Z') @ Matrix.Translation(-c)
bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
if len(argv) > 6 and argv[6] == 'core':
    zs = [v.co.z for v in bm.verts]
    h = max(zs)
    mid = [v.co for v in bm.verts if 0.27 * h < v.co.z < 0.45 * h]
    cc = Vector(((min(p.x for p in mid) + max(p.x for p in mid)) / 2, (min(p.y for p in mid) + max(p.y for p in mid)) / 2, 0))
    bmesh.ops.translate(bm, vec=-cc, verts=bm.verts)
    print('CORE', [round(v, 2) for v in cc])
bm.to_mesh(me)
bm.free()
print(
    'FITTED', 'scale', round(s, 2), 'size', [round(v * s, 2) for v in (hi.x - lo.x, hi.y - lo.y, hi.z - lo.z)], 'tris',
    sum(len(p.vertices) - 2 for p in me.polygons)
)
root = bpy.data.objects.new(NAME, None)
bpy.context.collection.objects.link(root)
ob.parent = root
ob.name = NAME + '_mesh'
for im in bpy.data.images:
    if im.size[0] > 1024:
        im.scale(1024, 1024)
    im.file_format = 'JPEG'
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=86,
    export_apply=True
)
import os
print('EXPORTED', OUT, round(os.path.getsize(OUT) / 1024), 'kb')
