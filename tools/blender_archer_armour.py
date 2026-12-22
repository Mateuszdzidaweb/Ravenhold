# Meshy archer armour pieces → public/models/archer/<slot>_r<rarity>.glb, fitted and skinned to the Meshy archer
# (public/models/player_archer.glb) so they're worn, not hung on him (Dark fantasy).
#   blender -b -P tools/blender_archer_armour.py [-- arch_boots_r0 ...]      (npm run archer-armour)
# For each piece:
#   1. clean it (stray bits, seams), turn a boot's toe forward, stand it on its base;
#   2. place and size it from the archer's own measurements in his rest pose (bracers and boots: one per side);
#   3. shrink it onto his body: pulled to a few millimetres over the surface under it, with the pull smoothed
#      across the piece so straps, quilting and buckles keep their relief; then anything still inside pushed out;
#   4. give it the body's bone weights (nearest surface), so in the game it bends with him like his own clothes;
#   5. export the archer's skeleton with the piece skinned to it (no body, no animations). The game rebinds the
#      piece to the live archer's bones by name (src/render/meshy-hero.js).
import bpy, bmesh, sys, os, math, json
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# the same pipeline fits the warrior's Meshy pieces (BODY=warrior: the manifest's warriorArmour list, onto
# public/models/player_warrior.glb, into public/models/warrior). Per-piece tuning from the manifest: fitScale, pull,
# offset,
# keep, cut, handFrac (a gauntlet: the share of its height that is the hand, below the wrist), freeShoulders (a cuirass:
# its
# shoulder caps stay where they're placed instead of being pulled onto the chest)
WHO = os.environ.get('BODY', 'archer')
GROUP = 'archerArmour' if WHO == 'archer' else WHO + 'Armour'
RAW, OUT = os.path.join(ROOT, 'assets', 'raw'), os.path.join(ROOT, 'public', 'models', WHO)
BODY = os.path.join(ROOT, 'public', 'models', f'player_{WHO}.glb')
os.makedirs(OUT, exist_ok=True)
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
# each piece's slot, rarity and fit come from the asset list; pieces marked "retired" were replaced and are skipped
# MANIFEST picks another asset list (a set's own pieces, written under their own names: "out")
MAN = json.load(open(os.path.join(ROOT, 'assets', os.environ.get('MANIFEST', 'manifest.month1.json'))))
SPEC = {a['id']: a for a in MAN.get(GROUP, [])}
ids = argv or [a['id'] for a in MAN.get(GROUP, []) if not a.get('retired') and os.path.exists(os.path.join(RAW, a['id'], 'model.glb'))]
SIDES = ('Left', 'Right')
# which of the body's bones each piece may fit onto (keeps a vest off the arms and the quiver, a cap on the head)
TARGET = {
    'helmet': {'Head', 'head_end', 'headfront', 'neck'},
    'body': {'Spine', 'Spine01', 'Spine02', 'LeftShoulder', 'RightShoulder', 'Hips', 'neck'},
    'gloves': {'LeftForeArm', 'LeftHand', 'RightForeArm', 'RightHand'},
    'boots': {'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightLeg', 'RightFoot', 'RightToeBase'},
    'legs': {'Hips', 'LeftUpLeg', 'RightUpLeg', 'LeftLeg', 'RightLeg'},
    # pauldrons, drawn with the chest armour
    'pauldronLeft': {'LeftArm', 'LeftShoulder'},
    'pauldronRight': {'RightArm', 'RightShoulder'},
    # a hood with a shoulder mantle (worn in the helmet slot): head, neck, shoulders, upper chest and back, upper arms
    'hood': {
        'Head', 'head_end', 'headfront', 'neck', 'LeftShoulder', 'RightShoulder', 'Spine02', 'LeftArm', 'RightArm'
    },
}
# (the game hides the body under a vest or a cap, so those can sit close; see aZone in src/render/meshy-armour.js)
# a hood hangs loose, and its mantle sits over a vest
OFFSET = {'helmet': 0.01, 'body': 0.012, 'gloves': 0.012, 'boots': 0.006, 'legs': 0.012, 'hood': 0.03}
# how far each piece is pulled onto the body (1 = all the way): stiff pieces keep more of their own shape
# share of the triangles kept (Decimate, before fitting): the pieces are small on screen and every vertex is skinned
# every frame
KEEP = {'helmet': 0.6, 'body': 0.6, 'gloves': 0.5, 'boots': 0.45, 'legs': 1}
PULL = {'helmet': 0.7, 'body': 0.92, 'gloves': 0.85, 'boots': 0.95, 'legs': 0.6, 'hood': 0.45}


def new_objects(fn):
    before = set(bpy.data.objects)
    fn()
    return [o for o in bpy.data.objects if o not in before]


# ------------------------------------------------------------------ the archer
def load_body():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objs = new_objects(lambda: bpy.ops.import_scene.gltf(filepath=BODY))
    arm = next(o for o in objs if o.type == 'ARMATURE')
    body = next(o for o in objs if o.type == 'MESH')
    arm.animation_data_clear()
    arm.data.pose_position = 'REST'
    for b in arm.pose.bones:
        b.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()
    names = [g.name for g in body.vertex_groups]
    co = [body.matrix_world @ v.co for v in body.data.vertices]
    dom = []
    for v in body.data.vertices:
        g = max(v.groups, key=lambda x: x.weight, default=None)
        dom.append(names[g.group] if g else '')
    head = lambda n: arm.matrix_world @ arm.data.bones[n].head_local
    return arm, body, co, dom, head


