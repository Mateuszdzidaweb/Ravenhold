# Paints the crafting stones' inventory icons (shared/items.js STONES): a dark, water-worn stone with a
# carved rune glowing in the stone's colour, in the look of the painted item icons (160 px, transparent; painted at 4x).
# wyrd: violet, a stave with crossing branches graft: green, a sprouting branch hollow: pale steel, an open ring
#   crown: orange, a three-pointed crown              seal: teal, a closed diamond with a bar through it
# Run: python3 tools/paint-stones.py [kinds]   (needs numpy, Pillow; writes public/img/items/<kind>stone.png)
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 640
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'items')
# light from the upper left, toward the viewer
L = np.array([-0.55, -0.65, 0.55])
L /= np.linalg.norm(L)
YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)

# glow (the rune's colour), hot (its white-hot core), stone (base colour), bounce (rim light), the rune's strokes
KINDS = {
  'wyrd': dict(seed=11, glow=(196, 150, 255), hot=(250, 236, 255), bloom=(150, 90, 255), stone=(58, 56, 66), bounce=(70, 50, 120),
               strokes=[[(322, 196), (318, 470)], [(318, 262), (402, 214)], [(318, 262), (236, 222)], [(320, 352), (408, 404)], [(320, 352), (238, 398)], [(402, 214), (420, 262)], [(238, 398), (226, 350)]]),
  'graft': dict(seed=23, glow=(150, 225, 120), hot=(236, 255, 226), bloom=(70, 190, 60), stone=(56, 60, 54), bounce=(50, 100, 50),
               strokes=[[(320, 470), (320, 210)], [(320, 330), (400, 250)], [(400, 250), (410, 200)], [(320, 380), (240, 300)], [(240, 300), (230, 252)], [(320, 270), (370, 222)]]),
  'hollow': dict(seed=37, glow=(190, 206, 228), hot=(246, 250, 255), bloom=(110, 140, 190), stone=(52, 55, 62), bounce=(60, 80, 110),
               ring=(322, 330, 92), strokes=[[(322, 196), (322, 232)], [(322, 428), (322, 466)]]),
  'crown': dict(seed=41, glow=(255, 176, 96), hot=(255, 244, 222), bloom=(230, 110, 30), stone=(64, 56, 52), bounce=(120, 70, 40),
               strokes=[[(228, 410), (416, 410)], [(228, 410), (214, 252)], [(214, 252), (270, 332)], [(270, 332), (322, 214)], [(322, 214), (374, 332)], [(374, 332), (430, 252)], [(430, 252), (416, 410)]]),
  'seal': dict(seed=53, glow=(110, 226, 214), hot=(226, 255, 250), bloom=(30, 170, 160), stone=(50, 58, 60), bounce=(40, 100, 100),
               strokes=[[(322, 200), (430, 330)], [(430, 330), (322, 460)], [(322, 460), (214, 330)], [(214, 330), (322, 200)], [(250, 330), (394, 330)], [(322, 286), (322, 374)]]),
}

