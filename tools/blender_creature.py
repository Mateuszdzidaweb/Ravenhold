# Wolves and bears for Ravenhold's first map, built procedurally in Blender: metaball body,
# fur textures with colour markings, a four-legged skeleton, skin weights and keyframed clips.
#
#   blender -b -P tools/blender_creature.py -- public/models [wolf bear]
#
# These are stand-ins until the Meshy models arrive (Meshy's auto-rig is humanoid-only, so the
# Meshy creatures will reuse this skeleton and animation code). Clips use the names the game's
# model loader expects: idle, walk, run, attack, hit, death (+ roar for bears).
# Axes: Blender Z up, the animal faces -Y (glTF / game +Z).
import bpy, math, sys, os, json
import numpy as np
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_lib import vnoise, fbm, normal_from, image
from blender_creature_anim import animate

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models')
# kinds to build; "wolf=assets/raw/wolf/model.glb" uses a Meshy body instead of the sculpted stand-in
ONLY, BODIES = set(), {}
for x in argv[1:]:
    k, _, p = x.partition('=')
    ONLY.add(k)
    if p:
        BODIES[k] = os.path.abspath(p)
# by default use the Meshy body when one has been generated (STANDIN=1 builds the sculpted stand-ins instead)
RAWDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'raw')
if os.environ.get('STANDIN') != '1':
    for k in ('wolf', 'bear', 'dire_wolf', 'cave_bear', 'deer'):
        # cave_bear: the Meshy body is mid-stride; recoloured bear until a square-standing one exists
        if k in os.environ.get('SKIP_BODIES', 'cave_bear').split(','): continue
        p = os.path.join(RAWDIR, k, 'model.glb')
        if k not in BODIES and os.path.exists(p):
            BODIES[k] = os.path.abspath(p)
PI, TAU = math.pi, math.tau
FPS = 30

# ------------------------------------------------------------------ species
# Bones are (name, parent, head, tail) in metres. Legs: f = front, h = hind; l = +x side, r = -x side.
def skeleton(S):
    L, H, W = S['len'], S['shoulder'], S['width']
    fy, hy = -L * 0.3, L * 0.27                # front / hind leg columns
    b = [('root', None, (0, hy, 0), (0, hy, 0.15)),            # root sits between the hind feet: rearing up pivots there
         ('pelvis', 'root', (0, hy + 0.04, H * 0.98), (0, L * 0.05, H)),
         ('spine', 'pelvis', (0, L * 0.05, H), (0, fy + 0.05, H * (1.02 + S['hump']))),
         ('chest', 'spine', (0, fy + 0.05, H * (1.02 + S['hump'])), (0, fy - L * 0.16, H * 1.04)),
         ('neck', 'chest', (0, fy - L * 0.16, H * 1.04), (0, fy - L * 0.3, H * (1.04 + S['neckup']))),
         (
             'head', 'neck', (0, fy - L * 0.3, H * (1.04 + S['neckup'])),
             (0, fy - L * 0.3 - S['head'] * 1.6, H * (1.0 + S['neckup']))
         ),
         (
             'jaw', 'head', (0, fy - L * 0.3 - S['head'] * 0.35, H * (1.04 + S['neckup']) - S['head'] * 0.42),
             (0, fy - L * 0.3 - S['head'] * 1.5, H * (0.99 + S['neckup']) - S['head'] * 0.45)
         ),
         ('tail1', 'pelvis', (0, hy + 0.08, H * 0.98), (0, hy + 0.08 + S['tail'] * 0.35, H * 0.92)),
         ('tail2', 'tail1', (0, hy + 0.08 + S['tail'] * 0.35, H * 0.92), (0, hy + 0.08 + S['tail'] * 0.7, H * 0.78)),
         ('tail3', 'tail2', (0, hy + 0.08 + S['tail'] * 0.7, H * 0.78), (0, hy + 0.08 + S['tail'], H * 0.62))]
    for side, x in (('l', W), ('r', -W)):
        b += [(f'f_up_{side}', 'chest', (x, fy, H * 0.92), (x, fy + 0.03, H * 0.55)),
              (f'f_lo_{side}', f'f_up_{side}', (x, fy + 0.03, H * 0.55), (x, fy, H * 0.16)),
              (f'f_paw_{side}', f'f_lo_{side}', (x, fy, H * 0.16), (x, fy - S['paw'], 0.02)),
              (f'h_up_{side}', 'pelvis', (x, hy, H * 0.92), (x, hy - 0.08 * H, H * 0.55)),
              (f'h_lo_{side}', f'h_up_{side}', (x, hy - 0.08 * H, H * 0.55), (x, hy + 0.06 * H, H * 0.2)),
              (f'h_paw_{side}', f'h_lo_{side}', (x, hy + 0.06 * H, H * 0.2), (x, hy - S['paw'] * 0.6, 0.02))]
    return b

