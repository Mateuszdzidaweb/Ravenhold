# Natural four-legged animation for the wolf and bear (used by tools/blender_creature.py).
#
# Feet are driven by IK targets: during stance a foot stays planted (it slides back under the body
# at exactly the body's speed, so in game the paw is still on the ground), during swing it lifts and
# reaches forward with the paw curled. The legs bend themselves to follow. On top of that:
# hip bob and sway, a spine that flexes and extends in the gallop, a head held steady, a tail that
# lags behind, and keyframed actions (lunge bite, rear-and-swipe, roar, flinch, collapse and roll).
# Everything is then baked to plain bone rotations, the IK helpers are removed, and each cycle
# reports its natural ground speed so the game plays it at the matching rate (no foot sliding).
import bpy, math, os
from mathutils import Vector, Matrix

PI, TAU, FPS = math.pi, math.tau, 30
LEGS = [('f', 'l'), ('f', 'r'), ('h', 'l'), ('h', 'r')]
def sm(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)
# 0 before a, 1 after b
def win(t, a, b):
    return sm((t - a) / max(1e-6, b - a))

class Rig:
    def __init__(self, arm, S, unit):
        self.arm, self.S, self.u = arm, S, unit
        self.H = S['shoulder']
        self.L = S['len']
        self.drop = 0.0
        db = arm.data.bones
        self.A0 = {k: db[f'{k[0]}_lo_{k[1]}'].tail_local.copy() for k in LEGS}      # wrist / hock
        self.T0 = {k: db[f'{k[0]}_paw_{k[1]}'].tail_local.copy() for k in LEGS}     # toes
    def key(self, name, f, loc=None, rot=None):
        pb = self.arm.pose.bones[name]
        if loc is not None:
            pb.location = pb.bone.matrix_local.to_3x3().inverted() @ Vector(loc)
            pb.keyframe_insert('location', frame=f)
        if rot is not None:
            pb.rotation_mode = 'XYZ'
            pb.rotation_euler = rot
            pb.keyframe_insert('rotation_euler', frame=f)
    def foot(self, k, f, d=(0, 0, 0), curl=0.0):
        """Place a foot: d = offset from rest (armature space; -Y is forward), curl = paw flexed back (0..1)."""
        d = Vector(d)
        off = self.T0[k] - self.A0[k]
        ang = curl * (1.25 if k[0] == 'f' else 0.75)
        toe = Matrix.Rotation(ang, 3, 'X') @ off
        self.key(f'ik_{k[0]}_{k[1]}', f, loc=d)
        self.key(f'toe_{k[0]}_{k[1]}', f, loc=d + (toe - off))
    def plant(self, k, f, dy):
        """Stance: the toes stay on the ground at rest + dy; the wrist/hock rolls up around them when the leg
        would otherwise have to stretch (heel lift at the end of the stride, like a real dog or bear)."""
        db = self.arm.data.bones
        up, lo = db[f'{k[0]}_up_{k[1]}'], db[f'{k[0]}_lo_{k[1]}']
        hip = up.head_local - Vector((0, 0, self.drop))
        c = (up.length + lo.length) * 0.93
        toe = self.T0[k] + Vector((0, dy, 0))
        back = self.A0[k] - self.T0[k]
        best = None
        for i in range(0, 121):
            for a in ((i * 0.0125,) if i == 0 else (i * 0.0125, -i * 0.0125)):
                w = toe + Matrix.Rotation(a, 3, 'X') @ back
                err = max(0.0, (w - hip).length - c)
                if best is None or err < best[0] - 1e-6:
                    best = (err, w)
            if best[0] == 0.0: break
        w = best[1]
        if os.environ.get('PLANT_DEBUG') and best[0] > 0:
            print(
                'PLANT', k, f, 'short by %.0f%%' % (best[0] / c * 100),
                'toe-hip %.3f chain %.3f paw %.3f' % ((toe - hip).length, c, back.length)
            )
        self.key(f'ik_{k[0]}_{k[1]}', f, loc=w - self.A0[k])
        self.key(f'toe_{k[0]}_{k[1]}', f, loc=toe - self.T0[k])
    def body(self, f, pelvis_z=0.0, pelvis=(0, 0, 0), spine=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), tail=((0, 0, 0),) * 3,
             root_loc=(0, 0, 0), root_pitch=0.0, root_roll=0.0):
        k = self.key
        k('root', f, loc=root_loc, rot=(root_pitch, 0.0, -root_roll))
        k('pelvis', f, loc=(0, 0, pelvis_z - self.drop), rot=pelvis)
        k('spine', f, rot=spine)
        k('chest', f, rot=chest)
        k('neck', f, rot=neck)
        k('head', f, rot=head)
        k('jaw', f, rot=(0, 0, 0))
        for i, r in enumerate(tail):
            k(f'tail{i + 1}', f, rot=r)

