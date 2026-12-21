# Item models for Ravenhold, built procedurally in Blender (no paid assets, fully reproducible).
#
#   blender -b -P tools/blender_items.py -- public/models/items [ids...]
#
# For every weapon and shield base there are three looks that follow the item tiers
# (v0 crude, v1 forged, v2 ornate). Each model is exported as GLB with its grip at the origin
# (the hand holds it there), using the same axes the game uses for the hand-held weapon:
#   blade / shaft / stock along +Z (glTF +Y), blade width along X, front of a shield toward -Y.
# Empties `trail_base` / `trail_tip` mark where the swing trail is drawn.
# Textures (brushed and rusted steel, wood grain, wrapped leather, gold, painted wood) are generated
# here with numpy and embedded. A 128 px transparent icon is rendered next to each model.
import bpy, math, sys, os, json
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from blender_lib import *  # textures, materials, mesh builder
from blender_lib import TEX

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models/items')
ONLY = set(argv[1:])
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)
# ------------------------------------------------------------------ hilts
def grip(B, z0, z1, r, mat='wrap', bands=None, seg=14):
    prof = []
    for i in range(13):
        f = i / 12
        z = z0 + (z1 - z0) * f
        prof.append((r * (1 + 0.12 * math.sin(f * PI)), z))
    lathe(B, prof, mat, seg)
    for bz in (bands or []):
        lathe(
            B, [(r * 1.12, bz - 0.006), (r * 1.22, bz - 0.003), (r * 1.22, bz + 0.003), (r * 1.12, bz + 0.006)],
            'gold' if mat != 'leather' else 'iron', seg
        )
def pommel(B, z, kind, mat, s=1.0):
    if kind == 'wheel':
        lathe(
            B,
            [
                (0.0, z - 0.02 * s), (0.026 * s, z - 0.018 * s), (0.034 * s, z - 0.008 * s), (0.034 * s, z + 0.008 * s),
                (0.026 * s, z + 0.018 * s), (0.0, z + 0.02 * s)
            ],
            mat, 18, sy=0.55
        )
    elif kind == 'nut':
        lathe(
            B,
            [
                (0, z - 0.045 * s), (0.016 * s, z - 0.04 * s), (0.026 * s, z - 0.02 * s), (0.028 * s, z),
                (0.022 * s, z + 0.015 * s), (0.012 * s, z + 0.022 * s), (0, z + 0.024 * s)
            ],
            mat, 16
        )
    elif kind == 'ball':
        lathe(
            B,
            [(0, z - 0.03 * s)] + [(math.sin(a) * 0.03 * s, z - math.cos(a) * 0.03 * s) for a in np.linspace(0.3, PI - 0.3, 7)] + [(0, z + 0.03 * s)],
            mat, 16
        )
    elif kind == 'faceted':
        lathe(
            B,
            [
                (0, z - 0.04 * s), (0.02 * s, z - 0.035 * s), (0.034 * s, z - 0.01 * s), (0.034 * s, z + 0.01 * s),
                (0.02 * s, z + 0.03 * s), (0, z + 0.036 * s)
            ],
            mat, 8
        )
def guard(B, z, half, mat, curve=0.0, thick=0.014, height=0.022, ends='ball', droop=0.0, seg=10):
    path = [(x, 0, z + curve * (x / half) ** 2 - droop * abs(x / half) ** 3) for x in np.linspace(-half, half, 17)]
    sweep(
        B, path, lambda t: (thick / 2 * (1 + 0.3 * (1 - abs(t - 0.5) * 2)), height / 2 * (1 - 0.25 * abs(t - 0.5) * 2)),
        mat, seg, up=(0, 0, 1)
    )
    for sx in (-1, 1):
        ex, ez = sx * half, z + curve - droop
        if ends == 'ball':
            lathe(
                B, [(0, ez - 0.014), (0.012, ez - 0.01), (0.015, ez), (0.012, ez + 0.01), (0, ez + 0.014)], mat, 12,
                M=Matrix.Translation((ex, 0, 0))
            )
        elif ends == 'scroll':
            sweep(
                B,
                [(ex + sx * 0.012 * math.sin(a), 0, ez + 0.012 - 0.012 * math.cos(a)) for a in np.linspace(0, PI * 1.4, 9)],
                lambda t: (0.006, 0.006), mat, 8
            )
    # central block (langet) where blade meets guard
    box(B, 0.03, thick * 1.2, height * 1.6, mat, at=(0, 0, z + 0.004))

