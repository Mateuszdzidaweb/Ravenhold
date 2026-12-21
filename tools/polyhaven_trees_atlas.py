# Packs tools/polyhaven_trees.py's tiles into the tree's 1024 px atlas (10 x 10 of 102 px), colour bled into the clear
# pixels
# so mipmaps don't fringe dark.   python3 tools/polyhaven_trees_atlas.py <out>/_tiles_<tag> <out>/<tag>.webp
import sys, os, glob, numpy as np
from PIL import Image
def box(a, r):
    p = np.pad(a, r, mode='edge').astype(np.float64)
    c = p.cumsum(0)
    c = np.vstack([np.zeros((1, c.shape[1])), c])
    p = (c[2 * r + 1:] - c[:-2 * r - 1])
    c = p.cumsum(1)
    c = np.hstack([np.zeros((c.shape[0], 1)), c])
    return ((c[:, 2 * r + 1:] - c[:, :-2 * r - 1]) / (2 * r + 1) ** 2).astype(np.float32)
D, OUT = sys.argv[1], sys.argv[2]
T, A = 102, 1024
G = A // T
at = np.zeros((A, A, 4), np.float32)
for f in sorted(glob.glob(f'{D}/t*.png')):
    t = int(os.path.basename(f)[1:4])
    im = Image.open(f).convert('RGBA').resize((T, T), Image.LANCZOS)
    a = np.asarray(im).astype(np.float32)
    x, y = t % G, t // G
    at[y * T:(y + 1) * T, x * T:(x + 1) * T] = a
rgb = at[..., :3].copy()
al = at[..., 3] / 255
m = (al > 0.5).astype(np.float32)
# bleed: repeated blurs of colour weighted by coverage
acc = rgb * m[..., None]
w = m.copy()
for r in (1, 2, 4, 8, 16):
    ab = np.stack([box(acc[..., c], r) for c in range(3)], -1)
    wb = box(w, r)
    fill = (w < 0.5) & (wb > 1e-3)
    acc[fill] = ab[fill] / wb[fill][:, None] * 1
    w[fill] = 1
    rgb_f = acc
out = np.dstack([np.clip(acc, 0, 255), np.where(al > 0.5, 255, 0)]).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(OUT, 'WEBP', quality=88, method=6)
print('atlas', OUT, os.path.getsize(OUT) // 1000, 'KB, coverage', round(m.mean(), 3))