SPECIES = {
    'wolf': dict(len=1.0, shoulder=0.66, width=0.085, hump=0.0, neckup=0.14, head=0.135, tail=0.48, paw=0.08, res=0.021,
                 torso=0.19, hips=0.155, belly=0.14, neckr=0.125, legr=(0.065, 0.038, 0.032), tailr=(0.065, 0.075, 0.03), ear=0.08, snout=0.125,
                 colors=dict(back=(0.13, 0.12, 0.11), side=(0.4, 0.36, 0.3), belly=(0.7, 0.64, 0.53), leg=(0.5, 0.42, 0.32), paw=(0.18, 0.16, 0.14),
                             muzzle=(0.82, 0.78, 0.7), nose=(0.04, 0.04, 0.04), ear=(0.2, 0.19, 0.18), tailtip=(0.12, 0.11, 0.1)),
                 height=0.85),
    'bear': dict(limbtop=0.38, stride=0.55, len=1.5, shoulder=0.92, width=0.16, hump=0.12, neckup=0.08, head=0.245, tail=0.12, paw=0.12, res=0.027,
                 torso=0.3, hips=0.27, belly=0.27, neckr=0.2, legr=(0.13, 0.095, 0.085), tailr=(0.06, 0.05, 0.03), ear=0.065, snout=0.17,
                 colors=dict(back=(0.3, 0.19, 0.11), side=(0.33, 0.21, 0.12), belly=(0.24, 0.15, 0.09), leg=(0.17, 0.11, 0.07), paw=(0.1, 0.07, 0.05),
                             muzzle=(0.5, 0.38, 0.26), nose=(0.04, 0.03, 0.03), ear=(0.2, 0.13, 0.08), tailtip=(0.25, 0.16, 0.09)),
                 height=1.3),
}
# bigger cousins with their own Meshy models: same skeleton and animations as the base species (built only when a Meshy
# body exists)
SPECIES['dire_wolf'] = dict(SPECIES['wolf'], height=1.15, base='wolf')
SPECIES['cave_bear'] = dict(SPECIES['bear'], height=1.7, base='bear')
# the wilds' deer (wildlife): a Meshy stag on the wolf's skeleton and gaits (walk, gallop), height to the antlers' tips
SPECIES['deer'] = dict(SPECIES['wolf'], height=1.85, base='wolf')

# ------------------------------------------------------------------ body (metaballs)
K = 1.45  # a metaball's surface sits at about 2/3 of its radius; this makes the given radii the visible ones
def seg(mb, a, b, r0, r1, n=None, stiff=2.0):
    a, b = Vector(a), Vector(b)
    n = n or max(3, int((b - a).length / 0.03))
    for i in range(n + 1):
        t = i / n
        e = mb.elements.new(type='BALL')
        e.co = a.lerp(b, t)
        e.radius = (r0 + (r1 - r0) * t) * K
        e.stiffness = stiff
def ell(mb, co, r, rot=(0, 0, 0), stiff=2.0):
    e = mb.elements.new(type='ELLIPSOID')
    e.co = co
    e.radius = K
    e.size_x, e.size_y, e.size_z = r
    e.stiffness = stiff
    e.rotation = Euler(rot).to_quaternion()
def build_body(S, bones):
    B = {n: (Vector(h), Vector(t)) for n, p, h, t in bones}
    mb = bpy.data.metaballs.new('body')
    mb.resolution = mb.render_resolution = S.get('res', 0.02)
    mb.threshold = 0.6
    L, H = S['len'], S['shoulder']
    ch, pv, sp = B['chest'], B['pelvis'], B['spine']
    ell(mb, ch[0] + Vector((0, -0.02, -0.05)), (S['torso'] * 0.88, S['torso'] * 1.25, S['torso'] * 1.3))   # deep chest
    ell(mb, (ch[0] + pv[0]) / 2 + Vector((0, 0, -0.03)), (S['belly'] * 0.9, L * 0.26, S['belly'] * 0.95))
    ell(mb, pv[0] + Vector((0, -0.04, -0.01)), (S['hips'] * 0.95, S['hips'] * 1.2, S['hips'] * 1.0))
    if S['hump']:
        ell(mb, sp[1] + Vector((0, 0.04, 0.03)), (S['torso'] * 0.7, S['torso'] * 0.8, S['torso'] * 0.6))
    seg(mb, B['neck'][0], B['neck'][1], S['neckr'] * 1.15, S['neckr'] * 0.95)
    hd = B['head']
    d = (hd[1] - hd[0]).normalized()
    ell(mb, hd[0] + d * S['head'] * 0.25, (S['head'] * 0.9, S['head'] * 1.05, S['head'] * 0.85))
    # muzzle
    seg(mb, hd[0] + d * S['head'] * 0.7, hd[1] + Vector((0, 0, -0.01)), S['snout'] * 0.55, S['snout'] * 0.32, stiff=2.5)
    for sx in (-1, 1):   # ears
        base = hd[0] + Vector((sx * S['head'] * 0.55, d.y * S['head'] * 0.1, S['head'] * 0.75))
        seg(mb, base, base + Vector((sx * 0.01, 0.01, S['ear'])), S['ear'] * 0.45, S['ear'] * 0.12, n=4, stiff=3.0)
    r0, r1, r2 = S['legr']
    for side in ('l', 'r'):
        for leg in ('f', 'h'):
            up, lo, paw = B[f'{leg}_up_{side}'], B[f'{leg}_lo_{side}'], B[f'{leg}_paw_{side}']
            seg(mb, up[0], up[1], r0 * (1.35 if leg == 'h' else 1.15), r0 * 0.8)
            seg(mb, lo[0], lo[1], r1, r1 * 0.85)
            seg(mb, paw[0], paw[1] + Vector((0, 0, 0.02)), r1 * 0.85, r2)
            ell(mb, paw[1] + Vector((0, (paw[1] - paw[0]).y * 0.25, 0.025)), (r2 * 1.15, r2 * 1.55, r2 * 0.8))
    t1, t2, t3 = B['tail1'], B['tail2'], B['tail3']
    seg(mb, t1[0], t1[1], S['tailr'][0], S['tailr'][1])
    seg(mb, t2[0], t2[1], S['tailr'][1], S['tailr'][1] * 0.9)
    seg(mb, t3[0], t3[1], S['tailr'][1] * 0.85, S['tailr'][2])
    ob = bpy.data.objects.new('body_mb', mb)
    bpy.context.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return me

