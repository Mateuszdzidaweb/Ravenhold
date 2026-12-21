# Shared Blender helpers for Ravenhold's procedural assets (items and armour):
# generated textures with normal maps, PBR materials, and a small mesh builder
# (loft / lathe / sweep / prism / blade) that writes UVs in metres.
import bpy, math, os
import numpy as np
from mathutils import Vector, Matrix

PI, TAU = math.pi, math.tau

# ------------------------------------------------------------------ textures (numpy)
N = 256
def vnoise(cx, cy, seed):
    g = np.random.default_rng(seed).random((cy, cx))
    def axis(n_cells):
        p = np.arange(N) * n_cells / N
        i0 = np.floor(p).astype(int)
        f = p - i0
        f = f * f * (3 - 2 * f)
        return i0 % n_cells, (i0 + 1) % n_cells, f
    x0, x1, fx = axis(cx)
    y0, y1, fy = axis(cy)
    a, b, c, d = g[np.ix_(y0, x0)], g[np.ix_(y0, x1)], g[np.ix_(y1, x0)], g[np.ix_(y1, x1)]
    fx, fy = fx[None, :], fy[:, None]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
def fbm(cx, cy, octaves=4, seed=1):
    s, amp, tot = 0, 1.0, 0
    for o in range(octaves):
        s = s + vnoise(cx * 2 ** o, cy * 2 ** o, seed + o * 17) * amp
        tot += amp
        amp *= 0.5
    return s / tot
def rgb(*c):
    return np.array(c, dtype=np.float32)
def shade(base, k):
    return np.clip(base[None, None, :] * k[..., None], 0, 1)
def normal_from(h, strength):
    dx = np.roll(h, -1, 1) - np.roll(h, 1, 1)
    dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5

