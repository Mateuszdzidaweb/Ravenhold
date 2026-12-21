# Leaf sprays for the Dark fantasy trees' crowns (the trees could look better), from Poly Haven's
# shrub_02, shrub_03 and shrub_04 (CC0): the same photographed single leaves as tools/bush_atlas.py, but each picture is
# a
# spray along a curved twig with about 100 leaves, each three times the size of a bush picture's, so a crown seen from
# the game's
# camera still shows sharp leaves. Drawn at 1024 px a cell and shrunk to 512, the colour bled past every edge for
# mipmaps.
#   python3 tools/tree_atlas.py <folder with the shrub_0X_diff_2k.jpg / shrub_0X_alpha_2k.png files> public/img/nature
# Writes tree_sprays.webp: 4 x 2 cells of 512 px. Top row: heart leaves (oak), heart, oval, oval. Bottom row: narrow
# (birch) x 2, heart, oval. Each spray's twig starts at the bottom middle of its cell.
import sys, math, random, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
D, OUT = sys.argv[1], sys.argv[2]
LEAVES = {'narrow': ('shrub_02', [2, 4, 5, 16]), 'heart': ('shrub_03', [1, 3, 5, 9, 13, 14]),   # (leaves with twig bits fused on left out)
           'oval': ('shrub_04', [2, 3, 7, 8, 9, 11, 12, 14, 16])}
# as tools/bush_atlas.py: brightness, saturation
TONE = {'narrow': (1.05, 0.9), 'heart': (0.68, 0.72), 'oval': (0.9, 0.85)}
CELLS = ['heart', 'heart', 'oval', 'oval', 'narrow', 'narrow', 'heart', 'oval']
# (as tools/bush_atlas.py, without the stalks) each listed leaf cut out of the shrub's atlas, its colour bled past the
# edge
def pieces(name, ids):
    a = np.asarray(Image.open(f'{D}/{name}_alpha_2k.png').convert('L')).astype(np.float32) / 255
    c = np.asarray(Image.open(f'{D}/{name}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255
    lab, n = ndimage.label(a > 0.4, structure=np.ones((3, 3)))
    objs = ndimage.find_objects(lab)
    out = []
    for i in ids:
        sl = objs[i - 1]
        whole = lab[sl] == i
        # stalks and the bits of twig stuck to some leaves (up to ~28 px thick) go,
        core = ndimage.binary_opening(whole, iterations=14)
        # the biggest piece left is the leaf, then it grows back towards its own outline
        cl, k = ndimage.label(core)
        if k:
            core = cl == 1 + int(np.argmax(ndimage.sum(core, cl, range(1, k + 1))))
        core = ndimage.binary_dilation(core, iterations=6) & whole if core.sum() > 50 else whole
        m = ndimage.binary_dilation(core, iterations=2) * a[sl]
        rgb = c[sl]
        w = ndimage.gaussian_filter(m, 4) + 1e-6
        fill = np.stack([ndimage.gaussian_filter(rgb[..., k] * m, 4) / w for k in range(3)], -1)
        rgb = rgb * m[..., None] + fill * (1 - m[..., None])
        out.append(Image.fromarray((np.dstack([rgb, m]) * 255).clip(0, 255).astype(np.uint8)))
    return out
def spray(leaves, kind, seed, S=1024):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    bend = rnd.choice([-1, 1]) * rnd.uniform(0.15, 0.4)
    pts = []
    for k in range(25):   # the twig: from the bottom middle, curving up and to one side
        t = k / 24
        pts.append((S / 2 + math.sin(t * 1.6) * bend * S * 0.45, S * (0.98 - 0.8 * t)))
    twigs = [pts]
    for q in range(5):   # side shoots, alternating, reaching out to the cell's sides
        i = 4 + q * 3 + rnd.randint(0, 2)
        a = (1 if q % 2 else -1) * rnd.uniform(0.75, 1.25) - math.pi / 2
        L = rnd.uniform(0.26, 0.4) * S
        x0, y0 = pts[i]
        twigs.append([(x0 + math.cos(a) * L * k / 8, y0 + math.sin(a) * L * k / 8 - (k / 8) ** 2 * S * 0.04) for k in range(9)])
    for tw in twigs:
        dr.line(tw, fill=(58, 44, 32, 255), width=7 if tw is pts else 4, joint='curve')
    n = 95 if kind != 'narrow' else 110
    spots = [(tw, j) for tw in twigs for j in range(2, len(tw))]
    order = sorted(range(n), key=lambda _: rnd.random())
    for k in order:
        tw, j = rnd.choice(spots)
        x, y = tw[j]
        x0, y0 = tw[j - 1]
        along = math.atan2(y - y0, x - x0)
        side = rnd.choice([-1, 1])
        a = along + side * rnd.uniform(0.5, 1.1)
        lf = rnd.choice(leaves)
        size = (0.15 if kind == 'narrow' else 0.12) * S * rnd.uniform(0.8, 1.15)
        sc = size / max(lf.size)
        lf = lf.resize((max(2, int(lf.width * sc)), max(2, int(lf.height * sc))), Image.LANCZOS)
        # the leaf atlases hold leaves stem down, tip up: turn the tip outwards along a, its stem on the twig
        lf = lf.rotate(-math.degrees(a + math.pi / 2) + 180, expand=True, resample=Image.BICUBIC)
        cx, cy = x + math.cos(a) * size * 0.42, y + math.sin(a) * size * 0.42
        # inside the cell: a cut leaf shows a straight edge
        if not (size * 0.6 < cx < S - size * 0.6 and size * 0.6 < cy < S - size * 0.6): continue
        shade = rnd.uniform(0.62, 1.08)
        arr = np.asarray(lf).astype(np.float32)
        arr[..., :3] *= shade * np.array([rnd.uniform(0.94, 1.05), 1, rnd.uniform(0.9, 1.02)])
        lf = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
        im.alpha_composite(lf, (int(cx - lf.width / 2), int(cy - lf.height / 2)))
    return im
lv = {k: pieces(*v) for k, v in LEAVES.items()}
atlas = Image.new('RGBA', (2048, 1024), (0, 0, 0, 0))
for i, kind in enumerate(CELLS):
    cl = np.asarray(spray(lv[kind], kind, 100 + i)).astype(np.float32)
    rgb = cl[..., :3]
    l = rgb.mean(-1, keepdims=True)
    g, sat = TONE[kind]
    cl[..., :3] = (l + (rgb - l) * sat) * g
    cell = Image.fromarray(cl.clip(0, 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS)
    atlas.alpha_composite(cell, ((i % 4) * 512, (i // 4) * 512))
# bleed the colour into the clear parts, so mipmaps don't fringe dark
a = np.asarray(atlas).astype(np.float32)
m = a[..., 3:] / 255
w = ndimage.gaussian_filter(m[..., 0], 6) + 1e-6
fill = np.stack([ndimage.gaussian_filter(a[..., k] * m[..., 0], 6) / w for k in range(3)], -1)
a[..., :3] = a[..., :3] * m + fill * (1 - m)
Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(
    f'{OUT}/tree_sprays.webp', 'WEBP', quality=88, method=6, exact=True
)
print('saved', f'{OUT}/tree_sprays.webp')