def lower_jaw(S, bones):
    B = {n: (Vector(h), Vector(t)) for n, p, h, t in bones}
    mb = bpy.data.metaballs.new('jaw')
    mb.resolution = 0.012
    mb.render_resolution = 0.012
    mb.threshold = 0.6
    j = B['jaw']
    seg(mb, j[0] + (j[1] - j[0]) * 0.2, j[1], S['snout'] * 0.34, S['snout'] * 0.22, stiff=2.5)
    ob = bpy.data.objects.new('jaw_mb', mb)
    bpy.context.collection.objects.link(ob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    bpy.data.objects.remove(ob)
    return me

# ------------------------------------------------------------------ fur
def fur_textures(seed):
    # 256 px tiles; strands run along v (head to tail), with clumps and fine hairs
    clump = fbm(16, 16, 3, seed)
    tuft = fbm(48, 24, 2, seed + 1)
    fine = fbm(128, 96, 1, seed + 2)
    h = clump * 0.4 + tuft * 0.35 + fine * 0.25
    alb = np.clip(0.86 + (h - 0.5) * 0.32, 0, 1)
    c = np.stack([alb, alb * 0.985, alb * 0.96], -1).astype(np.float32)
    return c, h.astype(np.float32)
def fur_material(name, seed):
    c, h = fur_textures(seed)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = 0.92
    p.inputs['Metallic'].default_value = 0.0
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img(name + '_c', c)
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    nt.links.new(vc.outputs['Color'], mul.inputs[6])
    nt.links.new(t.outputs['Color'], mul.inputs[7])
    nt.links.new(mul.outputs[2], p.inputs['Base Color'])
    tn = nt.nodes.new('ShaderNodeTexImage')
    tn.image = img(name + '_n', normal_from(h, 3.0), True)
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    return m
def img(name, arr, non_color=False):
    im = bpy.data.images.new(name, arr.shape[1], arr.shape[0], alpha=False)
    if non_color:
        im.colorspace_settings.name = 'Non-Color'
    px = np.ones((arr.shape[0], arr.shape[1], 4), dtype=np.float32)
    px[..., :3] = arr
    im.pixels.foreach_set(px.ravel())
    im.file_format = 'PNG'
    im.pack()
    return im
def flat_material(name, color, rough, metal=0.0, emit=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if emit:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emit
    return m

def colour_and_uv(me, S, bones, jaw=False):
    """Vertex colours for markings, and UVs that run the fur along the body (u around, v along)."""
    B = {n: (Vector(h), Vector(t)) for n, p, h, t in bones}
    C = S['colors']
    H = S['shoulder']
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    uv = me.uv_layers.new(name='UVMap')
    head_tip = B['head'][1]
    nose = head_tip + Vector((0, -0.01, 0.0))
    tail_end = B['tail3'][1]
    def mix(a, b, t):
        t = max(0.0, min(1.0, t))
        return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))
    for v in me.vertices:
        p = v.co
        n = v.normal
        up = n.z                                                 # +1 on the back, -1 underneath
        c = mix(C['side'], C['back'], (up - 0.15) * 1.6)
        c = mix(c, C['belly'], (-up - 0.1) * 1.4 if p.z > H * 0.45 else 0)
        if p.z < H * 0.5:
            c = mix(c, C['leg'], (H * 0.5 - p.z) / (H * 0.25))
        if p.z < 0.06:
            c = mix(c, C['paw'], (0.06 - p.z) / 0.04)
        dn = (p - nose).length
        if p.y < B['head'][0].y - S['head'] * 0.6:
            c = mix(c, C['muzzle'], 0.85 - up * 0.4)
        if dn < S['snout'] * 0.32:
            c = C['nose']
        if p.z > B['head'][0].z + S['head'] * 0.7:
            c = mix(c, C['ear'], (p.z - B['head'][0].z - S['head'] * 0.7) / (S['ear'] * 0.6))
        if p.y > B['tail2'][1].y:
            c = mix(c, C['tailtip'], (p.y - B['tail2'][1].y) / max(0.05, (tail_end.y - B['tail2'][1].y)))
        # mouth lining only on the top of the lower jaw
        if jaw:
            c = mix(C['muzzle'], (0.32, 0.07, 0.06), max(0.0, up - 0.45) * 2.5)
        # colour attributes are linear; the palette above is in screen (sRGB) values
        col.data[v.index].color = (*(x ** 2.2 for x in c), 1.0)
    for poly in me.polygons:
        for li in poly.loop_indices:
            p = me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv = ((p.z + abs(p.x) * 0.8) * 4.0, p.y * 4.0 + p.x * 0.5)

