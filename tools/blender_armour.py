# Armour models for Ravenhold's Dark fantasy figure, built procedurally in Blender.
#
#   blender -b -P tools/blender_armour.py -- public/models/armour [helmet body gloves boots | helmet_t2 ...]
#
# Five looks per slot, one per item tier, matching the item names in shared/items.js:
#   helmet: leather cap, mail coif, nasal helm, barbute, great helm
#   body:   padded jack, leather jerkin, mail hauberk, brigandine, plate cuirass
#   gloves: cloth wraps, leather gloves, studded gloves, mail gauntlets, plate gauntlets
#   boots:  wraps, leather boots, riding boots, greaves, plated sabatons
# Armour has to move with the body, so every piece is modelled in the local space of the joint it
# rides on (the figure's measurements come from src/render/hero.js) and exported as a separate node
# named after that joint: head, torso, skirt_f/skirt_b (tunic panels that swing with the legs),
# sh_n/sh_p (shoulders, n = the -x side), el_n/el_p (forearms), hand_n/hand_p, knee_n/knee_p, ankle_n/ankle_p.
# Parts made of the material `trim` are recoloured in game by item rarity.
import bpy, math, sys, os, json
import numpy as np
from mathutils import Vector, Matrix, Quaternion
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_lib import *
from blender_lib import TEX

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models/armour')
ONLY = set(argv[1:])
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)

# game space (x, y up, z forward) -> Blender space (x, -z, y); the glTF exporter turns it back
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
I4 = Matrix.Identity(4)
def T(x, y, z):
    return Matrix.Translation((x, y, z))
def RX(a):
    return Matrix.Rotation(a, 4, 'X')
def RY(a):
    return Matrix.Rotation(a, 4, 'Y')
def RZ(a):
    return Matrix.Rotation(a, 4, 'Z')

PARTS = {}
def P(name):
    if name not in PARTS:
        PARTS[name] = Builder()
    return PARTS[name]

# ---- shapes in game space. Rings run around the vertical axis; angle 0 is the front (+z).
def ring(r, y, sx=1.0, sz=1.0, a0=0.0, a1=TAU, n=24):
    if r <= 1e-5: return [(0.0, y, 0.0)]
    full = abs(a1 - a0 - TAU) < 1e-6
    cnt = n if full else n + 1
    return [(math.sin(a0 + (a1 - a0) * j / n) * r * sx, y, math.cos(a0 + (a1 - a0) * j / n) * r * sz) for j in range(cnt)]
def shell(name, prof, mat, sx=1.0, sz=1.0, a0=0.0, a1=TAU, n=24, at=(0, 0, 0), L=None, cap0=False, cap1=False):
    """Surface of revolution around the vertical axis; prof = [(radius, y), ...] bottom to top."""
    full = abs(a1 - a0 - TAU) < 1e-6
    P(name).loft(
        [ring(r, y, sx, sz, a0, a1, n) for r, y in prof], mat, closed=full, cap0=cap0, cap1=cap1,
        M=C @ T(*at) @ (L or I4)
    )
def shell_z(name, prof, mat, sx=1.0, sy=1.0, a0=-PI, a1=PI, n=20, at=(0, 0, 0), L=None):
    """Surface of revolution along the forward axis (feet, fingers); prof = [(radius, z), ...] back to front. Angle 0 is the top."""
    full = abs(a1 - a0 - TAU) < 1e-6
    cnt = n if full else n + 1
    rings = []
    for r, z in prof:
        if r <= 1e-5:
            rings.append([(0.0, 0.0, z)])
            continue
        rings.append([(-math.sin(a0 + (a1 - a0) * j / n) * r * sx, math.cos(a0 + (a1 - a0) * j / n) * r * sy, z) for j in range(cnt)])
    P(name).loft(rings, mat, closed=full, cap0=False, cap1=False, M=C @ T(*at) @ (L or I4))
def roll(name, r, y, rad, mat, sx=1.0, sz=1.0, a0=0.0, a1=TAU, n=32, at=(0, 0, 0), L=None):
    """A rolled edge / band: a tube following a ring."""
    pts = ring(r, y, sx, sz, a0, a1, n)
    if abs(a1 - a0 - TAU) < 1e-6:
        pts = pts + [pts[0], pts[1]]
    sweep(P(name), pts, lambda t: (rad, rad), mat, 8, up=(0, 1, 0), cap=True, M=C @ T(*at) @ (L or I4))