def pct(vals, q):
    s = sorted(vals)
    return s[min(len(s) - 1, int(q * len(s)))] if s else 0.0


def foot_points(co, dom, head, side):
    # the shoe, heel included: some heel points follow the shin bone, and without them the boot is placed too far
    # forward
    bones = {side + 'Foot', side + 'ToeBase'}
    ankle = head(side + 'Foot').z
    shin = side + 'Leg'
    return [p for p, d in zip(co, dom) if d in bones or (d == shin and p.z < ankle)]


def measure(co, dom, head):
    M = {}
    pick = lambda names: [p for p, d in zip(co, dom) if d in names]
    hv = pick({'Head', 'head_end', 'headfront'})
    M['head'] = (Vector([min(p[i] for p in hv) for i in range(3)]), Vector([max(p[i] for p in hv) for i in range(3)]))
    hips, neck = head('Hips'), head('neck')
    shZ = (head('LeftArm').z + head('RightArm').z) / 2
    cv = [p for p in pick(TARGET['body']) if hips.z + 0.05 < p.z < shZ + 0.04]
    # Blender: front is -Y, back +Y; the 85th percentile behind keeps the quiver out of the depth
    M['shoulderX'] = (head('LeftArm').x - head('RightArm').x) / 2
    M['chest'] = dict(hips=hips, neck=neck, halfW=pct([abs(p.x - hips.x) for p in cv], 0.92),
                      front=pct([hips.y - p.y for p in cv], 0.92), back=pct([p.y - hips.y for p in cv], 0.8))
    for s in SIDES:
        E, W = head(s + 'ForeArm'), head(s + 'Hand')
        d = (E - W).normalized()
        L = (E - W).length
        r = pct(
            [((p - W) - d * (p - W).dot(d)).length for p in pick({s + 'ForeArm'}) if 0.1 * L < (p - W).dot(d) < 0.9 * L],
            0.7
        )
        M['arm' + s] = dict(E=E, W=W, d=d, L=L, r=r)
        fv = foot_points(co, dom, head, s)
        M['leg' + s] = dict(
            K=head(s + 'Leg'), lo=Vector([min(p[i] for p in fv) for i in range(3)]),
            hi=Vector([max(p[i] for p in fv) for i in range(3)])
        )
    return M


# ------------------------------------------------------------------ a piece
def load_piece(src):
    objs = new_objects(lambda: bpy.ops.import_scene.gltf(filepath=src))
    ms = [o for o in objs if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in ms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for o in objs:
        if o != ob and o.name in bpy.data.objects:
            bpy.data.objects.remove(o, do_unlink=True)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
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
    drop = [v for c in comps if len(c) < 0.02 * n for v in c]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return ob


def cut_below(ob, frac):
    # keep the top `frac` of the piece (Meshy sometimes adds a chest plate under a hood's mantle)
    zs = [v.co.z for v in ob.data.vertices]
    z0, z1 = min(zs), max(zs)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(
        bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, z1 - (z1 - z0) * frac)),
        plane_no=Vector((0, 0, 1)), clear_inner=True
    )
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def keep_half(ob, side):
    # a pair modelled side by side (boots): keep the one on +x or -x; the fit makes both sides from it
    sign = 1 if side == '+x' else -1
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x * sign < 0], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def keep_ratio(ob, slot, sp):
    # share of triangles kept; "maxFaces" caps a dense community model (one glove came with 1.6 million)
    ratio = sp.get('keep', KEEP[slot])
    if sp.get('maxFaces'):
        ratio = min(ratio, sp['maxFaces'] / max(1, len(ob.data.polygons)))
    return ratio


def toe_forward(ob):
    # the sole's long side is the foot's length; the toe is the end farther from the shaft: turn it to -Y (front)
    P = [v.co for v in ob.data.vertices]
    z0 = min(p.z for p in P)
    H = max(p.z for p in P) - z0
    low = [p for p in P if p.z < z0 + 0.12 * H]
    high = [p for p in P if p.z > z0 + 0.5 * H]
    ext = lambda pts, k: max(p[k] for p in pts) - min(p[k] for p in pts)
    k = 0 if ext(low, 0) >= ext(low, 1) else 1
    lo, hi = min(p[k] for p in low), max(p[k] for p in low)
    shaft = sum(p[k] for p in high) / len(high)
    toe = Vector((0, 0, 0))
    toe[k] = 1.0 if hi - shaft > shaft - lo else -1.0
    ob.data.transform(Matrix.Rotation(-math.atan2(toe.x, -toe.y), 4, 'Z'))
    ob.data.update()


def base_box(ob):
    # stand the piece on its base, centred: returns its size
    P = [v.co for v in ob.data.vertices]
    lo = Vector([min(p[i] for p in P) for i in range(3)])
    hi = Vector([max(p[i] for p in P) for i in range(3)])
    ob.data.transform(Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))))
    ob.data.update()
    return hi - lo


def put(ob, loc, axes, scale):
    ob.matrix_world = Matrix.Translation(loc) @ Matrix((list(axes[0]) + [0], list(axes[1]) + [0], list(axes[2]) + [0], [0, 0, 0, 1])).transposed() @ Matrix.Diagonal(Vector(scale).to_4d())
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def mirror_x(ob):
    # a piece made for one side, turned into its twin ("mirror": the side that wears the twin)
    ob.data.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
    ob.data.flip_normals()
    ob.data.update()