# ------------------------------------------------------------------ skin weights
def skin(ob, arm, bones, only=None, limb_top=-1.0):
    """Weights from distance to each bone segment (falloff ^5, top three bones), leg bones only on their side."""
    me = ob.data
    segs = [(n, Vector(h), Vector(t)) for n, p, h, t in bones if n != 'root']
    groups = {n: ob.vertex_groups.new(name=n) for n, _, _ in segs}
    for v in me.vertices:
        p = v.co
        if only:
            groups[only].add([v.index], 1.0, 'REPLACE')
            continue
        cand = []
        for n, a, b in segs:
            if n == 'jaw': continue
            if n[-2:] == '_l' and p.x < -0.01: continue
            if n[-2:] == '_r' and p.x > 0.01: continue
            # body fur above the shoulder / hip stays on the spine
            if n[1:4] == '_up' and p.z > a.z - limb_top: continue
            ab = b - a
            t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
            d = (p - (a + ab * t)).length
            cand.append((d, n))
        cand.sort()
        cand = cand[:3]
        ws = [(1.0 / max(1e-4, d) ** 5, n) for d, n in cand]
        tot = sum(w for w, _ in ws)
        for w, n in ws:
            groups[n].add([v.index], w / tot, 'REPLACE')
    mod = ob.modifiers.new('arm', 'ARMATURE')
    mod.object = arm
    ob.parent = arm

# ------------------------------------------------------------------ animation
def pose(arm, frame, rots, loc=None, root_rot=None):
    pb = arm.pose.bones
    for n, r in rots.items():
        b = pb[n]
        b.rotation_mode = 'XYZ'
        b.rotation_euler = r
        b.keyframe_insert('rotation_euler', frame=frame)
    # clips describe root motion in world terms (loc: x, y forward = -Y, z up; rot: pitch about X, roll about the body
    # axis).
    # The root bone points up, so its local axes are X = X, Y = up, Z = -Y (forward): convert.
    if loc is not None:
        pb['root'].location = (loc[0], loc[2], -loc[1])
        pb['root'].keyframe_insert('location', frame=frame)
    if root_rot is not None:
        pb['root'].rotation_mode = 'XYZ'
        pb['root'].rotation_euler = (root_rot[0], 0.0, -root_rot[1])
        pb['root'].keyframe_insert('rotation_euler', frame=frame)
BONES_ROT = None
def rest(names):
    return {n: (0.0, 0.0, 0.0) for n in names}
def clip(arm, name, frames, fn, names, cyclic=True):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    arm.animation_data_create()
    arm.animation_data.action = act
    for f in range(frames + 1):
        t = f / frames
        r = rest(names)
        loc = [0.0, 0.0, 0.0]
        rr = [0.0, 0.0, 0.0]
        fn(t, r, loc, rr)
        pose(arm, f + 1, {k: tuple(v) for k, v in r.items()}, tuple(loc), tuple(rr))
    for fc in getattr(act, 'fcurves', []):
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'
    return act

