# Cuts a community armour set modelled as one file (its parts laid out apart, all sharing one texture) into the
# pieces the fitting tool wants: assets/raw/<piece>/model.glb, each thinned out and with its own small texture.
#   MANIFEST=manifest.blackstorm.json blender -b -P tools/blender_split_set.py [-- piece ...]
# The manifest's "split" says which part goes where. A part is named by a point inside its box; "cutBox" removes
# what lies inside a box (a modelled bowstring). A piece may name its own "source". "dye" gives it one colour, "slim"
# presses hanging strips and spikes flat, a part's "flatSole" takes the high heel off a boot,
# "shade" darkens a piece, or lightens it (above 1).
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
RAW = os.path.join(ROOT, 'assets', 'raw')
MANIFEST = json.load(open(os.path.join(ROOT, 'assets', os.environ['MANIFEST'])))
SPLIT = MANIFEST['split']
WANTED = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TEXTURE = 512


def load_source(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(RAW, name, 'model.glb'))
    source = next(o for o in bpy.data.objects if o.type == 'MESH')
    select_only(source)
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return source


def select_only(*objects):
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[-1]


def read_points(mesh):
    points = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get('co', points)
    return points.reshape(-1, 3)


def label_parts(mesh, points):
    # vertices joined by edges share a label; points at the same place count as one, so texture seams don't cut a part
    _, welded = np.unique(np.round(points, 5), axis=0, return_inverse=True)
    welded = welded.ravel()
    edges = np.empty(len(mesh.edges) * 2, np.int32)
    mesh.edges.foreach_get('vertices', edges)
    edges = welded[edges.reshape(-1, 2)]
    labels = np.arange(welded.max() + 1)
    while True:
        lowest = np.minimum(labels[edges[:, 0]], labels[edges[:, 1]])
        merged = labels.copy()
        np.minimum.at(merged, labels[edges[:, 0]], lowest)
        np.minimum.at(merged, labels[edges[:, 1]], lowest)
        while not (merged[merged] == merged).all():
            merged = merged[merged]
        if (merged == labels).all():
            return labels[welded]
        labels = merged


def find_part(points, labels, spot):
    # the part whose middle is nearest the spot
    def distance(label):
        part = points[labels == label]
        return np.linalg.norm((part.min(0) + part.max(0)) / 2 - np.array(spot))
    return min(np.unique(labels), key=distance)


def copy_part(source, labels, label):
    part = source.copy()
    part.data = source.data.copy()
    bpy.context.collection.objects.link(part)
    bm = bmesh.new()
    bm.from_mesh(part.data)
    bm.verts.ensure_lookup_table()
    outside = [v for v in bm.verts if labels[v.index] != label]
    bmesh.ops.delete(bm, geom=outside, context='VERTS')
    bm.to_mesh(part.data)
    bm.free()
    return part


def cut_box(ob, box):
    low, high = box
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    inside = [v for v in bm.verts if all(low[i] <= v.co[i] <= high[i] for i in range(3))]
    bmesh.ops.delete(bm, geom=inside, context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def drop_scraps(ob):
    # links of a chain cut off by a box: anything smaller than a twentieth of the biggest piece left
    points = read_points(ob.data)
    labels = label_parts(ob.data, points)
    names, counts = np.unique(labels, return_counts=True)
    small = set(names[counts < counts.max() / 20].tolist())
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if int(labels[v.index]) in small], context='VERTS')
    bm.to_mesh(ob.data)
    bm.free()


def read_colour_as_light(material):
    # the bake reads the colour as emission, so no shading ends up in the texture
    tree = material.node_tree
    shader = next(n for n in tree.nodes if n.type == 'BSDF_PRINCIPLED')
    output = next(n for n in tree.nodes if n.type == 'OUTPUT_MATERIAL')
    light = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(shader.inputs['Base Color'].links[0].from_socket, light.inputs['Color'])
    tree.links.new(light.outputs[0], output.inputs['Surface'])


def thin_copy(part, faces):
    low = part.copy()
    low.data = part.data.copy()
    bpy.context.collection.objects.link(low)
    bm = bmesh.new()
    bm.from_mesh(low.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bm.to_mesh(low.data)
    bm.free()
    select_only(low)
    thin = low.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1, faces / len(low.data.polygons))
    bpy.ops.object.modifier_apply(modifier=thin.name)
    return low


def turn(matrix, *objects):
    for ob in objects:
        ob.data.transform(matrix)
        ob.data.update()


def straighten(spec, *objects):
    # any other word ("centre") only moves the part's middle to the origin
    points = read_points(objects[0].data)
    middle = Vector(((points.min(0) + points.max(0)) / 2).tolist())
    turn(Matrix.Translation(-middle), *objects)
    points = read_points(objects[0].data)
    if spec == 'limb':
        # its long side upright (a gauntlet hangs at an angle in the layout)
        _, _, axes = np.linalg.svd(points[::7] - points.mean(0), full_matrices=False)
        up = Vector(axes[0].tolist())
        up = up if up.z > 0 else -up
        turn(up.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4(), *objects)
    if spec == 'toe':
        # the sole's long side along Y; the fitting tool then turns the toe to the front
        height = points[:, 2].max() - points[:, 2].min()
        sole = points[points[:, 2] < points[:, 2].min() + 0.12 * height][:, :2]
        _, _, axes = np.linalg.svd(sole - sole.mean(0), full_matrices=False)
        angle = math.atan2(axes[0][0], axes[0][1])
        angle = (angle + math.pi / 2) % math.pi - math.pi / 2
        turn(Matrix.Rotation(angle, 4, 'Z'), *objects)