# ------------------------------------------------------------------ items
def sword1(v):
    B = Builder()
    if v == 0:
        grip(B, -0.06, 0.06, 0.017, 'leather')
        pommel(B, -0.075, 'wheel', 'iron')
        guard(B, 0.072, 0.085, 'iron', ends='none', height=0.018)
        blade(B, 0.66, 0.048, 0.04, 0.008, 0.12, 'rust', z0=0.08)
        top = 0.74
    elif v == 1:
        grip(B, -0.06, 0.06, 0.017, 'wrap', bands=[-0.05, 0.05])
        pommel(B, -0.08, 'nut', 'steel')
        guard(B, 0.072, 0.1, 'steel', curve=-0.012, ends='ball')
        blade(B, 0.76, 0.052, 0.03, 0.009, 0.16, 'steel', z0=0.08, fuller=0.45)
        top = 0.84
    else:
        grip(B, -0.06, 0.06, 0.017, 'wrap', bands=[-0.05, 0, 0.05])
        pommel(B, -0.08, 'faceted', 'gold', 1.15)
        lathe(B, [(0, -0.094), (0.011, -0.09), (0.011, -0.083), (0, -0.08)], 'gemRed', 10)
        guard(B, 0.072, 0.11, 'gold', curve=0.03, ends='scroll')
        blade(B, 0.8, 0.056, 0.034, 0.009, 0.17, 'black', z0=0.08, fuller=0.5)
        for i in range(6):
            box(B, 0.006, 0.002, 0.03, 'glowBlue', at=(0, 0.0034, 0.16 + i * 0.07))
            box(B, 0.006, 0.002, 0.03, 'glowBlue', at=(0, -0.0034, 0.16 + i * 0.07))
        top = 0.88
    ob = B.build('sword1_v%d' % v)
    finish(ob, 0.2, top - 0.05)
    return ob

def sword2(v):
    B = Builder()
    if v == 0:
        grip(B, -0.06, 0.18, 0.019, 'leather')
        pommel(B, -0.08, 'ball', 'iron', 1.1)
        guard(B, 0.19, 0.15, 'iron', ends='none', height=0.022)
        blade(B, 0.98, 0.062, 0.048, 0.01, 0.16, 'rust', z0=0.2)
        top = 1.18
    elif v == 1:
        grip(B, -0.06, 0.18, 0.019, 'wrap', bands=[0.06])
        pommel(B, -0.085, 'nut', 'steel', 1.2)
        guard(B, 0.19, 0.17, 'steel', curve=-0.02, ends='ball', height=0.024)
        # leather-wrapped ricasso
        lathe(B, [(0.012, 0.2), (0.014, 0.3)], 'leather', 10, sx=2.3, sy=1.0)
        # parry hooks
        for s in (-1, 1):
            sweep(
                B, [(s * 0.03, 0, 0.3), (s * 0.06, 0, 0.31), (s * 0.075, 0, 0.29)], lambda t: (0.006, 0.006), 'steel', 8
            )
        blade(B, 1.05, 0.06, 0.036, 0.011, 0.2, 'steel', z0=0.2, fuller=0.4)
        top = 1.25
    else:
        grip(B, -0.06, 0.18, 0.019, 'wrap', bands=[0.0, 0.06, 0.12])
        pommel(B, -0.085, 'faceted', 'gold', 1.4)
        guard(B, 0.19, 0.2, 'gold', curve=0.05, ends='scroll', height=0.026)
        blade(B, 1.08, 0.066, 0.04, 0.011, 0.2, 'black', z0=0.2, wave=0.008, fuller=0.35)
        for i in range(8):
            box(B, 0.007, 0.002, 0.04, 'glowRed', at=(0, 0.004, 0.3 + i * 0.09))
            box(B, 0.007, 0.002, 0.04, 'glowRed', at=(0, -0.004, 0.3 + i * 0.09))
        top = 1.28
    ob = B.build('sword2_v%d' % v)
    finish(ob, 0.35, top - 0.06)
    return ob