def setup_ik(arm):
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm.data.edit_bones
    for leg, side in LEGS:
        lo, paw = eb[f'{leg}_lo_{side}'], eb[f'{leg}_paw_{side}']
        h = lo.length * 0.3
        for name, at in ((f'ik_{leg}_{side}', lo.tail.copy()), (f'toe_{leg}_{side}', paw.tail.copy())):
            b = eb.new(name)
            b.head = at
            b.tail = at + Vector((0, 0, h))
            b.parent = eb['root']
            b.use_deform = False
    bpy.ops.object.mode_set(mode='POSE')
    for leg, side in LEGS:
        c = arm.pose.bones[f'{leg}_lo_{side}'].constraints.new('IK')
        c.target = arm
        c.subtarget = f'ik_{leg}_{side}'
        c.chain_count = 2
        c.use_stretch = False
        c2 = arm.pose.bones[f'{leg}_paw_{side}'].constraints.new('IK')
        c2.target = arm
        c2.subtarget = f'toe_{leg}_{side}'
        c2.chain_count = 1
        c2.use_stretch = False
    bpy.ops.object.mode_set(mode='OBJECT')

def new_action(arm, name):
    act = bpy.data.actions.new(name + '__raw')
    arm.animation_data_create()
    arm.animation_data.action = act
    return act

# ------------------------------------------------------------------ gaits
def gait(R, name, frames, speed, duty, phases, lift, body_fn, crouch=0.03):
    """speed in m/s (game scale); one clip = one full stride of every leg."""
    new_action(R.arm, name)
    # how far a planted foot travels back under the body (model units)
    L = speed * frames / FPS * duty * R.u
    R.drop = crouch * R.H                                   # a slight crouch; heel roll in plant() does the rest
    print('GAIT', name, 'stride', round(L / R.u, 2), 'm')
    for f in range(frames + 1):
        t = f / frames
        for k, ph in phases.items():
            p = (t + ph) % 1.0
            if p < duty:
                R.plant(k, f + 1, -L / 2 + L * p / duty)
            else:
                s = (p - duty) / (1 - duty)
                R.foot(
                    k, f + 1, (0, L / 2 - L * sm(s), lift * R.H * math.sin(PI * s)), math.sin(PI * min(1.0, s * 1.15))
                )
        body_fn(R, f + 1, t)
    if os.environ.get('PLANT_DEBUG'):
        sc = bpy.context.scene
        pbs = R.arm.pose.bones
        for f in range(1, frames + 2):
            sc.frame_set(f)
            row = []
            for leg, side in LEGS:
                ik, toe = pbs[f'ik_{leg}_{side}'], pbs[f'toe_{leg}_{side}']
                row.append('%s%s wr %.0f toe %.0f' % (leg, side, (pbs[f'{leg}_lo_{side}'].tail - ik.head).length * 1000, (pbs[f'{leg}_paw_{side}'].tail - toe.head).length * 1000))
            print('MISS', name, f, ' | '.join(row))
    R.drop = 0.0
    return speed

