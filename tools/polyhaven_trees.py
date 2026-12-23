# Poly Haven trees (CC0) baked into game trees (Poly Haven nature models; Dark fantasy oaks):
#  - the trunk material(s) stay geometry, decimated to WOOD triangles;
# - the leaves and twigs (1-2 million triangles) are cut into grid cells. Up to LIB of the densest coarse cells are
# rendered
# unlit from outside the crown into 102 px tiles (written to <out>/_tiles_<tag>/; tools/polyhaven_trees_atlas.py packs
# them);
# - the crown becomes one card per fine cell (about FINE, each facing out of the crown with a random lean and turn,
# showing a
#    random tile, sized the tile's cluster x CARDK). Vertex colour 0.55 + 0.45 x depth darkens the inside of the crown.
# The game (src/render/models/scanned-trees.js) flips the cards' winding, points their normals out of the crown and tints them per
# tree.
# blender -b -P tools/polyhaven_trees.py -- <src dir> <out dir> <id> <object name or *> <trunk materials, '=' for an
# exact name> <LIB> <wood tris> <tag> <FINE> <CARDK>
# The game's oaks: island_tree_01 '*' =island_tree_01 100 1800 island_tree_01 500 0.74; island_tree_02 likewise;
# tree_small_02 '*' tree_small_02_trunk 100 1500 tree_small_02 500 0.74. Then copy <out>/<tag>.glb and .webp to
# public/models/phtrees/.
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix
a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, ID, OBJ, TRUNK, CELLS, WOOD, TAG = a[0], a[1], a[2], a[3], a[4].split(','), int(a[5]), int(a[6]), a[7]
FINE, CARDK = int(a[8]), float(a[9])
import random
random.seed(11)
# a library of the densest clusters: rendered at 128, stored at 102 px (10 x 10 in 1024)
TILE, TPX, ATL = 128, 102, 1024
GRID = ATL // TPX
os.makedirs(OUT, exist_ok=True)
TMP = f'{OUT}/_tiles_{TAG}'
os.makedirs(TMP, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'{SRC}/{ID}/{ID}.gltf')
sc = bpy.context.scene
meshes = [o for o in sc.objects if o.type == 'MESH']
if OBJ != '*':
    for o in meshes:
        if o.name != OBJ:
            bpy.data.objects.remove(o)
    meshes = [o for o in sc.objects if o.type == 'MESH']
for o in meshes:
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
if len(meshes) > 1:
    bpy.ops.object.join()