def hammer(v):
    B = Builder()
    shaft = 'wood' if v == 0 else 'darkwood'
    lathe(B, [(0.0, -0.12), (0.024, -0.118), (0.025, -0.1), (0.022, 0.4), (0.021, 0.86), (0.0, 0.88)], shaft, 12)
    grip(B, -0.09, 0.14, 0.026, 'wrap' if v else 'leather')
    if v == 0:  # mallet: banded wooden drum
        M = Matrix.Translation((0, 0, 0.9)) @ Matrix.Rotation(PI / 2, 4, 'Y')
        lathe(
            B, [(0, -0.15), (0.07, -0.148), (0.075, -0.12), (0.075, 0.12), (0.07, 0.148), (0, 0.15)], 'paleWood', 20,
            M=M
        )
        for z in (-0.11, 0.11):
            lathe(B, [(0.077, z - 0.015), (0.081, z - 0.01), (0.081, z + 0.01), (0.077, z + 0.015)], 'iron', 20, M=M)
        top = 0.97
    elif v == 1:  # war maul: forged block with langets
        box(B, 0.28, 0.14, 0.15, 'iron', at=(0, 0, 0.92), c=0.012)
        for s in (-1, 1):
            box(B, 0.03, 0.15, 0.16, 'iron', at=(s * 0.155, 0, 0.92), c=0.008)
        for s in (-1, 1):
            box(B, 0.012, 0.006, 0.3, 'iron', at=(0, s * 0.024, 0.72))
        box(B, 0.3, 0.16, 0.02, 'steel', at=(0, 0, 0.84), c=0.004)
        top = 1.0
    else:  # doom hammer: flanged black head, gold trim, spikes, glowing core
        box(B, 0.3, 0.16, 0.16, 'black', at=(0, 0, 0.92), c=0.012)
        for k in range(6):
            a = k * PI / 3 + PI / 6
            R = Matrix.Translation((0, 0, 0.92)) @ Matrix.Rotation(a, 4, 'X')
            prism(B, [(-0.13, -0.008), (0.13, -0.008), (0.1, 0.008), (-0.1, 0.008)], 0.06, 0.15, 'black', c=0.003, M=R)
        for s in (-1, 1):
            lathe(
                B, [(0.085, 0), (0.085, 0.014), (0.06, 0.024), (0, 0.024)], 'gold', 16,
                M=Matrix.Translation((s * 0.15, 0, 0.92)) @ Matrix.Rotation(s * PI / 2, 4, 'Y')
            )
        lathe(B, [(0.035, 0.99), (0.022, 1.06), (0, 1.16)], 'black', 8)
        lathe(
            B, [(0.03, 0), (0.015, 0.06), (0, 0.12)], 'black', 8,
            M=Matrix.Translation((0, 0, 0.92)) @ Matrix.Rotation(-PI / 2, 4, 'X') @ Matrix.Translation((0, 0, 0.06))
        )
        for s in (-1, 1):
            box(B, 0.024, 0.004, 0.1, 'glowRed', at=(0, s * 0.081, 0.92))
        box(B, 0.32, 0.18, 0.02, 'gold', at=(0, 0, 0.835), c=0.004)
        top = 1.1
    ob = B.build('hammer_v%d' % v)
    finish(ob, 0.72, top)
    return ob

