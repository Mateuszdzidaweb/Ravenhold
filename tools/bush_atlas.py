# Bush and fern pictures for Dark fantasy, from Poly Haven's shrub_02, shrub_03, shrub_04 and fern_02
# (CC0). The shrub atlases hold single photographed leaves, so each bush picture is composed here: about 150 leaves of
# one kind scattered in a dome, the deeper ones darker, over a few twigs. Fern fronds are cut out whole.
#   python3 tools/bush_atlas.py <folder with the *_diff_2k.jpg / *_alpha_2k.png files> public/img/nature
# Writes bush_clusters.webp (3 x 2 cells of 512: narrow, heart and oval leaves, two of each) and fern_fronds.webp (5 x
# 256 x 1024).
import sys, math, random, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
D, OUT = sys.argv[1], sys.argv[2]
LEAVES = {
    'shrub_02': [2, 4, 5, 8, 13, 15, 16], 'shrub_03': [1, 3, 5, 9, 13, 14, 15],
    'shrub_04': [2, 3, 7, 8, 9, 11, 12, 14, 16]
}
FRONDS = ('fern_02', [5, 1, 2, 4, 12])
# each leaf kind's brightness and saturation, towards the Dark fantasy palette (the heart leaves are a bright
# yellow-green)
TONE = {'shrub_02': (1.05, 0.9), 'shrub_03': (0.68, 0.72), 'shrub_04': (0.9, 0.85)}
def pieces(name, ids):
    a = np.asarray(Image.open(f'{D}/{name}_alpha_2k.png').convert('L')).astype(np.float32) / 255
    c = np.asarray(Image.open(f'{D}/{name}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255
    lab, n = ndimage.label(a > 0.4, structure=np.ones((3, 3)))
    objs = ndimage.find_objects(lab)
    out = []
    for i in ids:
        sl = objs[i - 1]
        m = ndimage.binary_dilation(lab[sl] == i, iterations=2) * a[sl]
        # colour bled past the edge, so mipmaps don't fringe
        rgb = c[sl]
        w = ndimage.gaussian_filter(m, 4) + 1e-6
        fill = np.stack([ndimage.gaussian_filter(rgb[..., k] * m, 4) / w for k in range(3)], -1)
        rgb = rgb * m[..., None] + fill * (1 - m[..., None])
        out.append(Image.fromarray((np.dstack([rgb, m]) * 255).clip(0, 255).astype(np.uint8)))
    return out
def cluster(leaves, seed, S=512):
    rnd = random.Random(seed)
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    dr = ImageDraw.Draw(im)
    base = (S / 2, S * 0.97)
    for _ in range(7):   # twigs from the foot, under the leaves
        a = rnd.uniform(-1.2, 1.2) - math.pi / 2
        L = rnd.uniform(0.35, 0.6) * S
        dr.line(
            [base, (base[0] + math.cos(a) * L, base[1] + math.sin(a) * L)], fill=(52, 40, 30, 255),
            width=rnd.randint(3, 6)
        )
    n = 150
    for k in range(n):
        t = k / n                                            # back to front: deeper leaves first, darker
        r = math.sqrt(rnd.random())
        ang = rnd.uniform(0, math.tau)
        x = S / 2 + math.cos(ang) * r * S * 0.4
        y = S * 0.52 + math.sin(ang) * r * S * 0.36 - (1 - r) * S * 0.04
        lf = rnd.choice(leaves)
        sc = rnd.uniform(0.07, 0.11) * (S / 512) * (1100 / max(lf.size))
        lf = lf.resize((max(2, int(lf.width * sc)), max(2, int(lf.height * sc))), Image.LANCZOS)
        out = math.degrees(math.atan2(x - base[0], base[1] - y))   # leaf tips point away from the foot
        lf = lf.rotate(-out + rnd.uniform(-45, 45), expand=True, resample=Image.BICUBIC)
        shade = 0.42 + 0.6 * t * rnd.uniform(0.85, 1.1)
        arr = np.asarray(lf).astype(np.float32)
        arr[..., :3] *= shade * np.array([rnd.uniform(0.93, 1.05), 1, rnd.uniform(0.9, 1.02)])
        lf = Image.fromarray(arr.clip(0, 255).astype(np.uint8))
        im.alpha_composite(lf, (int(x - lf.width / 2), int(y - lf.height / 2)))
    return im
atlas = Image.new('RGBA', (1536, 1024), (0, 0, 0, 0))
for i, (name, ids) in enumerate(LEAVES.items()):
    lv = pieces(name, ids)
    g, sat = TONE[name]
    for v in range(2):
        cl = np.asarray(cluster(lv, i * 10 + v)).astype(np.float32)
        rgb = cl[..., :3]
        l = rgb.mean(-1, keepdims=True)
        cl[..., :3] = (l + (rgb - l) * sat) * g
        atlas.alpha_composite(Image.fromarray(cl.clip(0, 255).astype(np.uint8)), (i * 512, v * 512))
atlas.save(f'{OUT}/bush_clusters.webp', 'WEBP', quality=88, method=6, exact=False)
fr = pieces(*FRONDS)
strip = Image.new('RGBA', (1280, 1024), (0, 0, 0, 0))
for i, f in enumerate(fr):
    s = min(248 / f.width, 1016 / f.height)
    f = f.resize((int(f.width * s), int(f.height * s)), Image.LANCZOS)
    # each frond stands on its cell's foot
    strip.alpha_composite(f, (i * 256 + (256 - f.width) // 2, 1024 - f.height - 2))
strip.save(f'{OUT}/fern_fronds.webp', 'WEBP', quality=88, method=6, exact=False)
print('saved', f'{OUT}/bush_clusters.webp', f'{OUT}/fern_fronds.webp')