def make_clips(arm, S, kind):
    names = [n for n, *_ in skeleton(S) if n != 'root']
    s = math.sin
    c = math.cos
    def legs(r, t, amp, lift, phases, bend=0.9):
        for leg, side, ph in phases:
            # fwd > 0: leg swinging forward (lifted)
            a = TAU * (t + ph)
            sw = s(a)
            fwd = c(a)
            up, lo, paw = f'{leg}_up_{side}', f'{leg}_lo_{side}', f'{leg}_paw_{side}'
            r[up] = [sw * amp, 0, 0]
            k = max(0.0, fwd) * lift
            r[lo] = [(-k * bend) if leg == 'f' else (k * bend), 0, 0]
            r[paw] = [(k * 0.9) if leg == 'f' else (-k * 0.6), 0, 0]
    def idle(t, r, loc, rr):
        b = s(TAU * t)
        b2 = s(TAU * t * 2)
        r['spine'] = [b * 0.015, 0, 0]
        r['chest'] = [b * 0.02, 0, 0]
        r['neck'] = [0.05 + b * 0.04, s(TAU * t) * 0.18, 0]
        r['head'] = [-0.04 + b2 * 0.02, s(TAU * t + 1) * 0.2, 0]
        r['tail1'] = [0.1, s(TAU * t) * 0.15, 0]
        r['tail2'] = [0.05, s(TAU * t - 0.6) * 0.18, 0]
        r['tail3'] = [0.03, s(TAU * t - 1.2) * 0.22, 0]
        loc[2] = b * 0.004
    def walk(t, r, loc, rr):
        legs(r, t, 0.36, 0.9, [('h', 'l', 0.0), ('f', 'l', 0.25), ('h', 'r', 0.5), ('f', 'r', 0.75)])
        a = TAU * t * 2
        r['spine'] = [0, s(TAU * t) * 0.05, 0]
        r['chest'] = [0, -s(TAU * t) * 0.05, 0]
        r['pelvis'] = [0, 0, s(TAU * t) * 0.04]
        r['neck'] = [0.08 + s(a) * 0.04, 0, 0]
        r['head'] = [-0.05 - s(a) * 0.04, 0, 0]
        r['tail1'] = [0.15, s(TAU * t) * 0.12, 0]
        r['tail2'] = [0.05, s(TAU * t - 0.6) * 0.15, 0]
        loc[2] = (abs(s(a)) - 0.5) * 0.02
    def run(t, r, loc, rr):   # bounding gallop: front pair, then hind pair
        legs(
            r, t, 0.75 * S.get('stride', 1.0), 1.3 * S.get('stride', 1.0),
            [('f', 'l', 0.0), ('f', 'r', 0.08), ('h', 'l', 0.5), ('h', 'r', 0.58)], bend=1.0
        )
        a = TAU * t
        r['spine'] = [s(a) * 0.12, 0, 0]
        r['chest'] = [s(a + 0.5) * 0.1, 0, 0]
        r['pelvis'] = [-s(a) * 0.1, 0, 0]
        r['neck'] = [0.2 + s(a) * 0.12, 0, 0]
        r['head'] = [-0.18 - s(a) * 0.1, 0, 0]
        r['tail1'] = [0.35 + s(a) * 0.15, 0, 0]
        r['tail2'] = [0.1 + s(a - 0.6) * 0.15, 0, 0]
        r['tail3'] = [s(a - 1.2) * 0.15, 0, 0]
        loc[2] = s(a) * 0.05 * S['shoulder']
    def attack(t, r, loc, rr):
        if kind == 'wolf':   # crouch, lunge and bite, recover
            crouch = math.sin(min(1, t / 0.35) * PI / 2) if t < 0.35 else max(0.0, 1 - (t - 0.35) / 0.12)
            lunge = math.sin(max(0.0, min(1.0, (t - 0.35) / 0.25)) * PI)
            for side in ('l', 'r'):
                r[f'h_up_{side}'] = [-0.35 * crouch + 0.4 * lunge, 0, 0]
                r[f'h_lo_{side}'] = [0.7 * crouch, 0, 0]
                r[f'f_up_{side}'] = [0.3 * crouch - 0.6 * lunge, 0, 0]
                r[f'f_lo_{side}'] = [-0.5 * crouch - 0.4 * lunge, 0, 0]
            r['spine'] = [-0.12 * crouch + 0.1 * lunge, 0, 0]
            r['neck'] = [-0.25 * crouch + 0.35 * lunge, 0, 0]
            r['head'] = [0.2 * crouch - 0.3 * lunge, 0, 0]
            r['jaw'] = [0.55 * lunge + 0.2 * crouch, 0, 0]
            r['tail1'] = [-0.2 * crouch + 0.3 * lunge, 0, 0]
            loc[1] = -0.32 * lunge * S['len']
            loc[2] = -0.08 * crouch * S['shoulder'] + 0.06 * lunge
        else:                # bear: rise on the hind legs and swipe with a front paw
            rise = math.sin(min(1.0, t / 0.4) * PI / 2) if t < 0.55 else max(0.0, 1 - (t - 0.55) / 0.3)
            sw = math.sin(max(0.0, min(1.0, (t - 0.35) / 0.25)) * PI)
            # thick-bodied models: smaller limb swings so the fur doesn't tear
            q = S.get('stride', 1.0)
            rr[0] = -0.38 * rise * (0.6 + 0.4 * q)
            r['f_up_l'] = [(-1.1 * rise - 0.6 * sw) * q, 0, -0.5 * sw * q]
            r['f_lo_l'] = [(-0.6 * rise + 0.5 * sw) * q, 0, 0]
            r['f_up_r'] = [-0.9 * rise * q, 0, 0.2 * rise * q]
            r['f_lo_r'] = [-0.8 * rise * q, 0, 0]
            for side in ('l', 'r'):
                r[f'h_up_{side}'] = [0.38 * rise, 0, 0]
                r[f'h_lo_{side}'] = [0.25 * rise, 0, 0]
            r['neck'] = [0.3 * rise - 0.2 * sw, 0, 0]
            r['head'] = [-0.2 * rise + 0.25 * sw, 0, 0]
            r['jaw'] = [0.5 * sw, 0, 0]
            loc[2] = 0.05 * rise
    def roar(t, r, loc, rr):   # bear rears up fully and roars
        rise = math.sin(min(1.0, t / 0.3) * PI / 2) if t < 0.75 else max(0.0, 1 - (t - 0.75) / 0.25)
        shake = s(TAU * t * 9) * 0.04 * (1 if 0.3 < t < 0.75 else 0)
        q = S.get('stride', 1.0)
        rr[0] = -0.95 * rise * (0.55 + 0.45 * q)
        for side, sgn in (('l', 1), ('r', -1)):
            r[f'f_up_{side}'] = [-1.4 * rise * q, 0, sgn * 0.35 * rise * q]
            r[f'f_lo_{side}'] = [-0.9 * rise * q, 0, 0]
            r[f'f_paw_{side}'] = [0.6 * rise * q, 0, 0]
            r[f'h_up_{side}'] = [0.9 * rise, 0, 0]
            r[f'h_lo_{side}'] = [0.3 * rise, 0, 0]
            r[f'h_paw_{side}'] = [-0.5 * rise, 0, 0]
        r['neck'] = [0.5 * rise + shake, 0, 0]
        r['head'] = [-0.55 * rise + shake, 0, 0]
        r['jaw'] = [0.7 * rise, 0, 0]
        loc[2] = 0.02 * rise
    def hit(t, r, loc, rr):
        k = math.sin(min(1.0, t) * PI) * (1 - t * 0.3)
        r['neck'] = [-0.35 * k, 0.2 * k, 0]
        r['head'] = [0.15 * k, 0, 0]
        r['spine'] = [0.08 * k, 0.1 * k, 0]
        r['jaw'] = [0.25 * k, 0, 0]
        for side in ('l', 'r'):
            r[f'f_up_{side}'] = [0.2 * k, 0, 0]
        loc[1] = 0.06 * k
    def death(t, r, loc, rr):
        buck = min(1.0, t / 0.35)
        fall = max(0.0, min(1.0, (t - 0.25) / 0.45))
        fall = fall * fall * (3 - 2 * fall)
        for side in ('l', 'r'):
            r[f'f_up_{side}'] = [0.4 * buck - 0.5 * fall, 0, 0]
            r[f'f_lo_{side}'] = [-0.9 * buck + 0.4 * fall, 0, 0]
            r[f'h_up_{side}'] = [-0.3 * buck + 0.4 * fall, 0, 0]
            r[f'h_lo_{side}'] = [0.8 * buck - 0.3 * fall, 0, 0]
        r['neck'] = [0.3 * buck - 0.5 * fall, 0, 0]
        r['head'] = [0.2 * fall, 0, 0]
        r['jaw'] = [0.3 * fall, 0, 0]
        r['tail1'] = [-0.3 * fall, 0, 0]
        r['spine'] = [0.1 * buck, 0, 0]
        rr[1] = (PI / 2 - 0.1) * fall                  # roll onto the side
        loc[2] = -0.3 * buck * S['shoulder'] * (1 - fall) + S['width'] * 1.2 * fall - S['shoulder'] * 0.55 * fall
    defs = [('idle', 60, idle), ('walk', 32 if kind == 'wolf' else 40, walk), ('run', 18 if kind == 'wolf' else 22, run),
            ('attack', 22 if kind == 'wolf' else 30, attack), ('hit', 12, hit), ('death', 36, death)]
    if kind == 'bear':
        defs.append(('roar', 54, roar))
    acts = [clip(arm, n, f, fn, names) for n, f, fn in defs]
    return acts