def bow(v):
    B = Builder()
    H = [1.14, 1.4, 1.34][v]
    belly = [0.12, 0.1, 0.13][v]
    mat = ['wood', 'paleWood', 'darkwood'][v]
    def limb_x(s):
        x = -belly * (1 - s * s)
        # recurved tips
        if v == 2 and abs(s) > 0.72:
            x += 0.11 * ((abs(s) - 0.72) / 0.28) ** 2
        return x + belly  # grip at x = 0
    pts = [(limb_x(s), 0, s * H / 2) for s in np.linspace(-1, 1, 41)]
    sweep(B, pts, lambda t: (0.022 - 0.014 * abs(t - 0.5) * 2, 0.017 - 0.008 * abs(t - 0.5) * 2), mat, 10)
    lathe(B, [(0.0, -0.075), (0.026, -0.07), (0.027, 0), (0.026, 0.07), (0.0, 0.075)], 'wrap', 14, sx=1.0, sy=0.85)
    tipx = limb_x(1.0)
    for s in (-1, 1):
        z = s * H / 2
        if v >= 1:
            lathe(
                B, [(0.012, 0), (0.009, 0.03), (0.0, 0.045)], 'gold' if v == 2 else 'leather', 8,
                M=Matrix.Translation((tipx, 0, z)) @ Matrix.Rotation(0 if s > 0 else PI, 4, 'X')
            )
        if v == 2:
            lathe(
                B, [(0.019, -0.012), (0.021, 0), (0.019, 0.012)], 'gold', 12,
                M=Matrix.Translation((limb_x(s * 0.45), 0, s * H * 0.225)), cap0=False, cap1=False
            )
    sx = tipx + 0.004
    sweep(B, [(sx, 0, -H / 2 + 0.03), (sx, 0, H / 2 - 0.03)], lambda t: (0.0022, 0.0022), 'string', 5)
    ob = B.build('bow_v%d' % v)
    finish(ob, 0, 0)
    return ob

def crossbow(v):
    B = Builder()
    stock = ['wood', 'darkwood', 'black' if False else 'darkwood'][v]
    # stock: chamfered beam with a deeper butt; top (+Y) has the bolt groove rail
    prism(B, rect(0.05, 0.06, 0.012), -0.18, 0.5, stock, c=0.008)
    prism(B, rect(0.055, 0.1, 0.014), -0.2, -0.04, stock, c=0.01, M=Matrix.Translation((0, -0.018, 0)))
    box(B, 0.012, 0.01, 0.46, 'iron', at=(0, 0.033, 0.25))
    box(B, 0.01, 0.06, 0.012, 'iron', at=(0, -0.05, 0.06))                      # trigger lever
    prod_mat = ['wood', 'steel', 'steel'][v]
    span = [0.3, 0.34, 0.36][v]
    prod = [(x, 0.0, 0.46 - 0.12 * (x / span) ** 2) for x in np.linspace(-span, span, 25)]
    sweep(
        B, prod, lambda t: (0.012 + 0.008 * (1 - abs(t - 0.5) * 2), 0.009 + 0.004 * (1 - abs(t - 0.5) * 2)), prod_mat,
        8, up=(0, 1, 0)
    )
    box(B, 0.07, 0.07, 0.05, 'iron', at=(0, 0, 0.47), c=0.01)                    # prod housing
    tip = [(-span, 0.0, 0.34), (span, 0.0, 0.34)]
    nut = (0, 0.04, 0.12)
    for tx, ty, tz in tip:
        sweep(B, [(tx, 0.0, tz), (nut[0], nut[1], nut[2])], lambda t: (0.002, 0.002), 'string', 5)
    if v >= 1:  # stirrup
        sweep(
            B,
            [(0.06 * math.sin(a), 0, 0.5 + 0.09 * (1 - math.cos(a)) / 2 + 0.04 * math.sin(a / 2) ** 2) for a in np.linspace(-PI, PI, 17)],
            lambda t: (0.007, 0.007), 'iron', 8
        )
    if v == 2:
        for z in (-0.12, 0.05, 0.3):
            box(B, 0.054, 0.064, 0.012, 'gold', at=(0, 0, z), c=0.003)
        lathe(
            B, [(0, 0), (0.014, 0.004), (0, 0.008)], 'gold', 10,
            M=Matrix.Translation((0.027, 0, -0.12)) @ Matrix.Rotation(PI / 2, 4, 'Y')
        )
    ob = B.build('crossbow_v%d' % v)
    finish(ob, 0, 0)
    return ob

