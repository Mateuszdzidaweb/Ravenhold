# Item icons for archer armour pieces rendered from their Meshy models
# (public/models/items/icons/archer/<slot>_r<n>.png),
# for pieces that have no painted icon matching the model (Dark fantasy).
#   blender -b -P tools/blender_archer_icons.py -- <asset id> [...]       e.g. arch_hood_r0b arch_jerkin_r0
# Front three-quarter view, warm key light and cool rim like the item icons, transparent, 160 px.
import bpy, bmesh, sys, os, math, json
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
# BODY=warrior renders the warrior's pieces (manifest warriorArmour) into icons/warrior
WHO = os.environ.get('BODY', 'archer')
OUT = os.path.join(ROOT, 'public', 'models', 'items', 'icons', WHO)
# MANIFEST: another asset list (a set's pieces, named by "out"; its "icons" list adds pieces rendered from a finished
# model, "iconModel", such as a bow, tilted across the picture by "iconTilt" degrees). SIZE: the picture's size in px.
MAN = json.load(open(os.path.join(ROOT, 'assets', os.environ.get('MANIFEST', 'manifest.month1.json'))))
SPEC = {a['id']: a for a in MAN.get('archerArmour' if WHO == 'archer' else WHO + 'Armour', []) + MAN.get('icons', [])}
SIZE = int(os.environ.get('SIZE', 160))
os.makedirs(OUT, exist_ok=True)
PI = math.pi

for aid in sys.argv[sys.argv.index('--') + 1:]:
    sp = SPEC[aid]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    model = os.path.join(ROOT, sp['iconModel']) if sp.get('iconModel') else os.path.join(
        ROOT, 'assets', 'raw', aid, 'model.glb'
    )
    bpy.ops.import_scene.gltf(filepath=model)
    for o in [o for o in bpy.context.scene.objects if o.type == 'EMPTY']:
        bpy.data.objects.remove(o, do_unlink=True)
    ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    if sp.get('iconParts'):   # only these parts of a fitted model
        for o in ms:
            if o.name not in sp['iconParts']:
                bpy.data.objects.remove(o, do_unlink=True)
        ms = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in ms:
        o.select_set(True)
    bpy.context.view_layer.objects.active = ms[0]
    if len(ms) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if sp.get('cut'):   # the same trim as in the game (tools/blender_archer_armour.py)
        zs = [v.co.z for v in ob.data.vertices]
        z0, z1 = min(zs), max(zs)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        bmesh.ops.bisect_plane(
            bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, 0, z1 - (z1 - z0) * sp['cut'])),
            plane_no=Vector((0, 0, 1)), clear_inner=True
        )
        bm.to_mesh(ob.data)
        bm.free()
    for m in bpy.data.materials:   # Meshy's emissive maps make leather glow
        for n in (m.node_tree.nodes if m.node_tree else []):
            if n.type == 'BSDF_PRINCIPLED':
                for k in ('Emission Color',):
                    for l in list(n.inputs[k].links):
                        m.node_tree.links.remove(l)
                n.inputs['Emission Strength'].default_value = 0
    if sp.get('half'):   # one of a pair, as it is worn (tools/blender_archer_armour.py)
        bm = bmesh.new()
        bm.from_mesh(ob.data)
        sign = 1 if sp['half'] == '+x' else -1
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x * sign < 0], context='VERTS')
        bm.to_mesh(ob.data)
        bm.free()
    tilt = Matrix.Rotation(math.radians(sp.get('iconTilt', 0)), 4, 'Y')
    ob.matrix_world = tilt @ Matrix.Rotation(math.radians(8), 4, 'X') @ Matrix.Rotation(math.radians(-28), 4, 'Z')
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ v.co for v in ob.data.vertices]
    xs, zs = [p.x for p in pts], [p.z for p in pts]
    cx, cz = (min(xs) + max(xs)) / 2, (min(zs) + max(zs)) / 2
    span = max(max(xs) - min(xs), max(zs) - min(zs)) * 1.08
    y0 = min(p.y for p in pts)
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = s.render.resolution_y = SIZE
    s.render.film_transparent = True
    s.view_settings.view_transform = 'Standard'
    s.view_settings.exposure = sp.get('iconExposure', -0.2)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.42, 0.43, 0.47, 1)
    s.world = w
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    s.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = span
    cam.location = (cx, y0 - 3 * span, cz)
    cam.rotation_euler = (PI / 2, 0, 0)
    s.camera = cam
    cam.data.clip_end = 10 * span
    for name, loc, energy, color, size in (
        ('key', (-1.2, -1.6, 1.4), 220, (1.0, 0.9, 0.78), 1.2), ('rim', (1.4, 1.2, 0.8), 260, (0.62, 0.72, 1.0), 1.0),
        ('fill', (0.6, -2, -1.0), 40, (1.0, 0.75, 0.55), 2.0)
    ):
        Ld = bpy.data.lights.new(name, 'AREA')
        Ld.energy = energy * 0.45
        Ld.color = color
        Ld.size = size * span
        o = bpy.data.objects.new(name, Ld)
        o.location = (cx + loc[0] * span, loc[1] * span, cz + loc[2] * span)
        s.collection.objects.link(o)
        o.rotation_euler = (Vector((cx, 0, cz)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    s.render.filepath = os.path.join(OUT, (sp.get('out') or f"{sp['slot']}_r{sp['rarity']}") + '.png')
    bpy.ops.render.render(write_still=True)
    print('ICON', aid, '->', s.render.filepath)
