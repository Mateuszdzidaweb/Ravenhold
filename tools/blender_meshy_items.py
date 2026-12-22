# Meshy weapons → game item models (public/models/items/<id>.glb + icons/<id>.png), Dark fantasy.
#   blender -b -P tools/blender_meshy_items.py            (all)
#   blender -b -P tools/blender_meshy_items.py -- bow_m1   (some)
# Same conventions as tools/blender_items.py: the weapon's length runs along +Y (glTF), a bow's string side
# is +X, the grip is at the origin. Meshy bows come without a string (the game draws one that pulls back);
# empties `nock_top` / `nock_bot` mark where it ties on. Stray bits are removed, textures capped at 1K.
import bpy, bmesh, sys, os, math
import numpy as np
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RAW, OUT = os.path.join(ROOT, 'assets', 'raw'), os.path.join(ROOT, 'public', 'models', 'items')
# game id: (Meshy asset, length in metres[, kind]). Bows: length along +Y, string side +X, grip at the origin, nock
# empties. Crossbows: stock along +Y with the bow (prod) end forward, bolt groove on top (+Z in the game),
# origin two sevenths along from the butt (where the hand holds it, as tools/blender_items.py builds them); anything
# sticking out sideways from the rear of the stock (a stray crank) is cut off; no string empties (the string is
# modelled).
ITEMS = {'bow_m0': ('bow_t0', 1.0), 'bow_m1': ('bow_t1', 1.15), 'bow_m2': ('bow_t2', 1.4), 'bow_m3': ('bow_t3', 1.2), 'bow_m4': ('bow_t4', 1.35),
         'crossbow_v0': ('crossbow_t0', 0.7, 'crossbow'), 'crossbow_v1': ('crossbow_t1', 0.8, 'crossbow'), 'crossbow_v2': ('crossbow_t2', 0.9, 'crossbow'),
         # the warrior's Meshy gear, one look for every tier: swords point up (+Y) with the grip at the origin under the
         # cross-guard, the maul's head up with the lower hand's grip at the origin, the shield's face toward the game's
         # +Z with the
         # origin on its back where the arm holds it; swords and the maul carry trail_base / trail_tip empties for the
         # swing trail
         # the Wanderer's Raven Bow (Meshy community): its modelled string is dropped (the game draws its own)
         'raven_bow': ('raven_bow', 1.35),
         # the Blackstorm's bow, thinned and its string cut out by tools/blender_split_set.py
         'blackstorm_bow': ('blackstorm_bow', 1.35),
         # the Crimson Thorn's blade (Meshy community, Emberfang by byp.kral)
         'thorn_sword': ('thorn_sword', 1.05, 'sword'),
         # and its tower shield (Meshy community, Demonic Skull Tower Shield by Elena Hayes)
         'thorn_shield': ('thorn_shield', 1.0, 'shield'),
         # the Gravetalon's axe (Meshy community, Two Handed Demon Axe by joernpeba), held like the maul
         'talon_axe': ('talon_axe', 1.4, 'hammer'),
         'sword1_m0': ('wsword1', 0.95, 'sword'), 'sword2_m0': ('wsword2', 1.5, 'sword'), 'hammer_m0': ('whammer', 1.3, 'hammer'), 'shield_m0': ('wshield', 0.78, 'shield')}
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ONLY = set(argv)
# dense community models are cut down to this many faces before they're placed (held gear is small on screen)
MAX_FACES = {'raven_bow': 6000, 'thorn_shield': 6000, 'talon_axe': 6000}
MAX_TEXTURE = {'raven_bow': 512}   # px; the others keep 1K
# a colour texture too dark to read from the game's camera: its values (0 to 1) are raised to this power, so the
# shadows lift and the highlights stay
LIFT_DARKS = {'thorn_shield': 0.62, 'talon_axe': 0.75}
# hafts too thick for his fists: where the haft ends below the head (metres up from the lower hand's grip), and the
# radius it is slimmed to
HAFTS = {'talon_axe': (0.58, 0.021), 'hammer_m0': (0.77, 0.026)}
# where the string ties on, for a bow whose tips curl past it: metres out from the grip, metres up and down from it
NOCKS = {'blackstorm_bow': (0.245, 0.53)}
# shields whose face already lies on -Y as imported (wshield: its convex face, boss and emblem; checked on the icon)
SHIELD_FRONT_MINUS_Y = {'shield_m0', 'thorn_shield'}
os.makedirs(os.path.join(OUT, 'icons'), exist_ok=True)


