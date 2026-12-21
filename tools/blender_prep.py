# Blender (headless) clean-up of Meshy output -> game-ready GLB in public/models/
#   blender -b -P tools/blender_prep.py -- <id> <character|prop> <height_m> [clip names...]
# Character: rigged mesh + all animation clips on one armature, clips renamed to game names.
# Prop: scaled to real-world height, origin at the floor centre.
# Both: textures capped at 1024 px (TEX_MAX=512 for small figures; WebP), Draco mesh compression, preview render in
# assets/previews/.
import bpy, sys, os, math, mathutils

argv = sys.argv[sys.argv.index('--') + 1:]
AID, KIND, HEIGHT, CLIPS = argv[0], argv[1], float(argv[2]), argv[3:]
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RAW = os.path.join(ROOT, 'assets', 'raw', AID)
OUT = os.path.join(ROOT, 'public', 'models', AID + '.glb')
PREV = os.path.join(ROOT, 'assets', 'previews', AID + '.png')
os.makedirs(os.path.dirname(OUT), exist_ok=True)
os.makedirs(os.path.dirname(PREV), exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(f):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f)
    return [o for o in bpy.data.objects if o not in before]

def meshes(objs):
    return [o for o in objs if o.type == 'MESH']
def bbox(objs):
    mn = mathutils.Vector((1e9,) * 3)
    mx = -mn
    for o in meshes(objs):
        for c in o.bound_box:
            w = o.matrix_world @ mathutils.Vector(c)
            mn = mathutils.Vector(map(min, mn, w))
            mx = mathutils.Vector(map(max, mx, w))
    return mn, mx

if KIND == 'character':
    anim = os.path.join(RAW, 'animated.glb')
    rig = os.path.join(RAW, 'rigged.glb')
    objs = imp(anim)
    if not meshes(objs):  # animation file carries only the armature -> pair it with the rigged mesh
        acts_before = set(bpy.data.actions)
        for o in objs:
            bpy.data.objects.remove(o, do_unlink=True)
        objs = imp(rig)
    arm = next(o for o in objs if o.type == 'ARMATURE')
    # more clips in animated_2.glb, ... (Meshy animates at most 10 per request): keep their actions, drop their objects
    k = 2
    while os.path.exists(os.path.join(RAW, f'animated_{k}.glb')):
        extra = imp(os.path.join(RAW, f'animated_{k}.glb'))
        for o in extra:
            ad = getattr(o, 'animation_data', None)
            if ad and ad.action:
                ad.action.use_fake_user = True
        for o in extra:
            bpy.data.objects.remove(o, do_unlink=True)
        k += 1
    for a in bpy.data.actions:
        a.use_fake_user = True
    print('ACTIONS', [a.name for a in bpy.data.actions])
    # rename clips: match by keyword, fall back to order
    acts = [a for a in bpy.data.actions]
    keys = {'idle': ['idle', 'stand', 'breath'], 'walk': ['walk'], 'run': ['run'], 'attack': ['attack', 'slash', 'sword', 'combo', 'punch'],
            'hit': ['hit', 'react', 'damage'], 'death': ['death', 'die', 'dying', 'dead']}
    used = set()
    # 'game=id' clips: match the Meshy action by its library key (names like 'Archery_Shot_1', 'Run_02')
    import json, re
    norm = lambda t: re.sub(r'(?<![0-9])0+(?=[0-9])', '', re.sub(r'[^a-z0-9]', '', t.lower()))
    lib = json.load(open(os.path.join(os.path.dirname(RAW), 'actions.json'))) if any('=' in c for c in CLIPS) else {}
    plain = []
    for c in CLIPS:
        if '=' not in c:
            plain.append(c)
            continue
        game, aid = c.split('=')
        key = (lib.get('#' + aid) or {}).get('key') or ''
        a = next((a for a in acts if a not in used and norm(a.name) == norm(key)), None) or next(
            (a for a in acts if a not in used and norm(key) and norm(a.name).endswith(norm(key))), None
        )
        if a:
            print('MATCH', game, '<-', a.name)
            a.name = 'clip_' + game
            used.add(a)
        else:
            print('NOMATCH', game, key, [x.name for x in acts])
    CLIPS[:] = plain + [c.split('=')[0] for c in CLIPS if '=' in c and not bpy.data.actions.get('clip_' + c.split('=')[0])]
    for clip in CLIPS:
        a = next((a for a in acts if a not in used and any(k in a.name.lower() for k in keys.get(clip, [clip]))), None)
        if a:
            a.name = 'clip_' + clip
            used.add(a)
    rest = [a for a in acts if a not in used]
    for clip in CLIPS:
        if not bpy.data.actions.get('clip_' + clip) and rest:
            a = rest.pop(0)
            a.name = 'clip_' + clip
            used.add(a)
    for a in bpy.data.actions:
        if a.name.startswith('clip_'):
            a.name = a.name[5:]
            a.use_fake_user = True
    print('CLIPS:', [a.name for a in bpy.data.actions])
    # clear active action so the rest pose is exported as the bind pose; exporter writes every action
    if arm.animation_data:
        arm.animation_data.action = None
