# Review sheet: the Meshy archer wearing fitted pieces, in his rest pose and in an animation pose.
#   blender -b -P tools/blender_wear_review.py -- <out.png> [action:frame] <piece.glb ...>
import bpy, sys, math
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]
OUT = a[0]
POSE = a[1] if ':' in a[1] else None
PIECES = a[2:] if POSE else a[1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(f):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    return [o for o in bpy.data.objects if o not in before]
import os
# BODY=warrior: the warrior
body = imp(f"public/models/player_{os.environ.get('BODY', 'archer')}.glb")
arm = next(o for o in body if o.type == 'ARMATURE')
for f in PIECES:
    objs = imp(f)
    parm = next((o for o in objs if o.type == 'ARMATURE'), None)
    for o in objs:   # drive the piece with the body's skeleton, as the game does
        if o.type == 'MESH':
            for m in o.modifiers:
                if m.type == 'ARMATURE':
                    m.object = arm
    if parm:
        for o in objs:
            if o.parent == parm:
                mw = o.matrix_world.copy()
                o.parent = arm
                o.matrix_world = mw
        bpy.data.objects.remove(parm, do_unlink=True)
# hide the body under a worn vest / cap, by the same rules as the game (aZone in src/render/meshy-armour.js)
import bmesh
bodym = next(o for o in body if o.type == 'MESH')
names = [g.name for g in bodym.vertex_groups]
H = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
hips, neck = H('Hips'), H('neck')
shX = (H('LeftArm').x - H('RightArm').x) / 2
co = [bodym.matrix_world @ v.co for v in bodym.data.vertices]
dom = [names[max(v.groups, key=lambda x: x.weight).group] if v.groups else '' for v in bodym.data.vertices]
TORSO = {'Spine', 'Spine01', 'Spine02', 'LeftShoulder', 'RightShoulder', 'neck'}
HAIR = {'Head', 'head_end', 'headfront'}
ch = [
    p for p,
    d in zip(co, dom) if d in TORSO | {'Spine'} and hips.z + 0.12 < p.z < (H('LeftArm').z + H('RightArm').z) / 2
]
backD = sorted(p.y - hips.y for p in ch)[int(0.85 * len(ch))] if ch else 0.15
hv = [p for p, d in zip(co, dom) if d in HAIR]
top = max(p.z for p in hv)
hh = top - min(p.z for p in hv)
wear = ' '.join(PIECES)
kill = set()
for i, (p, d) in enumerate(zip(co, dom)):
    if 'body_' in wear and not d.endswith(('Arm', 'ForeArm', 'Hand')) and hips.z + 0.04 < p.z < neck.z - 0.01 and abs(p.x - hips.x) < shX * 0.95 and p.y - hips.y < backD + 0.02:
        kill.add(i)
    if 'helmet_' in wear and d in HAIR and p.z > top - 0.42 * hh:
        kill.add(i)
    if 'boots_' in wear and d.endswith(('Leg', 'Foot', 'ToeBase')) and not d.endswith('UpLeg') and p.z < (H('LeftLeg').z + H('RightLeg').z) / 2 - 0.1:
        kill.add(i)
if kill:
    bm = bmesh.new()
    bm.from_mesh(bodym.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in kill], context='VERTS')
    bm.to_mesh(bodym.data)
    bm.free()
if POSE:
    act, fr = POSE.split(':')
    arm.animation_data.action = bpy.data.actions[act]
    if bpy.data.actions[act].slots:
        arm.animation_data.action_slot = bpy.data.actions[act].slots[0]
    bpy.context.scene.frame_set(int(fr))
else:
    arm.animation_data_clear()
    arm.data.pose_position = 'REST'
s = bpy.context.scene
s.render.engine = 'BLENDER_EEVEE'
s.render.resolution_x = 360
s.render.resolution_y = 520
s.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.5, 0.5, 0.53, 1)
s.world = w
for rot, e in (((0.8, 0.2, 0.5), 3.0), ((1.3, 0, 3.6), 1.2)):
    L = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN'))
    L.data.energy = e
    L.rotation_euler = rot
    s.collection.objects.link(L)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
s.collection.objects.link(cam)
s.camera = cam
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 2.0
import os
paths = []
for i, ang in enumerate((0, 50, 180)):
    r = math.radians(ang)
    d = Vector((math.sin(r), -math.cos(r), 0.15)).normalized()
    cam.location = Vector((0, 0, 0.92)) + d * 6
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    p = OUT.replace('.png', f'_{i}.png')
    s.render.filepath = p
    bpy.ops.render.render(write_still=True)
    paths.append(p)
print('REVIEW', paths)