def is_string(comp):
    # a modelled bowstring: a long piece under a centimetre thick (the game draws a string that pulls back)
    ext = sorted(max(v.co[i] for v in comp) - min(v.co[i] for v in comp) for i in range(3))
    return ext[1] < 0.012 and ext[2] > 0.3


def string_ends(bm, strings):
    # a string's ends can be joined to the bow's tips: also drop what lies along its line, short of the tips themselves
    zs = [v.co.z for v in bm.verts]
    z0, z1 = min(zs), max(zs)
    margin = 0.05 * (z1 - z0)
    out = []
    for comp in strings:
        cx = sum(v.co.x for v in comp) / len(comp)
        cy = sum(v.co.y for v in comp) / len(comp)
        r = 1.5 * max(max(abs(v.co.x - cx), abs(v.co.y - cy)) for v in comp)
        out += [v for v in bm.verts if abs(v.co.x - cx) < r and abs(v.co.y - cy) < r and z0 + margin < v.co.z < z1 - margin]
    return out


def lift_darks(ob, power):
    colour_input = ob.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Base Color']
    image = colour_input.links[0].from_node.image
    pixels = np.empty(len(image.pixels), dtype=np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    pixels[:, :3] = pixels[:, :3] ** power
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    image.pack()


def decimate(ob, iid):
    if iid not in MAX_FACES or len(ob.data.polygons) <= MAX_FACES[iid]: return
    dec = ob.modifiers.new('thin', 'DECIMATE')
    dec.ratio = MAX_FACES[iid] / len(ob.data.polygons)
    dec.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=dec.name)


def haft_slabs(points, end, step=0.03):
    # the haft's points in slabs from the butt up: (height, centre x, centre y, radius)
    slabs = []
    z = min(p.z for p in points)
    while z < end:
        slab = [p for p in points if z <= p.z < z + step]
        if len(slab) > 3:
            middle = [(max(p[k] for p in slab) + min(p[k] for p in slab)) / 2 for k in (0, 1)]
            radius = max(math.hypot(p.x - middle[0], p.y - middle[1]) for p in slab)
            slabs.append((z + step / 2, *middle, radius))
        z += step
    return np.array(slabs)


def slim_haft(ob, end, haft_radius):
    # stands the haft upright through the origin, then narrows it to a thickness his fists close round
    slabs = haft_slabs([v.co for v in ob.data.vertices], end)
    for axis, turn_about, sign in ((0, 'Y', -1), (1, 'X', 1)):
        slope, offset = np.polyfit(slabs[:, 0], slabs[:, 1 + axis], 1)
        shift = Vector((0, 0, 0))
        shift[axis] = -offset
        ob.data.transform(Matrix.Rotation(sign * math.atan(slope), 4, turn_about) @ Matrix.Translation(shift))
    slabs = haft_slabs([v.co for v in ob.data.vertices], end)
    typical = float(np.median(slabs[:, 3]))
    for vertex in ob.data.vertices:
        # full width again over the last 6 cm below the head
        narrowing = min(1, max(0, (end - vertex.co.z) / 0.06))
        scale = 1 + (haft_radius / typical - 1) * narrowing
        vertex.co.x *= scale
        vertex.co.y *= scale
    ob.data.update()