def tube(name, pts, rad, mat, up=(0, 1, 0), at=(0, 0, 0), L=None, seg=8):
    sweep(P(name), pts, lambda t: (rad, rad), mat, seg, up=up, cap=True, M=C @ T(*at) @ (L or I4))
def rivet(name, pos, normal, r, mat='trim'):
    q = Vector((0, 1, 0)).rotation_difference(Vector(normal).normalized())
    shell(name, [(r, 0.0), (r * 0.8, r * 0.45), (0.0, r * 0.75)], mat, n=8, L=T(*pos) @ q.to_matrix().to_4x4())
def gbox(name, size, at, mat, L=None, c=0.003):
    sx, sy, sz = size
    prism(P(name), rect(sx, sy, min(sx, sy) * 0.15), -sz / 2, sz / 2, mat, c=min(c, sz / 3), M=C @ T(*at) @ (L or I4))
def surf(prof, sx, sz, a, y, at=(0, 0, 0), out=0.0):
    """Point on a shell surface at angle a and height y (profile interpolated), pushed out by `out`."""
    ys = [p[1] for p in prof]
    rs = [p[0] for p in prof]
    r = float(np.interp(y - at[1], ys, rs)) + out
    return (at[0] + math.sin(a) * r * sx, y, at[2] + math.cos(a) * r * sz), (math.sin(a) * sz, 0.0, math.cos(a) * sx)
def meridian(name, prof, sx, sz, a, rad, mat, at=(0, 0, 0), y0=None, y1=None, out=0.003):
    ys = [p[1] for p in prof]
    lo = y0 if y0 is not None else ys[0]
    hi = y1 if y1 is not None else ys[-1]
    pts = [surf(prof, sx, sz, a, at[1] + y, at, out)[0] for y in np.linspace(lo, hi, 14)]
    tube(name, pts, rad, mat, up=(math.cos(a), 0, -math.sin(a)))

