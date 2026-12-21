# Review sheet for a generated model: side, three-quarter and the game's top-down view, side by side.
#   blender -b -P tools/blender_review.py -- <model.glb> <out.png> [clay|tex] [feet]
# "clay" shows the bare shape in grey (for untextured Meshy previews).
import bpy, sys, math
import numpy as np
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = a[0], a[1]
CLAY = len(a) > 2 and a[2] == 'clay'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
if CLAY:
    m = bpy.data.materials.new('clay')
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0.62, 0.6, 0.57, 1)
    p.inputs['Roughness'].default_value = 0.65
    for o in meshes:
        o.data.materials.clear()
        o.data.materials.append(m)
else:   # vertex-coloured models (Blender-made props): show the colours
    for o in meshes:
        if not o.data.color_attributes: continue
        for m in o.data.materials:
            if not m or not m.node_tree or any(n.type == 'TEX_IMAGE' for n in m.node_tree.nodes):
                continue
            p = m.node_tree.nodes.get('Principled BSDF')
            a = m.node_tree.nodes.new('ShaderNodeVertexColor')
            a.layer_name = o.data.color_attributes[0].name
            if p and not p.inputs['Base Color'].links:
                m.node_tree.links.new(a.outputs['Color'], p.inputs['Base Color'])
bpy.context.view_layer.update()
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
cen = (lo + hi) / 2
size = max(hi - lo)
s = bpy.context.scene
s.render.engine = 'BLENDER_EEVEE'
s.render.resolution_x = 520
s.render.resolution_y = 420
s.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.22, 0.22, 0.24, 1)
w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.8
s.world = w
for name, rot, e in (('key', (0.8, 0.3, 0.7), 3.0), ('fill', (1.2, 0, -2.4), 1.0)):
    L = bpy.data.lights.new(name, 'SUN')
    L.energy = e
    o = bpy.data.objects.new(name, L)
    o.rotation_euler = rot
    s.collection.objects.link(o)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
s.collection.objects.link(cam)
s.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = size * 1.25
views = [
    (Vector((1, 0, 0)), 'side'), (Vector((0.7, -0.7, 0.35)), 'three-quarter'),
    (Vector((0.42, -0.42, 0.8)), 'game camera')
]
if len(a) > 3 and a[3] == 'feet':
    Lb = bpy.data.lights.new('below', 'SUN')
    Lb.energy = 3.0
    ob_ = bpy.data.objects.new('below', Lb)
    ob_.rotation_euler = (math.pi, 0, 0)
    s.collection.objects.link(ob_)
    # creatures: catches mid-stride poses
    views.append((Vector((0.001, 0, -1)), 'from below: are the four feet square?'))
shots = []
for d, label in views:
    d = d.normalized()
    cam.location = cen + d * size * 4
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    path = OUT.replace('.png', f'_{len(shots)}.png')
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)
    shots.append(path)
ims = [bpy.data.images.load(p) for p in shots]
W, H = ims[0].size
sheet = np.zeros((H, W * len(ims), 4), np.float32)
for i, im in enumerate(ims):
    sheet[:, i * W:(i + 1) * W] = np.array(im.pixels[:]).reshape(H, W, 4)
o = bpy.data.images.new('sheet', W * len(ims), H)
o.pixels.foreach_set(sheet.ravel())
o.filepath_raw = OUT
o.file_format = 'PNG'
o.save()
print('REVIEW', OUT, 'size', [round(x, 2) for x in (hi - lo)])