TEX = {}
def tex(name):
    if name in TEX: return TEX[name]
    xs = np.arange(N)[None, :] / N
    ys = np.arange(N)[:, None] / N
    if name == 'steel':      # brushed along the length (v)
        streak = fbm(96, 2, 3, 3)
        speck = fbm(32, 32, 3, 4)
        c = shade(rgb(0.66, 0.67, 0.69), 0.86 + (streak - 0.5) * 0.35 + (speck - 0.5) * 0.12)
        h = streak * 0.3
    elif name == 'rust':
        streak = fbm(96, 2, 3, 3)
        m = fbm(6, 6, 5, 9)
        pit = fbm(40, 40, 2, 11)
        steel = shade(rgb(0.5, 0.5, 0.5), 0.8 + (streak - 0.5) * 0.3)
        rust = shade(rgb(0.42, 0.2, 0.08), 0.7 + pit * 0.6)
        k = np.clip((m - 0.48) * 6, 0, 1)[..., None]
        c = steel * (1 - k) + rust * k
        h = m * 0.6 + pit * 0.3
    elif name == 'iron':
        m = fbm(10, 10, 4, 21)
        c = shade(rgb(0.24, 0.24, 0.25), 0.8 + m * 0.45)
        h = m
    elif name == 'black':
        m = fbm(12, 12, 4, 22)
        c = shade(rgb(0.1, 0.1, 0.11), 0.85 + m * 0.4)
        h = m
    elif name == 'gold':
        m = fbm(14, 14, 3, 31)
        c = shade(rgb(0.86, 0.64, 0.28), 0.85 + m * 0.3)
        h = m * 0.5
    elif name in ('leather', 'wrap'):
        m = fbm(18, 18, 4, 41)
        grain = fbm(60, 60, 2, 42)
        h = m * 0.4 + grain * 0.3
        if name == 'wrap':
            band = 0.5 + 0.5 * np.sin((xs * 3 + ys * 10) * TAU)
            h = h * 0.4 + band * 0.8
        c = shade(rgb(0.24, 0.14, 0.08), 0.6 + h * 0.55)
    elif name in ('wood', 'darkwood', 'paleWood'):
        warp = fbm(4, 2, 3, 51)
        fine = fbm(80, 3, 2, 52)
        s = 0.5 + 0.5 * np.sin((xs * 22 + warp * 5) * TAU)
        h = s * 0.6 + fine * 0.4
        base = {'wood': rgb(0.42, 0.26, 0.14), 'darkwood': rgb(0.2, 0.12, 0.07), 'paleWood': rgb(0.55, 0.4, 0.24)}[name]
        c = shade(base, 0.72 + h * 0.4)
    elif name.startswith('paint'):
        col = {
            'paintRed': rgb(0.45, 0.07, 0.05), 'paintBlue': rgb(0.08, 0.14, 0.32), 'paintBlack': rgb(0.07, 0.07, 0.08)
        }[name]
        warp = fbm(4, 2, 3, 51)
        s = 0.5 + 0.5 * np.sin((xs * 22 + warp * 5) * TAU)
        wood = shade(rgb(0.42, 0.26, 0.14), 0.7 + s * 0.35)
        wear = fbm(10, 10, 5, 61)
        paint = shade(col, 0.82 + fbm(30, 30, 2, 62) * 0.3)
        k = np.clip((wear - 0.62) * 8, 0, 1)[..., None]
        c = paint * (1 - k) + wood * k
        h = k[..., 0] * 0.6 + s * 0.15
    elif name == 'mail':     # riveted rings, 16 across a tile, alternate rows offset
        cell, R, w = N // 32, N / 64 * 0.92, N / 64 * 0.36   # 32 rings per tile so it repeats seamlessly
        yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
        h = np.zeros((N, N), np.float32)
        j0 = np.floor(yy / cell).astype(int)
        for dj in (-1, 0, 1):
            j = j0 + dj
            cy = j * cell + cell / 2
            off = (j % 2) * cell / 2
            i0 = np.floor((xx - off) / cell).astype(int)
            for di in (-1, 0, 1):
                cx = (i0 + di) * cell + cell / 2 + off
                d = np.hypot(xx - cx, yy - cy)
                h = np.maximum(h, np.clip(1 - np.abs(d - R) / w, 0, 1) ** 0.6)
        n = fbm(20, 20, 2, 71)
        c = shade(rgb(0.46, 0.47, 0.49), 0.15 + h * 0.85 + (n - 0.5) * 0.15)
    elif name == 'quilt':    # padded gambeson: stitched vertical channels
        # puffy channels about 6 cm wide
        ch = np.abs(((xs * 4) % 1.0) - 0.5) * 2
        h = 1 - ch ** 2.2
        stitch = ((ys * 48 % 1.0) < 0.45) & (ch > 0.93)
        h = h - stitch * 0.5
        n = fbm(30, 30, 3, 81)
        h = h * 0.85 + n * 0.15
        c = shade(rgb(0.44, 0.37, 0.27), 0.5 + h * 0.55)
    elif name in ('clothRed', 'clothDark', 'clothBlue'):
        weave = (np.sin(xs * N * PI / 2) * np.sin(ys * N * PI / 2)) * 0.5 + 0.5
        n = fbm(16, 16, 4, 91)
        h = weave * 0.3 + n * 0.7
        base = {
            'clothRed': rgb(0.36, 0.06, 0.05), 'clothDark': rgb(0.16, 0.14, 0.12), 'clothBlue': rgb(0.1, 0.13, 0.26)
        }[name]
        c = shade(base, 0.7 + h * 0.45)
    elif name == 'leatherDark':
        m = fbm(18, 18, 4, 43)
        grain = fbm(60, 60, 2, 44)
        h = m * 0.4 + grain * 0.35
        c = shade(rgb(0.12, 0.08, 0.05), 0.7 + h * 0.5)
    elif name == 'plate':    # polished plate: faint hammer marks, gentle streaks
        ham = fbm(28, 28, 2, 101)
        st = fbm(64, 3, 2, 102)
        h = ham * 0.7 + st * 0.3
        c = shade(rgb(0.56, 0.57, 0.6), 0.86 + (h - 0.5) * 0.18)
    elif name == 'brass':
        m = fbm(14, 14, 3, 111)
        c = shade(rgb(0.7, 0.52, 0.26), 0.85 + m * 0.3)
        h = m * 0.4
    else:
        raise ValueError(name)
    TEX[name] = (c.astype(np.float32), h.astype(np.float32))
    return TEX[name]

