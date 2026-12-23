# Birch bark in Dark fantasy (birch bark). No CC0 birch bark scan exists (Poly Haven has none; ambientCG's
# "birch" is sanded planks), so Poly Haven's "Bark Blue gum" (CC0, smooth eucalyptus bark with darker peeling patches,
# 1.8 m) is
# made into birch for the birch trunks and boughs (M.birch in src/render/nature/tree-materials.js; T.birchP in src/render/textures/scans.js):
# public/img/nature/birch_c.webp: chalk white keeping the scan's own light and shade; its darkest patches turned
# black-grey
# (birch's rough dark scars); thin dark dashes running round the trunk (lenticels: u runs round the trunk, v up it) and
# a few
#     black knots, both drawn here with noise that wraps, so the map still tiles; a faint warm cast in the scars;
#   birch_n.webp: the scan's relief.
# Usage: python3 -I tools/birch_textures.py <folder with bark_bluegum_diff_1k.jpg, bark_bluegum_nor_gl_1k.jpg,
# bark_bluegum_arm_1k.jpg> public
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/nature'
N = 1024
rng = np.random.default_rng(7)
load = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
def wrapnoise(gx, gy):   # smooth noise that tiles: a random grid, tiled 3x3, scaled up, the middle kept
    g = rng.random((gy, gx)).astype(np.float32)
    big = Image.fromarray(np.tile(g, (3, 3))).resize((3 * N, 3 * N), Image.BICUBIC)
    return np.asarray(big)[N:2 * N, N:2 * N]
def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)
c = load(f'{D}/bark_bluegum_diff_1k.jpg')
ao = load(f'{D}/bark_bluegum_arm_1k.jpg')[..., 0]
# the scan's light and shade, round 1
l = (c * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1)
l = l / np.median(l)
scar = sm(0.78, 0.55, l)   # its darkest patches
lent = sm(0.69, 0.715, wrapnoise(7, 70)) * sm(0.45, 0.62, wrapnoise(3, 9))   # dashes round the trunk, in bands
knot = sm(0.83, 0.85, wrapnoise(5, 6) * 0.6 + wrapnoise(14, 14) * 0.4)
base = np.clip(0.93 * (1 + (l - 1) * 0.4) * (0.8 + 0.2 * ao), 0, 1)   # chalk white with the scan's shading
dark = np.maximum.reduce([scar * 0.85, lent * 0.95, knot * 0.92])
v = base * (1 - dark) + 0.07 * dark
# (a faint warm cast in the scars)
out = np.stack([v, v * 0.985, v * 0.95], -1) + (np.array([0.03, 0.015, -0.01], np.float32) * scar[..., None])
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(
    f'{OUT}/birch_c.webp', 'WEBP', quality=86, method=6
)
Image.open(f'{D}/bark_bluegum_nor_gl_1k.jpg').convert('RGB').save(f'{OUT}/birch_n.webp', 'WEBP', quality=86, method=6)
print('mean', round(float(out.mean()), 3), 'dark cover', round(float((dark > 0.5).mean()), 3))