else:
    objs = imp(os.path.join(RAW, 'model.glb'))
    mn, mx = bbox(objs)
    h = max(mx.z - mn.z, 1e-4)
    s = HEIGHT / h
    roots = [o for o in objs if o.parent is None]
    for o in roots:
        o.scale = [v * s for v in o.scale]
    bpy.context.view_layer.update()
    mn, mx = bbox(objs)
    c = (mn + mx) / 2
    for o in roots:
        o.location -= mathutils.Vector((c.x, c.y, mn.z))
    bpy.context.view_layer.update()

# cap textures
TEX_MAX = int(os.environ.get('TEX_MAX', '1024'))   # TEX_MAX=512 for figures that stay small on screen (the townspeople)
for img in bpy.data.images:
    if img.size[0] > TEX_MAX or img.size[1] > TEX_MAX:
        f = TEX_MAX / max(img.size)
        img.scale(max(1, int(img.size[0] * f)), max(1, int(img.size[1] * f)))

kw = dict(filepath=OUT, export_format='GLB', export_image_format='WEBP', export_image_quality=85,
          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
          export_animations=(KIND == 'character'), export_yup=True)
if KIND == 'character':
    kw['export_animation_mode'] = 'ACTIONS'
while True:
    try:
        bpy.ops.export_scene.gltf(**kw)
        break
    except TypeError as e:  # drop options this Blender build doesn't know
        bad = next((k for k in list(kw) if k in str(e)), None)
        if not bad or bad == 'filepath': raise
        print('dropping export option', bad)
        kw.pop(bad)
print('EXPORTED', OUT, os.path.getsize(OUT) // 1024, 'KB')

# preview render (warm three-quarter light, like the game)
mn, mx = bbox(objs)
ctr = (mn + mx) / 2
size = max((mx - mn).length, 0.5)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
bpy.context.scene.collection.objects.link(cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = size * 1.15
d = mathutils.Vector((1, -1, 0.9)).normalized()
cam.location = ctr + d * size * 3
cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
bpy.context.scene.camera = cam
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.energy = 4
sun.data.color = (1, 0.88, 0.72)
sun.rotation_euler = (math.radians(50), 0, math.radians(-40))
bpy.context.scene.collection.objects.link(sun)
w = bpy.data.worlds.new('w')
w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.35, 0.38, 0.45, 1)
w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
sc = bpy.context.scene
sc.world = w
sc.render.resolution_x = sc.render.resolution_y = 512
sc.render.film_transparent = True
sc.render.filepath = PREV
try:
    sc.render.engine = 'BLENDER_EEVEE_NEXT'
except TypeError:
    sc.render.engine = 'BLENDER_EEVEE'
bpy.ops.render.render(write_still=True)
print('PREVIEW', PREV)