def image(name, arr, non_color=False):
    img = bpy.data.images.new(name, N, N, alpha=False)
    # must come first: changing it later reloads the image and wipes the pixels
    if non_color:
        img.colorspace_settings.name = 'Non-Color'
    px = np.ones((N, N, 4), dtype=np.float32)
    px[..., :3] = arr
    img.pixels.foreach_set(px.ravel())
    img.file_format = 'PNG'
    img.pack()
    return img

# material presets: texture, metallic, roughness, normal strength, emission
MATS = {
    'steel': ('steel', 1.0, 0.3, 1.5), 'rust': ('rust', 0.6, 0.62, 4.0), 'iron': ('iron', 0.9, 0.48, 3.0), 'black': ('black', 0.9, 0.38, 3.0),
    'gold': ('gold', 1.0, 0.32, 1.5), 'leather': ('leather', 0.0, 0.62, 5.0), 'wrap': ('wrap', 0.0, 0.58, 6.0),
    'wood': ('wood', 0.0, 0.6, 3.0), 'darkwood': ('darkwood', 0.0, 0.5, 3.0), 'paleWood': ('paleWood', 0.0, 0.65, 3.0),
    'paintRed': ('paintRed', 0.0, 0.55, 3.0), 'paintBlue': ('paintBlue', 0.0, 0.55, 3.0), 'paintBlack': ('paintBlack', 0.1, 0.45, 3.0),
    'mail': ('mail', 0.9, 0.42, 10.0), 'quilt': ('quilt', 0.0, 0.85, 9.0), 'clothRed': ('clothRed', 0.0, 0.8, 2.5), 'clothDark': ('clothDark', 0.0, 0.85, 2.5),
    'clothBlue': ('clothBlue', 0.0, 0.8, 2.5), 'leatherDark': ('leatherDark', 0.0, 0.55, 5.0), 'plate': ('plate', 1.0, 0.27, 1.2), 'trim': ('brass', 1.0, 0.35, 1.5),
    'void': (None, 0.0, 0.9, 0),
    'string': (None, 0.0, 0.7, 0), 'glowBlue': (None, 0.0, 0.3, 0), 'glowRed': (None, 0.0, 0.3, 0), 'glowGreen': (None, 0.0, 0.3, 0), 'gemRed': (None, 0.2, 0.15, 0),
}
FLAT = {
    'void': (0.01, 0.01, 0.01), 'string': (0.82, 0.78, 0.66), 'glowBlue': (0.35, 0.75, 1.0),
    'glowRed': (1.0, 0.25, 0.08), 'glowGreen': (0.4, 1.0, 0.45), 'gemRed': (0.6, 0.02, 0.04)
}
EMIT = {'glowBlue': 7.0, 'glowRed': 7.0, 'glowGreen': 6.0, 'gemRed': 2.0}
def material(key):
    m = bpy.data.materials.get(key)
    if m: return m
    texname, metal, rough, nstr = MATS[key]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = rough
    if texname:
        c, h = tex(texname)
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = image(key + '_c', c)
        nt.links.new(t.outputs['Color'], p.inputs['Base Color'])
        if nstr:
            tn = nt.nodes.new('ShaderNodeTexImage')
            tn.image = image(key + '_n', normal_from(h, nstr), True)
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(tn.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], p.inputs['Normal'])
    else:
        p.inputs['Base Color'].default_value = (*FLAT[key], 1)
    if key in EMIT:
        p.inputs['Emission Color'].default_value = (*FLAT[key], 1)
        p.inputs['Emission Strength'].default_value = EMIT[key]
    return m