def walk_body(R, f, t, roll=0.045, bob=0.012):
    w = TAU * t
    R.body(f, pelvis_z=bob * R.H * math.cos(2 * w), pelvis=(0, roll * math.sin(w), 0.035 * math.sin(w)),
           spine=(0, 0, -0.03 * math.sin(w)), chest=(0, -roll * 0.7 * math.sin(w), -0.05 * math.sin(w)),
           neck=(0.04 * math.cos(2 * w + 0.6), 0, 0.04 * math.sin(w)), head=(
               -0.05 * math.cos(2 * w + 0.6), 0, -0.06 * math.sin(w)
           ),
           tail=((0.05, 0, 0.12 * math.sin(w - 0.8)), (0.03, 0, 0.15 * math.sin(w - 1.4)), (0.02, 0, 0.18 * math.sin(w - 2.0))))

def gallop_body(R, f, t, flex=1.0, bob=0.04):
    w = TAU * t
    R.body(f, pelvis_z=bob * R.H * math.sin(w + 0.4), pelvis=(0.12 * flex * math.sin(w), 0.03 * math.sin(w), 0),
           spine=(-0.17 * flex * math.sin(w + 0.3), 0, 0), chest=(0.11 * flex * math.sin(w + 0.9), 0, 0),
           neck=(0.13 * flex * math.sin(w + 1.7) + 0.08, 0, 0), head=(-0.12 * flex * math.sin(w + 1.7) - 0.06, 0, 0),
           tail=((0.25 * math.sin(w - 1.0) - 0.15, 0, 0), (0.2 * math.sin(w - 1.6), 0, 0), (0.15 * math.sin(w - 2.2), 0, 0)))

# ------------------------------------------------------------------ actions
def idle(R, frames):
    new_action(R.arm, 'idle')
    for f in range(frames + 1):
        t = f / frames
        w = TAU * t
        for k in LEGS:
            R.foot(k, f + 1)
        # lowers the head to sniff, then looks up
        sniff = math.sin(PI * win(t, 0.55, 0.68)) * (1 - win(t, 0.78, 0.9))
        look = math.sin(w) * 0.32 * (1 - sniff)
        R.body(f + 1, pelvis_z=0.004 * R.H * math.sin(3 * w) - 0.01 * R.H * sniff, pelvis=(0, 0.025 * math.sin(w), 0),
               chest=(0.012 * math.sin(3 * w), 0, 0), neck=(0.06 + 0.42 * sniff, 0, look * 0.6), head=(
                   -0.04 + 0.2 * sniff, 0, look * 0.5
               ),
               tail=((0.06, 0, 0.1 * math.sin(2 * w)), (0.04, 0, 0.12 * math.sin(2 * w - 0.7)), (0.03, 0, 0.14 * math.sin(2 * w - 1.4))))

def wolf_attack(R, frames):
    new_action(R.arm, 'attack')
    L, H = R.L, R.H
    for f in range(frames + 1):
        t = f / frames
        crouch = win(t, 0.0, 0.3) * (1 - win(t, 0.3, 0.42))
        j = win(t, 0.3, 0.5)
        back = 1 - win(t, 0.55, 1.0)
        # the lunge (the server moves the wolf; this is the body's reach)
        fwd = 0.42 * L * j * back
        air = math.sin(PI * win(t, 0.3, 0.58))
        for k in LEGS:
            # hind feet push off, then follow
            if k[0] == 'h':
                R.foot(k, f + 1, (0, fwd * (1 - win(t, 0.42, 0.62)), 0))
            # front paws reach and lift
            else:
                R.foot(k, f + 1, (0, -0.18 * L * air, 0.22 * H * air), curl=air)
        R.body(f + 1, root_loc=(0, -fwd, 0.05 * H * air), pelvis_z=-0.16 * H * crouch,
               pelvis=(-0.1 * crouch, 0, 0), spine=(0.1 * crouch - 0.12 * air, 0, 0), chest=(
                   0.22 * crouch - 0.1 * air, 0, 0
               ),
               neck=(0.3 * crouch - 0.3 * air, 0, 0), head=(-0.1 * crouch + 0.12 * air, 0, 0),
               tail=((0.2 * crouch - 0.3 * air, 0, 0), (0.1 * air, 0, 0), (0.1 * air, 0, 0)))