# ================================================================ helmets (head space: centre of the skull)
def helmet(t):
    if t == 0:   # leather cap: stitched panels, brow band, ear flaps
        at, pr = (0, 0.012, -0.008), [
            (0.118, -0.012), (0.121, 0.03), (0.113, 0.07), (0.092, 0.1), (0.055, 0.124), (0.0, 0.132)
        ]
        shell('head', pr, 'leather', 0.95, 1.04, at=at)
        for a in (0, PI / 2, PI, -PI / 2):
            meridian('head', pr, 0.95, 1.04, a, 0.004, 'leatherDark', at, -0.01, 0.12)
        roll('head', 0.12, 0.0, 0.008, 'leatherDark', 0.95, 1.04, at=(0, 0, -0.008))
        for k in range(8):
            p, nrm = surf(pr, 0.95, 1.04, k * TAU / 8, 0.0, at, 0.008)
            rivet('head', p, nrm, 0.0055)
        for s in (-1, 1):
            gbox('head', (0.012, 0.075, 0.055), (s * 0.108, -0.04, -0.004), 'leather', L=RZ(s * 0.12))
    elif t == 1:  # mail coif: closed crown, open face, flaring onto the shoulders
        at = (0, 0.012, -0.008)
        shell(
            'head', [(0.124, 0.03), (0.118, 0.07), (0.095, 0.105), (0.055, 0.128), (0.0, 0.136)], 'mail', 0.96, 1.04,
            at=at, n=28
        )
        shell(
            'head', [(0.17, -0.21), (0.15, -0.17), (0.118, -0.115), (0.112, -0.06), (0.12, -0.01), (0.1245, 0.03)],
            'mail', 0.97, 1.04, a0=0.85, a1=TAU - 0.85, at=at, n=28
        )
        # chin and throat
        shell('head', [(0.17, -0.21), (0.15, -0.17), (0.125, -0.13)], 'mail', 0.97, 1.04, a0=-0.85, a1=0.85, at=at, n=8)
        roll('head', 0.125, 0.03, 0.009, 'leatherDark', 0.96, 1.04, at=at)
        for k in range(10):
            p, nrm = surf([(0.125, 0.0), (0.125, 0.06)], 0.96, 1.04, k * TAU / 10, 0.042, at, 0.009)
            rivet('head', p, nrm, 0.005)
    elif t == 2:  # nasal helm: banded cone, brow band, nose guard, mail aventail
        at, pr = (0, 0.012, -0.006), [
            (0.127, -0.004), (0.126, 0.03), (0.113, 0.075), (0.08, 0.12), (0.04, 0.156), (0.0, 0.172)
        ]
        shell('head', pr, 'iron', 0.97, 1.03, at=at, n=28)
        for a in (0, PI / 2, PI, -PI / 2):
            meridian('head', pr, 0.97, 1.03, a, 0.006, 'trim', at, 0.0, 0.165)
        roll('head', 0.128, 0.0, 0.01, 'trim', 0.97, 1.03, at=(0, 0.004, -0.006))
        for k in range(12):
            p, nrm = surf(pr, 0.97, 1.03, k * TAU / 12 + 0.13, 0.016, at, 0.01)
            rivet('head', p, nrm, 0.005)
        gbox('head', (0.024, 0.1, 0.012), (0, -0.035, 0.127), 'iron', L=RX(-0.08))
        shell(
            'head', [(0.165, -0.18), (0.14, -0.13), (0.125, -0.07), (0.128, 0.0)], 'mail', 0.97, 1.04, a0=1.15,
            a1=TAU - 1.15, at=at, n=24
        )
        shell('head', [(0.012, 0.165), (0.0, 0.2)], 'trim', n=8, at=at)
    elif t == 3:  # barbute: deep rounded helm with a T-shaped opening and a crest
        at, pr = (0, 0.012, -0.004), [
            (0.12, -0.112), (0.127, -0.07), (0.133, -0.02), (0.134, 0.03), (0.125, 0.075), (0.1, 0.112), (0.06, 0.138),
            (0.0, 0.148)
        ]
        shell('head', pr, 'plate', 0.97, 1.05, at=at, n=32)
        roll('head', 0.12, -0.112, 0.006, 'plate', 0.97, 1.05, at=(0, 0.012, -0.004))
        shell('head', [(0.1355, 0.0), (0.1355, 0.024)], 'void', 0.97, 1.05, a0=-0.5, a1=0.5, at=at, n=10)     # eye slot
        # mouth slot
        shell('head', [(0.1335, -0.095), (0.1355, 0.0)], 'void', 0.97, 1.05, a0=-0.15, a1=0.15, at=at, n=4)
        meridian('head', pr, 0.97, 1.05, 0.0, 0.007, 'trim', at, 0.06, 0.148)
        meridian('head', pr, 0.97, 1.05, PI, 0.007, 'trim', at, -0.05, 0.148)
        roll('head', 0.135, 0.04, 0.005, 'trim', 0.97, 1.05, at=(0, 0.012, -0.004))
    else:         # great helm: flat-topped, eye slits, breaths, gold cross
        at, pr = (0, 0.012, 0.0), [
            (0.128, -0.135), (0.134, -0.08), (0.137, 0.0), (0.137, 0.06), (0.132, 0.1), (0.12, 0.118), (0.06, 0.124),
            (0.0, 0.126)
        ]
        shell('head', pr, 'plate', 0.98, 1.06, at=at, n=32)
        for a0, a1 in ((0.07, 0.62), (-0.62, -0.07)):
            shell('head', [(0.1385, 0.036), (0.1385, 0.052)], 'void', 0.98, 1.06, a0=a0, a1=a1, at=at, n=6)
        for i in range(3):
            for j in range(3):
                p, nrm = surf(pr, 0.98, 1.06, 0.22 + j * 0.09, -0.02 - i * 0.025, at, 0.001)
                rivet('head', p, nrm, 0.0045, 'void')
        shell('head', [(0.1395, -0.13), (0.1395, 0.03)], 'trim', 0.98, 1.06, a0=-0.07, a1=0.07, at=at, n=2)
        shell('head', [(0.1395, 0.058), (0.1395, 0.075)], 'trim', 0.98, 1.06, a0=-0.62, a1=0.62, at=at, n=12)
        roll('head', 0.129, -0.135, 0.008, 'trim', 0.98, 1.06, at=(0, 0.012, 0))
        roll('head', 0.133, 0.1, 0.006, 'plate', 0.98, 1.06, at=(0, 0.012, 0))
        shell('head', [(0.02, 0.126), (0.012, 0.15), (0.0, 0.16)], 'trim', n=8, at=at)