def shield(v):
    B = Builder()
    R90 = Matrix.Rotation(PI / 2, 4, 'X')   # build facing +Z, then turn so the face looks toward -Y
    if v == 0:  # buckler: domed planks, iron rim and boss
        lathe(
            B,
            [(0.0, -0.012), (0.22, -0.012), (0.24, 0.0)] + [(r, 0.045 * (1 - (r / 0.245) ** 2) ** 0.7) for r in np.linspace(0.235, 0.03, 8)] + [(0.0, 0.046)],
            'paleWood', 32, M=R90
        )
        lathe(
            B, [(0.23, -0.014), (0.255, -0.006), (0.258, 0.008), (0.235, 0.016)], 'iron', 32, M=R90, cap0=False,
            cap1=False
        )
        lathe(B, [(0.07, 0.03), (0.065, 0.06), (0.04, 0.085), (0, 0.092)], 'iron', 20, M=R90)
        for k in range(8):
            lathe(
                B, [(0, 0.0), (0.008, 0.002), (0, 0.009)], 'iron', 6,
                M=R90 @ Matrix.Rotation(k * PI / 4, 4, 'Z') @ Matrix.Translation((0.2, 0, 0.012))
            )
    else:
        tall = 0.62 if v == 1 else 0.72
        wide = 0.5 if v == 1 else 0.54
        # heater outline, polar-gridded so the face can bow outward
        top, bot = tall * 0.42, tall * 0.58
        out = [(-wide / 2 + wide * i / 10, top) for i in range(10)]                               # top edge
        # right side down
        out += [(wide / 2 * math.cos(s * PI / 2) ** 0.55, top - (top + bot) * s) for s in np.linspace(0, 1, 20, endpoint=False)]
        # point, left side up
        out += [(-wide / 2 * math.cos(s * PI / 2) ** 0.55, top - (top + bot) * s) for s in np.linspace(1, 0, 20, endpoint=False)]
        bow_k = 0.18
        def bend(x, y, z):
            return (x, y, z + bow_k * (wide / 2) ** 2 - bow_k * x * x)
        face = 'paintRed' if v == 1 else 'paintBlack'
        rings = [[bend(x * f, y * f, 0.02) for x, y in out] for f in (0.0001, 0.35, 0.7, 1.0)]
        B.loft([[bend(0, 0, 0.02)]] + rings[1:], face, cap0=False, cap1=False, M=R90)
        back = [[bend(x * f, y * f, -0.012) for x, y in out] for f in (1.0, 0.7, 0.35)] + [[bend(0, 0, -0.012)]]
        B.loft(back, 'wood', cap0=False, cap1=False, M=R90)
        B.loft(
            [[bend(x, y, 0.02) for x, y in out], [bend(x, y, -0.012) for x, y in out]], 'wood', cap0=False, cap1=False,
            M=R90
        )
        rim = [bend(x, y, 0.004) for x, y in out] + [bend(*out[0], 0.004)]
        sweep(B, rim, lambda t: (0.013, 0.018), 'iron' if v == 1 else 'gold', 8, up=(0, 0, 1), cap=False, M=R90)
        emb = 'gold' if v == 1 else 'steel'
        if v == 1:  # painted gold cross, raised slightly
            for w, h, cy in ((0.07, tall * 0.8, -tall * 0.06), (wide * 0.82, 0.07, tall * 0.14)):
                prism(
                    B, rect(w, h, 0.006), 0.0, 0.008, emb, c=0.002,
                    M=R90 @ Matrix.Translation((0, cy, bow_k * (wide / 2) ** 2 + 0.016))
                )
        else:       # steel cross pattée on black, rivets
            arm = [(-0.03, 0.0), (0.03, 0.0), (0.07, 0.2), (-0.07, 0.2)]
            for k in range(4):
                M2 = R90 @ Matrix.Translation((0, 0.03, bow_k * (wide / 2) ** 2 + 0.018)) @ Matrix.Rotation(k * PI / 2, 4, 'Z')
                prism(B, arm, 0.0, 0.01, emb, c=0.003, M=M2)
            for x, y in out[::4]:
                lathe(
                    B, [(0, 0), (0.009, 0.003), (0, 0.011)], 'gold', 6,
                    M=R90 @ Matrix.Translation((x * 0.88, y * 0.88, bend(x * 0.88, 0, 0.02)[2]))
                )
        lathe(
            B, [(0.06, 0.0), (0.055, 0.03), (0.03, 0.05), (0, 0.055)], 'steel' if v == 1 else 'gold', 20,
            M=R90 @ Matrix.Translation((0, 0.03, bow_k * (wide / 2) ** 2 + 0.018))
        )
        # arm straps on the back
        for z in (-0.12, 0.08):
            box(B, 0.04, 0.012, 0.14, 'leather', at=(0, 0.022, z))
    ob = B.build('shield_v%d' % v)
    ob.location = (0, 0, 0)
    # strap side sits at +Y; the arm holds it there
    return ob