def centre_sleeve(ob, size, hand):
    # a gauntlet's thumb and bent fingers pull its middle off the arm: centre it by its sleeve (above the hand's
    # share of its height) and return the sleeve's width and depth
    P = [v.co for v in ob.data.vertices if v.co.z > (hand + 0.08) * size.z]
    lo, hi = [Vector([pick(p[i] for p in P) for i in range(3)]) for pick in (min, max)]
    ob.data.transform(Matrix.Translation(-Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, 0))))
    ob.data.update()
    return hi.x - lo.x, hi.y - lo.y


def hand_shape(co, dom, head, side):
    # the way his open hand points, the way its thumb points (forward in the rest pose) and how long it is
    wrist = head(side + 'Hand')
    points = np.array([p - wrist for p, d in zip(co, dom) if d == side + 'Hand'])
    down = np.array((wrist - head(side + 'ForeArm')).normalized())
    for _ in range(3):
        along = points @ down
        fingers = points[(along > 0.6 * along.max()) & (along < 0.85 * along.max())]
        down = fingers.mean(0) / np.linalg.norm(fingers.mean(0))
    row = fingers - fingers.mean(0)
    row = row - np.outer(row @ down, down)
    thumb = np.linalg.svd(row, full_matrices=False)[2][0]
    thumb = thumb if thumb[1] < 0 else -thumb
    return Vector(down.tolist()), Vector(thumb.tolist()), float((points @ down).max())


def place_gauntlet(ob, M, side, sp, hand):
    # a gauntlet with fingers: its sleeve runs up the forearm, and from the wrist down it turns and is sized to his
    # hand. Modelled fingers down, thumb to -X, palm to +Y (the "mirror" side: thumb to +X). Returns its hand's vertices
    arm = M['arm' + side]
    down, thumb, length = hand
    twin = sp.get('mirror') == side
    size = base_box(ob)
    if twin:
        mirror_x(ob)
    share = sp['handFrac']
    wide, deep = centre_sleeve(ob, size, share)
    wrist = share * size.z
    girth = 2 * arm['r'] * 1.12 * sp.get('fitScale', 1)
    sleeve = Vector((girth / wide, girth / deep, arm['L'] * 0.72 / (size.z - wrist)))
    reach = length * 1.04 / wrist
    broad = reach * sp.get('handWidth', 0.8)
    glove = Vector((broad, broad, reach))

    def axes(up):
        across = (thumb - up * thumb.dot(up)).normalized()
        x = across if twin else -across
        return Matrix((x, up.cross(x), up)).transposed().to_quaternion()

    along_arm, along_hand = axes(arm['d']), axes(-down)
    blend = 0.12 * size.z
    in_hand = set()
    for v in ob.data.vertices:
        level = v.co.z - wrist
        t = min(1, max(0, 0.5 - level / blend))
        t = t * t * (3 - 2 * t)
        scale = sleeve.lerp(glove, t)
        local = Vector((v.co.x * scale.x, v.co.y * scale.y, level * scale.z))
        v.co = arm['W'] + along_arm.slerp(along_hand, t) @ local
        if t > 0.5:
            in_hand.add(v.index)
    ob.data.update()
    return in_hand


def torso_size(ob, sz, band):
    # a coat with sleeves or shoulder pads is wider than its torso: "torsoBand" [from, to] (shares of its height)
    # sizes it by the width and depth of that band instead, so the sleeves stand out past the body as they should
    if not band: return sz.x, sz.y
    P = [v.co for v in ob.data.vertices if band[0] * sz.z < v.co.z < band[1] * sz.z]
    return max(p.x for p in P) - min(p.x for p in P), max(p.y for p in P) - min(p.y for p in P)