def bear_attack(R, frames):
    new_action(R.arm, 'attack')
    L, H = R.L, R.H
    for f in range(frames + 1):
        t = f / frames
        rise = win(t, 0.0, 0.32) * (1 - win(t, 0.58, 0.85))
        sw = math.sin(PI * win(t, 0.36, 0.62))
        for k in LEGS:
            if k[0] == 'h':
                R.foot(k, f + 1)
            # the swiping paw
            elif k[1] == 'l':
                R.foot(k, f + 1, (-0.22 * H * sw, -0.3 * L * sw, 0.12 * H * rise + 0.15 * H * sw), curl=rise)
            else:
                R.foot(k, f + 1, (0, 0.04 * L * rise, -0.05 * H * rise), curl=0.6 * rise)
        R.body(f + 1, root_pitch=-0.42 * rise, pelvis_z=-0.03 * H * rise, chest=(0.06 * sw, 0, -0.18 * sw), spine=(0, 0, -0.1 * sw),
               neck=(-0.2 * rise + 0.1 * sw, 0, -0.12 * sw), head=(0.12 * rise, 0, -0.1 * sw))

def bear_roar(R, frames):
    new_action(R.arm, 'roar')
    H, L = R.H, R.L
    for f in range(frames + 1):
        t = f / frames
        up = win(t, 0.0, 0.3) * (1 - win(t, 0.75, 1.0))
        shake = math.sin(TAU * t * 9) * 0.05 * win(t, 0.32, 0.38) * (1 - win(t, 0.68, 0.74))
        for k in LEGS:
            if k[0] == 'h':
                R.foot(k, f + 1)
            # front paws hang loose
            else:
                R.foot(k, f + 1, (0, 0.12 * L * up, -0.12 * H * up), curl=0.8 * up)
        R.body(f + 1, root_pitch=-0.88 * up, pelvis_z=-0.04 * H * up, spine=(-0.1 * up, 0, 0), chest=(-0.12 * up, 0, 0),
               neck=(-0.35 * up + shake, 0, shake), head=(-0.3 * up - shake, 0, 0))

def hit(R, frames):
    new_action(R.arm, 'hit')
    L = R.L
    for f in range(frames + 1):
        t = f / frames
        k = math.sin(PI * t) * (1 - 0.3 * t)
        # feet stay put while the body is knocked back
        for leg in LEGS:
            R.foot(leg, f + 1, (0, -0.05 * L * k, 0))
        R.body(f + 1, root_loc=(0, 0.05 * L * k, 0), pelvis_z=-0.07 * R.H * k, pelvis=(0, 0.1 * k, 0.08 * k), chest=(-0.14 * k, 0.2 * k, 0.14 * k),
               neck=(-0.5 * k, 0, 0.28 * k), head=(0.2 * k, 0.18 * k, 0), tail=((0.35 * k, 0, 0), (0.15 * k, 0, 0), (0, 0, 0)))

def death(R, frames):
    new_action(R.arm, 'death')
    H, L, W = R.H, R.L, R.S['width']
    for f in range(frames + 1):
        t = f / frames
        stag = math.sin(PI * win(t, 0.0, 0.3))
        buck = win(t, 0.18, 0.5)
        fall = win(t, 0.42, 0.8)
        bounce = math.sin(PI * win(t, 0.8, 0.92)) * 0.04
        for k in LEGS:   # legs give way, then go limp and stretch out as the body rolls
            R.foot(k, f + 1, (0, (0.08 if k[0] == 'f' else -0.06) * L * buck, 0.25 * H * fall), curl=0.5 * fall)
        R.body(f + 1, root_roll=(PI / 2 - 0.12) * fall + bounce, root_loc=(0, 0, W * 0.9 * fall),
               pelvis_z=-0.38 * H * buck * (1 - 0.5 * fall), pelvis=(0, 0.12 * stag, 0),
               chest=(0.18 * buck, -0.1 * stag, 0), neck=(
                   -0.25 * stag + 0.45 * buck, 0, 0.2 * stag
               ), head=(0.15 * buck + 0.25 * fall, 0, 0),
               tail=((-0.2 * fall, 0, 0.2 * stag), (-0.1 * fall, 0, 0), (0, 0, 0)))