# ------------------------------------------------------------------ build one species
# ------------------------------------------------------------------ Meshy bodies
def import_body(path):
    """Import a Meshy GLB as one mesh, transforms applied, feet on the ground, facing -Y (head at the low-Y end)."""
    bpy.ops.import_scene.gltf(filepath=path)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in bpy.context.scene.objects:
        o.select_set(o in meshes)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.parent = None
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in [o for o in bpy.context.scene.objects if o.type == 'EMPTY']:
        bpy.data.objects.remove(o)
    v = np.array([vv.co[:] for vv in ob.data.vertices])
    # Meshy models face glTF +Z, i.e. Blender -Y, the same way as the skeleton: no turning needed.
    # (Guessing the head end from the silhouette fails: a bushy hanging tail is taller than a narrow snout.)
    if os.environ.get('CREATURE_FLIP') == '1':
        ob.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        v[:, 0] *= -1
        v[:, 1] *= -1
    shift = Vector((-(v[:, 0].max() + v[:, 0].min()) / 2, 0, -v[:, 2].min()))
    ob.data.transform(Matrix.Translation(shift))
    v += np.array(shift[:])
    return ob, v
def fit_skeleton(S, bones, v):
    """Stretch the species skeleton onto a body: nose-to-tail along Y, height in Z, and each leg onto its foot."""
    B = {n: (Vector(h), Vector(t)) for n, p, h, t in bones}
    nose, tail = B['head'][1].y - S['snout'] * 0.6, B['tail3'][1].y
    a = (v[:, 1].max() - v[:, 1].min()) / (tail - nose)
    b = v[:, 1].min() - a * nose
    kz = v[:, 2].max() / S['height']
    T = lambda p: Vector((p[0], a * p[1] + b, p[2] * kz))
    out = [(n, par, T(h), T(t)) for n, par, h, t in bones]
    # feet: k-means on the lowest vertices, seeded from where the skeleton expects them
    low = v[v[:, 2] < v[:, 2].max() * 0.16][:, :2]
    seeds = {}
    for n, par, h, t in out:
        if 'paw' in n:
            seeds[n] = np.array([t.x, t.y])
    keys = list(seeds)
    C = np.array([seeds[k] for k in keys])
    for _ in range(12):
        lab = np.argmin(((low[:, None, :] - C[None]) ** 2).sum(-1), 1)
        C = np.array([low[lab == i].mean(0) if (lab == i).any() else C[i] for i in range(len(C))])
    foot = {k: C[i] for i, k in enumerate(keys)}
    hind_y = max(foot['h_paw_l'][1], foot['h_paw_r'][1])
    tip_y = v[:, 1].max()
    tail_pts = []
    # only animals with a real tail (a bear's stub would grab the rump)
    if S['tail'] >= 0.3 and tip_y - hind_y > 0.05:
        for f0 in (0.15, 0.5, 0.82, 0.98):     # tail root, two middles, tip
            y = hind_y + (tip_y - hind_y) * f0
            band = v[np.abs(v[:, 1] - y) < (tip_y - hind_y) * 0.06]
            if len(band):
                tail_pts.append(Vector((0.0, y, float(np.median(band[:, 2])))))
    res = []
    for n, par, h, t in out:
        h, t = h.copy(), t.copy()
        for leg in ('f', 'h'):
            for side in ('l', 'r'):
                if n.endswith(f'_{side}') and n.startswith(leg + '_'):
                    fx, fy = foot[f'{leg}_paw_{side}']
                    dy = fy - [o for o in out if o[0] == f'{leg}_paw_{side}'][0][3].y
                    w_h = 0.4 if n.startswith(f'{leg}_up') else 1.0           # the top of the leg stays nearer the body
                    h.x = fx
                    h.y += dy * w_h
                    t.x = fx
                    t.y += dy
        if len(tail_pts) == 4 and n in ('tail1', 'tail2', 'tail3'):
            i = int(n[-1]) - 1
            h, t = tail_pts[i].copy(), tail_pts[i + 1].copy()
            if (t - h).length < 1e-3:
                t = h + Vector((0, 0.02, 0))
        res.append((n, par, tuple(h), tuple(t)))
    return res

