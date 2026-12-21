# Cuts a Meshy treasure chest into a box and a lid that can swing open (src/render/chests.js).
# blender -b -P tools/blender_chest.py -- <in.glb> <out.glb> <height m> [seam: share of the height where the lid starts]
# The chest is stood up to <height>, its width along X, its lock towards the game's front (+Z, Blender -Y). The lid is
# everything above the seam, its origin on the back edge of the seam (the hinge), so turning it about X opens it.
# The box gets a floor a little below its rim (the cut, filled and pushed down), so an open chest isn't hollow.
# Writes one GLB with two nodes, 'box' and 'lid'; textures capped at 1K, WebP, Draco.
import bpy, bmesh, sys, math
from mathutils import Vector, Matrix

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, H = a[0], a[1], float(a[2])
SEAM = float(a[3]) if len(a) > 3 else 0.64
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
for o in bpy.context.scene.objects:
    o.select_set(o in ms)
bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1:
    bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
ob.name = 'box'
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in [o for o in bpy.context.scene.objects if o != ob]:
    bpy.data.objects.remove(o, do_unlink=True)

def verts():
    return [ob.matrix_world @ v.co for v in ob.data.vertices]
def frame():
    P = verts()
    lo = Vector([min(p[i] for p in P) for i in range(3)])
    hi = Vector([max(p[i] for p in P) for i in range(3)])
    return P, lo, hi
# stand it up: height H, centred, on the ground
P, lo, hi = frame()
s = H / (hi.z - lo.z)
ob.data.transform(Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))))
ob.data.transform(Matrix.Scale(s, 4))
# width along X
P, lo, hi = frame()
if hi.y - lo.y > hi.x - lo.x:
    ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
# the front is the side the lock sticks out of: in the middle of the width, halfway up, which side reaches further
P, lo, hi = frame()
w = hi.x - lo.x
mid = [p for p in P if abs(p.x) < w * 0.12 and H * 0.3 < p.z < H * 0.8]
# lock on +Y: turn it to -Y
if mid and max(p.y for p in mid) > -min(p.y for p in mid):
    ob.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
ob.data.update()

# the lid: a copy, cut above the seam; the box cut below it
z0 = H * SEAM
lid = ob.copy()
lid.data = ob.data.copy()
lid.name = 'lid'
bpy.context.scene.collection.objects.link(lid)
def cut(o, keep_above):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    r = bmesh.ops.bisect_plane(
        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, z0), plane_no=(0, 0, 1),
        clear_inner=keep_above, clear_outer=not keep_above
    )
    edges = [e for e in r['geom_cut'] if isinstance(e, bmesh.types.BMEdge)]
    if edges:
        f = bmesh.ops.holes_fill(bm, edges=edges, sides=0)['faces']
        if not keep_above:   # the box: its cap becomes a floor a little below the rim
            vs = {v for fc in f for v in fc.verts}
            for v in vs:
                v.co.z -= H * 0.12
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
cut(ob, False)
cut(lid, True)
# the hinge: back edge of the lid at the seam
P = [lid.matrix_world @ v.co for v in lid.data.vertices]
hy = max(p.y for p in P)
hinge = Vector((0, hy, z0))
lid.data.transform(Matrix.Translation(-hinge))
lid.location = hinge
print(
    'CHEST', SRC.split('/')[-2] if '/' in SRC else SRC, 'height', H, 'seam', round(z0, 3), 'hinge',
    tuple(round(c, 3) for c in hinge), 'box verts', len(ob.data.vertices), 'lid verts', len(lid.data.vertices)
)

for img in bpy.data.images:
    if img.size[0] > 1024 or img.size[1] > 1024:
        f = 1024 / max(img.size)
        img.scale(max(1, int(img.size[0] * f)), max(1, int(img.size[1] * f)))
for o in bpy.context.scene.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=85,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6, export_yup=True)
print('WROTE', OUT)