def place(slot, ob, M, kind=None, sp={}, hands=None):
    X, Y, Z = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
    sz = base_box(ob)
    out = [ob]
    raw = ob.data.copy()   # the second side starts from the untouched piece
    if kind == 'hood':
        # sized by the hood around the head (its top 40%), not the mantle; a little roomier than the head, peak just
        # above it
        P = [v.co for v in ob.data.vertices]
        hood = [p for p in P if p.z > sz.z * 0.6]
        hx0, hx1 = min(p.x for p in hood), max(p.x for p in hood)
        hy0, hy1 = min(p.y for p in hood), max(p.y for p in hood)
        # per-piece tuning from the manifest: "fitScale" (feathers make a hood look wider than it is), "lift" in metres
        # (a tall tip pulls the face opening down)
        lo, hi = M['head']
        s = (hi.x - lo.x) * 1.28 / (hx1 - hx0) * sp.get('fitScale', 1)
        put(
            ob,
            Vector(((lo.x + hi.x) / 2 - (hx0 + hx1) / 2 * s, (lo.y + hi.y) / 2 - (hy0 + hy1) / 2 * s + 0.01, hi.z + 0.04 + sp.get('lift', 0) - sz.z * s)),
            (X, Y, Z), (s, s, s)
        )
    elif slot == 'helmet':
        lo, hi = M['head']
        s = (hi.x - lo.x) * 1.04 * sp.get('fitScale', 1) / sz.x
        put(
            ob,
            Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2 + 0.005 + sp.get('back', 0), hi.z + 0.01 + sp.get('lift', 0) - sz.z * s)),
            (X, Y, Z), (s, s, s)
        )
    elif slot == 'body':
        # rise: a higher collar, drop: a longer coat, in metres
        C = M['chest']
        y0 = C['hips'].z - 0.1 - sp.get('drop', 0)
        y1 = C['neck'].z + 0.03 + sp.get('rise', 0)
        wx, wy = torso_size(ob, sz, sp.get('torsoBand'))
        room = 1.04 * sp.get('fitScale', 1)
        put(ob, Vector((C['hips'].x, C['hips'].y + (C['back'] - C['front']) / 2, y0)), (X, Y, Z),
            (C['halfW'] * 2 * room / wx, (C['front'] + C['back']) * room / wy, (y1 - y0) / sz.z))
    elif slot == 'gloves' and hands:
        for i, s in enumerate(SIDES):
            o = ob if i == 0 else ob.copy()
            if i:
                o.data = raw.copy()
                bpy.context.scene.collection.objects.link(o)
                out.append(o)
            o['fingers'] = sorted(place_gauntlet(o, M, s, sp, hands[s]))
    elif slot == 'gloves':
        for i, s in enumerate(SIDES):
            A = M['arm' + s]
            o = ob if i == 0 else ob.copy()
            if i:
                o.data = raw.copy()
                bpy.context.scene.collection.objects.link(o)
                out.append(o)
            if sp.get('mirror') == s:
                mirror_x(o)
            z = A['d']
            y = (Y - z * Y.dot(z)).normalized()
            x = y.cross(z)
            # hf: a gauntlet's hand part hangs below the wrist
            w = 2 * A['r'] * 1.12 * sp.get('fitScale', 1)
            hf = sp.get('handFrac', 0)
            sz_z = A['L'] * 0.72 / (sz.z * (1 - hf))
            wx, wy = centre_sleeve(o, sz, hf) if sp.get('sleeveFit') else (sz.x, sz.y)
            put(o, A['W'] + z * (0.01 - hf * sz.z * sz_z), (x, y, z), (w / wx, w / wy, sz_z))
    elif slot == 'boots':
        for i, s in enumerate(SIDES):
            G = M['leg' + s]
            o = ob if i == 0 else ob.copy()
            if i:
                o.data = raw.copy()
                bpy.context.scene.collection.objects.link(o)
                out.append(o)
            if sp.get('mirror') == s:
                mirror_x(o)
            sy = (G['K'].z - 0.02 - G['lo'].z) / sz.z
            sxy = math.sqrt((G['hi'].y - G['lo'].y) * 1.04 / sz.y * sy)
            put(
                o, Vector(((G['lo'].x + G['hi'].x) / 2, (G['lo'].y + G['hi'].y) / 2, G['lo'].z - 0.004)), (X, Y, Z),
                (sxy, sxy, sy)
            )
    return out


def place_legs(ob, M, sp):
    # trousers modelled down to the floor: sized so the waist sits under the chest piece and the knees meet his knees,
    # then cut off inside the boot
    size = base_box(ob)
    floor = min(M['legLeft']['lo'].z, M['legRight']['lo'].z)
    waist = M['chest']['hips'].z + sp.get('waist', 0.06)
    scale = (waist - floor) / size.z
    knee = M['legLeft']['K']
    hips = M['chest']['hips']
    level = (knee.z - floor) / scale
    leg = [v.co.x for v in ob.data.vertices if v.co.x > 0 and abs(v.co.z - level) < 0.06 * size.z]
    spread = (knee.x - hips.x) / ((min(leg) + max(leg)) / 2)
    put(ob, Vector((hips.x, hips.y + sp.get('back', 0), floor)), (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))),
        (spread, scale, scale))
    top = waist - floor
    cut_below(ob, 1 - sp.get('ends', 0.36) / top)


def add_pauldrons(sp, body, arm, co, dom, head):
    # one pauldron, its twin mirrored: each sits over the shoulder joint, a share of the way down the upper arm
    pieces = []
    for side in SIDES:
        ob = load_piece(os.path.join(RAW, sp['id'], 'model.glb'))
        size = base_box(ob)
        if side == 'Right':
            mirror_x(ob)
        outward = 1 if side == 'Left' else -1
        shoulder, elbow = head(side + 'Arm'), head(side + 'ForeArm')
        scale = sp.get('width', 0.28) / size.x
        middle = shoulder.lerp(elbow, sp.get('along', 0.3))
        middle += Vector((outward * sp.get('out', 0), sp.get('back', 0), sp.get('lift', 0)))
        middle.z -= size.z * scale / 2
        put(ob, middle, (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))), (scale, scale, scale))
        target = target_mesh(body, co, dom, TARGET['pauldron' + side])
        if not sp.get('clear'):
            fit(ob, target, sp.get('offset', 0.012), sp.get('pull', 0.1))
        else:
            clear_of(ob, target, shoulder - Vector((outward * 0.03, 0, 0.06)), sp['clear'])
        skin(ob, body, arm)
        ob.name = 'pauldron_' + side
        # one texture for the pair
        if pieces:
            ob.data.materials[0] = pieces[0].data.materials[0]
        bpy.data.objects.remove(target, do_unlink=True)
        pieces.append(ob)
    return pieces