def build(kind):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    S = SPECIES[kind]
    bones = skeleton(S)
    meshy = kind in BODIES
    if meshy:
        body_ob, verts = import_body(BODIES[kind])
        bones = fit_skeleton(S, bones, verts)
        # Meshy units -> this body's size, for clip offsets and the preview camera
        g = float(verts[:, 2].max()) / S['height']
        S = dict(
            S, len=S['len'] * g, shoulder=S['shoulder'] * g, width=S['width'] * g, head=S['head'] * g,
            real_height=S['height']
        )
    # armature
    ad = bpy.data.armatures.new(kind + '_rig')
    arm = bpy.data.objects.new(kind, ad)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for n, p, h, t in bones:
        b = ad.edit_bones.new(n)
        b.head = h
        b.tail = t
        b.roll = 0.0
        if p:
            b.parent = eb[p]
            b.use_connect = False
        eb[n] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    if meshy:   # Meshy body: keep its own textures, weight it to the fitted skeleton (mouth stays closed)
        body_ob.name = kind + '_body'
        for m in body_ob.data.materials:
            if m and m.node_tree and 'Principled BSDF' in m.node_tree.nodes:
                m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.85
        for im in bpy.data.images:   # 2K Meshy textures -> 1K: same look from the game camera, a third of the download
            if im.size[0] > 1024:
                im.scale(1024, 1024 * im.size[1] // im.size[0])
        skin(body_ob, arm, bones, limb_top=S.get('limbtop', 0.12) * float(verts[:, 2].max()))
        S['gait'] = animate(arm, S, kind, unit=g)
        return export(kind, arm, S)
    # meshes
    seed = 7 if kind == 'wolf' else 21
    fur = fur_material(kind + '_fur', seed)
    me = build_body(S, bones)
    colour_and_uv(me, S, bones)
    body = bpy.data.objects.new(kind + '_body', me)
    bpy.context.collection.objects.link(body)
    me.materials.append(fur)
    jm = lower_jaw(S, bones)
    colour_and_uv(jm, S, bones, jaw=True)
    jaw = bpy.data.objects.new(kind + '_jaw', jm)
    bpy.context.collection.objects.link(jaw)
    jm.materials.append(fur)
    for m in (me, jm):
        m.shade_smooth()
    skin(body, arm, bones)
    skin(jaw, arm, bones, only='jaw')
    # eyes: glossy dark beads on the head bone
    hd0, hd1 = Vector(bones[5][2]), Vector(bones[5][3])
    d = (hd1 - hd0).normalized()
    eyemat = flat_material('eye', (0.03, 0.02, 0.01) if kind == 'bear' else (0.25, 0.16, 0.02), 0.15, emit=0.0)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=10, ring_count=6, radius=S['head'] * 0.13,
            location=hd0 + d * S['head'] * 0.55 + Vector((sx * S['head'] * 0.48, 0, S['head'] * 0.32))
        )
        e = bpy.context.object
        e.name = f'eye_{sx}'
        e.data.materials.append(eyemat)
        e.vertex_groups.new(name='head').add([v.index for v in e.data.vertices], 1.0, 'REPLACE')
        mod = e.modifiers.new('arm', 'ARMATURE')
        mod.object = arm
        e.parent = arm
    # clips (IK gaits and actions, baked; see blender_creature_anim.py)
    S = dict(S)
    S['gait'] = animate(arm, S, kind, unit=1.0)
    return export(kind, arm, S)