def prepare(src, length, kind='bow', iid=''):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src)
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in list(bpy.context.scene.objects):
        if o != ob:
            bpy.data.objects.remove(o, do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    # keep connected pieces holding at least 3% of the vertices (drops floating splinters)
    seen, comps = set(), []
    for v in bm.verts:
        if v in seen: continue
        comp, stack = [], [v]
        seen.add(v)
        while stack:
            x = stack.pop()
            comp.append(x)
            for e in x.link_edges:
                y = e.other_vert(x)
                if y not in seen:
                    seen.add(y)
                    stack.append(y)
        comps.append(comp)
    n = len(bm.verts)
    drop = [v for c in comps if len(c) < 0.03 * n or is_string(c) for v in c]
    drop += string_ends(bm, [c for c in comps if is_string(c)])
    if os.environ.get('XB_DEBUG'):
        for c in sorted(comps, key=len, reverse=True)[:12]:
            cx = sum(v.co.x for v in c) / len(c)
            cy = sum(v.co.y for v in c) / len(c)
            cz = sum(v.co.z for v in c) / len(c)
            print('COMP n=%d (%.1f%%) centre=(%.3f, %.3f, %.3f)' % (len(c), 100 * len(c) / n, cx, cy, cz))
    if drop:
        bmesh.ops.delete(bm, geom=list(set(drop)), context='VERTS')
    # axes: longest extent → Z (the game's +Y), the curve's depth → X, thickness → Y
    P = [v.co.copy() for v in bm.verts]
    ext = [max(p[i] for p in P) - min(p[i] for p in P) for i in range(3)]
    order = sorted(range(3), key=lambda i: -ext[i])
    L, C, T = order
    M = Matrix.Identity(3)
    M[0] = [1.0 if i == C else 0.0 for i in range(3)]
    M[1] = [1.0 if i == T else 0.0 for i in range(3)]
    M[2] = [1.0 if i == L else 0.0 for i in range(3)]
    if M.determinant() < 0:
        M[1] = -M[1]
    bmesh.ops.transform(bm, matrix=M.to_4x4(), verts=bm.verts)
    P = [v.co for v in bm.verts]
    zmin, zmax = min(p.z for p in P), max(p.z for p in P)
    s = length / (zmax - zmin)
    zc = (zmin + zmax) / 2
    bmesh.ops.transform(bm, matrix=Matrix.Scale(s, 4) @ Matrix.Translation((0, 0, -zc)), verts=bm.verts)
    if kind == 'crossbow':
        # the wide end (the prod) goes forward (+Z); the butt, which drops below the stock, goes down (-Y)
        # the prod is the widest thing on it by far: the 5%-of-length slab with the biggest X span marks the front
        P = [v.co for v in bm.verts]
        zmin = min(p.z for p in P)
        best, bestz = 0, 0
        for i in range(20):
            z0 = zmin + i * length / 20
            slab = [p.x for p in P if z0 <= p.z < z0 + length / 20]
            if len(slab) > 3 and max(slab) - min(slab) > best:
                best, bestz = max(slab) - min(slab), z0 + length / 40
        if bestz < 0:
            bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, 'X'), verts=bm.verts)
            P = [v.co for v in bm.verts]
        back = [p for p in P if p.z < -0.3 * length]
        mid = [p for p in P if abs(p.z) < 0.15 * length]
        if sum(p.y for p in back) / len(back) > sum(p.y for p in mid) / len(mid):
            bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, 'Z'), verts=bm.verts)
            P = [v.co for v in bm.verts]
        # sideways protrusions behind the prod (a crank, a lever) come off; the prod itself is in the front third
        # the stock's half-width: the lower quartile of the per-slab widths behind the prod (slabs holding a crank are
        # the outliers)
        widths = []
        for i in range(16):
            z0 = -0.45 * length + i * 0.04 * length
            slab = [abs(p.x) for p in P if z0 <= p.z < z0 + 0.04 * length]
            widths.append(max(slab) if len(slab) > 40 else 9e9)   # thin slabs (a string, a tip) don't count
        if os.environ.get('XB_DEBUG'):
            for i in range(20):
                z0 = zmin + i * length / 20
                slab = [p for p in P if z0 <= p.z < z0 + length / 20]
                if slab:
                    print('SLAB z=%.2f  max|x|=%.3f  n=%d' % (z0 / length, max(abs(q.x) for q in slab), len(slab)))
        # the stock itself is the narrowest well-populated slab in the rear half; a crank sits in the rearmost third,
        # the string never does
        # the stock's half-width: the median |x| of the vertices in the rear half (the stock's own sides), not the
        # widest point
        xs = sorted(abs(p.x) for p in P if -0.45 * length < p.z < -0.05 * length)
        half_w = xs[len(xs) // 2] if xs else length * 0.04
        junk = [v for v in bm.verts if v.co.z < -0.2 * length and abs(v.co.x) > half_w * 1.3]
        if os.environ.get('XB_DEBUG'):
            print(
                'HALFW median', round(half_w, 3), 'cut above', round(half_w * 1.3, 3), 'cutting', len(junk), 'of',
                len(bm.verts)
            )
        if junk and len(junk) < 0.25 * len(bm.verts):
            bmesh.ops.delete(bm, geom=junk, context='VERTS')
        # origin: two sevenths from the butt along the stock, centred across it, on the stock's axis
        P = [v.co for v in bm.verts]
        zmin, zmax = min(p.z for p in P), max(p.z for p in P)
        core = [p for p in P if abs(p.z - (zmin + 2 / 7 * length)) < 0.05 * length]
        bmesh.ops.translate(
            bm,
            vec=Vector((-sum(p.x for p in core) / len(core), -sum(p.y for p in core) / len(core), -(zmin + 2 / 7 * length))),
            verts=bm.verts
        )
        bm.normal_update()
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.update()
        for img in bpy.data.images:
            if img.size[0] > 1024:
                img.scale(1024, 1024)
        return ob
    if kind in ('sword', 'hammer', 'shield'):
        P = [v.co for v in bm.verts]
        zmin, zmax = min(p.z for p in P), max(p.z for p in P)
        slab = lambda z0, z1: [p for p in P if z0 <= p.z < z1]
        ext = lambda pts, k: (max(q[k] for q in pts) - min(q[k] for q in pts)) if len(pts) > 2 else 0.0
        lo, hi = slab(zmin, zmin + 0.06 * length), slab(zmax - 0.06 * length, zmax)
        # which end goes up: a sword's point (the narrow end), a maul's head (the wide, heavy end), a heater shield's
        # wide top
        narrow_lo = ext(lo, 0) + ext(lo, 1) < ext(hi, 0) + ext(hi, 1)
        if (kind == 'sword' and narrow_lo) or (kind != 'sword' and not narrow_lo):
            bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, 'X'), verts=bm.verts)
            P = [v.co for v in bm.verts]
            zmin, zmax = -zmax, -zmin
        if kind == 'shield':
            # the front (the boss, the rim, the rivets) carries far more vertices off the face plane than the back's few
            # straps, even
            # when a strap sticks out further: the busier side goes to -Y (the game's +Z, out of the back of the hand)
            ys = sorted(p.y for p in P)
            med = ys[len(ys) // 2]
            # the two sides carry about as many vertices and a strap can stand out as far as the boss, so no rule tells
            # the front
            # reliably: it's listed per shield (SHIELD_FRONT_MINUS_Y), checked on the icon, which shows the -Y side
            if iid not in SHIELD_FRONT_MINUS_Y:
                bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, 'Z'), verts=bm.verts)
                P = [v.co for v in bm.verts]
                ys = sorted(p.y for p in P)
            # origin: the middle of the shield, on its back plane (the arm holds it there)
            back = ys[int(len(ys) * 0.8)]
            bmesh.ops.translate(
                bm, vec=Vector((-(max(p.x for p in P) + min(p.x for p in P)) / 2, -back, -(zmin + zmax) / 2)),
                verts=bm.verts
            )
        else:
            if kind == 'sword':
                # the cross-guard is the widest slab of the lower third; one hand grips just under it, a greatsword's
                # lower hand further down
                best, gz = 0.0, zmin + 0.2 * length
                for i in range(14):
                    z0 = zmin + i * 0.025 * length
                    w = ext(slab(z0, z0 + 0.025 * length), 0)
                    if w > best:
                        best, gz = w, z0 + 0.0125 * length
                gripz = gz - (0.13 if length > 1.2 else 0.08)
            # the maul: the lower hand near the butt
            else:
                gripz = zmin + 0.18 * length
            core = slab(gripz - 0.04 * length, gripz + 0.04 * length) or P
            bmesh.ops.translate(
                bm, vec=Vector((-sum(p.x for p in core) / len(core), -sum(p.y for p in core) / len(core), -gripz)),
                verts=bm.verts
            )
        bm.normal_update()
        bm.to_mesh(ob.data)
        bm.free()
        ob.data.update()
        if kind != 'shield':
            P = [v.co for v in ob.data.vertices]
            top = max(p.z for p in P)
            for name, z in (('trail_base', max(0.16, length * 0.22)), ('trail_tip', top - 0.04)):
                e = bpy.data.objects.new(name, None)
                e.location = (0, 0, z)
                bpy.context.scene.collection.objects.link(e)
                e.parent = ob
        for img in bpy.data.images:   # held gear is small on screen: 512 px (PERFORMANCE.md)
            if img.size[0] > 512:
                img.scale(512, 512)
        return ob
    P = [v.co for v in bm.verts]
    h = length / 2
    grip = [p for p in P if abs(p.z) < 0.08 * length]
    tips = [p for p in P if abs(p.z) > 0.42 * length]
    gx = sum(p.x for p in grip) / len(grip)
    gy = sum(p.y for p in grip) / len(grip)
    tx = sum(p.x for p in tips) / len(tips)
    if tx < gx:   # the tips curve toward the string side: make that +X
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi, 4, 'Z'), verts=bm.verts)
        gx, gy = -gx, -gy
    bmesh.ops.translate(bm, vec=Vector((-gx, -gy, 0)), verts=bm.verts)
    bm.normal_update()
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    # nocks: just inside each tip, on the string side
    P = [v.co for v in ob.data.vertices]
    for name, sgn in (('nock_top', 1), ('nock_bot', -1)):
        end = [p for p in P if sgn * p.z > h - 0.06 * length]
        x, z = NOCKS.get(iid) or (max(p.x for p in end), h - 0.035 * length)
        e = bpy.data.objects.new(name, None)
        e.location = (x, 0, sgn * z)
        bpy.context.scene.collection.objects.link(e)
        e.parent = ob
    for img in bpy.data.images:
        if img.size[0] > 1024:
            img.scale(1024, 1024)
    return ob