def add_limb_guards(sp, body, arm, co, dom, head, bones, name):
    # plates round both upper arms or thighs, drawn with the piece they belong to: one model, its twin mirrored.
    # "bones" are the limb's upper and lower bone; "above" is where the plate starts, measured from the lower joint
    pieces = []
    for side in SIDES:
        ob = load_piece(os.path.join(RAW, sp['id'], 'model.glb'))
        size = base_box(ob)
        if side == 'Right':
            mirror_x(ob)
        top, joint = [head(side + bone) for bone in bones]
        up = (top - joint).normalized()
        back = Vector((0, 1, 0))
        back = (back - up * back.dot(up)).normalized()
        near = [i for i, (p, d) in enumerate(zip(co, dom)) if d == side + bones[0] and off_line(p, top, joint) < 0.1]
        girth = 2 * pct([off_line(co[i], top, joint) for i in near], 0.7) * sp.get('fitScale', 1.15)
        bottom = joint + up * sp.get('above', 0.03) + back * sp.get('back', 0)
        put(ob, bottom, (back.cross(up), back, up), (girth / size.x, girth / size.y, sp.get('length', 0.19) / size.z))
        target = target_mesh(body, co, dom, None, only=set(near))
        drop_lining(ob, (top + joint) / 2, up)
        fit(ob, target, sp.get('offset', 0.012), sp.get('pull', 0.5))
        skin(ob, body, arm)
        ob.name = f'{name}_{side}'
        # one texture for the pair
        if pieces:
            ob.data.materials[0] = pieces[0].data.materials[0]
        bpy.data.objects.remove(target, do_unlink=True)
        pieces.append(ob)
    return pieces


def make_belt(ob, sp, body, arm, co, dom, head, M):
    # a belt with cloth in front and behind, worn over the tunic's skirt. The metal ("metal": its share of the model's
    # height) keeps its proportions; the cloth is sized to end at "hem" and lies on the skirt, moving as it moves
    size = base_box(ob)
    arms = tuple(side + bone for side in SIDES for bone in ('Arm', 'ForeArm', 'Hand'))
    trunk = {i for i, (p, d) in enumerate(zip(co, dom)) if d not in arms and sp['hem'] - 0.1 < p.z < sp['top'] + 0.1}
    waist = [co[i] for i in trunk if abs(co[i].z - sp['top'] + 0.04) < 0.05]
    low, high = [Vector([pct([p[i] for p in waist], share) for i in range(3)]) for share in (0.03, 0.97)]
    wide = (high.x - low.x) * sp.get('fitScale', 1.06) / size.x
    deep = (high.y - low.y) * sp.get('fitScale', 1.06) / size.y
    metal = sp['metal'] * size.z
    seam = sp['top'] - metal * wide
    for v in ob.data.vertices:
        below = size.z - v.co.z
        z = sp['top'] - below * wide
        if below > metal:
            z = seam - (below - metal) / (size.z - metal) * (seam - sp['hem'])
        v.co = Vector(((low.x + high.x) / 2 + v.co.x * wide, (low.y + high.y) / 2 + v.co.y * deep, z))
    ob.data.update()
    middle = (low + high) / 2
    drop_lining(ob, middle, Vector((0, 0, 1)))
    target = target_mesh(body, co, dom, None, only=trunk)
    clear_of(ob, target, middle, sp.get('offset', OFFSET['legs']), Vector((0, 0, 1)))
    skin(ob, body, arm)
    bpy.data.objects.remove(target, do_unlink=True)
    return [ob]


def off_line(p, a, b):
    # how far a point lies from the line through a and b
    along = (b - a).normalized()
    return ((p - a) - along * (p - a).dot(along)).length


def thighs_and_shins(co, head, hem):
    # his legs below the tunic's hem: what trousers rest on (the skirt and the pouches follow the same bones)
    near = set()
    for i, p in enumerate(co):
        side = 'Left' if p.x > head('Hips').x else 'Right'
        hip, knee, ankle = head(side + 'UpLeg'), head(side + 'Leg'), head(side + 'Foot')
        line = (hip, knee) if p.z > knee.z else (knee, ankle)
        if p.z < hem and off_line(p, *line) < 0.13:
            near.add(i)
    return near


def cut_top(ob, top):
    # what a tunic's skirt hides is not drawn at all
    if not top: return
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, top)),
                           plane_no=Vector((0, 0, 1)), clear_outer=True)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def make_trousers(ob, sp, body, arm, co, dom, head, M):
    # one pair of trousers. "hem": above this height they keep their own shape; "top": cut off there, under a tunic
    place_legs(ob, M, sp)
    cut_top(ob, sp.get('top'))
    hem = sp.get('hem', 9)
    target = target_mesh(body, co, dom, None, only=thighs_and_shins(co, head, hem))
    loose = {v.index for v in ob.data.vertices if v.co.z > hem}
    fit(ob, target, sp.get('offset', OFFSET['legs']), sp.get('pull', PULL['legs']), loose=loose)
    skin(ob, body, arm)
    bpy.data.objects.remove(target, do_unlink=True)
    return [ob]