# ================================================================ body armour (torso space: hips level, chest at y
# 0.39)
SKIRT = lambda length, r0, r1: [(r1, -length), (r0 + (r1 - r0) * 0.55, -length * 0.5), (r0 + 0.008, 0.0), (r0, 0.04)]
def skirt(prof, mat, sz=0.84, span=1.25):
    shell('skirt_f', prof, mat, 1.0, sz, a0=-span, a1=span, n=16)
    shell('skirt_b', prof, mat, 1.0, sz, a0=PI - span, a1=PI + span, n=16)
def sleeves(mat, prof_dome, prof_arm=None, trim_y=None):
    for side in ('sh_n', 'sh_p'):
        shell(side, prof_dome, mat, at=(0, -0.012, 0))
        if prof_arm:
            shell(side, prof_arm, mat)
        if trim_y is not None:
            roll(side, prof_dome[0][0], prof_dome[0][1] - 0.012, 0.006, 'trim')
def body(t):
    if t == 0:   # padded jack: quilted, high collar, buttons, padded skirt and sleeves
        pr = [
            (0.163, -0.03), (0.168, 0.06), (0.16, 0.16), (0.178, 0.29), (0.19, 0.39), (0.19, 0.47), (0.168, 0.53),
            (0.115, 0.575), (0.079, 0.598)
        ]
        shell('torso', pr, 'quilt', 1.0, 0.74, n=28)
        shell('torso', [(0.08, 0.585), (0.077, 0.645)], 'quilt', 1.0, 0.9, n=20)
        roll('torso', 0.077, 0.645, 0.008, 'leatherDark', 1.0, 0.9)
        for y in np.linspace(0.14, 0.52, 6):
            p, nrm = surf(pr, 1.0, 0.74, 0.0, y, out=0.004)
            rivet('torso', p, nrm, 0.007)
        skirt(SKIRT(0.24, 0.172, 0.236), 'quilt')
        sleeves(
            'quilt', [(0.0805, -0.06), (0.084, -0.02), (0.075, 0.025), (0.045, 0.055), (0.0, 0.065)],
            [(0.062, -0.26), (0.068, -0.15), (0.075, -0.06)]
        )
    elif t == 1:  # leather jerkin: crossed straps, buckled belt, riveted shoulder caps, tabbed skirt
        pr = [
            (0.164, 0.0), (0.158, 0.16), (0.176, 0.29), (0.188, 0.39), (0.187, 0.47), (0.165, 0.53), (0.11, 0.575),
            (0.078, 0.595)
        ]
        shell('torso', pr, 'leather', 1.0, 0.74, n=28)
        for s in (-1, 1):
            pts = [surf(pr, 1.0, 0.74, s * (-0.95 + 1.9 * f), 0.52 - 0.38 * f, out=0.006)[0] for f in np.linspace(0, 1, 12)]
            tube('torso', pts, 0.008, 'leatherDark')
        p, nrm = surf(pr, 1.0, 0.74, 0.0, 0.33, out=0.012)
        gbox('torso', (0.04, 0.04, 0.012), p, 'trim')
        roll('torso', 0.166, 0.065, 0.016, 'leatherDark', 1.0, 0.74)
        gbox('torso', (0.05, 0.045, 0.014), (0, 0.065, 0.13), 'trim')
        for a0, a1 in ((-0.95, -0.35), (-0.25, 0.25), (0.35, 0.95)):
            shell('skirt_f', SKIRT(0.17, 0.172, 0.21), 'leather', 1.0, 0.84, a0=a0, a1=a1, n=6)
            shell('skirt_b', SKIRT(0.17, 0.172, 0.21), 'leather', 1.0, 0.84, a0=PI + a0, a1=PI + a1, n=6)
        for side in ('sh_n', 'sh_p'):
            shell(side, [(0.088, -0.045), (0.087, 0.0), (0.068, 0.035), (0.0, 0.052)], 'leatherDark', at=(0, -0.012, 0))
            for k in range(5):
                a = k * TAU / 5
                rivet(side, (math.sin(a) * 0.086, -0.04, math.cos(a) * 0.086), (math.sin(a), 0.3, math.cos(a)), 0.006)
    elif t == 2:  # mail hauberk: mail to mid-thigh, elbow sleeves, belt
        pr = [
            (0.166, -0.02), (0.168, 0.06), (0.162, 0.16), (0.18, 0.29), (0.192, 0.39), (0.191, 0.47), (0.17, 0.53),
            (0.12, 0.575), (0.082, 0.6)
        ]
        shell('torso', pr, 'mail', 1.0, 0.76, n=28)
        skirt(SKIRT(0.32, 0.176, 0.262), 'mail', span=1.35)
        roll('torso', 0.17, 0.068, 0.014, 'leatherDark', 1.0, 0.77)
        gbox('torso', (0.05, 0.045, 0.014), (0, 0.068, 0.134), 'trim')
        sleeves(
            'mail', [(0.082, -0.06), (0.085, -0.02), (0.076, 0.025), (0.046, 0.055), (0.0, 0.066)],
            [(0.064, -0.27), (0.07, -0.15), (0.078, -0.06)]
        )
    elif t == 3:  # brigandine: velvet-covered plates, a field of rivets, steel spaulders, mail skirt
        pr = [
            (0.17, 0.02), (0.165, 0.14), (0.184, 0.29), (0.196, 0.39), (0.195, 0.47), (0.172, 0.53), (0.12, 0.575),
            (0.082, 0.598)
        ]
        shell('torso', pr, 'clothRed', 1.0, 0.76, n=28)
        for y in np.arange(0.1, 0.53, 0.055):
            for a in np.arange(-1.15, 1.16, 0.23):
                for base in (0.0, PI):
                    p, nrm = surf(pr, 1.0, 0.76, base + a, y, out=0.002)
                    rivet('torso', p, nrm, 0.0055)
        roll('torso', 0.172, 0.02, 0.008, 'trim', 1.0, 0.76)
        skirt(SKIRT(0.26, 0.178, 0.25), 'mail', span=1.3)
        for side in ('sh_n', 'sh_p'):
            shell(
                side, [(0.094, -0.07), (0.097, -0.03), (0.082, 0.02), (0.046, 0.05), (0.0, 0.06)], 'plate',
                at=(0, -0.012, 0), n=24
            )
            shell(side, [(0.09, -0.125), (0.096, -0.075)], 'plate', n=24)
            roll(side, 0.094, -0.082, 0.006, 'trim', n=24)
            shell(side, [(0.064, -0.24), (0.07, -0.14), (0.076, -0.08)], 'mail')
    else:         # plate cuirass: ridged breastplate, gorget, faulds, tassets, layered pauldrons, couters, vambraces
        pr = [(0.172, 0.1), (0.176, 0.18), (0.19, 0.3), (0.198, 0.4), (0.192, 0.48), (0.17, 0.535), (0.122, 0.575)]
        shell('torso', pr, 'plate', 1.0, 0.82, n=32)
        meridian('torso', pr, 1.0, 0.82, 0.0, 0.006, 'plate', y0=0.12, y1=0.56)
        roll('torso', 0.122, 0.575, 0.007, 'trim', 1.0, 0.82)
        roll('torso', 0.172, 0.1, 0.007, 'plate', 1.0, 0.82)
        shell('torso', [(0.128, 0.56), (0.102, 0.6), (0.084, 0.64)], 'plate', 1.0, 0.9, n=24)
        roll('torso', 0.084, 0.64, 0.006, 'trim', 1.0, 0.9)
        for i, (y0, r) in enumerate(((0.05, 0.181), (0.0, 0.19), (-0.05, 0.199))):
            shell('torso', [(r + 0.006, y0), (r, y0 + 0.055)], 'plate', 1.0, 0.82, a0=-1.65, a1=1.65, n=18)
            if i == 0:
                roll('torso', r + 0.006, y0, 0.005, 'trim', 1.0, 0.82, a0=-1.65, a1=1.65, n=18)
        for a0, a1 in ((-0.95, -0.12), (0.12, 0.95)):
            shell('skirt_f', [(0.232, -0.2), (0.218, -0.12), (0.212, -0.07)], 'plate', 1.0, 0.84, a0=a0, a1=a1, n=8)
            roll('skirt_f', 0.232, -0.2, 0.005, 'trim', 1.0, 0.84, a0=a0, a1=a1, n=8)
        for side in ('sh_n', 'sh_p'):
            shell(
                side, [(0.1, -0.05), (0.103, -0.02), (0.088, 0.025), (0.05, 0.055), (0.0, 0.064)], 'plate',
                at=(0, -0.012, 0), n=24
            )
            roll(side, 0.1, -0.062, 0.007, 'trim', n=24)
            shell(side, [(0.096, -0.105), (0.101, -0.065)], 'plate', n=24)
            shell(side, [(0.09, -0.15), (0.096, -0.11)], 'plate', n=24)
            shell(side, [(0.062, -0.27), (0.068, -0.15)], 'plate')
        for side in ('el_n', 'el_p'):
            shell(
                side, [(0.05, -0.02), (0.052, 0.0), (0.04, 0.025), (0.0, 0.034)], 'plate', at=(0, 0, -0.012),
                L=RX(-PI / 2), n=16
            )
            shell(side, [(0.047, -0.245), (0.054, -0.12), (0.057, -0.07)], 'plate')
            roll(side, 0.047, -0.245, 0.005, 'trim')

