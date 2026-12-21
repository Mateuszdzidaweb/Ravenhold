# Goblins and skeletons for the wilds (goblins round the ponds and lakes, skeletons round the graveyard;
# "can you use blender for now" while Meshy has no credits). Built in Blender on the bandit's Meshy skeleton, so they
# play its
# six clips (idle, walk, run, attack, hit, death) with no new animation work: the bandit's body is thrown away and a new
# one is
# modelled round its bones' rest positions, each part fixed to one bone (rigid weights; parts overlap at the joints, so
# no cracks show).
# One material, one 768 x 512 atlas painted here (6 cells: skin or bone, cloth, leather and wood, rusty iron, dark,
# glow), and
# a glow map for the eyes: one draw call a creature.
#
#   blender -b -P tools/blender_rebody.py -- public/models [goblin skeleton]
#
# Axes: Blender Z up, the figure faces -Y (as the bandit's; glTF +Z).
import bpy, bmesh, math, sys, os
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models')
KINDS = argv[1:] or ['goblin', 'skeleton']
BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models', 'bandit.glb')
TAU = math.tau

# ------------------------------------------------------------------ the atlas
# cells: 0 skin/bone, 1 cloth, 2 leather/wood, 3 rusty iron, 4 dark, 5 glow
C = 256
COLS, ROWS = 3, 2
def noise(n, seed):   # tileable value noise, n cells across
    g = np.random.default_rng(seed).random((n, n))
    p = np.arange(C) * n / C
    i0 = np.floor(p).astype(int)
    f = p - i0
    f = f * f * (3 - 2 * f)
    a0, a1 = i0 % n, (i0 + 1) % n
    r = g[np.ix_(a0, a0)] * (1 - f[None, :]) + g[np.ix_(a0, a1)] * f[None, :]
    s = g[np.ix_(a1, a0)] * (1 - f[None, :]) + g[np.ix_(a1, a1)] * f[None, :]
    return r * (1 - f[:, None]) + s * f[:, None]
def fbm(n, seed, oct=4):
    s, a, t = 0, 1.0, 0
    for o in range(oct):
        s = s + noise(n * 2 ** o, seed + o * 31) * a
        t += a
        a *= 0.5
    return s / t
def col(c, k):
    return np.clip(np.array(c, np.float32)[None, None, :] * k[..., None], 0, 1)
def cells(kind):
    big, fine, spot = fbm(4, 1), fbm(16, 2), fbm(8, 3)
    if kind == 'goblin':
        skin = col((0.36, 0.42, 0.2), 0.8 + (big - 0.5) * 0.5 + (fine - 0.5) * 0.25)
        skin = skin * (1 - np.clip((spot - 0.62) * 4, 0, 1) * 0.35)[..., None]   # darker blotches
        skin[..., 0] += np.clip((big - 0.6) * 0.5, 0, 0.08)   # warmer patches
    else:
        skin = col((0.74, 0.69, 0.58), 0.85 + (fine - 0.5) * 0.3)
        grime = np.clip((big - 0.45) * 2.2, 0, 1)
        skin = skin * (1 - grime * 0.45)[..., None] + np.array([0.05, 0.045, 0.03]) * grime[..., None]
        crack = np.clip((np.abs(fbm(12, 9) - 0.5) < 0.012) * 1.0, 0, 1)
        skin = skin * (1 - crack * 0.5)[..., None]
    ys = np.arange(C)[:, None] / C
    cloth = col(
        (0.24, 0.2, 0.15) if kind == 'goblin' else (0.2, 0.19, 0.17),
        0.75 + (fbm(24, 4) - 0.5) * 0.6 + np.sin(ys * TAU * 40) * 0.04
    )
    cloth = cloth * (1 - np.clip((fbm(6, 5) - 0.6) * 3, 0, 1) * 0.5)[..., None]
    leather = col((0.3, 0.19, 0.11), 0.75 + (fbm(10, 6) - 0.5) * 0.5 + np.sin(ys * TAU * 7 + fbm(8, 7) * 6) * 0.06)
    rust = fbm(6, 8)
    iron = col((0.36, 0.35, 0.34), 0.8 + (fbm(30, 10) - 0.5) * 0.3)
    iron = iron * (1 - np.clip((rust - 0.4) * 2.5, 0, 1))[..., None] + np.array([0.33, 0.16, 0.07]) * np.clip((rust - 0.4) * 2.5, 0, 1)[..., None]
    dark = col((0.025, 0.02, 0.018), np.ones((C, C)))
    glow = col((1.0, 0.78, 0.2) if kind == 'goblin' else (0.55, 0.85, 1.0), np.ones((C, C)))
    return [skin, cloth, leather, iron, dark, glow]
