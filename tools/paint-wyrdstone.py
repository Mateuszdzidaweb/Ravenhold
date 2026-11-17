# Paints the Wyrdstone's inventory icon (17 Nov 2026): a dark, water-worn slate stone with a carved rune glowing violet,
# in the look of the painted item icons (160 px, transparent). Painted at 4x and scaled down.
# Run: python3 tools/paint-wyrdstone.py   (needs numpy, Pillow; writes public/img/items/wyrdstone.png)
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 640
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'items')
L = np.array([-0.55, -0.65, 0.55]); L /= np.linalg.norm(L)   # light from the upper left, toward the viewer
rng = np.random.default_rng(11)
YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)

def noise(scale):
  n = rng.standard_normal((S // scale + 2, S // scale + 2)).astype(np.float32)
  im = Image.fromarray(((n * 40) + 128).clip(0, 255).astype(np.uint8)).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(scale / 3))
  return (np.asarray(im, np.float32) - 128) / 40
def blur(a, r): return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255

# ---- the stone: a rounded, slightly lopsided pebble (a superellipse warped by low noise), lit as a dome
cx, cy, rx, ry = 322, 336, 236, 196
ang = np.arctan2(YY - cy, XX - cx)
warp = 1 + 0.06 * np.sin(3 * ang + 0.7) + 0.04 * np.sin(5 * ang + 2.1) + 0.05 * noise(80)
d = (np.abs((XX - cx) / rx) ** 2.3 + np.abs((YY - cy) / ry) ** 2.3) ** (1 / 2.3) / warp
mask = np.clip((1 - d) * 90, 0, 1)
h = np.sqrt(np.clip(1 - np.clip(d, 0, 1) ** 2, 0, 1))               # height of the dome
gy, gx = np.gradient(h * 120 + 2.2 * (0.6 * noise(4) + 0.4 * noise(14)))
n = np.dstack([-gx, -gy, np.ones_like(gx) * 2.0]); n /= np.linalg.norm(n, axis=-1, keepdims=True)
diff = np.clip((n * L).sum(-1), 0, 1)
hv = L + np.array([0, 0, 1.0]); hv /= np.linalg.norm(hv)
spec = np.clip((n * hv).sum(-1), 0, 1) ** 40 * 0.35
tone = 1 + 0.10 * noise(6) + 0.08 * noise(30)
base = np.array([58, 56, 66], np.float32)                           # cold slate with a little violet in it
rgb = base * (0.30 + 0.85 * diff)[..., None] * tone[..., None] + 255 * spec[..., None]
# pale mineral flecks and a couple of hairline veins
fleck = np.clip(noise(2) - 2.1, 0, 1) * 0.5
rgb += np.array([150, 150, 165]) * fleck[..., None] * mask[..., None]
vein = np.zeros((S, S), np.float32); im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im)
for pts in [[(130, 250), (210, 300), (250, 290), (330, 360), (420, 380)], [(360, 180), (400, 240), (470, 260)]]:
  dr.line(pts, fill=255, width=3)
vein = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
rgb = rgb * (1 - 0.35 * vein[..., None])
# rim: darker toward the edge, a soft cool bounce light at the lower right
edge = np.clip((d - 0.82) / 0.18, 0, 1)
rgb *= (1 - 0.45 * edge)[..., None]
bounce = np.clip((XX - cx) / rx + (YY - cy) / ry - 0.6, 0, 1) * edge
rgb += np.array([70, 50, 120]) * bounce[..., None] * 0.6

# ---- the rune: carved strokes (a stave with crossing branches and a hook), cut dark, glowing violet inside
im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im)
W = 26
strokes = [[(322, 196), (318, 470)], [(318, 262), (402, 214)], [(318, 262), (236, 222)], [(320, 352), (408, 404)], [(320, 352), (238, 398)],
           [(402, 214), (420, 262)], [(238, 398), (226, 350)]]
for s in strokes: dr.line(s, fill=255, width=W, joint='curve')
for s in strokes:
  for p in s: dr.ellipse([p[0] - W / 2, p[1] - W / 2, p[0] + W / 2, p[1] + W / 2], fill=255)
cut = np.asarray(im.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255 * mask
core = np.asarray(im.filter(ImageFilter.MinFilter(13)).filter(ImageFilter.GaussianBlur(2.5)), np.float32) / 255 * mask
rgb = rgb * (1 - 0.8 * cut[..., None])                              # the groove
glow_c = np.array([196, 150, 255], np.float32); hot = np.array([250, 236, 255], np.float32)
rgb = rgb * (1 - cut[..., None] * 0.9) + glow_c * (cut * 0.9)[..., None]
rgb = rgb * (1 - core[..., None]) + hot * core[..., None]
# bloom: the light spills over the stone around the rune
bl = blur(cut, 18) * 0.85 + blur(cut, 48) * 0.5
rgb = rgb + np.array([150, 90, 255]) * (bl * mask)[..., None] * 0.55
alpha = mask.copy()
# a faint halo outside the stone and a few motes drifting up
halo = np.clip(blur(cut, 70) * 1.6 - mask, 0, 1) * 0.5
for _ in range(9):
  x, y, r = rng.uniform(200, 470), rng.uniform(70, 190), rng.uniform(4, 9)
  m = np.clip(1 - np.hypot(XX - x, YY - y) / r, 0, 1) ** 1.5
  halo = np.maximum(halo, m * 0.9)
halo_rgb = np.array([205, 170, 255], np.float32)
out_rgb = rgb * mask[..., None] + halo_rgb * (halo * (1 - mask))[..., None]
alpha = np.clip(mask + halo * (1 - mask), 0, 1)
col = np.where(alpha[..., None] > 1e-3, out_rgb / np.maximum(alpha[..., None], 1e-3), 0)
img = Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)).resize((160, 160), Image.LANCZOS)
os.makedirs(OUT, exist_ok=True)
img.save(os.path.join(OUT, 'wyrdstone.png'), optimize=True)
print('wrote', os.path.join(OUT, 'wyrdstone.png'))