def make_leg_guards(ob, sp, body, arm, co, dom, head, M):
    # one guard of a pair ("half"), worn over his own trousers from the thigh down into the boot, and its twin
    size = base_box(ob)
    twin = ob.copy()
    twin.data = ob.data.copy()
    bpy.context.scene.collection.objects.link(twin)
    guards = [ob, twin]
    near = thighs_and_shins(co, head, sp['hem'])
    for side, guard in zip(SIDES, guards):
        if sp.get('mirror') == side:
            mirror_x(guard)
        ankle, knee, hip = head(side + 'Foot'), head(side + 'Leg'), head(side + 'UpLeg')
        scale = (sp['top'] - ankle.z) / size.z
        width = scale * sp.get('fitScale', 1)
        put(
            guard, Vector((0, 0, ankle.z)), (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))),
            (width, width, scale)
        )
        for v in guard.data.vertices:   # along the leg: hip to knee to ankle
            upper, lower, share = (hip, knee, (v.co.z - knee.z) / (hip.z - knee.z)) if v.co.z > knee.z \
                else (knee, ankle, (v.co.z - ankle.z) / (knee.z - ankle.z))
            middle = lower.lerp(upper, share)
            v.co.x += middle.x
            v.co.y += middle.y + sp.get('back', 0)
        cut_below(guard, 1 - (sp['ends'] - ankle.z) / (sp['top'] - ankle.z))
        legs = target_mesh(body, co, dom, None, only=near)
        fit(guard, legs, sp.get('offset', OFFSET['legs']), sp.get('pull', PULL['legs']))
        skin(guard, body, arm)
        bpy.data.objects.remove(legs, do_unlink=True)
    return guards


# ------------------------------------------------------------------ fit and skin
def target_mesh(body, co, dom, names, M=None, slot=None, only=None, behind=0.03):
    # the part of the body this piece may rest on, as its own mesh. "behind": how far past the usual back it reaches,
    # in metres (a hunched back, seen above a low plate)
    keep = only or set(i for i, d in enumerate(dom) if d in names)
    if slot == 'body':
        # a vest rests on everything in the chest region (jerkin, straps, belt, mantle), whatever bone moves it;
        # the arms are left out by width and the quiver by depth
        C = M['chest']
        hx, hy = C['hips'].x, C['hips'].y
        shx = M['shoulderX']
        keep = set(
            i for i,
            p in enumerate(co) if C['hips'].z - 0.15 < p.z < C['neck'].z + 0.06 and abs(p.x - hx) < shx * 1.05 and p.y - hy < C['back'] + behind
        )
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
    me = bpy.data.meshes.new('target')
    bm.to_mesh(me)
    bm.free()
    t = bpy.data.objects.new('target', me)
    bpy.context.scene.collection.objects.link(t)
    t.matrix_world = body.matrix_world.copy()
    return t


def shrink_coords(ob, target, mode, offset):
    mod = ob.modifiers.new('wrap', 'SHRINKWRAP')
    mod.target = target
    mod.wrap_method = 'NEAREST_SURFACEPOINT'
    mod.wrap_mode = mode
    mod.offset = offset
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    co = [v.co.copy() for v in ev.data.vertices]
    ob.modifiers.remove(mod)
    return co


def drop_lining(ob, axis_pt, axis_dir, whole=(), facing=-0.25):
    # Meshy shells have an outer face and an inner lining; fitted onto the body both would land on the same
    # surface and fight. Faces looking in toward the body (the line through the limb or torso, or a point for a
    # cap) are the lining: remove them (the game draws the piece double-sided). "whole": vertices with no lining
    # (fingers). "facing": how squarely a face must look inwards to count (-1: straight in)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.normal_update()
    kill = []
    for f in bm.faces:
        if any(v.index in whole for v in f.verts): continue
        c = f.calc_center_median()
        r = c - (axis_pt(c) if callable(axis_pt) else axis_pt)
        if axis_dir is not None:
            r = r - axis_dir * r.dot(axis_dir)
        if r.length > 1e-4 and f.normal.dot(r.normalized()) < facing:
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    keep = bm.verts.layers.int.new('whole')
    for v in bm.verts:
        v[keep] = v.index in whole
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.verts.index_update()
    kept = {v.index for v in bm.verts if v[keep]}
    bm.verts.layers.int.remove(keep)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()
    return kept   # the same vertices under their new numbers


def axis_for(slot, M, i, ob, kind=None):
    # the line (or point, for a cap) the piece wraps around, through the piece's own middle
    P = [ob.matrix_world @ v.co for v in ob.data.vertices]
    c = sum(P, Vector()) / len(P)
    if kind == 'hood':   # the head's middle for the hood, the base of the neck for the mantle
        lo, hi = M['head']
        hc = (lo + hi) / 2
        nk = M['chest']['neck']
        return (lambda f: hc if f.z > nk.z + 0.04 else nk), None
    if slot == 'helmet': return c, None
    if slot == 'gloves': return c, M['arm' + SIDES[i]]['d']
    if slot == 'boots':   # the shaft's middle (the toe would pull a whole-boot centroid forward)
        z0 = min(p.z for p in P)
        z1 = max(p.z for p in P)
        top = [p for p in P if p.z > z0 + 0.35 * (z1 - z0)]
        return sum(top, Vector()) / len(top), Vector((0, 0, 1))
    return c, Vector((0, 0, 1))