# ================================================================ gloves (hand space; +y runs up the forearm, fingers
# curl toward +z)
def gloves(t):
    for side, sx in (('hand_n', -1), ('hand_p', 1)):
        mitt = [(0.0, -0.078), (0.03, -0.073), (0.046, -0.047), (0.05, -0.012), (0.047, 0.02), (0.045, 0.04)]
        thumb_at = (-sx * 0.03, 0.0, 0.026)
        if t == 0:
            shell(
                side, [(0.04, -0.06), (0.046, -0.035), (0.045, 0.0), (0.043, 0.03), (0.046, 0.046)], 'clothDark', 1.05,
                0.85, at=(0, 0, 0.008)
            )
            for y in (-0.045, -0.015, 0.02):
                roll(side, 0.047, y, 0.004, 'leatherDark', 1.05, 0.86, at=(0, 0, 0.008))
            roll(side, 0.05, 0.05, 0.005, 'trim', 1.05, 0.86, at=(0, 0, 0.008))
        else:
            mat = {1: 'leather', 2: 'leatherDark', 3: 'mail', 4: 'plate'}[t]
            shell(side, mitt, mat, 1.05, 0.82, at=(0, 0, 0.01), n=20)
            shell(
                side, [(0.0, -0.035), (0.014, -0.03), (0.015, 0.0), (0.013, 0.012)], mat, n=10, at=thumb_at,
                L=RZ(sx * 0.5) @ RX(0.35)
            )
            cuff_top = {1: 0.1, 2: 0.12, 3: 0.11, 4: 0.135}[t]
            cuff = [(0.05, 0.025), (0.058, 0.07), (0.066 if t < 4 else 0.088, cuff_top)]
            shell(side, cuff, 'leather' if t == 1 else 'leatherDark' if t in (2, 3) else 'plate', 1.05, 0.95, n=18)
            roll(side, cuff[-1][0], cuff_top, 0.006, 'trim', 1.05, 0.95, n=18)
            if t == 2:
                for i in range(3):
                    for j in range(2):
                        rivet(side, (sx * 0.05, -0.035 + i * 0.025, 0.0 + j * 0.022), (sx, 0, 0.3), 0.006, 'iron')
                roll(side, 0.06, 0.08, 0.005, 'leather', 1.05, 0.95)
            if t == 3:
                gbox(side, (0.014, 0.024, 0.06), (sx * 0.045, -0.05, 0.012), 'plate', L=RY(sx * 0.2))
                shell(side, [(0.058, 0.05), (0.062, 0.09)], 'mail', 1.05, 0.95, n=18)
            if t == 4:
                for k, y in enumerate((-0.064, -0.045, -0.026)):
                    shell(
                        side, [(0.052 - k * 0.001, y), (0.054, y + 0.016)], 'plate', 1.08, 0.86,
                        a0=-1.9 + (0 if sx > 0 else 0), a1=1.9, at=(0, 0, 0.012), n=14
                    )
                gbox(side, (0.012, 0.05, 0.06), (sx * 0.05, -0.005, 0.006), 'plate')
                roll(side, 0.052, -0.026 + 0.016, 0.004, 'trim', 1.08, 0.86, a0=-1.9, a1=1.9, at=(0, 0, 0.012), n=14)

