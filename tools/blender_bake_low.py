# Decimate a dense Meshy model without tearing it at its texture seams (9 Dec 2026: the community house and spice stall came
# out full of holes from a plain collapse): weld, collapse to N triangles, fresh UVs, then bake the original's colour onto the
# low mesh (Cycles, selected-to-active). Not for models with cut-out leaves (a tree bakes black): decimate those plainly.
#   blender -b -P tools/blender_bake_low.py -- <src.glb> <out.glb> <triangles> [texture px]   then tools/blender_prep.py as usual
import bpy, bmesh, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; SRC, OUT, N = a[0], a[1], int(a[2]); TEX = int(a[3]) if len(a) > 3 else 1024
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
ms = [o for o in bpy.data.objects if o.type == 'MESH']
for o in bpy.data.objects: o.select_set(o.type == 'MESH')
bpy.context.view_layer.objects.active = ms[0]
if len(ms) > 1: bpy.ops.object.join()
hi = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for m in hi.data.materials:   # the bake reads the base colour as emission (no lighting, no shading baked in)
    nt = m.node_tree; p = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    em = nt.nodes.new('ShaderNodeEmission')
    if p and p.inputs['Base Color'].links: nt.links.new(p.inputs['Base Color'].links[0].from_socket, em.inputs['Color'])
    elif p: em.inputs['Color'].default_value = p.inputs['Base Color'].default_value
    nt.links.new(em.outputs[0], out.inputs['Surface'])
lo = hi.copy(); lo.data = hi.data.copy(); lo.name = 'low'; bpy.context.collection.objects.link(lo)
bm = bmesh.new(); bm.from_mesh(lo.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.to_mesh(lo.data); bm.free()
bpy.ops.object.select_all(action='DESELECT'); lo.select_set(True); bpy.context.view_layer.objects.active = lo
d = lo.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, N / len(lo.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
while len(lo.data.uv_layers): lo.data.uv_layers.remove(lo.data.uv_layers[0])
lo.data.uv_layers.new(name='UV')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.004); bpy.ops.object.mode_set(mode='OBJECT')
img = bpy.data.images.new('baked', TEX, TEX); mat = bpy.data.materials.new('baked'); mat.use_nodes = True
tn = mat.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img; mat.node_tree.nodes.active = tn
pb = mat.node_tree.nodes['Principled BSDF']; mat.node_tree.links.new(tn.outputs['Color'], pb.inputs['Base Color']); pb.inputs['Roughness'].default_value = 0.85
lo.data.materials.clear(); lo.data.materials.append(mat)
s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 1; s.cycles.device = 'CPU'
diag = (Vector(hi.dimensions)).length
bpy.ops.object.select_all(action='DESELECT'); hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=diag * 0.012, max_ray_distance=diag * 0.03, margin=4)
img.pack(); bpy.data.objects.remove(hi, do_unlink=True)
print('TRIS', len(lo.data.polygons), 'DIMS', tuple(round(v, 3) for v in lo.dimensions))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=88)
