# Ravenhold's town buildings (Dark fantasy), built in Blender to each building's exact footprint:
# stone plinths, masonry and limewashed walls, real half-timber framing, jettied upper floors on brackets,
# recessed windows with sills, shutters and lit panes, plank doors, tiled roofs laid course by course with
# ridge tiles and moss, chimneys with pots. One GLB holds every building (shared textures).
#
#   node -e "..." > assets/buildings.json   (npm run buildings does both steps)
#   blender -b -P tools/blender_buildings.py -- assets/buildings.json public/models
#
# Axes: Blender Z up; game x = Blender x, game z = -Blender y (south = game +z = Blender -y).
# Material names the game looks for: glassLit (night glow), roof / plaster (tinted per building), smoke_* empties.
import bpy, bmesh, math, sys, os, json, random
import numpy as np
from mathutils import Vector, Matrix

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT = argv[0], os.path.abspath(argv[1])
ONLY = set(argv[2:])
PI, TAU = math.pi, math.tau
FH = 3.0
R = 512

# ------------------------------------------------------------------ textures (tileable, numpy)
def noise(cells, seed, size=R):
    g = np.random.default_rng(seed).random((cells, cells))
    p = np.arange(size) * cells / size
    i0 = np.floor(p).astype(int)
    f = p - i0
    f = f * f * (3 - 2 * f)
    i1 = (i0 + 1) % cells
    a, b, c, d = g[np.ix_(i0, i0)], g[np.ix_(i0, i1)], g[np.ix_(i1, i0)], g[np.ix_(i1, i1)]
    fx, fy = f[None, :], f[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(cells, seed, oct=4):
    s, amp, tot = 0, 1.0, 0
    for o in range(oct):
        s = s + noise(cells * 2 ** o, seed + o * 31) * amp
        tot += amp
        amp *= 0.5
    return s / tot
def sm(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)
YS, XS = np.mgrid[0:R, 0:R] / R            # v (rows, 0 = bottom after flip), u

def courses(rows, wmin, wmax, seed, stagger=True):
    """Running-bond blocks: returns (block id, distance to nearest joint in u, in v) per pixel."""
    rng = np.random.default_rng(seed)
    vid = np.floor(YS * rows).astype(int)
    fv = YS * rows - vid
    bid = np.zeros((R, R), int)
    du = np.zeros((R, R))
    for r in range(rows):
        edges = [0.0]
        while edges[-1] < 1.0:
            edges.append(edges[-1] + rng.uniform(wmin, wmax))
        edges = np.array(edges) / edges[-1]
        shift = rng.uniform(0, 1) if stagger else 0
        u = (XS[vid == r] + shift) % 1.0
        k = np.searchsorted(edges, u, side='right') - 1
        bid[vid == r] = r * 100 + k
        du[vid == r] = np.minimum(u - edges[k], edges[k + 1] - u) / (edges[k + 1] - edges[k] + 1e-6) * (edges[k + 1] - edges[k]) * rows
    dv = np.minimum(fv, 1 - fv)
    return bid, du, dv

def tex_stone():
    bid, du, dv = courses(6, 0.09, 0.2, 3)
    j = np.minimum(du, dv)
    block = sm(0.02, 0.09, j)
    rnd = np.random.default_rng(5).random(100000)[bid % 100000]
    n = fbm(16, 7)
    f = fbm(64, 9)
    base = 0.42 + (rnd - 0.5) * 0.14 + (n - 0.5) * 0.12 + (f - 0.5) * 0.08
    face = base * (0.78 + 0.22 * sm(0.0, 0.25, j))
    col = np.stack([face * 1.06, face * 1.0, face * 0.9], -1)
    mortar = np.stack([0.24 + f * 0.06] * 3, -1) * np.array([1.05, 1.0, 0.9])
    col = col * block[..., None] + mortar * (1 - block[..., None])
    grime = sm(0.55, 0.85, fbm(6, 13))
    col *= (1 - grime[..., None] * 0.3)
    return col, block * (0.5 + 0.5 * sm(0.0, 0.3, j)) + (f - 0.5) * 0.15

def tex_plaster():
    n = fbm(8, 21)
    f = fbm(64, 22)
    streak = fbm(2, 23)[None, :] * 0 + noise(48, 24)[:1, :].repeat(R, 0)
    drip = sm(0.62, 0.9, noise(40, 25) * 0.4 + streak * 0.6) * (1 - YS)                  # rain streaks running down
    # bare patches showing stone
    patch = sm(0.77, 0.82, fbm(4, 26)) * 0.85
    l = 0.84 + (n - 0.5) * 0.12 + (f - 0.5) * 0.05 - drip * 0.18
    col = np.stack([l * 1.0, l * 0.97, l * 0.9], -1)
    st = np.stack([0.5, 0.47, 0.42], -1) * (0.8 + f[..., None] * 0.4)
    col = col * (1 - patch[..., None]) + st * patch[..., None]
    return col, 0.5 + (f - 0.5) * 0.3 - patch * 0.2

def tex_timber():
    g = noise(6, 31) * 0.5 + noise(60, 32)[:, :1].repeat(R, 1) * 0.5                     # grain along u
    ring = 0.5 + 0.5 * np.sin((YS * 40 + g * 6) * TAU)
    l = 0.2 + ring * 0.05 + (fbm(32, 33) - 0.5) * 0.06
    return np.stack([l * 1.15, l * 0.92, l * 0.72], -1), ring * 0.5

def tex_planks():
    k = np.floor(XS * 6).astype(int)
    fu = XS * 6 - k
    seam = sm(0.0, 0.06, np.minimum(fu, 1 - fu))
    rnd = np.random.default_rng(41).random(16)[k % 16]
    grain = 0.5 + 0.5 * np.sin((XS * 90 + noise(8, 42) * 4) * TAU)
    l = (0.3 + rnd * 0.08 + grain * 0.04) * (0.55 + 0.45 * seam)
    return np.stack([l * 1.12, l * 0.9, l * 0.68], -1), seam * 0.7 + grain * 0.1

def tex_tiles(slate=False):
    rows, w = (8, 0.11) if not slate else (9, 0.085)
    bid, du, dv = courses(rows, w * 0.85, w * 1.15, 51 if not slate else 55)
    vid = np.floor(YS * rows)
    fv = YS * rows - vid
    rnd = np.random.default_rng(52).random(100000)[bid % 100000]
    n = fbm(12, 53)
    f = fbm(64, 54)
    lip = sm(0.0, 0.12, fv)                                   # shadow under the tile above (rows overlap downwards)
    seam = sm(0.0, 0.05, du)
    if slate:
        base = 0.36 + (rnd - 0.5) * 0.1 + (f - 0.5) * 0.06
        col = np.stack([base * 0.92, base * 0.97, base * 1.08], -1)
    else:
        base = 0.66 + (rnd - 0.5) * 0.18 + (f - 0.5) * 0.08
        col = np.stack([base * 1.0, base * 0.9, base * 0.82], -1)
    col *= (0.55 + 0.45 * lip * seam)[..., None]
    moss = sm(0.55, 0.68, fbm(3, 56) * 0.75 + n * 0.25) * (0.5 + 0.5 * (1 - fv))
    mc = np.stack([0.26, 0.32, 0.12], -1) * (0.7 + f[..., None] * 0.6)
    col = col * (1 - moss[..., None] * 0.85) + mc * moss[..., None] * 0.85
    return col, fv * 0.6 * seam + moss * 0.15

def tex_iron():
    f = fbm(32, 61)
    l = 0.16 + (f - 0.5) * 0.08
    return np.stack([l, l * 0.98, l * 0.95], -1), f

def tex_clock():
    cx = XS - 0.5
    cy = YS - 0.5
    r = np.hypot(cx, cy)
    a = np.arctan2(cy, cx)
    face = 1 - sm(0.47, 0.48, r)
    l = 0.82 - (fbm(16, 71) - 0.5) * 0.12
    col = np.stack([l, l * 0.94, l * 0.8], -1)
    ring = sm(0.42, 0.43, r) * (1 - sm(0.46, 0.47, r))
    ticks = (np.abs(((a / TAU * 12) % 1) - 0.5) > 0.47) * sm(0.34, 0.35, r) * (1 - sm(0.41, 0.42, r))
    def hand(ang, ln, w):
        d = np.array([math.cos(ang), math.sin(ang)])
        t = cx * d[0] + cy * d[1]
        o = np.abs(-cx * d[1] + cy * d[0])
        return (t > -0.03) * (t < ln) * (o < w)
    ink = np.clip(
        ring + ticks + hand(PI / 2 - 2 * PI / 12 * 2, 0.25, 0.018) + hand(PI / 2 - 2 * PI * 0.62, 0.36, 0.011), 0, 1
    )
    col = col * (1 - ink[..., None]) + np.array([0.12, 0.1, 0.08]) * ink[..., None]
    col = col * face[..., None] + np.array([0.3, 0.28, 0.25]) * (1 - face[..., None])
    return col, face * 0.3 + ink * 0.2

def normal_from(h, k):
    dx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    n = np.stack([-dx * k, -dy * k, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5
def image(name, arr, non_color=False):
    img = bpy.data.images.new(name, R, R, alpha=False)
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    px = np.ones((R, R, 4), np.float32)
    px[..., :3] = np.clip(arr, 0, 1)
    img.pixels.foreach_set(px.ravel())
    img.pack()
    return img

# key: (texture fn, metres per repeat, roughness, metallic, normal strength)
SPEC = {'stone': (tex_stone, 2.2, 0.9, 0, 6), 'plaster': (tex_plaster, 3.0, 0.95, 0, 2), 'timber': (tex_timber, 1.2, 0.8, 0, 3),
        'wood': (tex_planks, 1.0, 0.8, 0, 4), 'roof': (
            lambda: tex_tiles(False), 1.6, 0.8, 0, 8
        ), 'slate': (lambda: tex_tiles(True), 1.4, 0.6, 0, 8),
        'iron': (tex_iron, 0.5, 0.45, 0.8, 1), 'clock': (tex_clock, 0, 0.7, 0, 1),
        'glass': (None, 1, 0.08, 0.5, 0), 'glassLit': (None, 1, 0.1, 0.4, 0), 'dark': (None, 1, 1.0, 0, 0), 'flowers': (None, 1, 0.8, 0, 0), 'leaves': (None, 1, 0.85, 0, 0)}
FLATC = {
    'glass': (0.035, 0.045, 0.05), 'glassLit': (0.05, 0.045, 0.035), 'dark': (0.012, 0.01, 0.009),
    'flowers': (0.6, 0.12, 0.1), 'leaves': (0.06, 0.11, 0.035)
}
# Photo scans (Poly Haven, CC0; toned by tools/building_textures.py into assets/tex/buildings/) replace the
# painted textures for these surfaces: (metres per repeat, normal strength)
PHOTO = {
    'stone': (2.5, 1.0), 'plaster': (2.0, 0.8), 'timber': (1.6, 1.0), 'wood': (1.6, 1.0), 'roof': (3.0, 1.0),
    'slate': (2.4, 1.0)
}
TEXDIR = os.path.join(
    os.path.dirname(os.path.abspath(sys.argv[sys.argv.index('-P') + 1])), '..', 'assets', 'tex', 'buildings'
)
PHOTO = {k: v for k, v in PHOTO.items() if os.path.exists(os.path.join(TEXDIR, k + '_c.jpg'))}
SCALE = {k: (PHOTO[k][0] if k in PHOTO else v[1]) for k, v in SPEC.items()}
def photo_image(name, non_color=False):
    img = bpy.data.images.load(os.path.join(TEXDIR, name + '.jpg'))
    img.name = name
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    img.pack()
    return img
def material(key):
    m = bpy.data.materials.get(key)
    if m: return m
    fn, _, rough, metal, nk = SPEC[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if key in PHOTO:
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = photo_image(key + '_c')
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = photo_image(key + '_n', True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = PHOTO[key][1]
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    elif fn:
        # image rows go bottom-up
        c, h = fn()
        c = c[::-1]
        h = h[::-1]
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image(key + '_c', c)
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        tn = nt.nodes.new('ShaderNodeTexImage')
        tn.image = image(key + '_n', normal_from(h, nk), True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    else:
        p.inputs['Base Color'].default_value = (*FLATC[key], 1)
    # ivy leaves are single cards, seen from either side
    if key == 'leaves':
        m.use_backface_culling = False
    return m

# ------------------------------------------------------------------ geometry
class Mesh:
    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []
    def mi(self, k):
        if k not in self.mats:
            self.mats.append(k)
        return self.mats.index(k)
    def box(self, M, c, size, mat, rot=None):
        """Box of size (x, y, z) centred at local c in frame M; rot = extra local rotation matrix."""
        T = Matrix.Translation(c) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*size, 1)) @ Matrix.Scale(1.0, 4)
        r = bmesh.ops.create_cube(self.bm, size=1.0, matrix=M @ T)
        for f in {f for v in r['verts'] for f in v.link_faces}:
            f.material_index = self.mi(mat)
    def poly(self, pts, mat, thick=0.0, normal=None):
        """A flat polygon (world points), optionally extruded along its normal (gable walls)."""
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs)
        f.material_index = self.mi(mat)
        if thick:
            r = bmesh.ops.extrude_face_region(self.bm, geom=[f])
            nv = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
            nrm = normal or f.normal
            bmesh.ops.translate(self.bm, verts=nv, vec=-nrm * thick)
            for g in r['geom']:
                if isinstance(g, bmesh.types.BMFace):
                    g.material_index = self.mi(mat)
        return f
    def quad(self, M, c, w, h, mat, rot=None):
        """A single flat card (two triangles) in the local XZ plane, facing local +Y: for leaves (its material is two-sided)."""
        T = M @ Matrix.Translation(c) @ (rot or Matrix.Identity(4))
        vs = [self.bm.verts.new(T @ Vector(p)) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
        self.bm.faces.new(vs).material_index = self.mi(mat)
    def cyl(self, M, c, r, h, mat, seg=10, rot=None):
        T = Matrix.Translation(c) @ (rot or Matrix.Identity(4))
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h, matrix=M @ T)
        for f in {f for v in res['verts'] for f in v.link_faces}:
            f.material_index = self.mi(mat)
    def finish(self, name):
        bm = self.bm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        uv = bm.loops.layers.uv.new('UVMap')
        for f in bm.faces:
            n = f.normal
            key = self.mats[f.material_index]
            s = SCALE.get(key, 1.0)
            if key == 'clock':   # one dial per face
                c = f.calc_center_median()
                u0 = Vector((-n.y, n.x, 0)).normalized() if abs(n.z) < 0.9 else Vector((1, 0, 0))
                v0 = n.cross(u0)
                ext = max((l.vert.co - c).length for l in f.loops) * 1.42
                for l in f.loops:
                    d = l.vert.co - c
                    l[uv].uv = (0.5 + d.dot(u0) / ext, 0.5 + d.dot(v0) / ext)
                continue
            u = Vector((-n.y, n.x, 0.0))
            u = u.normalized() if u.length > 1e-3 else Vector((1, 0, 0))
            v = n.cross(u)
            for l in f.loops:
                p = l.vert.co
                l[uv].uv = (p.dot(u) / s, p.dot(v) / s)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        for k in self.mats:
            me.materials.append(material(k))
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob

def frame_for(side, W, D, j=0.0):
    """Facade frame: origin at the wall's centre line on the ground, X along the wall (as the game's 'at'), Y outward, Z up."""
    t, n, o = {'s': ((1, 0, 0), (0, -1, 0), (0, -D / 2 - j, 0)), 'n': ((-1, 0, 0), (0, 1, 0), (0, D / 2 + j, 0)),
               'e': ((0, 1, 0), (1, 0, 0), (W / 2 + j, 0, 0)), 'w': ((0, -1, 0), (-1, 0, 0), (-W / 2 - j, 0, 0))}[side]
    M = Matrix(((t[0], n[0], 0, o[0]), (t[1], n[1], 0, o[1]), (0, 0, 1, o[2]), (0, 0, 0, 1)))
    return M, (W if side in 'sn' else D) + 2 * j
def rotY(a):
    return Matrix.Rotation(a, 4, 'Y')
def rotZ(a):
    return Matrix.Rotation(a, 4, 'Z')
def rotX(a):
    return Matrix.Rotation(a, 4, 'X')

# ------------------------------------------------------------------ parts
def window(m, M, a, y, rnd, lit, shutters=True, flower=False, big=False, stone_wall=False):
    w, h = (0.95, 1.35) if not big else (1.1, 1.8)
    m.box(M, (a, 0.0, y), (w - 0.1, 0.04, h - 0.1), 'glassLit' if lit else 'glass')  # panes
    for dx in (-w / 2, w / 2):
        m.box(M, (a + dx, 0.05, y), (0.1, 0.14, h + 0.1), 'timber')
    if stone_wall:   # a dressed stone lintel with a keystone (detail pass)
        m.box(M, (a, 0.07, y + h / 2 + 0.12), (w + 0.55, 0.2, 0.3), 'stone')
        m.box(M, (a, 0.1, y + h / 2 + 0.16), (0.28, 0.24, 0.4), 'stone')
    # lintel
    else:
        m.box(M, (a, 0.05, y + h / 2), (w + 0.2, 0.16, 0.12), 'timber')
    # mullion + transom
    m.box(M, (a, 0.04, y), (0.05, 0.08, h - 0.1), 'timber')
    m.box(M, (a, 0.04, y + h * 0.12), (w - 0.1, 0.08, 0.05), 'timber')
    m.box(M, (a, 0.12, y - h / 2 - 0.05), (w + 0.3, 0.26, 0.1), 'stone')              # sill
    if shutters:
        if rnd.random() < 0.75:   # open, swung back against the wall at an angle
            for sx in (-1, 1):
                m.box(M, (a + sx * (w / 2 + 0.28), 0.13, y), (0.5, 0.05, h), 'wood', rot=rotZ(-sx * 0.35))
        else:
            for sx in (-1, 1):
                m.box(M, (a + sx * w / 4, 0.1, y), (w / 2 - 0.02, 0.05, h - 0.06), 'wood')
    if flower:
        m.box(M, (a, 0.24, y - h / 2 - 0.02), (w, 0.22, 0.2), 'wood')
        for k in range(6):
            m.box(
                M, (a - w / 2 + 0.1 + k * (w - 0.2) / 5, 0.24, y - h / 2 + 0.13), (0.14, 0.14, 0.12),
                'flowers' if k % 2 else 'leaves', rot=rotZ(k)
            )

def door(m, M, a, portal, style):
    if style in ('stone', 'tower'):
        for dx in (-0.85, 0.85):
            m.box(M, (a + dx, 0.08, 1.4), (0.32, 0.3, 2.8), 'stone')
        m.box(M, (a, 0.08, 2.9), (2.0, 0.34, 0.36), 'stone')
    else:
        for dx in (-0.8, 0.8):
            m.box(M, (a + dx, 0.07, 1.35), (0.2, 0.2, 2.7), 'timber')
        m.box(M, (a, 0.07, 2.78), (1.9, 0.22, 0.22), 'timber')
    m.box(M, (a, 0.35, 0.07), (2.0, 0.7, 0.14), 'stone')                              # step
    m.box(M, (a, 0.005, 1.3), (1.4, 0.03, 2.6), 'dark')                               # doorway
    if not portal:   # the game draws portal doors itself (they open into interiors)
        m.box(M, (a, -0.01, 1.28), (1.32, 0.08, 2.55), 'wood')
        for z in (0.5, 1.3, 2.1):
            m.box(M, (a - 0.05, 0.04, z), (1.1, 0.03, 0.07), 'iron')
        m.cyl(M, (a + 0.45, 0.06, 1.2), 0.06, 0.04, 'iron', 8, rot=rotX(PI / 2))

# ---- detail pass: canopies, signs, ivy, rafter ends, gutters, dormers
SIGNS = {'merchant', 'smithy'}
def canopy(m, M, a):
    """A small tiled pent roof on two brackets over the door."""
    m.box(M, (a, 0.48, 3.12), (2.5, 1.05, 0.07), 'roof', rot=rotX(-0.38))
    m.box(M, (a, 0.97, 2.93), (2.55, 0.08, 0.16), 'timber')
    for dx in (-1.05, 1.05):
        m.box(M, (a + dx, 0.42, 2.78), (0.1, 0.1, 0.95), 'timber', rot=rotX(-0.85))   # diagonal strut
        m.box(M, (a + dx, 0.45, 3.0), (0.1, 0.9, 0.1), 'timber')
def shop_sign(m, M, a, z):
    """An iron bracket out from the wall with a board hanging on two chains."""
    m.box(M, (a, 0.55, z), (0.06, 1.1, 0.06), 'iron')
    m.box(M, (a, 0.3, z - 0.28), (0.05, 0.05, 0.6), 'iron', rot=rotX(0.75))
    for dy in (0.32, 0.9):
        m.box(M, (a, dy, z - 0.14), (0.02, 0.02, 0.28), 'iron')
    m.box(M, (a, 0.61, z - 0.6), (0.06, 0.82, 0.58), 'wood')
    m.box(M, (a, 0.61, z - 0.3), (0.08, 0.86, 0.05), 'timber')
def ivy(m, M, L, rnd):
    """A patch of ivy climbing from the ground near one corner of the wall."""
    cx = rnd.choice((-1, 1)) * (L / 2 - rnd.uniform(0.6, 1.4))
    top = rnd.uniform(2.2, 4.2)
    stems = [(cx + rnd.uniform(-0.3, 0.3), rnd.uniform(0.6, 1.0) * top) for _ in range(3)]
    for sx, sh in stems:   # each stem climbs and wanders, leaves crowd round it
        x = sx
        for k in range(int(sh / 0.08)):
            z = 0.25 + k * 0.08
            x += rnd.uniform(-0.06, 0.06)
            for _ in range(2):
                lx = x + rnd.gauss(0, 0.22 + 0.25 * math.sin(min(1, z / sh) * PI))
                if abs(lx) > L / 2 - 0.05: continue
                m.quad(
                    M, (lx, 0.05 + rnd.random() * 0.07, z + rnd.uniform(-0.05, 0.05)), 0.26, 0.22, 'leaves',
                    rot=rotY(rnd.uniform(-1, 1)) @ rotX(rnd.uniform(-0.3, 0.3))
                )
def eave_details(m, F, L, S, H, a, o, jet, rnd, gutter=True):
    """Rafter ends under the eaves on both sides and, on unjettied houses, a gutter and a downpipe."""
    n = max(2, int(L / 0.6))
    for sg in (1, -1):
        for k in range(n + 1):
            x = -L / 2 + k * L / n
            m.box(
                F, (x, sg * (S / 2 + 0.22), H - math.tan(a) * 0.22 - 0.1), (0.1, 0.55, 0.12), 'timber',
                rot=rotX(-sg * a)
            )
        if not gutter: continue
        ey = sg * (S / 2 + o * math.cos(a) + 0.04)
        ez = H - o * math.sin(a) - 0.1
        m.cyl(F, (0, ey, ez), 0.08, L + 2 * o - 0.1, 'iron', 8, rot=rotY(PI / 2))
        px = rnd.choice((-1, 1)) * (L / 2 - 0.25)
        wy = sg * (S / 2 + 0.1)
        # swan neck back to the wall
        m.box(F, (px, (ey + wy) / 2, ez - 0.25), (0.1, abs(ey - wy) + 0.1, 0.1), 'iron', rot=rotX(sg * 0.6))
        m.cyl(F, (px, wy, (ez - 0.4) / 2), 0.06, ez - 0.4, 'iron', 8)
        # spout at the foot
        m.box(F, (px, wy + sg * 0.12, 0.12), (0.14, 0.3, 0.08), 'iron')
def dormer(m, F, x, sg, S, H, rise, a, rnd):
    """A dormer window standing out of the roof halfway up the slope."""
    hd = S / 4
    zr = H + rise * (1 - hd / (S / 2))
    hgt = 1.25
    depth = hgt / math.tan(a) + 0.2
    m.box(F, (x, sg * (hd - depth / 2), zr + hgt / 2 - 0.15), (1.5, depth, hgt + 0.3), 'GABLE')
    Mf = Matrix(((1, 0, 0, 0), (0, sg, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1)))
    W = F @ Matrix.Translation((x, sg * hd, zr)) @ Mf
    m.box(W, (0, 0.0, 0.62), (0.62, 0.04, 0.72), 'glassLit' if rnd.random() < 0.5 else 'glass')
    for dx in (-0.36, 0.36):
        m.box(W, (dx, 0.04, 0.62), (0.1, 0.1, 0.86), 'timber')
    m.box(W, (0, 0.04, 1.05), (0.82, 0.1, 0.1), 'timber')
    m.box(W, (0, 0.08, 0.18), (0.9, 0.18, 0.08), 'timber')
    for sx in (-1, 1):
        m.box(W, (sx * 0.42, -depth / 2 + 0.25, hgt + 0.2), (0.95, depth + 0.4, 0.07), 'roof', rot=rotY(sx * 0.62))
    m.box(W, (0, 0.18, hgt + 0.22), (0.08, 0.1, 0.6), 'timber', rot=rotY(0))
    # bargeboards
    for sx in (-1, 1):
        m.box(W, (sx * 0.4, 0.2, hgt + 0.2), (0.95, 0.06, 0.16), 'timber', rot=rotY(sx * 0.62))

def timber_frame(m, M, L, y0, xs):
    T = 0.16
    def beam(x1, z1, x2, z2, t=T):
        ln = math.hypot(x2 - x1, z2 - z1)
        ang = math.atan2(z2 - z1, x2 - x1)
        m.box(M, ((x1 + x2) / 2, 0.04, y0 + (z1 + z2) / 2), (ln + t * 0.4, 0.09, t), 'timber', rot=rotY(-ang))
    beam(-L / 2, 0.1, L / 2, 0.1)
    beam(-L / 2, FH - 0.1, L / 2, FH - 0.1)
    beam(-L / 2, 0.92, L / 2, 0.92, 0.12)
    posts = [-L / 2 + 0.08, L / 2 - 0.08] + [(xs[i] + xs[i + 1]) / 2 for i in range(len(xs) - 1)]
    for p in posts:
        beam(p, 0.1, p, FH - 0.1)
    for x in xs:
        beam(x - 0.75, 0.15, x + 0.75, 0.88, 0.1)
        beam(x - 0.75, 0.88, x + 0.75, 0.15, 0.1)
    beam(-L / 2 + 0.1, 0.95, -L / 2 + 0.95, FH - 0.15, 0.12)
    beam(L / 2 - 0.1, 0.95, L / 2 - 0.95, FH - 0.15, 0.12)

def roof(m, W, D, H, jet, mat, rnd, chimney=True, dormers=True):
    """Gabled roof laid in tile courses, ridge tiles, bargeboards, gable walls, chimney. Returns the chimney top (or None)."""
    along = W >= D
    L = (W if along else D) + 2 * jet
    S = (D if along else W) + 2 * jet
    rise = S / 2 * 0.85
    o = 0.5
    a = math.atan2(rise, S / 2)
    slope = math.hypot(S / 2, rise) + o
    # roof frame: ridge along local X, slopes towards local +/-Y
    F = Matrix.Identity(4) if along else rotZ(PI / 2)
    step = 0.3
    rows = int(slope / step) + 1
    for sg in (1, -1):
        for r in range(rows):
            d = slope - (r + 0.5) * step                         # distance down from the ridge to this course's centre
            if d < -0.05: continue
            yy = sg * math.cos(a) * d
            zz = H + rise - math.sin(a) * d + 0.06
            # each course tilts a little more: its lower edge stands proud
            tilt = -sg * (a + 0.11)
            m.box(F, (0, yy, zz), (L + 2 * o, step + 0.1, 0.07), mat, rot=rotX(tilt))
        # bargeboards along the gable edges and the eave fascia
        for gx in (-1, 1):
            m.box(
                F, (gx * (L / 2 + o - 0.04), sg * math.cos(a) * slope / 2, H + rise - math.sin(a) * slope / 2 + 0.02),
                (0.08, slope + 0.1, 0.28), 'timber', rot=rotX(-sg * a)
            )
        m.box(F, (0, sg * math.cos(a) * slope, H + rise - math.sin(a) * slope - 0.05), (L + 2 * o, 0.1, 0.22), 'timber')
    eave_details(m, F, L, S, H, a, o, jet, rnd, gutter=jet == 0)
    if dormers and S >= 7.5 and L >= 8:   # dormers on the bigger roofs
        for sg in (1, -1):
            if rnd.random() < 0.7:
                dormer(m, F, rnd.choice((-1, 1)) * L * rnd.uniform(0.05, 0.22), sg, S, H, rise, a, rnd)
    # roof underside (so it looks solid from low angles) and ridge tiles
    for sg in (1, -1):
        m.box(
            F, (0, sg * math.cos(a) * (slope - o) / 2, H + rise / 2 - 0.02),
            (L + 2 * o - 0.1, math.hypot(S / 2, rise) + 0.1, 0.05), 'timber', rot=rotX(-sg * a)
        )
    n = int((L + 2 * o) / 0.42)
    for k in range(n):
        x = -(L / 2 + o) + (k + 0.5) * (L + 2 * o) / n
        m.cyl(F, (x, 0, H + rise + 0.1), 0.15, (L + 2 * o) / n + 0.03, mat, 8, rot=rotY(PI / 2))
    # gable walls (triangles)
    for gx in (-1, 1):
        p = [
            F @ Vector((gx * L / 2, -S / 2, H)), F @ Vector((gx * L / 2, S / 2, H)),
            F @ Vector((gx * L / 2, 0, H + rise))
        ]
        if gx < 0:
            p.reverse()
        m.poly(p, 'GABLE', 0.3)
    top = None
    if chimney:
        cx, cy = L * 0.28 * rnd.choice((-1, 1)), S * 0.18
        chH = rise + 1.5
        m.box(F, (cx, cy, H + chH / 2), (0.8, 0.8, chH), 'stone')
        m.box(F, (cx, cy, H + chH + 0.08), (0.98, 0.98, 0.16), 'stone')
        for px in (-0.18, 0.18):
            m.cyl(F, (cx + px, cy, H + chH + 0.3), 0.11, 0.32, 'roofpot', 8)
        top = F @ Vector((cx, cy, H + chH + 0.5))
    return top

def body(m, bd, rnd):
    W, D, nF, style = bd['w'], bd['d'], bd['floors'], bd['style']
    H = nF * FH
    jet = 0.25 if style == 'timber' else 0.0
    m.box(Matrix.Identity(4), (0, 0, 0.25), (W + 0.4, D + 0.4, 0.5), 'stone')         # plinth
    door_side = bd.get('door', {}).get('side')
    door_at = bd.get('door', {}).get('at', 0)
    for f in range(nF):
        j = jet if f > 0 else 0.0
        y0 = f * FH
        wall = 'stone' if style == 'stone' or (style == 'timber' and f == 0) else 'plaster'
        m.box(Matrix.Identity(4), (0, 0, y0 + FH / 2), (W + 2 * j, D + 2 * j, FH), wall)
        if j:   # jetty: a floor beam band and brackets under the overhang
            m.box(Matrix.Identity(4), (0, 0, y0 + 0.08), (W + 2 * j + 0.14, D + 2 * j + 0.14, 0.26), 'timber')
        # string course
        if style == 'stone' and f > 0:
            m.box(Matrix.Identity(4), (0, 0, y0), (W + 0.16, D + 0.16, 0.2), 'stone')
        for side in 'snew':
            M, L = frame_for(side, W, D, j)
            nWin = max(1, int((L - 0.6) / 2.7))
            xs = [-L / 2 + L * (i + 0.5) / nWin for i in range(nWin)]
            if j:
                for x in [-L / 2 + 0.3] + [(xs[i] + xs[i + 1]) / 2 for i in range(nWin - 1)] + [L / 2 - 0.3]:
                    m.box(M, (x, -j / 2 + 0.02, y0 - 0.25), (0.14, j + 0.05, 0.5), 'timber', rot=rotX(0.0))
            if style == 'timber' and f > 0:
                timber_frame(m, M, L, y0, xs)
            if style == 'plaster':   # stone quoins up the corners
                for q in range(6):
                    for sx in (-1, 1):
                        m.box(
                            M, (sx * (L / 2 - (0.27 if q % 2 else 0.4)), 0.03, y0 + 0.3 + q * 0.5),
                            (0.55 if q % 2 else 0.8, 0.08, 0.45), 'stone'
                        )
            is_door = f == 0 and side == door_side
            for i, x in enumerate(xs):
                if is_door and abs(x - door_at) < 1.5: continue
                window(
                    m, M, x, y0 + (1.55 if f == 0 else 1.7), rnd, rnd.random() < 0.6,
                    flower=f > 0 and rnd.random() < 0.3, stone_wall=wall == 'stone'
                )
                if f > 0 and bd['id'] == 'tavern' and side == 's' and i == 1:   # balcony
                    m.box(M, (x, 0.45, y0 + 0.95), (1.8, 0.8, 0.12), 'timber')
                    for k in range(7):
                        m.box(M, (x - 0.85 + k * 0.28, 0.82, y0 + 1.35), (0.05, 0.05, 0.75), 'timber')
                    m.box(M, (x, 0.82, y0 + 1.73), (1.8, 0.08, 0.08), 'timber')
            if is_door:
                door(m, M, door_at, bool(bd.get('portal')), style)
                if not jet:
                    canopy(m, M, door_at)
                if bd['id'] in SIGNS:
                    shop_sign(
                        m, M, door_at + (1.75 if door_at + 1.75 < L / 2 - 0.4 else -1.75), 2.75 if not jet else 2.6
                    )
            if f == 0 and wall == 'stone' and rnd.random() < 0.3:
                ivy(m, M, L, rnd)
    return H, jet

# a barn or a woodcutter's hut (the farm and the camp outside the town): one tall storey of boards (the 'plaster'
# material, which the game swaps for its planks scan) on a low fieldstone footing, posts and beams, a pair of big plank
# doors with Z-braces (or one small door: "big": false), small shuttered windows on the other sides; "h": wall height
def barn(m, bd, rnd):
    W, D = bd['w'], bd['d']
    H = bd.get('h', 4.2)
    I = Matrix.Identity(4)
    F0 = 0.24
    m.box(I, (0, 0, F0 / 2), (W + 0.3, D + 0.3, F0), 'stone')
    m.box(I, (0, 0, F0 + H / 2), (W, D, H), 'plaster')
    dside = bd.get('door', {}).get('side')
    a = bd.get('door', {}).get('at', 0)
    big = bd.get('big', True)
    for side in 'snew':
        M, L = frame_for(side, W, D)
        n = max(2, int(L / 3) + 1)
        for i in range(n):
            x = -L / 2 + 0.12 + (L - 0.24) * i / (n - 1)
            if side == dside and abs(x - a) < (2.1 if big else 1.0): continue
            m.box(M, (x, 0.06, F0 + H / 2), (0.24, 0.14, H), 'timber')
        m.box(M, (0, 0.07, F0 + 0.12), (L, 0.16, 0.22), 'timber')
        m.box(M, (0, 0.07, F0 + H - 0.1), (L + 0.1, 0.18, 0.26), 'timber')
        if side == dside:
            dw = min(3.6, L * 0.45) if big else 1.3
            dh = min(H - 0.5, 3.4) if big else 2.4
            m.box(M, (a, 0.005, F0 + dh / 2), (dw, 0.03, dh), 'dark')
            leaves = (-1, 1) if big else (0,)
            for sgn in leaves:
                lw = dw / 2 - 0.04 if big else dw - 0.08
                cx = a + sgn * dw / 4
                m.box(M, (cx, 0.05, F0 + dh / 2), (lw, 0.08, dh - 0.05), 'wood')
                m.box(M, (cx, 0.1, F0 + 0.35), (lw - 0.06, 0.05, 0.14), 'timber')
                m.box(M, (cx, 0.1, F0 + dh - 0.3), (lw - 0.06, 0.05, 0.14), 'timber')
                ang = math.atan2(lw - 0.2, dh - 0.75)
                m.box(
                    M, (cx, 0.1, F0 + dh / 2), (0.12, 0.05, math.hypot(lw - 0.2, dh - 0.75)), 'timber',
                    rot=rotY((1 if sgn >= 0 else -1) * ang)
                )
                for z in (0.6, dh - 0.6):
                    m.box(
                        M, (cx - sgn * lw * 0.3 if big else cx - lw * 0.3, 0.12, F0 + z), (lw * 0.5, 0.03, 0.06), 'iron'
                    )
            for dx in (-dw / 2 - 0.11, dw / 2 + 0.11):
                m.box(M, (a + dx, 0.09, F0 + dh / 2), (0.22, 0.18, dh + 0.1), 'timber')
            m.box(M, (a, 0.09, F0 + dh + 0.12), (dw + 0.6, 0.2, 0.24), 'timber')
            # the hay loft's hatch
            if big and H - dh > 1.0:
                m.box(M, (a, 0.02, F0 + dh + (H - dh) / 2 + 0.1), (1.0, 0.05, 0.7), 'dark')
        elif L > 4.5:
            for x in ((-L / 4, L / 4) if L > 8 else (0,)):
                window(m, M, x, F0 + 1.8, rnd, rnd.random() < 0.3)
    return F0 + H, 0.0

def tower(m, bd, rnd):
    # ("fh": the floor height, "rise": the roof's height as a share of the width; the watch post outside
    # the
    # town lower and squatter)
    FH = bd.get('fh', 3.0)
    W, D, nF = bd['w'], bd['d'], bd['floors']
    H = nF * FH
    I = Matrix.Identity(4)
    m.box(I, (0, 0, 0.3), (W + 0.6, D + 0.6, 0.6), 'stone')
    m.box(I, (0, 0, H / 2), (W, D, H), 'stone')
    for y in (FH * 2, H - 0.2):
        m.box(I, (0, 0, y), (W + 0.4, D + 0.4, 0.3), 'stone')
    for cx in (-1, 1):
        # corner pilasters
        for cy in (-1, 1):
            m.box(I, (cx * (W / 2 - 0.1), cy * (D / 2 - 0.1), H / 2), (0.5, 0.5, H), 'stone')
    for side in 'snew':
        M, L = frame_for(side, W, D)
        for f in range(1, nF - 1):
            m.box(M, (0, 0.0, f * FH + 1.6), (0.36, 0.06, 1.1), 'glass')
            m.box(M, (0, 0.03, f * FH + 1.0), (0.6, 0.2, 0.1), 'stone')
        m.box(M, (0, -0.1, H - 1.6), (0.9, 0.3, 1.7), 'dark')                       # belfry opening
        m.box(M, (0, 0.02, H - 1.6), (0.7, 0.1, 1.5), 'glassLit')
        m.box(M, (0, 0.08, H - 0.72), (1.2, 0.24, 0.22), 'stone')
        if side in 'se' and bd.get('clock', True):   # ("clock": false, the watch post outside the town)
            m.cyl(M, (0, 0.06, FH * 3 + 1.4), 1.12, 0.08, 'clock', 32, rot=rotX(PI / 2))
            m.cyl(M, (0, 0.04, FH * 3 + 1.4), 1.22, 0.06, 'iron', 32, rot=rotX(PI / 2))
    M, L = frame_for('s', W, D)
    door(m, M, bd.get('door', {}).get('at', 0), False, 'tower')
    # pyramid roof in slate courses
    rise = W * bd.get('rise', 1.45)
    base = H
    for k in range(4):
        F = rotZ(k * PI / 2)
        a = math.atan2(rise, W / 2 + 0.35)
        sl = math.hypot(W / 2 + 0.35, rise)
        p = [
            F @ Vector((-W / 2 - 0.35, -W / 2 - 0.35, base)), F @ Vector((W / 2 + 0.35, -W / 2 - 0.35, base)),
            F @ Vector((0, 0, base + rise))
        ]
        m.poly(p, 'slate', 0.08)
    m.cyl(I, (0, 0, base + rise + 0.6), 0.04, 1.4, 'iron', 6)
    return None

def build(bd):
    rnd = random.Random(bd['id'])
    m = Mesh()
    if bd['style'] == 'tower':
        top = tower(m, bd, rnd)
    else:
        H, jet = barn(m, bd, rnd) if bd['style'] == 'barn' else body(m, bd, rnd)
        top = roof(
            m, bd['w'], bd['d'], H, jet, 'slate' if bd['id'] == 'hall' else 'roof', rnd,
            chimney=bd.get('chimney', True), dormers=bd['style'] != 'barn'
        )
    # gable walls take the building's wall material
    gm = 'stone' if bd['style'] == 'stone' else 'plaster'
    m.mats = [gm if k == 'GABLE' else ('stone' if k == 'roofpot' else k) for k in m.mats]
    ob = m.finish(bd['id'])
    # merge duplicate material slots created by the renames
    root = bpy.data.objects.new(bd['id'], None)
    bpy.context.collection.objects.link(root)
    ob.parent = root
    ob.name = bd['id'] + '_mesh'
    root.name = bd['id']
    if top is not None:
        e = bpy.data.objects.new('smoke_' + bd['id'], None)
        e.location = top
        bpy.context.collection.objects.link(e)
        e.parent = root
    root.location = (bd['cx'], -bd['cz'], 0)   # placed in the world for previews; the game re-positions it
    tris = sum(len(p.vertices) - 2 for p in ob.data.polygons)
    return root, tris

bpy.ops.wm.read_factory_settings(use_empty=True)
B = json.load(open(SRC))
total = 0
roots = []
for bd in B:
    if ONLY and bd['id'] not in ONLY: continue
    if bd.get('model'): continue   # has its own model file (town.json "model"), e.g. the Meshy-made houseM
    root, tris = build(bd)
    roots.append(root)
    total += tris
    print('BUILDING', bd['id'], tris, 'tris')
for o in bpy.data.objects:   # dedupe material slots (renames above can repeat a material)
    if o.type == 'MESH':
        me = o.data
        names = [mm.name for mm in me.materials]
        uniq = list(dict.fromkeys(names))
        if len(uniq) != len(names):
            remap = [uniq.index(n) for n in names]
            idx = [0] * len(me.polygons)
            me.polygons.foreach_get('material_index', idx)
            idx = [remap[i] for i in idx]
            me.materials.clear()
            for n in uniq:
                me.materials.append(bpy.data.materials[n])
            me.polygons.foreach_set('material_index', idx)
for im in bpy.data.images:
    im.file_format = 'JPEG'
path = os.path.join(OUT, 'buildings.glb')
bpy.ops.export_scene.gltf(
    filepath=path, export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=86,
    export_apply=True
)
print('EXPORTED', path, round(os.path.getsize(path) / 1024), 'kb', total, 'tris')

if os.environ.get('BUILDINGS_PREVIEW'):
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = 1200
    s.render.resolution_y = 800
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.5, 0.52, 0.55, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    s.world = w
    Ls = bpy.data.lights.new('sun', 'SUN')
    Ls.energy = 3.5
    lo = bpy.data.objects.new('sun', Ls)
    lo.rotation_euler = (0.75, 0.2, 0.9)
    s.collection.objects.link(lo)
    bpy.ops.mesh.primitive_plane_add(size=200)
    g = bpy.context.object
    gmat = bpy.data.materials.new('g')
    gmat.use_nodes = True
    gmat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.2, 0.22, 0.17, 1)
    g.data.materials.append(gmat)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    s.camera = cam
    cam.data.lens = 50
    for nm, target, dist in os.environ['BUILDINGS_PREVIEW'].split(';') and [x.split(':') for x in os.environ['BUILDINGS_PREVIEW'].split(';')]:
        tx, ty = map(float, target.split(','))
        d = float(dist)
        dvec = Vector((0.55, -0.55, 0.62)).normalized()
        cam.location = Vector((tx, -ty, 2)) + dvec * d
        cam.rotation_euler = (-dvec).to_track_quat('-Z', 'Y').to_euler()
        s.render.filepath = os.path.join(os.path.dirname(path), '..', '..', 'assets', 'previews', f'buildings_{nm}.png')
        bpy.ops.render.render(write_still=True)