def flatten_sole(spec, *objects):
    # a high heel becomes a flat boot: "ball" and "heel" are where along the foot the sole starts and stops climbing,
    # "rise" how high it climbs. What is under the raised sole (the heel's spike) is pressed into a low heel
    ball, heel, rise = spec
    pressed = 0.15
    floor = min(v.co.z for v in objects[0].data.vertices)
    for ob in objects:
        for v in ob.data.vertices:
            share = min(1, max(0, (v.co.y - ball) / (heel - ball)))
            sole = rise * share * share * (3 - 2 * share)
            height = v.co.z - floor
            v.co.z = floor + (height * pressed if height < sole else height - sole * (1 - pressed))
        ob.data.update()


def bake(high, low):
    while low.data.uv_layers:
        low.data.uv_layers.remove(low.data.uv_layers[0])
    low.data.uv_layers.new(name='UV')
    select_only(low)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003)
    bpy.ops.object.mode_set(mode='OBJECT')
    image = bpy.data.images.new('baked', TEXTURE, TEXTURE)
    material = bpy.data.materials.new('baked')
    material.use_nodes = True
    picture = material.node_tree.nodes.new('ShaderNodeTexImage')
    picture.image = image
    material.node_tree.nodes.active = picture
    shader = next(n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    material.node_tree.links.new(picture.outputs['Color'], shader.inputs['Base Color'])
    low.data.materials.clear()
    low.data.materials.append(material)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    size = Vector(high.dimensions).length
    select_only(high, low)
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=size * 0.01,
                        max_ray_distance=size * 0.03, margin=4)
    image.pack()
    return image


def slim(ob, limit):
    # presses what stands out from trousers (hanging strips, knee spikes) flat: "limit" is how far a leg may reach to
    # the side and to the front and back, in the model's own units
    side, depth = limit
    soft = 0.012

    def press(value, most):
        over = abs(value) - (most - soft)
        return value if over <= 0 else math.copysign(most - soft + soft * math.tanh(over / soft), value)

    for v in ob.data.vertices:
        v.co.x, v.co.y = press(v.co.x, side), press(v.co.y, depth)
    ob.data.update()


def dye(image, colour, gain):
    # one colour for the whole piece, light and dark kept; read from the green channel, where violet runes are dark
    pixels = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    light = np.clip(pixels[:, 1] * gain + 0.18, 0, 1.6)
    pixels[:, :3] = np.clip(light[:, None] * np.array(colour, np.float32), 0, 1)
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    image.pack()


def shade(image, amount):
    # the same colours, darker or lighter: pale plates wash out in the game's sunlight, black ones lose their detail
    pixels = np.empty(len(image.pixels), np.float32)
    image.pixels.foreach_get(pixels)
    pixels = pixels.reshape(-1, 4)
    # a bright gem is lifted only as far as its strongest colour allows, so red stays red
    strongest = np.maximum(pixels[:, :3].max(axis=1, keepdims=True), 1e-4)
    pixels[:, :3] *= np.minimum(amount, np.maximum(1, 1 / strongest))
    image.pixels.foreach_set(pixels.ravel())
    image.update()
    image.pack()


def move_part(part, *objects):
    # "move" in the model's own units, "size" (one number, or one each for x, y and z) about the part's middle:
    # how a loose pauldron goes onto its shoulder
    points = read_points(objects[0].data)
    middle = Vector(((points.min(0) + points.max(0)) / 2).tolist())
    size = part.get('size', 1)
    sizes = size if isinstance(size, list) else [size] * 3
    moved = Matrix.Translation(middle + Vector(part.get('move', (0, 0, 0)))) @ Matrix.Diagonal((*sizes, 1))
    turn(moved @ Matrix.Translation(-middle), *objects)


def build(piece, source, points, labels):
    highs, lows = [], []
    for part in piece['parts']:
        high = copy_part(source, labels, find_part(points, labels, part['at']))
        for box in part.get('cutBoxes', [part['cutBox']] if part.get('cutBox') else []):
            cut_box(high, box)
        if part.get('cutBoxes'):
            drop_scraps(high)
        low = thin_copy(high, part['faces'])
        way = part.get('straighten', piece.get('straighten'))
        if way:
            straighten(way, high, low)
        if part.get('flatSole'):
            flatten_sole(part['flatSole'], high, low)
        move_part(part, high, low)
        highs.append(high)
        lows.append(low)
    for group in (highs, lows):
        select_only(*group)
        if len(group) > 1:
            bpy.ops.object.join()
    high, low = highs[-1], lows[-1]
    image = bake(high, low)
    if piece.get('dye'):
        dye(image, piece['dye'], piece.get('gain', 3))
    if piece.get('shade'):
        shade(image, piece['shade'])
    if piece.get('slim'):
        slim(low, piece['slim'])
    bpy.data.objects.remove(high, do_unlink=True)
    folder = os.path.join(RAW, piece['id'])
    os.makedirs(folder, exist_ok=True)
    select_only(low)
    bpy.ops.export_scene.gltf(filepath=os.path.join(folder, 'model.glb'), export_format='GLB',
                              use_selection=True, export_image_format='JPEG', export_jpeg_quality=92)
    print('SPLIT', piece['id'], len(low.data.polygons), 'faces', [round(v, 3) for v in low.dimensions])
    bpy.data.objects.remove(low, do_unlink=True)


wanted = [piece for piece in SPLIT['pieces'] if not WANTED or piece['id'] in WANTED]
for name in dict.fromkeys(piece.get('source', SPLIT['source']) for piece in wanted):
    source = load_source(name)
    points = read_points(source.data)
    labels = label_parts(source.data, points)
    for material in source.data.materials:
        read_colour_as_light(material)
    for piece in wanted:
        if piece.get('source', SPLIT['source']) == name:
            build(piece, source, points, labels)
