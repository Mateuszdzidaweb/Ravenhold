# Small nature props built in Blender (free; Meshy's cheap model can't do foliage well).
#   blender -b -P tools/blender_props.py -- public/models [berry_bush]
# Writes <out>/<id>.glb and adds it under "props" in <out>/index.json.
import bpy, bmesh, math, sys, os, json, random
from mathutils import Vector, noise

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/models')
ONLY = set(argv[1:])
PI, TAU = math.pi, math.tau

def vc_material(name, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'Col'
    nt.links.new(a.outputs['Color'], p.inputs['Base Color'])
    p.inputs['Roughness'].default_value = rough
    return m

def lin(c):
    return tuple(x ** 2.2 for x in c)

def blob(bm, col, at, r, seed, rough=0.35, sub=2, squash=0.8, cfn=None):
    """A lumpy leaf mass: icosphere pushed in and out by noise, coloured per vertex."""
    res = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in res['verts']:
        p = v.co.copy()
        n = noise.noise(p * (3.2 / r) + Vector((seed, seed * 1.7, 0))) + 0.5 * noise.noise(p * (7 / r) + Vector((0, seed, seed)))
        v.co = p * (1 + rough * n)
        v.co.z *= squash
        v.co += Vector(at)
    faces = {f for v in res['verts'] for f in v.link_faces}
    for f in faces:
        for l in f.loops:
            l[col] = (*lin(cfn(l.vert.co)), 1.0)

def berry_bush():
    rnd = random.Random(5)
    me = bpy.data.meshes.new('berry_bush')
    bm = bmesh.new()
    col = bm.loops.layers.color.new('Col')
    leaf = lambda p: tuple(c * (0.75 + 0.45 * max(0.0, min(1.0, p.z / 0.9)) + 0.12 * noise.noise(p * 9)) for c in (0.11, 0.17, 0.08))
    # many small leaf clumps: a dome, fuller and lower in the middle
    for i in range(70):
        a = rnd.uniform(0, TAU)
        d = 0.62 * math.sqrt(rnd.random())
        h = 0.62 * math.sqrt(max(0.0, 1 - (d / 0.66) ** 2)) * rnd.uniform(0.75, 1.05)
        r = rnd.uniform(0.1, 0.16)
        tint = rnd.uniform(0.75, 1.2)
        hue = rnd.uniform(-0.03, 0.03)
        f = lambda p, tint=tint, hue=hue: tuple(
            max(0.0, c * tint * (0.6 + 0.6 * max(0.0, min(1.0, p.z / 0.8))) + dh) for c,
            dh in zip((0.26, 0.36, 0.15), (hue, 0, -hue))
        )
        blob(
            bm, col, (math.cos(a) * d, math.sin(a) * d, max(r * 0.6, h)), r, i * 3.1, rough=0.45, sub=2, squash=0.75,
            cfn=f
        )
    bm.verts.ensure_lookup_table()
    surf = [v.co.copy() for v in bm.verts if v.co.z > 0.2]
    berry = lambda p: (0.62, 0.07, 0.1) if noise.noise(p * 40) > -0.2 else (0.2, 0.04, 0.09)
    for k in range(70):                                        # berries in little clusters on the outside
        c = rnd.choice(surf)
        out = Vector((c.x, c.y, c.z - 0.35)).normalized() * 0.03
        for j in range(rnd.randint(2, 4)):
            q = c + out + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 0.6))) * 0.035
            res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rnd.uniform(0.018, 0.026))
            for v in res['verts']:
                v.co += q
            for f in {f for v in res['verts'] for f in v.link_faces}:
                for l in f.loops:
                    l[col] = (*lin(berry(q)), 1.0)
    for k in range(7):                                         # arching bramble canes poking out
        a = rnd.uniform(0, TAU)
        pts = []
        for t in [i / 8 for i in range(9)]:
            rr = 0.15 + 0.75 * t
            pts.append(Vector((math.cos(a) * rr, math.sin(a) * rr, 0.35 + 0.45 * math.sin(PI * t * 0.9) - 0.3 * t)))
        for i in range(len(pts) - 1):
            res = bmesh.ops.create_cone(
                bm, cap_ends=False, segments=5, radius1=0.016 * (1 - i / 9), radius2=0.014 * (1 - (i + 1) / 9),
                depth=(pts[i + 1] - pts[i]).length
            )
            d = pts[i + 1] - pts[i]
            rot = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
            for v in res['verts']:
                v.co = rot @ v.co + (pts[i] + pts[i + 1]) / 2
            for f in {f for v in res['verts'] for f in v.link_faces}:
                for l in f.loops:
                    l[col] = (*lin((0.36, 0.2, 0.13)), 1.0)
    bm.to_mesh(me)
    bm.free()
    me.color_attributes.active_color = me.color_attributes['Col']
    me.color_attributes.render_color_index = me.color_attributes.active_color_index
    ob = bpy.data.objects.new('berry_bush', me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(vc_material('bush', 0.75))
    return ob, 1.0

PROPS = {'berry_bush': berry_bush}

idx_path = os.path.join(OUT, 'index.json')
index = json.load(open(idx_path))
for pid, fn in PROPS.items():
    if ONLY and pid not in ONLY: continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ob, height = fn()
    path = os.path.join(OUT, pid + '.glb')
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, use_selection=True, export_vertex_color='MATERIAL'
    )
    index.setdefault('props', {})[pid] = {'file': f'/models/{pid}.glb', 'height': height, 'yaw': 0}
    print(
        'PROP', pid, sum(len(p.vertices) - 2 for p in ob.data.polygons), 'tris', round(os.path.getsize(path) / 1024),
        'kb'
    )
json.dump(index, open(idx_path, 'w'), indent=2)