# ------------------------------------------------------------------ mesh builder
UV_TILE = 0.25  # metres per texture repeat
class Builder:
    def __init__(self):
        self.v, self.f, self.uv, self.mat, self.mats = [], [], [], [], []
    def mi(self, key):
        if key not in self.mats:
            self.mats.append(key)
        return self.mats.index(key)
    def loft(self, rings, mat, closed=True, cap0=True, cap1=True, M=None, uscale=None):
        """Join rings (lists of points, same count, or a single point for a pole) into a surface."""
        M = M or Matrix.Identity(4)
        m = self.mi(mat)
        rings = [[M @ Vector(p) for p in r] for r in rings]
        # v coordinate: distance between ring centres
        cen = [sum(r, Vector()) / len(r) for r in rings]
        vd = [0.0]
        for i in range(1, len(rings)):
            vd.append(vd[-1] + (cen[i] - cen[i - 1]).length)
        idx = []
        for r in rings:
            base = len(self.v)
            self.v.extend(r)
            idx.append(list(range(base, base + len(r))))
        def raw_u(r):
            us = [0.0]
            for j in range(1, len(r)):
                us.append(us[-1] + (r[j] - r[j - 1]).length)
            if closed and len(r) > 1:
                us.append(us[-1] + (r[0] - r[-1]).length)
            return us
        # u = fraction of the way round x the average ring length, so texture lines run straight along the shape
        lens = [raw_u(r)[-1] for r in rings if len(r) > 1]
        avg = sum(lens) / len(lens) if lens else 1.0
        def u_of(r):
            us = raw_u(r)
            tot = us[-1] or 1.0
            return [x / tot * avg for x in us]
        for i in range(len(rings) - 1):
            A, B = idx[i], idx[i + 1]
            ra, rb = rings[i], rings[i + 1]
            va, vb = vd[i] / UV_TILE, vd[i + 1] / UV_TILE
            if len(A) == 1 or len(B) == 1:  # fan to a pole
                ring, pole, rr, flip = (B, A[0], rb, False) if len(A) == 1 else (A, B[0], ra, True)
                us = u_of(rr)
                n = len(ring)
                for j in range(n if closed else n - 1):
                    k = (j + 1) % n
                    if len(A) == 1:
                        tri = (pole, ring[k], ring[j])
                    else:
                        tri = (ring[j], ring[k], pole)
                    self.f.append(tri)
                    self.mat.append(m)
                    uj, uk = us[j] / UV_TILE, us[j + 1] / UV_TILE
                    self.uv.append([(0.5 * (uj + uk), va)] + [(uk, vb), (uj, vb)] if len(A) == 1 else [(uj, va), (uk, va), (0.5 * (uj + uk), vb)])
                continue
            n = len(A)
            usa, usb = u_of(ra), u_of(rb)
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                self.f.append((A[j], A[k], B[k], B[j]))
                self.mat.append(m)
                self.uv.append([(usa[j] / UV_TILE, va), (usa[j + 1] / UV_TILE, va), (usb[j + 1] / UV_TILE, vb), (usb[j] / UV_TILE, vb)])
        for cap, ids, rev in ((cap0, idx[0], True), (cap1, idx[-1], False)):
            if cap and len(ids) > 2:
                pts = [self.v[i] for i in ids]
                face = tuple(reversed(ids)) if rev else tuple(ids)
                self.f.append(face)
                self.mat.append(m)
                self.uv.append([((self.v[i].x) / UV_TILE, (self.v[i].y + self.v[i].z) / UV_TILE) for i in face])
    def build(self, name):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in self.v], [], self.f)
        uvl = me.uv_layers.new(name='UVMap')
        li = 0
        for poly, uvs in zip(me.polygons, self.uv):
            for k, loop in enumerate(poly.loop_indices):
                uvl.data[loop].uv = uvs[k]
        for key in self.mats:
            me.materials.append(material(key))
        me.polygons.foreach_set('material_index', self.mat)
        me.validate()
        me.update()
        me.shade_smooth()
        try:
            me.set_sharp_from_angle(angle=math.radians(38))
        except Exception:
            pass
        ob = bpy.data.objects.new(name, me)
        bpy.context.collection.objects.link(ob)
        return ob

def circle(r, seg, z=0.0, sx=1.0, sy=1.0, phase=0.0):
    if r <= 1e-5: return [(0, 0, z)]
    return [(math.cos(phase + TAU * j / seg) * r * sx, math.sin(phase + TAU * j / seg) * r * sy, z) for j in range(seg)]