src = bpy.context.view_layer.objects.active
me = src.data
trunk_mi = {
    i for i,
    m in enumerate(me.materials) if m and any((m.name == t[1:]) if t.startswith('=') else (t in m.name) for t in TRUNK)
}
print('materials', [m.name for m in me.materials], 'trunk', trunk_mi)
# ---- unlit materials for the bake
for m in me.materials:
    nt = m.node_tree
    tex = None
    alpha = None
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    # the colour texture itself (some models multiply it by a dark vertex colour on the way)
    if bsdf and bsdf.inputs['Base Color'].is_linked:
        st = [bsdf.inputs['Base Color'].links[0].from_node]
        seen = set()
        while st and tex is None:
            nd = st.pop()
            seen.add(nd.name)
            if nd.type == 'TEX_IMAGE':
                tex = nd.outputs['Color']
                break
            for i in nd.inputs:
                for l in i.links:
                    if l.from_node.name not in seen:
                        st.append(l.from_node)
    if bsdf and bsdf.inputs['Alpha'].is_linked:
        alpha = bsdf.inputs['Alpha'].links[0].from_socket
    outn = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    em = nt.nodes.new('ShaderNodeEmission')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mix = nt.nodes.new('ShaderNodeMixShader')
    if tex:
        nt.links.new(tex, em.inputs['Color'])
    nt.links.new(tr.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    if alpha:
        # hard cut like the game's alphaTest
        mth = nt.nodes.new('ShaderNodeMath')
        mth.operation = 'GREATER_THAN'
        mth.inputs[1].default_value = 0.5
        nt.links.new(alpha, mth.inputs[0])
        nt.links.new(mth.outputs[0], mix.inputs[0])
    else:
        mix.inputs[0].default_value = 1
    nt.links.new(mix.outputs[0], outn.inputs['Surface'])
    m.blend_method = 'CLIP' if hasattr(m, 'blend_method') else None
# ---- split: trunk object and foliage cells
bm = bmesh.new()
bm.from_mesh(me)
bm.faces.ensure_lookup_table()
fol = [f for f in bm.faces if f.material_index not in trunk_mi]
lo = Vector((1e9,) * 3)
hi = Vector((-1e9,) * 3)
cents = []
for f in fol:
    c = f.calc_center_median()
    cents.append(c)
    lo = Vector(map(min, lo, c))
    hi = Vector(map(max, hi, c))
size = hi - lo
crown = (lo + hi) / 2
# choose the cell size giving about CELLS non-empty cells
def cells_for(cs):
    d = {}
    for i, c in enumerate(cents):
        d.setdefault(tuple(int((c[k] - lo[k]) // cs) for k in range(3)), []).append(i)
    return d
cs = max(size) / 4
for _ in range(30):
    d = cells_for(cs)
    if len(d) > CELLS:
        cs *= 1.08
    elif len(d) < CELLS * 0.8:
        cs *= 0.93
    else:
        break
cells = [v for v in cells_for(cs).values() if len(v) >= 3]
cells.sort(key=lambda v: -len(v))
cells = cells[:min(CELLS, GRID * GRID)]
lib_cs = cs
# the fine cells the crown's cards stand in
cs2 = cs / 2
for _ in range(40):
    d2 = cells_for(cs2)
    if len(d2) > FINE:
        cs2 *= 1.06
    elif len(d2) < FINE * 0.85:
        cs2 *= 0.95
    else:
        break
fine = [v for v in cells_for(cs2).values() if len(v) >= 2]
print('fine cell size', round(cs2, 2), 'fine cells', len(fine))
print('cell size', round(cs, 2), 'cells', len(cells), 'foliage faces', len(fol))
# trunk mesh
tb = bm.copy()
tb.faces.ensure_lookup_table()
bmesh.ops.delete(tb, geom=[f for f in tb.faces if f.material_index not in trunk_mi], context='FACES')
tme = bpy.data.meshes.new('trunk')
tb.to_mesh(tme)
tb.free()
for m in me.materials:
    tme.materials.append(m)
trunk = bpy.data.objects.new(f'{TAG}_trunk', tme)
sc.collection.objects.link(trunk)
# one object per cell, built straight from its faces
uvl0 = bm.loops.layers.uv.active
cobjs = []
for ci, idx in enumerate(cells):
    vmap = {}
    verts = []
    faces = []
    uvs = []
    mids = []
    for i in idx:
        f = fol[i]
        fv = []
        for l in f.loops:
            k = l.vert.index
            if k not in vmap:
                vmap[k] = len(verts)
                verts.append(l.vert.co.copy())
            fv.append(vmap[k])
            uvs.append(tuple(l[uvl0].uv) if uvl0 else (0, 0))
        faces.append(fv)
        mids.append(f.material_index)
    cm = bpy.data.meshes.new(f'c{ci}')
    cm.from_pydata([tuple(v) for v in verts], [], faces)
    ul = cm.uv_layers.new(name='UVMap')
    ul.data.foreach_set('uv', [c for uv in uvs for c in uv])
    cm.polygons.foreach_set('material_index', mids)
    for m in me.materials:
        cm.materials.append(m)
    co = bpy.data.objects.new(f'c{ci}', cm)
    sc.collection.objects.link(co)
    co.hide_render = True
    cobjs.append(co)
bm.free()
bpy.data.objects.remove(src)
trunk.hide_render = True
# ---- render the tiles
sc.render.engine = 'BLENDER_EEVEE'
sc.eevee.taa_render_samples = 8
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = TILE
sc.view_settings.view_transform = 'Standard'
sc.render.image_settings.color_mode = 'RGBA'
sc.world = bpy.data.worlds.new('w')
cam = bpy.data.cameras.new('cam')
cam.type = 'ORTHO'
camo = bpy.data.objects.new('cam', cam)
sc.collection.objects.link(camo)
sc.camera = camo
cards = []   # (centre, right, up, normal, half, tile, depth)
UPV = Vector((0, 0, 1))
tile = 0
for ci, co in enumerate(cobjs):
    vs = [v.co for v in co.data.vertices]
    c = sum(vs, Vector()) / len(vs)
    out = c - crown
    dep = min(1.0, out.length / (max(size) / 2))
    n = (out.normalized() if out.length > 1e-3 else Vector((1, 0, 0))).lerp(UPV, 0.2).normalized()
    side = n.cross(UPV)
    side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
    for view in (n,):
        r = view.cross(UPV)
        r = r.normalized() if r.length > 1e-3 else Vector((1, 0, 0))
        u = r.cross(view).normalized()
        # half-size: largest projected extent from the centre
        pr = [(v - c).dot(r) for v in vs]
        pu = [(v - c).dot(u) for v in vs]
        cc = c + r * (max(pr) + min(pr)) / 2 + u * (max(pu) + min(pu)) / 2   # centred on what it shows
        half = max(max(pr) - min(pr), max(pu) - min(pu)) / 2 * 1.03 + 0.01
        cam.ortho_scale = half * 2
        # camera looks down -Z: its Z axis is +view (towards the camera)
        rot = Matrix((r, u, view)).transposed().to_4x4()
        camo.matrix_world = Matrix.Translation(cc + view * (half * 4 + 2)) @ rot
        cam.clip_end = half * 8 + 10
        co.hide_render = False
        sc.render.filepath = f'{TMP}/t{tile:03d}.png'
        bpy.ops.render.render(write_still=True)
        co.hide_render = True
        cards.append((cc, r, u, view, half, tile, dep))
        tile += 1
print('tiles', tile)
# the crown: one card per fine cell, facing out of the crown with a random lean and turn, showing a random library tile
halves = sorted(c[4] for c in cards)
hmed = halves[len(halves) // 2]
lib = cards
cards = []
for idx in fine:
    c = sum((cents[i] for i in idx), Vector()) / len(idx)
    out = c - crown
    dep = min(1.0, out.length / (max(size) / 2))
    n = (out.normalized() if out.length > 1e-3 else Vector((1, 0, 0))).lerp(UPV, 0.25).normalized()
    n2 = (n + Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))) * 0.35).normalized()
    r = n2.cross(Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))).normalized()
    u = r.cross(n2).normalized()
    t = random.randrange(len(lib))
    half = lib[t][4] * CARDK * random.uniform(0.8, 1.2)
    cards.append((c, r, u, n2, half, t, dep))
