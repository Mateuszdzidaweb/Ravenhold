# The grass tuft atlas for Dark fantasy: the five photographed tufts at the foot of Poly Haven's
# grass_medium_01 atlas (Rob Tuytel and Rico Cilliers, CC0), cut out and packed side by side: green on the top row,
# dried
# on the bottom, each standing on its cell's bottom edge. Usage:
# python3 tools/grass_atlas.py <folder with grass_medium_01_{diff,dry_diff}_2k.jpg, _alpha_2k.png>
# public/img/nature/grass_tufts.webp
import sys, numpy as np
from PIL import Image
from scipy import ndimage
D, OUT = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(f'{D}/grass_medium_01_alpha_2k.png').convert('L')).astype(np.float32) / 255
cols = [np.asarray(Image.open(f'{D}/grass_medium_01_{k}_2k.jpg').convert('RGB')).astype(np.float32) / 255 for k in ('diff', 'dry_diff')]
# each tuft: its window in the 2K atlas (x0, y0, x1) and the row its blades stand on (below it the atlas repeats its
# last row)
TUFTS = [
    (400, 1530, 1010, 1814), (1190, 1545, 1690, 1760), (50, 1770, 410, 2005), (480, 1810, 1030, 2019),
    (1170, 1750, 1620, 2039)
]
CW, CH = 512, 256
atlas = np.zeros((CH * 2, CW * len(TUFTS), 4), np.float32)
for i, (x0, y0, x1, base) in enumerate(TUFTS):
    al = a[y0:base, x0:x1]
    lab, n = ndimage.label(al > 0.25, structure=np.ones((3, 3)))
    sizes = ndimage.sum(np.ones_like(al), lab, range(1, n + 1))
    al = al * ndimage.binary_dilation(lab == 1 + int(np.argmax(sizes)), iterations=2)   # the tuft alone, no strays
    ys, xs = np.where(al > 0.1)
    al = al[ys.min():, xs.min():xs.max() + 1]
    for row, c in enumerate(cols):
        rgb = c[y0 + ys.min():base, x0 + xs.min():x0 + xs.max() + 1]
        # bleed colour into the see-through parts (mipmaps then don't fringe dark): blurred premultiplied / blurred
        # alpha
        fill = np.zeros_like(rgb)
        for s in (2, 6, 16, 40):
            w = ndimage.gaussian_filter(al, s) + 1e-6
            f = np.stack([ndimage.gaussian_filter(rgb[..., k] * al, s) / w for k in range(3)], -1)
            fill = np.where(fill.sum(-1, keepdims=True) > 0, fill, f * (w[..., None] > 1e-3))
        rgb = rgb * al[..., None] + fill * (1 - al[..., None])
        im = Image.fromarray((np.dstack([rgb, al]) * 255).clip(0, 255).astype(np.uint8))
        h, w = al.shape
        s = min((CW - 8) / w, (CH - 4) / h)
        im = im.resize((max(1, round(w * s)), max(1, round(h * s))), Image.LANCZOS)
        cell = np.asarray(im).astype(np.float32) / 255
        ch, cw = cell.shape[:2]
        ox, oy = i * CW + (CW - cw) // 2, row * CH + CH - ch - 1
        atlas[oy:oy + ch, ox:ox + cw] = cell
        print('tuft', i, 'row', row, 'size', cw, ch)
# colour into the empty cell space too (only alpha marks the tuft)
Image.fromarray((atlas * 255).astype(np.uint8)).save(OUT, 'WEBP', quality=90, method=6, exact=False)
print('saved', OUT)
