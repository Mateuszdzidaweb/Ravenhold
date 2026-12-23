# Rift Stone: the Meshy preview shape (untextured) -> a light game mesh, about 4,000 triangles, 2.4 m
# tall, feet at 0, no materials (src/render/stones/rift-stone.js draws it)
# /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender_rift_stone.py --
# assets/raw/rift_stone/preview.glb public/models/rift_stone.glb
import bpy, sys, mathutils
a = sys.argv[sys.argv.index('--') + 1:]
src, out = a[:2]
TRIS = int(a[2]) if len(a) > 2 else 4000
HEIGHT = float(a[3]) if len(a) > 3 else 2.4
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ms = [o for o in bpy.data.objects if o.type == 'MESH']
for o in ms:
    o.select_set(True)
bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1:
    bpy.ops.object.join()
o = bpy.context.view_layer.objects.active
print('TRIS BEFORE', sum(len(p.vertices) - 2 for p in o.data.polygons))
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
d = o.modifiers.new('dec', 'DECIMATE')
d.ratio = min(1.0, TRIS / max(1, sum(len(p.vertices) - 2 for p in o.data.polygons)))
bpy.ops.object.modifier_apply(modifier='dec')
for p in o.data.polygons:
    p.use_smooth = False
bb = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
mn = mathutils.Vector([min(v[i] for v in bb) for i in range(3)])
mx = mathutils.Vector([max(v[i] for v in bb) for i in range(3)])
s = HEIGHT / (mx.z - mn.z)
o.scale = (s, s, s)
bpy.ops.object.transform_apply(scale=True)
bb = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
mn = mathutils.Vector([min(v[i] for v in bb) for i in range(3)])
mx = mathutils.Vector([max(v[i] for v in bb) for i in range(3)])
o.location -= mathutils.Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
bpy.ops.object.transform_apply(location=True)
o.data.materials.clear()
o.name = 'rift_stone'
print('TRIS AFTER', sum(len(p.vertices) - 2 for p in o.data.polygons), 'SIZE', [round(v, 2) for v in (mx - mn)])
bpy.ops.export_scene.gltf(
    filepath=out, export_format='GLB', export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_materials='NONE', export_yup=True
)