def export(kind, arm, S):
    path = os.path.join(OUT, kind + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_animations=True,
                              export_animation_mode='ACTIONS', export_skins=True, export_image_format='JPEG', export_jpeg_quality=85,
                              export_def_bones=False, export_optimize_animation_size=True)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print('CREATURE', kind, tris, 'tris', round(os.path.getsize(path) / 1024), 'kb', [a.name for a in bpy.data.actions])
    preview(kind, arm, S)
    return {'file': f'/models/{kind}.glb', 'height': S.get('real_height', S['height']), 'yaw': 0, 'clips': [a.name for a in bpy.data.actions],
            'gait': {k: round(v, 2) for k, v in S.get('gait', {}).items()}}

def preview(kind, arm, S):
    """Contact sheet: rest pose from the side and a few clip frames, for checking the look."""
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = 360
    s.render.resolution_y = 260
    s.render.film_transparent = False
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.3, 0.3, 0.32, 1)
    s.world = w
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = S['len'] * 1.9
    L = bpy.data.lights.new('sun', 'SUN')
    L.energy = 2.2
    lo = bpy.data.objects.new('sun', L)
    lo.rotation_euler = (0.9, 0.2, 0.6)
    s.collection.objects.link(lo)
    base = S.get('base', kind)
    shots = [
        ('idle', 1, 'side'), ('idle', 1, 'three'), ('walk', 7, 'side'), ('run', 4, 'side'),
        ('attack', 14 if base == 'wolf' else 18, 'side'), ('death', 36, 'three')
    ]
    if base == 'bear':
        shots[-1] = ('roar', 26, 'three')
    for i, (act, fr, view) in enumerate(shots):
        arm.animation_data.action = bpy.data.actions[act]
        s.frame_set(fr)
        if view == 'side':
            cam.location = (S['len'] * 2.5, 0, S['shoulder'] * 0.65)
            cam.rotation_euler = (PI / 2, 0, PI / 2)
        else:
            cam.location = (S['len'] * 1.8, -S['len'] * 1.8, S['shoulder'] * 1.6)
            cam.rotation_euler = (1.15, 0, PI / 4)
        s.render.filepath = os.path.join(PREV, f'{kind}_{i}_{act}.png')
        bpy.ops.render.render(write_still=True)

PREV = os.environ.get('CREATURE_PREVIEW', os.path.join(os.path.dirname(OUT), '..', 'assets', 'previews'))
os.makedirs(PREV, exist_ok=True)
idx_path = os.path.join(OUT, 'index.json')
index = json.load(open(idx_path)) if os.path.exists(idx_path) else {'characters': {}, 'props': {}}
for kind in SPECIES:
    # no Meshy model yet: the game recolours the base animal
    if 'base' in SPECIES[kind] and kind not in BODIES: continue
    if os.environ.get('FIT_DEBUG'):
        if kind in BODIES:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            ob, v = import_body(BODIES[kind])
            S = SPECIES[kind]
            print('DBG bbox', kind, np.round(v.min(0), 3), np.round(v.max(0), 3))
            for n, p, h, t in fit_skeleton(S, skeleton(S), v):
                print('DBG', n, np.round(h, 3), np.round(t, 3))
        continue
    if ONLY and kind not in ONLY: continue
    index.setdefault('characters', {})[kind] = build(kind)
json.dump(index, open(idx_path, 'w'), indent=2)
print('DONE')