# ------------------------------------------------------------------ build + bake
def animate(arm, S, kind, unit):
    """Create all clips for one rig, bake them, strip the helpers. Returns the walk/run speeds (m/s at 1x)."""
    setup_ik(arm)
    R = Rig(arm, S, unit)
    bpy.ops.object.mode_set(mode='POSE')
    lsq = {('h', 'l'): 0.0, ('f', 'l'): 0.25, ('h', 'r'): 0.5, ('f', 'r'): 0.75}             # four-beat walk
    if S.get('base', kind) == 'wolf':
        v_walk = gait(R, 'walk', 20, 1.1, 0.6, lsq, 0.13, walk_body, crouch=0.06)
        # rotary gallop
        v_run = gait(
            R, 'run', 12, 4.2, 0.3, {('h', 'l'): 0.0, ('h', 'r'): 0.08, ('f', 'r'): 0.46, ('f', 'l'): 0.55}, 0.2,
            gallop_body, crouch=0.1
        )
        idle(R, 150)
        wolf_attack(R, 24)
    else:
        v_walk = gait(
            R, 'walk', 30, 1.0, 0.62, lsq, 0.1, lambda R, f, t: walk_body(R, f, t, roll=0.075, bob=0.016), crouch=0.05
        )
        v_run = gait(R, 'run', 15, 2.9, 0.38, {('h', 'l'): 0.0, ('h', 'r'): 0.06, ('f', 'l'): 0.5, ('f', 'r'): 0.58}, 0.14,
                     lambda R, f, t: gallop_body(R, f, t, flex=0.6, bob=0.035), crouch=0.09)
        idle(R, 150)
        bear_attack(R, 30)
        bear_roar(R, 60)
    hit(R, 14)
    death(R, 45)
    bake(arm)
    if os.environ.get('PLANT_DEBUG'):   # after baking (helpers gone): toe speed per frame vs. the planted speed
        sc = bpy.context.scene
        for clip, v in (('walk', v_walk), ('run', v_run)):
            arm.animation_data.action = bpy.data.actions[clip]
            r = bpy.data.actions[clip].frame_range
            want = v * unit / FPS
            for leg, side in LEGS:
                P = []
                for f in range(int(r[0]), int(r[1]) + 1):
                    sc.frame_set(f)
                    P.append(arm.pose.bones[f'{leg}_paw_{side}'].tail.copy())
                z0 = min(p.z for p in P)
                print(
                    'BAKED', clip, leg + side,
                    ' '.join('%.2f%s' % ((P[i + 1].y - P[i].y) / want, '*' if P[i].z < z0 + 0.01 * unit else '') for i in range(len(P) - 1))
                )
        arm.animation_data.action = bpy.data.actions['idle']
    return {'walk': v_walk, 'run': v_run}

def bake(arm):
    deform = [b.name for b in arm.data.bones if b.use_deform]
    raws = [a for a in bpy.data.actions if a.name.endswith('__raw')]
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for pb in arm.pose.bones:
        sel = pb.name in deform
        if hasattr(pb, 'select'):
            pb.select = sel
        else:
            pb.bone.select = sel
    for raw in raws:
        name = raw.name[:-5]
        arm.animation_data.action = raw
        r = raw.frame_range
        bpy.ops.nla.bake(frame_start=int(r[0]), frame_end=int(r[1]), step=1, only_selected=True, visual_keying=True,
                         clear_constraints=False, clear_parents=False, use_current_action=False, clean_curves=False, bake_types={'POSE'})
        baked = arm.animation_data.action
        baked.name = name
        baked.use_fake_user = True
        bpy.data.actions.remove(raw)
    # strip the IK helpers: constraints and target bones
    for pb in arm.pose.bones:
        for c in list(pb.constraints):
            pb.constraints.remove(c)
    bpy.ops.object.mode_set(mode='EDIT')
    for b in [b for b in arm.data.edit_bones if b.name.startswith(('ik_', 'toe_'))]:
        arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = bpy.data.actions['idle']