def fit(ob, target, offset, pull, mask=None, loose=()):
    # loose: vertices that stay where they were placed, neither pulled in nor pushed out
    me = ob.data
    n = len(me.vertices)
    wrapped = shrink_coords(ob, target, 'OUTSIDE_SURFACE', offset)
    # mask: how much of the pull each vertex takes
    d = [(wrapped[i] - me.vertices[i].co) * (mask[i] if mask else 1.0) for i in range(n)]
    nb = [[] for _ in range(n)]
    for e in me.edges:
        a, b = e.vertices
        nb[a].append(b)
        nb[b].append(a)
    for _ in range(25):   # smooth the pull: the piece moves as a whole and keeps its own relief
        d = [d[i] * 0.4 + sum((d[j] for j in nb[i]), Vector()) * (0.6 / len(nb[i])) if nb[i] else d[i] for i in range(n)]
    for i, v in enumerate(me.vertices):
        v.co += d[i] * (0 if i in loose else pull)
    me.update()
    inside = shrink_coords(ob, target, 'OUTSIDE', offset * 0.6)   # whatever still dips inside comes out
    for i, v in enumerate(me.vertices):
        if i not in loose:
            v.co = inside[i]
    me.update()


def clear_of(ob, target, centre, offset, axis=None):
    # every vertex ends up outside the body as seen from outside: a ray comes in towards the centre (a point, or a
    # line along "axis") and stops at the first cloth or plate it meets. For clothes with an inner lining, where the
    # nearest surface may be the inside. What lies in one direction moves out together, so a plate's outer face and
    # its lining keep their distance; only outer faces are measured, and the lining may sink into the clothes
    reach_of_push = 0.035
    cloth = target.data
    places = [target.matrix_world @ v.co for v in cloth.vertices]
    tree = BVHTree.FromPolygons(places, [tuple(face.vertices) for face in cloth.polygons])
    vertices = ob.data.vertices
    directions = KDTree(len(vertices))
    ways, need, spots = [], [], []
    for v in vertices:
        way = v.co - centre
        along = axis * way.dot(axis) if axis is not None else Vector()
        reach = (way - along).length
        way = (way - along).normalized()
        hit = tree.ray_cast(v.co + way * (1 - reach), -way, 1)[0]
        spots.append(along + way * 0.2)
        directions.insert(spots[-1], v.index)
        ways.append(way)
        outer = hit is not None and v.normal.dot(way) > 0.2
        need.append(max(0, offset - (v.co - hit).dot(way)) if outer else 0)
    directions.balance()
    near = [[i for _, i, _ in directions.find_range(spot, reach_of_push)] for spot in spots]
    most = [max(need[i] for i in group) for group in near]
    for v, way, group in zip(vertices, ways, near):
        v.co += way * (sum(most[i] for i in group) / len(group))
    ob.data.update()


def skin(ob, body, arm):
    for g in body.vertex_groups:
        ob.vertex_groups.new(name=g.name)
    dt = ob.modifiers.new('weights', 'DATA_TRANSFER')
    dt.object = body
    dt.use_vert_data = True
    dt.data_types_verts = {'VGROUP_WEIGHTS'}
    dt.vert_mapping = 'POLYINTERP_NEAREST'
    dt.layers_vgroup_select_src = 'ALL'
    dt.layers_vgroup_select_dst = 'NAME'
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=dt.name)
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    mw = ob.matrix_world.copy()
    ob.parent = arm
    ob.matrix_world = mw
    am = ob.modifiers.new('armature', 'ARMATURE')
    am.object = arm


def ramp(value, low, high):
    share = min(1, max(0, (value - low) / (high - low)))
    return share * share * (3 - 2 * share)


def stiffen_shoulders(ob, M, head, arm_share):
    # shoulder plates modelled in one with a cuirass: each turns as one stiff plate, "arm_share" of the way with the
    # upper arm and the rest with the shoulder. With the body's own weights the spikes crumple like cloth
    middle, half = M['chest']['hips'].x, M['chest']['halfW']
    reach = M['shoulderX']
    for side in SIDES:
        outward = 1 if side == 'Left' else -1
        joint = head(side + 'Arm').z
        for v in ob.data.vertices:
            out = (v.co.x - middle) * outward
            on_top = ramp(out, reach * 0.7, reach * 0.95) * ramp(v.co.z, joint - 0.14, joint - 0.06)
            plate = max(on_top, ramp(out, half * 1.02, half * 1.12))
            if plate <= 0: continue
            weights = {ob.vertex_groups[g.group].name: g.weight * (1 - plate) for g in v.groups}
            weights[side + 'Arm'] = weights.get(side + 'Arm', 0) + plate * arm_share
            weights[side + 'Shoulder'] = weights.get(side + 'Shoulder', 0) + plate * (1 - arm_share)
            for name, weight in weights.items():
                ob.vertex_groups[name].add([v.index], weight, 'REPLACE')
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.vertex_group_limit_total(limit=4)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)


def hold_to_bone(ob, vertices, bone):
    # these vertices follow one bone only
    for group in ob.vertex_groups:
        group.remove(list(vertices))
    ob.vertex_groups[bone].add(list(vertices), 1.0, 'REPLACE')


def no_glow():
    for m in bpy.data.materials:
        if not m.node_tree: continue
        for n in m.node_tree.nodes:
            if n.type != 'BSDF_PRINCIPLED': continue
            for key in ('Emission Color', 'Emission'):
                if key in n.inputs:
                    for l in list(n.inputs[key].links):
                        m.node_tree.links.remove(l)
                    n.inputs[key].default_value = (0, 0, 0, 1)
            if 'Emission Strength' in n.inputs:
                n.inputs['Emission Strength'].default_value = 0.0