# ================================================================ boots (knee space: shin down to y -0.4; ankle space:
# foot along +z)
FOOT = [(0.0, -0.092), (0.04, -0.086), (0.056, -0.05), (0.057, 0.04), (0.051, 0.11), (0.032, 0.158), (0.0, 0.174)]
def foot(side, mat, sole='leatherDark'):
    shell_z(side, FOOT, mat, 1.0, 0.72, at=(0, -0.034, 0), n=22)
    gbox(side, (0.104, 0.016, 0.262), (0, -0.068, 0.04), sole)
    gbox(side, (0.09, 0.022, 0.06), (0, -0.07, -0.06), sole)
def boots(t):
    for kn, an, sx in (('knee_n', 'ankle_n', -1), ('knee_p', 'ankle_p', 1)):
        if t == 0:   # cloth wraps bound with leather thongs
            shell(kn, [(0.058, -0.39), (0.062, -0.28), (0.072, -0.16), (0.075, -0.07)], 'clothDark')
            tube(
                kn,
                [(math.sin(a) * 0.078, -0.36 + a / (TAU * 3) * 0.28, math.cos(a) * 0.078) for a in np.linspace(0, TAU * 3, 60)],
                0.004, 'leatherDark'
            )
            roll(kn, 0.077, -0.07, 0.006, 'trim')
            foot(an, 'clothDark')
        elif t == 1:  # leather boots with a turned cuff and one strap
            shell(kn, [(0.06, -0.41), (0.062, -0.3), (0.072, -0.16), (0.078, -0.08)], 'leather')
            roll(kn, 0.081, -0.075, 0.013, 'leather')
            roll(kn, 0.066, -0.27, 0.006, 'leatherDark')
            gbox(kn, (0.026, 0.024, 0.01), (sx * 0.06, -0.27, 0.03), 'trim', L=RY(sx * 0.9))
            foot(an, 'leather')
        elif t == 2:  # tall riding boots, flared cuff, buckled strap, spur
            shell(
                kn, [(0.06, -0.41), (0.063, -0.3), (0.074, -0.16), (0.08, -0.02), (0.097, 0.035), (0.1, 0.055)],
                'leatherDark'
            )
            roll(kn, 0.1, 0.055, 0.007, 'leatherDark')
            roll(kn, 0.065, -0.33, 0.006, 'leather')
            gbox(kn, (0.026, 0.026, 0.01), (sx * 0.062, -0.33, 0.02), 'trim', L=RY(sx * 1.2))
            foot(an, 'leatherDark')
            tube(an, [(0, -0.03, -0.09), (0, -0.032, -0.125)], 0.005, 'trim')
            shell(an, [(0.012, -0.004), (0.0, 0.004)], 'trim', n=8, at=(0, -0.032, -0.13), L=RX(PI / 2))
        else:         # greaves and knee cops over leather (3); full plate with sabatons (4)
            if t == 3:
                shell(kn, [(0.06, -0.41), (0.062, -0.3), (0.07, -0.16), (0.074, -0.06)], 'leatherDark')
            gr = [(0.066, -0.38), (0.072, -0.26), (0.08, -0.14), (0.083, -0.05)]
            if t == 3:
                shell(kn, gr, 'plate', a0=-1.7, a1=1.7, n=18)
            else:
                shell(kn, [(0.068, -0.41)] + gr, 'plate', n=24)
            roll(kn, 0.083, -0.05, 0.005, 'trim', a0=-1.7 if t == 3 else 0.0, a1=1.7 if t == 3 else TAU, n=18)
            shell(
                kn, [(0.07, -0.012), (0.072, 0.01), (0.056, 0.04), (0.0, 0.056)], 'plate', at=(0, 0.0, 0.028),
                L=RX(PI / 2), n=20
            )
            for s in (-1, 1):
                shell(
                    kn, [(0.032, -0.004), (0.0, 0.006)], 'plate', at=(s * 0.064, 0.0, 0.03),
                    L=RZ(-s * PI / 2) @ RX(0.0), n=14
                )
            roll(kn, 0.07, -0.012, 0.004, 'trim', at=(0, 0.0, 0.028), L=RX(PI / 2), n=20)
            if t == 3:
                foot(an, 'leatherDark')
            else:
                shell_z(an, FOOT, 'leatherDark', 1.0, 0.72, at=(0, -0.034, 0), n=22)
                gbox(an, (0.104, 0.016, 0.262), (0, -0.068, 0.04), 'leatherDark')
                for k, (z0, z1, r) in enumerate(((-0.09, -0.03, 0.062), (-0.035, 0.02, 0.064), (0.015, 0.07, 0.062), (0.065, 0.12, 0.056), (0.115, 0.17, 0.042))):
                    shell_z(
                        an, [(r, z0), (r - 0.002, z1)], 'plate', 1.04, 0.78, a0=-1.75, a1=1.75, at=(0, -0.034, 0), n=14
                    )
                shell_z(an, [(0.04, 0.165), (0.024, 0.19), (0.0, 0.205)], 'plate', 1.04, 0.78, at=(0, -0.034, 0), n=14)
                for z in (-0.03, 0.02):
                    pass
                tube(
                    an, [(-0.064, -0.034, -0.03), (0.0, 0.016, -0.03), (0.064, -0.034, -0.03)], 0.004, 'trim',
                    up=(0, 0, 1)
                )