BUILD = {'sword1': sword1, 'sword2': sword2, 'hammer': hammer, 'bow': bow, 'crossbow': crossbow, 'shield': shield}

# ------------------------------------------------------------------ export and icon
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    TEXIMG = None

def render_icon(ob, base, path):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = int(os.environ.get('ICON_SIZE', 128))
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = 0.35
    # metals need something to reflect
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.43, 0.47, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0
    s.world = world
    # pose: long items run diagonally, crossbow shows its top, shields face the camera
    rot = Matrix.Identity(4)
    if base == 'crossbow':
        rot = Matrix.Rotation(PI, 4, 'Z')
    if base != 'shield':
        rot = Matrix.Rotation(-PI / 4, 4, 'Y') @ rot
    rot = Matrix.Rotation(math.radians(14), 4, 'X') @ Matrix.Rotation(math.radians(-10), 4, 'Z') @ rot
    ob.matrix_world = rot
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    xs, zs = [p.x for p in pts], [p.z for p in pts]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    span = max(max(xs) - min(xs), max(zs) - min(zs)) * 1.1
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = span
    cam.location = (cx, -3, cz)
    cam.rotation_euler = (PI / 2, 0, 0)
    s.camera = cam
    def light(name, kind, loc, energy, color, size=1.0):
        L = bpy.data.lights.new(name, kind)
        L.energy = energy
        L.color = color
        if kind == 'AREA':
            L.size = size
        o = bpy.data.objects.new(name, L)
        o.location = loc
        s.collection.objects.link(o)
        d = Vector((cx, 0, cz)) - Vector(loc)
        o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    light('key', 'AREA', (cx - 1.2, -1.6, cz + 1.4), 220, (1.0, 0.9, 0.78), 1.2)
    light('rim', 'AREA', (cx + 1.4, 1.2, cz + 0.8), 260, (0.62, 0.72, 1.0), 1.0)
    light('fill', 'AREA', (cx + 0.6, -2, cz - 1.0), 40, (1.0, 0.75, 0.55), 2.0)
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)

manifest = {}
for base, fn in BUILD.items():
    for v in range(3):
        iid = f'{base}_v{v}'
        if ONLY and base not in ONLY and iid not in ONLY: continue
        reset()
        ob = fn(v)
        bpy.ops.object.select_all(action='DESELECT')
        path = os.path.join(OUT, iid + '.glb')
        bpy.ops.export_scene.gltf(
            filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_image_format='JPEG',
            export_jpeg_quality=85
        )
        render_icon(ob, base, os.path.join(OUT, 'icons', iid + '.png'))
        manifest[iid] = {
            'base': base, 'variant': v, 'tris': sum(len(p.vertices) - 2 for p in ob.data.polygons),
            'kb': round(os.path.getsize(path) / 1024)
        }
        print('ITEM', iid, manifest[iid])

mpath = os.path.join(OUT, 'items.json')
old = {}
if os.path.exists(mpath):
    try:
        old = json.load(open(mpath))
    except Exception:
        old = {}
old.update(manifest)
json.dump(old, open(mpath, 'w'), indent=1)
print('DONE', len(manifest))