index = {}
for aid in ids:
    sp = SPEC.get(aid, {})
    slot, rar, kind = sp.get('slot') or aid.split('_')[1], int(sp.get('rarity', 0)), sp.get('fit')
    fk = kind or slot
    arm, body, co, dom, head = load_body()
    M = measure(co, dom, head)
    ob = load_piece(os.path.join(RAW, aid, 'model.glb'))
    if sp.get('half'):
        keep_half(ob, sp['half'])
    if sp.get('cut'):
        cut_below(ob, sp['cut'])
    dec = ob.modifiers.new('thin', 'DECIMATE')
    dec.ratio = keep_ratio(ob, slot, sp)
    dec.use_collapse_triangulate = True
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=dec.name)
    if slot == 'boots':
        toe_forward(ob)
    hands = {s: hand_shape(co, dom, head, s) for s in SIDES} if sp.get('fingers') else None
    if slot == 'legs':
        make = make_belt if kind == 'belt' else make_leg_guards if sp.get('half') else make_trousers
        pieces = make(ob, sp, body, arm, co, dom, head, M)
        for i, p in enumerate(pieces):
            p.name = f'legs_{i}'
        fitted, target = [], None
    else:
        pieces = fitted = place(slot, ob, M, kind, sp, hands)
        target = target_mesh(body, co, dom, TARGET[fk], M, slot, behind=sp.get('behind', 0.03))
    for i, p in enumerate(fitted):
        mask = None
        # shoulder caps and anything out past the shoulders keep their place
        if slot == 'body' and sp.get('freeShoulders'):
            C = M['chest']
            shx = M['shoulderX']
            shZ = (head('LeftArm').z + head('RightArm').z) / 2
            mask = [0.0 if abs((p.matrix_world @ v.co).x - C['hips'].x) > shx * 0.86 and (p.matrix_world @ v.co).z > shZ - 0.16 else 1.0 for v in p.data.vertices]
        fingers = drop_lining(p, *axis_for(slot, M, i, p, kind), set(p.get('fingers', ())),
                              sp.get('lining', -0.25))
        if not sp.get('clear'):
            fit(p, target, sp.get('offset', OFFSET[fk]), sp.get('pull', PULL[fk]), mask, fingers)
        else:
            hips = M['chest']['hips']
            clear_of(p, target, Vector((hips.x, hips.y, 0)), sp['clear'], Vector((0, 0, 1)))
        skin(p, body, arm)
        if sp.get('stiffShoulders'):
            stiffen_shoulders(p, M, head, sp['stiffShoulders'])
        if fingers:
            hold_to_bone(p, fingers, SIDES[i] + 'Hand')
        if sp.get('bone'):   # a stiff piece that turns with one bone (a full helm with the head)
            hold_to_bone(p, range(len(p.data.vertices)), sp['bone'])
        if 'fingers' in p:
            del p['fingers']
        p.name = f'{slot}_{i}'
    if sp.get('pauldrons'):
        pieces = pieces + add_pauldrons(sp['pauldrons'], body, arm, co, dom, head)
    if sp.get('armGuards'):
        pieces = pieces + add_limb_guards(sp['armGuards'], body, arm, co, dom, head, ('Arm', 'ForeArm'), 'guard')
    if sp.get('thighGuards'):
        pieces = pieces + add_limb_guards(sp['thighGuards'], body, arm, co, dom, head, ('UpLeg', 'Leg'), 'thigh')
    if target:
        bpy.data.objects.remove(target, do_unlink=True)
    bpy.data.objects.remove(body, do_unlink=True)
    no_glow()
    # light on memory (PERFORMANCE.md): the archer is ~150 px tall on screen, so 512 px textures are plenty, and the
    # leather is uniformly matte, so the metal/roughness map is replaced by constants (one texture fewer per piece)
    for m in bpy.data.materials:
        for n in (m.node_tree.nodes if m.node_tree else []):
            if n.type != 'BSDF_PRINCIPLED': continue
            for key, val in (('Metallic', 0.0), ('Roughness', 0.62)):
                for l in list(n.inputs[key].links):
                    m.node_tree.links.remove(l)
                n.inputs[key].default_value = val
    for img in bpy.data.images:
        if img.users and img.size[0] > 512:
            img.scale(512, 512)
    name = sp.get('out') or f'{slot}_r{rar}'
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    for p in pieces:
        p.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, use_selection=True, export_skins=True,
                              export_animations=False, export_image_format='JPEG', export_jpeg_quality=86)
    # (the game no longer reads this: the hair is hidden under every hood, src/render/meshy-hero.js)
    index[name] = {'skinned': True, 'parts': [p.name for p in pieces], 'kb': os.path.getsize(path) // 1024, 'v': int(os.path.getmtime(path)),  # v: cache-buster
                               'src': aid, **({'covers': sp['covers']} if sp.get('covers') else {}), **({'hideHair': False} if kind == 'hood' else {})}
    print('PIECE', aid, '->', path, index[name])

ip = os.path.join(OUT, 'index.json')
old = json.load(open(ip)) if os.path.exists(ip) else {}
old.update(index)
json.dump(old, open(ip, 'w'), indent=1)