def paint(kind, K):
  rng = np.random.default_rng(K['seed'])
  def noise(scale):
    n = rng.standard_normal((S // scale + 2, S // scale + 2)).astype(np.float32)
    im = Image.fromarray(((n * 40) + 128).clip(0, 255).astype(np.uint8)).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(scale / 3))
    return (np.asarray(im, np.float32) - 128) / 40
  def blur(a, r):
      return np.asarray(
          Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32
      ) / 255
  # ---- the stone: a rounded, slightly lopsided pebble (a superellipse warped by low noise), lit as a dome
  cx, cy, rx, ry = 322, 336, 236, 196
  ang = np.arctan2(YY - cy, XX - cx)
  warp = 1 + 0.06 * np.sin(3 * ang + rng.uniform(0, 6)) + 0.04 * np.sin(5 * ang + rng.uniform(0, 6)) + 0.05 * noise(80)
  d = (np.abs((XX - cx) / rx) ** 2.3 + np.abs((YY - cy) / ry) ** 2.3) ** (1 / 2.3) / warp
  mask = np.clip((1 - d) * 90, 0, 1)
  h = np.sqrt(np.clip(1 - np.clip(d, 0, 1) ** 2, 0, 1))
  gy, gx = np.gradient(h * 120 + 2.2 * (0.6 * noise(4) + 0.4 * noise(14)))
  n = np.dstack([-gx, -gy, np.ones_like(gx) * 2.0])
  n /= np.linalg.norm(n, axis=-1, keepdims=True)
  diff = np.clip((n * L).sum(-1), 0, 1)
  hv = L + np.array([0, 0, 1.0])
  hv /= np.linalg.norm(hv)
  spec = np.clip((n * hv).sum(-1), 0, 1) ** 40 * 0.35
  tone = 1 + 0.10 * noise(6) + 0.08 * noise(30)
  rgb = np.array(K['stone'], np.float32) * (0.30 + 0.85 * diff)[..., None] * tone[..., None] + 255 * spec[..., None]
  fleck = np.clip(noise(2) - 2.1, 0, 1) * 0.5                       # pale mineral flecks and a couple of hairline veins
  rgb += np.array([150, 150, 165]) * fleck[..., None] * mask[..., None]
  im = Image.new('L', (S, S), 0)
  dr = ImageDraw.Draw(im)
  for _ in range(2):
    x, y = rng.uniform(130, 300), rng.uniform(200, 300)
    pts = [(x, y)]
    for _ in range(4):
        x += rng.uniform(40, 80)
        y += rng.uniform(-30, 50)
        pts.append((x, y))
    dr.line(pts, fill=255, width=3)
  vein = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
  rgb = rgb * (1 - 0.35 * vein[..., None])
  # rim: darker toward the edge, a soft bounce light at the lower right
  edge = np.clip((d - 0.82) / 0.18, 0, 1)
  rgb *= (1 - 0.45 * edge)[..., None]
  bounce = np.clip((XX - cx) / rx + (YY - cy) / ry - 0.6, 0, 1) * edge
  rgb += np.array(K['bounce']) * bounce[..., None] * 0.6
  # ---- the rune: carved strokes, cut dark, glowing inside
  im = Image.new('L', (S, S), 0)
  dr = ImageDraw.Draw(im)
  W = 26
  if 'ring' in K:
      x, y, r = K['ring']
      dr.ellipse([x - r, y - r, x + r, y + r], outline=255, width=W)
  for s in K['strokes']:
      dr.line(s, fill=255, width=W, joint='curve')
  for s in K['strokes']:
    for p in s:
        dr.ellipse([p[0] - W / 2, p[1] - W / 2, p[0] + W / 2, p[1] + W / 2], fill=255)
  cut = np.asarray(im.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255 * mask
  core = np.asarray(im.filter(ImageFilter.MinFilter(13)).filter(ImageFilter.GaussianBlur(2.5)), np.float32) / 255 * mask
  rgb = rgb * (1 - 0.8 * cut[..., None])
  rgb = rgb * (1 - cut[..., None] * 0.9) + np.array(K['glow'], np.float32) * (cut * 0.9)[..., None]
  rgb = rgb * (1 - core[..., None]) + np.array(K['hot'], np.float32) * core[..., None]
  # bloom: the light spills over the stone around the rune
  bl = blur(cut, 18) * 0.85 + blur(cut, 48) * 0.5
  rgb = rgb + np.array(K['bloom']) * (bl * mask)[..., None] * 0.55
  # a faint halo outside the stone and a few motes drifting up
  halo = np.clip(blur(cut, 70) * 1.6 - mask, 0, 1) * 0.5
  for _ in range(9):
    x, y, r = rng.uniform(200, 470), rng.uniform(70, 190), rng.uniform(4, 9)
    halo = np.maximum(halo, np.clip(1 - np.hypot(XX - x, YY - y) / r, 0, 1) ** 1.5 * 0.9)
  halo_rgb = (np.array(K['glow'], np.float32) + np.array(K['hot'], np.float32)) / 2
  out_rgb = rgb * mask[..., None] + halo_rgb * (halo * (1 - mask))[..., None]
  alpha = np.clip(mask + halo * (1 - mask), 0, 1)
  col = np.where(alpha[..., None] > 1e-3, out_rgb / np.maximum(alpha[..., None], 1e-3), 0)
  img = Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8)).resize((160, 160), Image.LANCZOS)
  os.makedirs(OUT, exist_ok=True)
  f = os.path.join(OUT, kind + 'stone.png')
  img.save(f, optimize=True)
  print('wrote', f)

for k in (sys.argv[1:] or KINDS):
    paint(k, KINDS[k])