BUILD = {'helmet': helmet, 'body': body, 'gloves': gloves, 'boots': boots}
# where each joint sits on the standing figure (game space, feet at 0) - for the icon renders only
JOINT = {'head': (0, 1.69, 0), 'torso': (0, 0.94, 0), 'skirt_f': (0, 0.96, 0), 'skirt_b': (0, 0.96, 0),
         'sh_n': (-0.205, 1.455, 0), 'sh_p': (0.205, 1.455, 0), 'el_n': (-0.205, 1.155, 0), 'el_p': (0.205, 1.155, 0),
         'hand_n': (-0.205, 0.885, 0), 'hand_p': (0.205, 0.885, 0), 'knee_n': (-0.093, 0.46, 0), 'knee_p': (0.093, 0.46, 0),
         'ankle_n': (-0.093, 0.06, 0), 'ankle_p': (0.093, 0.06, 0)}
ICON_SHOW = {
    'helmet': ['head'], 'body': ['torso', 'skirt_f', 'skirt_b', 'sh_n', 'sh_p', 'el_n', 'el_p'], 'gloves': ['hand_p'],
    'boots': ['knee_p', 'ankle_p']
}

def render_icon(objs, slot, path):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = int(os.environ.get('ICON_SIZE', 128))
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = 0.35
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.43, 0.47, 1)
    s.world = w
    show = [o for o in objs if o.name in ICON_SHOW[slot]]
    for o in objs:
        o.hide_render = o not in show
    turn = Matrix.Rotation(math.radians({'helmet': 28, 'body': 22, 'gloves': -60, 'boots': -55}[slot]), 4, 'Z')
    # lay the glove across the icon
    if slot == 'gloves':
        turn = Matrix.Rotation(math.radians(-50), 4, 'Y') @ turn
    for o in show:
        o.matrix_world = turn @ Matrix.Translation(C.to_3x3() @ Vector(JOINT[o.name]))
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in show for c in o.bound_box]
    xs, zs = [p.x for p in pts], [p.z for p in pts]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    span = max(max(xs) - min(xs), max(zs) - min(zs)) * 1.12
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = span
    cam.location = (cx, -3, cz)
    cam.rotation_euler = (PI / 2, 0, 0)
    s.camera = cam
    def light(name, loc, energy, color, size):
        L = bpy.data.lights.new(name, 'AREA')
        L.energy = energy
        L.color = color
        L.size = size
        o = bpy.data.objects.new(name, L)
        o.location = loc
        s.collection.objects.link(o)
        o.rotation_euler = (Vector((cx, 0, cz)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', (cx - 1.2, -1.6, cz + 1.4), 220, (1.0, 0.9, 0.78), 1.2)
    light('rim', (cx + 1.4, 1.2, cz + 0.8), 260, (0.62, 0.72, 1.0), 1.0)
    light('fill', (cx + 0.6, -2, cz - 1.0), 40, (1.0, 0.75, 0.55), 2.0)
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

manifest = {}
for slot, fn in BUILD.items():
    for t in range(5):
        aid = f'{slot}_t{t}'
        if ONLY and slot not in ONLY and aid not in ONLY: continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        PARTS.clear()
        fn(t)
        objs = [PARTS[name].build(name) for name in sorted(PARTS)]
        path = os.path.join(OUT, aid + '.glb')
        bpy.ops.export_scene.gltf(
            filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_image_format='JPEG',
            export_jpeg_quality=85
        )
        render_icon(objs, slot, os.path.join(OUT, 'icons', aid + '.png'))
        manifest[aid] = {
            'slot': slot, 'tier': t, 'parts': sorted(PARTS),
            'tris': sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs),
            'kb': round(os.path.getsize(path) / 1024)
        }
        print('ARMOUR', aid, manifest[aid]['tris'], 'tris', manifest[aid]['kb'], 'kb', manifest[aid]['parts'])
mpath = os.path.join(OUT, 'armour.json')
old = {}
if os.path.exists(mpath):
    try:
        old = json.load(open(mpath))
    except Exception:
        old = {}
old.update(manifest)
json.dump(old, open(mpath, 'w'), indent=1)
print('DONE', len(manifest))