def render_icon(ob, path, kind='bow'):
    # the same look as tools/blender_items.py's icons: diagonal, warm key light, cool rim, transparent
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = 128
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = 0.35
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.43, 0.47, 1)
    s.world = w
    PI = math.pi
    # a shield faces the camera
    if kind == 'shield':
        pose = Matrix.Identity(4)
    # long items run diagonally, like tools/blender_items.py
    elif kind in ('sword', 'hammer'):
        pose = Matrix.Rotation(-PI / 4, 4, 'Y')
    elif len(ob.children) >= 2:   # a bow: a string for the picture only (in the game it's drawn live)
        a, b = ob.children[0].location, ob.children[1].location
        bpy.ops.mesh.primitive_cylinder_add(radius=0.004, depth=(a - b).length, location=(a + b) / 2)
        st = bpy.context.active_object
        st.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
        st.parent = ob
        m = bpy.data.materials.new('string')
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.8, 0.76, 0.66, 1)
        st.data.materials.append(m)
        pose = Matrix.Rotation(-PI / 4, 4, 'Y')
    # a crossbow shows its top, like tools/blender_items.py
    else:
        pose = Matrix.Rotation(-PI / 4, 4, 'Y') @ Matrix.Rotation(PI, 4, 'Z')
    ob.matrix_world = Matrix.Rotation(math.radians(14), 4, 'X') @ Matrix.Rotation(math.radians(-10), 4, 'Z') @ pose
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
    for name, loc, energy, color, size in (
        ('key', (cx - 1.2, -1.6, cz + 1.4), 220, (1.0, 0.9, 0.78), 1.2),
        ('rim', (cx + 1.4, 1.2, cz + 0.8), 260, (0.62, 0.72, 1.0), 1.0),
        ('fill', (cx + 0.6, -2, cz - 1.0), 40, (1.0, 0.75, 0.55), 2.0)
    ):
        Ld = bpy.data.lights.new(name, 'AREA')
        Ld.energy = energy
        Ld.color = color
        Ld.size = size
        o = bpy.data.objects.new(name, Ld)
        o.location = loc
        s.collection.objects.link(o)
        o.rotation_euler = (Vector((cx, 0, cz)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = path
    bpy.ops.render.render(write_still=True)


for iid, spec in ITEMS.items():
    asset, length, kind = (spec + ('bow',))[:3]
    if ONLY and iid not in ONLY: continue
    ob = prepare(os.path.join(RAW, asset, 'model.glb'), length, kind, iid)
    decimate(ob, iid)
    if iid in HAFTS:
        slim_haft(ob, *HAFTS[iid])
    if iid in LIFT_DARKS:
        lift_darks(ob, LIFT_DARKS[iid])
    for img in bpy.data.images:
        cap = MAX_TEXTURE.get(iid)
        if cap and img.size[0] > cap:
            img.scale(cap, cap)
    ob.name = iid
    path = os.path.join(OUT, iid + '.glb')
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_image_format='JPEG', export_jpeg_quality=85
    )
    render_icon(ob, os.path.join(OUT, 'icons', iid + '.png'), kind)
    print('ITEM', iid, len(ob.data.polygons), 'faces', os.path.getsize(path) // 1024, 'KB')