print('crown cards', len(cards), 'half', round(hmed * CARDK, 2))
# ---- the card mesh (in the trunk object's space)
cm = bpy.data.meshes.new('cards')
verts = []
faces = []
uvs = []
cols = []
for (c, r, u, view, half, t, dep) in cards:
    tx, ty = t % GRID, t // GRID
    du = TPX / ATL
    u0, v0 = tx * du, 1 - (ty + 1) * du
    b = len(verts)
    for (sx, sy) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        verts.append(c + r * sx * half + u * sy * half)
        uvs.append((u0 + (sx + 1) / 2 * du, v0 + (sy + 1) / 2 * du))
    faces.append((b, b + 1, b + 2, b + 3))
    sh = 0.55 + 0.45 * dep
    cols += [(sh, sh, sh, 1)] * 4
cm.from_pydata([tuple(v) for v in verts], [], faces)
uvl = cm.uv_layers.new(name='UVMap')
for li, l in enumerate(cm.loops):
    uvl.data[li].uv = uvs[l.vertex_index]
ca = cm.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
for li, l in enumerate(cm.loops):
    ca.data[li].color = cols[l.vertex_index]
# outward normals: custom split normals per card = view direction
cm.normals_split_custom_set([tuple(cards[l.vertex_index // 4][3]) for l in cm.loops]) if hasattr(cm, 'normals_split_custom_set') else None
cmat = bpy.data.materials.new(f'{TAG}_cards')
cm.materials.append(cmat)
cardo = bpy.data.objects.new(f'{TAG}_cards', cm)
sc.collection.objects.link(cardo)
# ---- decimate the trunk
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active = trunk
trunk.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0005)
bpy.ops.object.mode_set(mode='OBJECT')
for _ in range(4):
    nt_ = sum(len(p.vertices) - 2 for p in trunk.data.polygons)
    if nt_ <= WOOD * 1.15: break
    md = trunk.modifiers.new('dec', 'DECIMATE')
    md.ratio = WOOD / nt_
    md.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=md.name)
print(
    'BAKE', TAG, 'trunk tris', sum(len(p.vertices) - 2 for p in trunk.data.polygons), 'cards', len(cards), 'height',
    round(size.z, 2), flush=True
)
# write the trunk + cards glb (trunk keeps its own textures; the cards' atlas is a separate webp the game loads)
for o in list(sc.objects):
    if o not in (trunk, cardo):
        bpy.data.objects.remove(o)
# restore trunk materials to plain principled (the emission rig was for the bake): re-import would be cleaner; strip the
# extra nodes
for m in trunk.data.materials:
    nt = m.node_tree
    outn = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        nt.links.new(bsdf.outputs[0], outn.inputs['Surface'])
for im in bpy.data.images:
    if im.size[0] > 512:
        im.scale(512, 512 * im.size[1] // im.size[0])
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{TAG}.glb', export_format='GLB', export_image_format='WEBP', export_image_quality=85,
                          export_yup=True, export_apply=True, export_animations=False, export_cameras=False, export_lights=False, export_vertex_color='ACTIVE' if True else 'MATERIAL')