def atlas_images(kind):
    cs = cells(kind)
    W, H = C * COLS, C * ROWS
    px = np.ones((H, W, 4), np.float32)
    em = np.zeros((H, W, 4), np.float32)
    em[..., 3] = 1
    for i, c in enumerate(cs):
        x, y = (i % COLS) * C, (ROWS - 1 - i // COLS) * C   # (Blender's pixels start at the bottom row)
        px[y:y + C, x:x + C, :3] = c
        if i == 5:
            em[y:y + C, x:x + C, :3] = c
    out = []
    for name, a in ((kind + '_atlas', px), (kind + '_glow', em)):
        img = bpy.data.images.new(name, W, H, alpha=False)
        img.pixels.foreach_set(a.ravel())
        img.file_format = 'PNG'
        img.pack()
        out.append(img)
    return out
def cell_uv(cell, u, v, inset=0.04):
    u = inset + (u % 1.0) * (1 - 2 * inset)
    v = inset + min(max(v, 0), 1) * (1 - 2 * inset)
    return ((cell % COLS) + u) / COLS, (ROWS - 1 - cell // COLS + v) / ROWS

# ------------------------------------------------------------------ the builder: parts in world space, each on one bone
SKIN, CLOTH, LEATHER, IRON, DARK, GLOW = range(6)
class Body:
    def __init__(s):
        s.bm = bmesh.new()
        s.uv = s.bm.loops.layers.uv.new('UVMap')
        s.dl = s.bm.verts.layers.deform.new()
        s.groups = []
        s.rng = np.random.default_rng(7)
    def gid(s, bone):
        if bone not in s.groups:
            s.groups.append(bone)
        return s.groups.index(bone)
    def _add(s, verts, faces, uvs, bone, cell):   # verts: world Vectors; uvs: per vertex (u, v) in the cell
        g = s.gid(bone)
        vs = []
        for p in verts:
            v = s.bm.verts.new(p)
            v[s.dl][g] = 1.0
            vs.append(v)
        for f in faces:
            try:
                face = s.bm.faces.new([vs[i] for i in f])
            except ValueError:
                continue
            us = [uvs[i] for i in f]
            # (across the seam)
            if max(u for u, _ in us) - min(u for u, _ in us) > 0.5:
                us = [((u + 1) if u < 0.5 else u, v) for u, v in us]
            for l, (u, v) in zip(face.loops, us):
                l[s.uv].uv = cell_uv(cell, u, v)
    def tube(s, bone, pts, radii, cell, sides=8, bump=0.0, flat=1.0, caps=True, twist=0.0):
        """a tube through pts (world), radius per point; flat squashes it across (ribs, ears)"""
        pts = [Vector(p) for p in pts]
        n = len(pts)
        verts, uvs, faces = [], [], []
        L = [0.0]
        for i in range(1, n):
            L.append(L[-1] + (pts[i] - pts[i - 1]).length)
        up = Vector((0, 0, 1))
        prev = None
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            a = (prev - t * prev.dot(t)).normalized() if prev is not None else (up if abs(t.dot(up)) < 0.9 else Vector((1, 0, 0))).cross(t).normalized()
            prev = a
            b = t.cross(a)
            for k in range(sides):
                ang = k / sides * TAU + twist
                r = radii[i] * (1 + bump * (s.rng.random() - 0.5))
                verts.append(p + (a * math.cos(ang) * flat + b * math.sin(ang)) * r)
                uvs.append((k / sides, L[i] / max(L[-1], 1e-6)))
        for i in range(n - 1):
            for k in range(sides):
                faces.append((i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k))
        if caps:
            for end, i0 in ((0, 0), (1, (n - 1) * sides)):
                c = len(verts)
                verts.append(pts[0] if end == 0 else pts[-1])
                uvs.append((0.5, 0.0 if end == 0 else 1.0))
                for k in range(sides):
                    a_, b_ = i0 + k, i0 + (k + 1) % sides
                    faces.append((c, b_, a_) if end == 0 else (c, a_, b_))
        s._add(verts, faces, uvs, bone, cell)
    def blob(s, bone, centre, radii, cell, seg=12, rings=8, bump=0.0, rot=None, squash_top=1.0):
        """an ellipsoid; rot: a Matrix (3x3) turning it"""
        c = Vector(centre)
        R = rot or Matrix.Identity(3)
        verts, uvs, faces = [], [], []
        for j in range(rings + 1):
            th = j / rings * math.pi
            z = math.cos(th)
            rr = math.sin(th)
            for k in range(seg):
                ph = k / seg * TAU
                d = 1 + bump * (s.rng.random() - 0.5) * (0 < j < rings)
                lp = Vector((rr * math.cos(ph) * radii[0], rr * math.sin(ph) * radii[1], z * radii[2] * (squash_top if z > 0 else 1))) * d
                verts.append(c + R @ lp)
                uvs.append((k / seg, 1 - j / rings))
        for j in range(rings):
            for k in range(seg):
                faces.append((j * seg + k, (j + 1) * seg + k, (j + 1) * seg + (k + 1) % seg, j * seg + (k + 1) % seg))
        s._add(verts, faces, uvs, bone, cell)
    def cone(s, bone, base, tip, r, cell, sides=6):
        s.tube(bone, [base, (Vector(base) * 0.5 + Vector(tip) * 0.5), tip], [r, r * 0.55, r * 0.04], cell, sides)
    def strip(s, bone, top, down, width, n, cell, fray=0.0):
        """a hanging cloth flap: from the top edge's centre, hanging along down (world), across width"""
        top = Vector(top)
        d = Vector(down)
        across = Vector((0, 0, 1)).cross(d.normalized()).normalized() if abs(d.normalized().z) < 0.9 else Vector((1, 0, 0))
        verts, uvs, faces = [], [], []
        for j in range(n + 1):
            for i in range(3):
                x = (i / 2 - 0.5) * width
                y = j / n
                if j == n and i != 1:
                    y -= fray * s.rng.random()
                verts.append(top + across * x + d * y)
                uvs.append((i / 2, 1 - y))
        for j in range(n):
            # (both sides)
            for i in range(2):
                a = j * 3 + i
                faces.append((a, a + 1, a + 4, a + 3))
                faces.append((a, a + 3, a + 4, a + 1))
        s._add(verts, faces, uvs, bone, cell)

def joints(arm):
    J = {b.name: (arm.matrix_world @ b.head_local).copy() for b in arm.data.bones}
    for side in ('Left', 'Right'):   # the hand's and toe's far ends, carried on from the bone before
        J[side + 'HandEnd'] = J[side + 'Hand'] + (J[side + 'Hand'] - J[side + 'ForeArm']).normalized() * 0.13
        J[side + 'ToeEnd'] = J[side + 'ToeBase'] + Vector((0, -0.08, -0.01))
    return J
def V(*a):
    return Vector(a)
def lerp(a, b, t):
    return a + (b - a) * t
def sides():
    return (('Left', 1), ('Right', -1))

# ------------------------------------------------------------------ the skeleton: a long-dead soldier, rags, a rusted
# sword
def build_skeleton(B, J):
    H = J['Head']
    skull = H + V(0, -0.015, 0.1)
    B.blob('Head', skull, (0.082, 0.098, 0.095), SKIN, 14, 10, bump=0.04)
    B.blob('Head', skull + V(0, -0.055, -0.045), (0.06, 0.05, 0.045), SKIN, 10, 6)   # cheekbones and upper jaw
    B.blob('Head', skull + V(0, -0.045, -0.095), (0.048, 0.042, 0.022), SKIN, 10, 6)   # the jaw
    # the eye sockets
    for x in (0.031, -0.031):
        B.blob('Head', skull + V(x, -0.083, 0.0), (0.024, 0.016, 0.022), DARK, 8, 6)
    # a cold light in them
    for x in (0.031, -0.031):
        B.blob('Head', skull + V(x, -0.093, 0.0), (0.007, 0.004, 0.007), GLOW, 6, 4)
    B.blob('Head', skull + V(0, -0.097, -0.035), (0.01, 0.008, 0.014), DARK, 6, 4)   # the nose hole
    # teeth
    for i in range(7):
        x = (i - 3) * 0.011
        B.blob('Head', skull + V(x, -0.092, -0.068), (0.005, 0.004, 0.009), SKIN, 5, 3)
    # a dented iron half-helm on him
    B.blob('Head', skull + V(0, 0.005, 0.03), (0.095, 0.108, 0.085), IRON, 14, 8, squash_top=1.05, bump=0.03)
    for z in (J['neck'].z + 0.01, J['neck'].z + 0.04):
        B.blob('neck', V(0, J['neck'].y + 0.01, z), (0.02, 0.02, 0.016), SKIN, 8, 5)
    # the spine and ribcage
    sp = [J['Hips'], J['Spine02'], J['Spine01'], J['Spine'], J['neck']]
    bones = ['Hips', 'Spine02', 'Spine01', 'Spine']
    for i in range(4):
        for t in (0.25, 0.75):
            B.blob(bones[i], lerp(sp[i], sp[i + 1], t) + V(0, 0.035, 0), (0.022, 0.02, 0.018), SKIN, 8, 5)
    for i in range(7):
        z = J['Spine01'].z - 0.06 + i * 0.03
        w = 0.11 + 0.035 * math.sin(i / 6 * math.pi) - i * 0.004
        d = 0.085 - abs(i - 3) * 0.004
        bone = 'Spine01' if z < J['Spine'].z else 'Spine'
        for sx in (1, -1):
            pts = [V(sx * (0.012 + w * math.sin(a)), J['Spine01'].y + 0.03 - d * (1 - math.cos(a)) * 0.95, z - 0.02 * math.sin(a)) for a in np.linspace(0.12, math.pi * 0.86, 7)]
            B.tube(bone, pts, [0.009] * 7, SKIN, 5, flat=0.55)
    # the breastbone
    B.tube(
        'Spine', [V(0, J['Spine01'].y - 0.15, J['Spine01'].z - 0.03), V(0, J['Spine'].y - 0.155, J['Spine'].z + 0.03)],
        [0.012, 0.012], SKIN, 5, flat=0.5
    )
    for sd, sx in sides():   # collarbones and shoulder blades
        B.tube(
            sd + 'Shoulder', [J['neck'] + V(sx * 0.02, -0.04, -0.02), J[sd + 'Arm'] + V(0, -0.01, 0.01)],
            [0.011, 0.013], SKIN, 6
        )
        B.blob(sd + 'Shoulder', J[sd + 'Arm'] + V(-sx * 0.06, 0.06, -0.06), (0.05, 0.012, 0.06), SKIN, 8, 5)
    # the pelvis
    for sx in (1, -1):
        B.blob(
            'Hips', J['Hips'] + V(sx * 0.075, 0.0, -0.01), (0.055, 0.035, 0.065), SKIN, 10, 6,
            rot=Matrix.Rotation(sx * 0.4, 3, 'Y'), bump=0.05
        )
    B.blob('Hips', J['Hips'] + V(0, 0.02, -0.04), (0.04, 0.03, 0.04), SKIN, 8, 5)
    # limbs: thin bones with knobbed ends
    for sd, sx in sides():
        for a, b, bone, r in ((sd + 'Arm', sd + 'ForeArm', sd + 'Arm', 0.016), (sd + 'ForeArm', sd + 'Hand', sd + 'ForeArm', 0.013),
                              (sd + 'UpLeg', sd + 'Leg', sd + 'UpLeg', 0.021), (sd + 'Leg', sd + 'Foot', sd + 'Leg', 0.017)):
            pa, pb = J[a], J[b]
            B.tube(
                bone, [lerp(pa, pb, 0.04), lerp(pa, pb, 0.5), lerp(pa, pb, 0.96)], [r * 1.25, r, r * 1.25], SKIN, 7,
                bump=0.08
            )
            B.blob(bone, lerp(pa, pb, 0.05), (r * 1.7,) * 3, SKIN, 8, 5)
            B.blob(bone, lerp(pa, pb, 0.95), (r * 1.6,) * 3, SKIN, 8, 5)
            # (the second forearm bone)
            if 'Fore' in a:
                B.tube(
                    bone, [lerp(pa, pb, 0.08) + V(0, -0.012, 0), lerp(pa, pb, 0.92) + V(0, -0.012, 0)],
                    [r * 0.6, r * 0.6], SKIN, 5
                )
            if 'Leg' in a and 'Up' not in a:
                B.tube(
                    bone, [lerp(pa, pb, 0.08) + V(sx * 0.014, 0, 0), lerp(pa, pb, 0.92) + V(sx * 0.014, 0, 0)],
                    [r * 0.55, r * 0.55], SKIN, 5
                )
        hand, he = J[sd + 'Hand'], J[sd + 'HandEnd']
        B.blob(sd + 'Hand', lerp(hand, he, 0.3), (0.03, 0.022, 0.035), SKIN, 8, 5)
        d = (he - hand).normalized()
        for f in range(4):
            off = V(0, -0.02 + f * 0.013, 0)
            B.tube(
                sd + 'Hand',
                [
                    hand + d * 0.05 + off, hand + d * 0.1 + off + V(0, -0.012, -0.01),
                    hand + d * 0.13 + off + V(0, -0.025, -0.02)
                ],
                [0.0055, 0.005, 0.004], SKIN, 4
            )
        # heel and instep, from the ankle
        B.tube(
            sd + 'Foot',
            [J[sd + 'Foot'] + V(0, 0.02, 0.0), J[sd + 'Foot'] + V(0, 0.03, -0.07), J[sd + 'ToeBase'] + V(0, 0, -0.005)],
            [0.026, 0.028, 0.024], SKIN, 7
        )
        for f in range(4):
            B.tube(
                sd + 'ToeBase',
                [
                    J[sd + 'ToeBase'] + V(sx * (f - 1.5) * 0.013, 0, 0),
                    J[sd + 'ToeEnd'] + V(sx * (f - 1.5) * 0.015, 0, -0.012)
                ],
                [0.007, 0.005], SKIN, 4
            )
    # rags: a torn loincloth, a strip of tabard and a belt
    B.tube(
        'Hips',
        [J['Hips'] + V(0.125 * math.cos(a), 0.09 * math.sin(a) + 0.005, -0.02) for a in np.linspace(0, TAU, 17)],
        [0.016] * 17, LEATHER, 5, caps=False, flat=0.5
    )
    for x, w, n in ((0.0, 0.16, 4), (0.07, 0.07, 3), (-0.08, 0.08, 4)):
        B.strip('Hips', J['Hips'] + V(x, -0.095, -0.03), V(0, -0.04, -0.34), w, n, CLOTH, fray=0.25)
    for x, w in ((0.03, 0.15), (-0.06, 0.1)):
        B.strip('Hips', J['Hips'] + V(x, 0.1, -0.03), V(0, 0.05, -0.3), w, 4, CLOTH, fray=0.3)
    B.strip('Spine', J['Spine'] + V(0.05, -0.17, 0.03), V(0, -0.02, -0.22), 0.09, 3, CLOTH, fray=0.35)
    # a rusted pauldron
    B.blob(
        'RightShoulder', J['RightArm'] + V(0, 0.0, 0.03), (0.075, 0.08, 0.04), IRON, 10, 5, bump=0.05,
        rot=Matrix.Rotation(-0.35, 3, 'Y')
    )
    weapon(B, J, 'sword')

# ------------------------------------------------------------------ the goblin: wiry, pot-bellied, big-headed, long
# ears, a spiked club
def build_goblin(B, J):
    H = J['Head']
    hc = H + V(0, -0.03, 0.1)
    # the skull (the game shrinks the body, not the head, so it's made big)
    B.blob('Head', hc, (0.115, 0.12, 0.112), SKIN, 16, 10, bump=0.05)
    B.blob('Head', hc + V(0, -0.07, -0.06), (0.085, 0.07, 0.055), SKIN, 12, 7, bump=0.04)   # the jaw and muzzle
    B.blob('Head', hc + V(0, -0.085, 0.045), (0.095, 0.04, 0.028), SKIN, 12, 6)   # a heavy brow
    B.cone('Head', hc + V(0, -0.105, 0.0), hc + V(0, -0.19, -0.05), 0.026, SKIN)   # a long hooked nose
    for sx in (1, -1):
        B.blob('Head', hc + V(sx * 0.045, -0.095, 0.017), (0.024, 0.016, 0.018), DARK, 8, 5)
        B.blob('Head', hc + V(sx * 0.045, -0.106, 0.017), (0.013, 0.008, 0.011), GLOW, 8, 5)   # yellow eyes
        e0 = hc + V(sx * 0.1, 0.01, 0.02)
        # long ears
        B.tube(
            'Head', [e0, e0 + V(sx * 0.09, 0.035, 0.05), e0 + V(sx * 0.17, 0.07, 0.11)], [0.045, 0.03, 0.004], SKIN, 8,
            flat=0.35
        )
        # tusks (bone-coloured would need a cell: they wear the skin)
        B.cone('Head', hc + V(sx * 0.04, -0.12, -0.085), hc + V(sx * 0.045, -0.125, -0.035), 0.011, SKIN, 5)
    B.blob('Head', hc + V(0, -0.125, -0.07), (0.05, 0.01, 0.008), DARK, 8, 4)   # the mouth
    for z in (0.02, 0.05):
        B.tube('neck', [J['neck'] + V(0, 0.0, z - 0.03), J['neck'] + V(0, -0.01, z + 0.03)], [0.045, 0.045], SKIN, 8)
    # the body: a narrow chest, a pot belly, a hunch on the back
    B.blob('Spine', J['Spine'] + V(0, 0.0, -0.02), (0.14, 0.09, 0.09), SKIN, 14, 8, bump=0.04)
    B.blob('Spine01', J['Spine01'] + V(0, -0.005, -0.01), (0.13, 0.095, 0.1), SKIN, 14, 8, bump=0.04)
    B.blob('Spine02', J['Spine02'] + V(0, -0.035, 0.0), (0.135, 0.13, 0.11), SKIN, 14, 8, bump=0.03)   # the belly
    B.blob('Spine', J['Spine'] + V(0, 0.06, 0.0), (0.1, 0.07, 0.09), SKIN, 12, 7)   # the hunch
    B.blob('Hips', J['Hips'] + V(0, 0.0, -0.02), (0.13, 0.1, 0.09), SKIN, 12, 7)
    for sd, sx in sides():
        B.tube(sd + 'Shoulder', [J['neck'] + V(sx * 0.03, 0, -0.04), J[sd + 'Arm']], [0.05, 0.045], SKIN, 8)
        for a, b, bone, r0, r1 in ((sd + 'Arm', sd + 'ForeArm', sd + 'Arm', 0.042, 0.03), (sd + 'ForeArm', sd + 'Hand', sd + 'ForeArm', 0.034, 0.026),
                                   (sd + 'UpLeg', sd + 'Leg', sd + 'UpLeg', 0.06, 0.038), (sd + 'Leg', sd + 'Foot', sd + 'Leg', 0.042, 0.028)):
            pa, pb = J[a], J[b]
            B.tube(
                bone, [lerp(pa, pb, -0.06), lerp(pa, pb, 0.45), lerp(pa, pb, 1.04)], [r0, (r0 + r1) / 2 * 0.92, r1],
                SKIN, 9, bump=0.05
            )
            B.blob(bone, pb, (r1 * 1.15,) * 3, SKIN, 8, 5)
        hand, he = J[sd + 'Hand'], J[sd + 'HandEnd']
        d = (he - hand).normalized()
        B.blob(sd + 'Hand', lerp(hand, he, 0.3), (0.04, 0.03, 0.045), SKIN, 10, 6)
        for f in range(4):
            # long clawed fingers
            off = V(0, -0.024 + f * 0.016, 0)
            B.tube(
                sd + 'Hand',
                [
                    hand + d * 0.05 + off, hand + d * 0.11 + off + V(0, -0.012, -0.01),
                    hand + d * 0.15 + off + V(0, -0.03, -0.025)
                ],
                [0.011, 0.009, 0.002], SKIN, 5
            )
        # big flat feet
        B.blob(
            sd + 'Foot', lerp(J[sd + 'Foot'], J[sd + 'ToeEnd'], 0.45) + V(0, 0, -0.04), (0.05, 0.11, 0.04), SKIN, 10, 6,
            bump=0.05
        )
        # the ankle down into the foot
        B.tube(
            sd + 'Foot', [J[sd + 'Foot'] + V(0, 0, 0.02), lerp(J[sd + 'Foot'], J[sd + 'ToeEnd'], 0.3) + V(0, 0, -0.02)],
            [0.034, 0.045], SKIN, 8
        )
        for f in range(3):
            B.cone(
                sd + 'ToeBase', J[sd + 'ToeEnd'] + V(sx * (f - 1) * 0.025, 0.01, -0.025),
                J[sd + 'ToeEnd'] + V(sx * (f - 1) * 0.03, -0.045, -0.035), 0.012, SKIN, 5
            )
        B.blob(sd + 'Leg', J[sd + 'Leg'] + V(0, -0.02, 0), (0.05, 0.045, 0.05), SKIN, 8, 5)   # knobbly knees
    # gear: a rope belt, a hide loincloth, a strap across the chest with a little skull, leather wraps
    B.tube(
        'Hips',
        [J['Hips'] + V(0.14 * math.cos(a), 0.115 * math.sin(a) - 0.005, -0.03) for a in np.linspace(0, TAU, 17)],
        [0.018] * 17, LEATHER, 5, caps=False, flat=0.6
    )
    B.strip('Hips', J['Hips'] + V(0, -0.12, -0.04), V(0, -0.05, -0.27), 0.17, 4, CLOTH, fray=0.18)
    B.strip('Hips', J['Hips'] + V(0, 0.115, -0.04), V(0, 0.06, -0.25), 0.2, 4, CLOTH, fray=0.2)
    for sx in (1, -1):
        B.strip('Hips', J['Hips'] + V(sx * 0.125, -0.02, -0.04), V(sx * 0.03, 0, -0.18), 0.12, 3, CLOTH, fray=0.2)
    s0, s1 = J['LeftArm'] + V(-0.03, -0.0, 0.02), J['Hips'] + V(-0.12, 0, 0.02)
    B.tube(
        'Spine01', [s0 + V(0, -0.1, 0), lerp(s0, s1, 0.5) + V(0, -0.16, 0), s1 + V(0, -0.11, 0)], [0.016] * 3, LEATHER,
        5, flat=0.35
    )
    B.tube(
        'Spine01', [s0 + V(0, 0.08, 0), lerp(s0, s1, 0.5) + V(0, 0.11, 0), s1 + V(0, 0.09, 0)], [0.016] * 3, LEATHER, 5,
        flat=0.35
    )
    # a buckle
    B.tube(
        'Spine01', [lerp(s0, s1, 0.5) + V(0, -0.155, 0)] + [lerp(s0, s1, 0.5) + V(0.02, -0.18, -0.03)], [0.022, 0.016],
        IRON, 6
    )
    for sd, _ in sides():
        a, b = J[sd + 'ForeArm'], J[sd + 'Hand']
        B.tube(sd + 'ForeArm', [lerp(a, b, 0.55), lerp(a, b, 0.97)], [0.034, 0.03], LEATHER, 8)
    # a hide shoulder pad
    B.blob('LeftShoulder', J['LeftArm'] + V(0, 0, 0.035), (0.07, 0.075, 0.035), LEATHER, 10, 5, bump=0.08)
    weapon(B, J, 'club')

def weapon(B, J, kind):
    """held in the right fist, pointing forward from it in the rest pose (as the bandit's blade)"""
    hand, he = J['RightHand'], J['RightHandEnd']
    grip = lerp(hand, he, 0.45) + V(0, -0.01, 0)
    d = Vector((0.0, -0.35, 0.94)).normalized() if False else Vector((0, -1, 0))
    up = (he - hand).normalized()
    fwd = (Vector((0, -1, 0)) - up * Vector((0, -1, 0)).dot(up)).normalized()
    if kind == 'sword':   # a notched, rusted arming sword
        B.tube('RightHand', [grip - fwd * 0.08, grip + fwd * 0.06], [0.013, 0.013], LEATHER, 6)
        B.blob('RightHand', grip - fwd * 0.095, (0.022, 0.022, 0.022), IRON, 8, 5)
        B.tube(
            'RightHand', [grip + fwd * 0.065 - up.cross(fwd) * 0.09, grip + fwd * 0.065 + up.cross(fwd) * 0.09],
            [0.011, 0.011], IRON, 6
        )
        side = up.cross(fwd).normalized()
        B.tube(
            'RightHand', [grip + fwd * 0.07, grip + fwd * 0.45, grip + fwd * 0.78, grip + fwd * 0.86],
            [0.03, 0.026, 0.018, 0.002], IRON, 4, flat=0.18, twist=0.0
        )
    else:   # a knotted club with iron spikes
        B.tube(
            'RightHand', [grip - fwd * 0.1, grip + fwd * 0.25, grip + fwd * 0.55], [0.02, 0.035, 0.055], LEATHER, 8,
            bump=0.15
        )
        B.blob('RightHand', grip + fwd * 0.56, (0.06, 0.06, 0.07), LEATHER, 10, 6, bump=0.15)
        rng = np.random.default_rng(3)
        for i in range(7):
            a = rng.random() * TAU
            t = 0.35 + rng.random() * 0.22
            n = (up * math.cos(a) + up.cross(fwd) * math.sin(a)).normalized()
            base = grip + fwd * t + n * (0.035 + (t - 0.35) * 0.1)
            B.cone('RightHand', base - n * 0.01, base + n * 0.05, 0.009, IRON, 4)

# ------------------------------------------------------------------ build and export
HEIGHT = {'goblin': 1.25, 'skeleton': 1.8}
for kind in KINDS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=BASE)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    body = next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm)
    for o in list(bpy.data.objects):
        if o not in (arm, body):
            bpy.data.objects.remove(o, do_unlink=True)
    bpy.context.view_layer.update()
    J = joints(arm)
    B = Body()
    (build_goblin if kind == 'goblin' else build_skeleton)(B, J)
    inv = body.matrix_world.inverted()
    B.bm.transform(inv)
    me = bpy.data.meshes.new(kind)
    B.bm.normal_update()
    B.bm.to_mesh(me)
    B.bm.free()
    # (before the new mesh goes in: clearing the groups wipes the weights of the mesh it holds)
    body.vertex_groups.clear()
    old = body.data
    body.data = me
    bpy.data.meshes.remove(old)
    body.name = kind
    for g in B.groups:
        body.vertex_groups.new(name=g)
    for p in me.polygons:
        p.use_smooth = True
    # the material: the atlas, the glow map, matte
    img, glow = atlas_images(kind)
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage')
    t.image = img
    nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
    e = nt.nodes.new('ShaderNodeTexImage')
    e.image = glow
    nt.links.new(e.outputs['Color'], p.inputs['Emission Color'])
    p.inputs['Emission Strength'].default_value = 1.0
    p.inputs['Roughness'].default_value = 0.85 if kind == 'goblin' else 0.75
    p.inputs['Metallic'].default_value = 0.0
    me.materials.clear()
    me.materials.append(m)
    path = os.path.join(OUT, kind + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_animations=True,
                              export_animation_mode='ACTIONS', export_skins=True, export_image_format='JPEG', export_jpeg_quality=88,
                              export_def_bones=False, export_optimize_animation_size=True)
    tris = sum(len(q.vertices) - 2 for q in me.polygons)
    print('REBODY', kind, tris, 'tris', round(os.path.getsize(path) / 1024), 'kb', [a.name for a in bpy.data.actions])