def lathe(B, profile, mat, seg=20, M=None, sx=1.0, sy=1.0, phase=0.0, cap0=True, cap1=True):
    B.loft([circle(r, seg, z, sx, sy, phase) for r, z in profile], mat, M=M, cap0=cap0, cap1=cap1)
def inset(poly, d):
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    out = []
    for x, y in poly:
        dx, dy = x - cx, y - cy
        l = math.hypot(dx, dy) or 1
        out.append((x - dx / l * d, y - dy / l * d))
    return out
def prism(B, outline, z0, z1, mat, c=0.004, M=None):
    """Extrude a 2D outline (x, y) between z0 and z1 with chamfered edges."""
    ins = inset(outline, c)
    rings = [
        [(x, y, z0) for x, y in ins], [(x, y, z0 + c) for x, y in outline], [(x, y, z1 - c) for x, y in outline],
        [(x, y, z1) for x, y in ins]
    ]
    B.loft(rings, mat, M=M)
def rect(w, h, ch=0.0):
    w, h = w / 2, h / 2
    if ch <= 0: return [(-w, -h), (w, -h), (w, h), (-w, h)]
    return [
        (-w + ch, -h), (w - ch, -h), (w, -h + ch), (w, h - ch), (w - ch, h), (-w + ch, h), (-w, h - ch), (-w, -h + ch)
    ]
def box(B, sx, sy, sz, mat, at=(0, 0, 0), c=0.004, rot=None):
    M = Matrix.Translation(at) @ (rot or Matrix.Identity(4))
    prism(B, rect(sx, sy, min(sx, sy) * 0.18), -sz / 2, sz / 2, mat, c=min(c, sz / 3), M=M)
def sweep(B, path, radius, mat, seg=10, up=(0, 1, 0), cap=True, M=None):
    """Tube along a path; radius(t) -> (r_side, r_up) with t in [0, 1]."""
    path = [Vector(p) for p in path]
    upv = Vector(up)
    rings = []
    n = len(path)
    for i, p in enumerate(path):
        t = (path[min(n - 1, i + 1)] - path[max(0, i - 1)]).normalized()
        side = t.cross(upv).normalized()
        u2 = side.cross(t).normalized()
        rs, ru = radius(i / (n - 1))
        rings.append([p + u2 * math.cos(TAU * j / seg) * ru + side * math.sin(TAU * j / seg) * rs for j in range(seg)])
    B.loft(rings, mat, cap0=cap, cap1=cap, M=M)
def blade(B, L, w0, w1, t, tip, mat, z0=0.0, fuller=0.0, wave=0.0, n=44, M=None, fmat=None):
    """Lenticular blade section with an optional fuller, tapering to an ogive point."""
    rings = []
    for i in range(n + 1):
        f = i / n
        z = z0 + L * f
        if i == n:
            rings.append([(wave * math.sin(f * PI * 7), 0, z)])
            break
        hw = (w0 + (w1 - w0) * f) / 2
        th = t / 2 * (1 - 0.5 * f)
        k = max(0.0, (z - z0 - (L - tip)) / tip)
        if k > 0:
            s = (1 - k ** 1.6) ** 0.8
            hw *= s
            th *= max(0.35, s)
        fd = fuller * th * 1.6 * max(0.0, 1 - f / 0.72) if f < 0.72 else 0.0
        ox = wave * math.sin(f * PI * 7) * (1 - k)
        pts = [
            (-hw, 0), (-hw * 0.5, th), (0, th - fd), (hw * 0.5, th), (hw, 0), (hw * 0.5, -th), (0, -th + fd),
            (-hw * 0.5, -th)
        ]
        rings.append([(x + ox, y, z) for x, y in pts])
    B.loft(rings, mat, M=M)

def finish(ob, base_z, tip_z, extra_markers=()):
    for nm, z in (('trail_base', base_z), ('trail_tip', tip_z)) + tuple(extra_markers):
        e = bpy.data.objects.new(nm, None)
        e.location = (0, 0, z)
        bpy.context.collection.objects.link(e)
        e.parent = ob

