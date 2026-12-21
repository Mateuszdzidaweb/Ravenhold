# Paints the belt's inventory icons, one per rarity, in the look of the painted archer set
# (public/models/items/icons/archer/<slot>_r<0-3>.png: 160 px, transparent).
#   r0 worn brown leather, iron buckle    r1 brass buckle and studs
# r2 blue leather, silver, a blue gem and a silver feather r3 oxblood leather, copper-gold, an orange gem and feather
# Run: python3 tools/paint-belt-icons.py   (needs numpy, Pillow; writes public/models/items/icons/archer/belt_r*.png)
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 640                      # painted at 4x, scaled down to 160
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'items', 'icons', 'archer')
# light from the upper left, toward the viewer
L = np.array([-0.55, -0.65, 0.55])
L /= np.linalg.norm(L)

LOOKS = [
  dict(
      leather=(92, 62, 40), inner=(52, 34, 22), thread=(196, 178, 140), metal=(150, 150, 152), metal_hi=(225, 225, 228),
      studs=False, gem=None, feather=None
  ),
  dict(
      leather=(98, 64, 40), inner=(54, 35, 22), thread=(210, 186, 130), metal=(176, 132, 52), metal_hi=(250, 222, 140),
      studs=True, gem=None, feather=None
  ),
  dict(
      leather=(44, 56, 92), inner=(24, 30, 52), thread=(200, 200, 210), metal=(160, 164, 176), metal_hi=(240, 244, 255),
      studs=True, gem=((30, 80, 220), (150, 200, 255)), feather=((205, 210, 222), (120, 126, 140))
  ),
  dict(
      leather=(96, 46, 34), inner=(50, 22, 16), thread=(230, 170, 90), metal=(184, 112, 44), metal_hi=(255, 214, 130),
      studs=True, gem=((220, 90, 10), (255, 210, 120)), feather=((245, 120, 30), (150, 50, 10))
  ),
]

rng = np.random.default_rng(7)
def noise(scale):
  n = rng.standard_normal((S // scale + 2, S // scale + 2)).astype(np.float32)
  im = Image.fromarray(((n * 40) + 128).clip(0, 255).astype(np.uint8)).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(scale / 3))
  return (np.asarray(im, np.float32) - 128) / 40
GRAIN = 0.55 * noise(3) + 0.35 * noise(10) + 0.25 * noise(40)

def shade(n, base, amb=0.38, spec=0.0, shin=20):
  n = n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6)
  d = np.clip((n * L).sum(-1), 0, 1)
  h = n * 0 + np.array([0, 0, 1.0])
  hv = (L + h)
  hv /= np.linalg.norm(hv, axis=-1, keepdims=True)
  sp = np.clip((n * hv).sum(-1), 0, 1) ** shin * spec
  return np.clip(np.asarray(base, np.float32) * (amb + (1 - amb) * d)[..., None] + 255 * sp[..., None], 0, 255)

class Canvas:
  def __init__(s):
      s.rgb = np.zeros((S, S, 3), np.float32)
      s.a = np.zeros((S, S), np.float32)
  def put(s, mask, rgb, alpha=1.0):
    m = (mask * alpha)[..., None]
    s.rgb = s.rgb * (1 - m) + rgb * m
    s.a = np.maximum(s.a, mask * alpha)

def poly_mask(pts, blur=0.8):
  im = Image.new('L', (S, S), 0)
  ImageDraw.Draw(im).polygon([tuple(map(float, p)) for p in pts], fill=255)
  return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def ellipse_mask(cx, cy, rx, ry, blur=0.8):
  im = Image.new('L', (S, S), 0)
  ImageDraw.Draw(im).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
  return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def outline(mask, w=5, k=0.55):   # a dark rim just inside a shape, like the painted icons' edges
  er = np.asarray(
      Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(w | 1)).filter(ImageFilter.GaussianBlur(2)),
      np.float32
  ) / 255
  return np.clip(mask - er, 0, 1) * k

YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)

def belt(look):
  C = Canvas()
  cx, cy, rx, ry, hh = 318, 236, 214, 150, 44          # the loop, seen from above at an angle; band half-height
  # ---- the band: drawn as thin vertical strips, back (inner face) first, then the front (outer face)
  ts = np.linspace(0, 2 * math.pi, 2400, endpoint=False)
  arc = np.cumsum(np.hypot(np.gradient(rx * np.cos(ts)), np.gradient(ry * np.sin(ts))))
  order = sorted(range(len(ts)), key=lambda i: math.sin(ts[i]))
  band_rgb = np.zeros((S, S, 3), np.float32)
  band_a = np.zeros((S, S), np.float32)
  for i in order:
    t = ts[i]
    x = cx + rx * math.cos(t)
    yc = cy + ry * math.sin(t)
    front = math.sin(t) > -0.02
    x0, x1 = int(round(x - 1.6)), int(round(x + 1.6)) + 1
    y0, y1 = int(yc - hh), int(yc + hh) + 1
    if x1 <= 0 or x0 >= S: continue
    v = (np.arange(y0, y1, dtype=np.float32) - yc) / hh     # -1 top .. 1 bottom
    sgn = 1 if front else -1
    n = np.stack(
        [np.full_like(v, sgn * math.cos(t)), 0.8 * v ** 3 + 0.2 * v, np.full_like(v, max(0.15, sgn * math.sin(t)))], -1
    )
    col = shade(n, look['leather'] if front else look['inner'], amb=0.42 if front else 0.72)
    # rounded, darker edges
    edge = np.clip((np.abs(v) - 0.82) / 0.18, 0, 1)[:, None]
    col *= 1 - 0.55 * edge
    if front:   # stitching along both edges
      st = ((arc[i] % 15) < 8) & (np.abs(np.abs(v) - 0.68) < 0.07)
      col[st] = col[st] * 0.25 + np.asarray(look['thread'], np.float32) * 0.75 * (0.55 + 0.45 * max(0, -L[0] * math.cos(t) + L[2] * math.sin(t)))
    band_rgb[y0:y1, x0:x1] = col[:, None, :]
    band_a[y0:y1, x0:x1] = 1
  band_rgb *= (1 + 0.16 * GRAIN)[..., None]
  # scuffed, lighter patches
  wear = np.clip((noise(18) - 1.0) * 0.5, 0, 0.22) * np.clip((YY - cy + 20) / 60, 0, 1)
  band_rgb = band_rgb * (1 - wear[..., None]) + np.asarray(look['thread'], np.float32) * 0.55 * wear[..., None]
  band_a = np.asarray(
      Image.fromarray((band_a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8)), np.float32
  ) / 255
  C.put(band_a, band_rgb)
  C.rgb *= (1 - outline(band_a, 7, 0.5))[..., None]

  # ---- studs along the front
  if look['studs']:
    for t in np.linspace(0.35, math.pi - 0.35, 9):
      if abs(t - math.pi / 2) < 0.32 or abs(t - 2.3) < 0.36: continue      # not under the buckle or the pouch
      x, y = cx + rx * math.cos(t), cy + ry * math.sin(t)
      r = 9
      m = ellipse_mask(x, y, r, r * 0.95)
      dx, dy = (XX - x) / r, (YY - y) / r
      dz = np.sqrt(np.clip(1 - dx * dx - dy * dy, 0, 1))
      C.put(m, shade(np.stack([dx, dy, dz], -1), look['metal'], amb=0.35, spec=0.9, shin=30))

  # ---- the pouch, hanging from the front left
  px, py, pw, ph = 150, 360, 116, 124
  body = [
      (px - pw / 2, py), (px + pw / 2, py), (px + pw / 2 - 4, py + ph - 22), (px + pw / 2 - 22, py + ph),
      (px - pw / 2 + 22, py + ph), (px - pw / 2 + 4, py + ph - 22)
  ]
  m = poly_mask(body, 1)
  dx = (XX - px) / (pw / 2)
  dy = (YY - (py + ph / 2)) / (ph / 2)
  col = shade(
      np.stack([dx * 0.8, dy * 0.5, np.ones_like(dx)], -1), look['leather'], amb=0.4
  ) * (1 + 0.16 * GRAIN)[..., None]
  C.put(m, col)
  C.rgb *= (1 - outline(m, 6, 0.6))[..., None]
  flap = [
      (px - pw / 2 - 4, py - 8), (px + pw / 2 + 4, py - 8), (px + pw / 2, py + 40), (px, py + 62),
      (px - pw / 2, py + 40)
  ]
  m = poly_mask(flap, 1)
  dy = (YY - (py + 20)) / 40
  col = shade(
      np.stack([(XX - px) / 70, dy * 0.6 - 0.3, np.ones_like(dy)], -1), look['leather'], amb=0.45
  ) * (1 + 0.14 * GRAIN)[..., None]
  C.put(m, col)
  C.rgb *= (1 - outline(m, 6, 0.65))[..., None]
  r = 8
  m = ellipse_mask(px, py + 44, r, r)
  ddx, ddy = (XX - px) / r, (YY - py - 44) / r
  C.put(
      m,
      shade(
          np.stack([ddx, ddy, np.sqrt(np.clip(1 - ddx ** 2 - ddy ** 2, 0, 1))], -1), look['metal'], amb=0.35, spec=0.9,
          shin=30
      )
  )

  # ---- the tongue: the belt's end, through the buckle and hanging down to the right
  bx, by = cx + 6, cy + ry
  tongue = [
      (bx + 10, by - 34), (bx + 70, by - 30), (bx + 112, by + 6), (bx + 128, by + 70), (bx + 120, by + 98),
      (bx + 100, by + 104), (bx + 86, by + 78), (bx + 70, by + 26), (bx + 10, by + 34)
  ]
  m = poly_mask(tongue, 1)
  col = shade(
      np.stack([(XX - bx - 70) / 90, (YY - by) / 160, np.ones_like(XX)], -1), look['leather'], amb=0.45
  ) * (1 + 0.16 * GRAIN)[..., None]
  C.put(m, col)
  C.rgb *= (1 - outline(m, 6, 0.6))[..., None]
  for hx, hy in [(bx + 98, by + 40), (bx + 106, by + 72)]:   # holes
    C.put(ellipse_mask(hx, hy, 6, 5), np.zeros((S, S, 3), np.float32) + (22, 14, 8))

  # ---- the buckle: a bevelled frame with a prong
  fw, fh, th = 62, 72, 19
  outer = ellipse_mask(bx, by, fw, fh, 1) if False else poly_mask(
      [
          (bx - fw, by - fh + 10), (bx - fw + 10, by - fh), (bx + fw - 10, by - fh), (bx + fw, by - fh + 10),
          (bx + fw, by + fh - 10), (bx + fw - 10, by + fh), (bx - fw + 10, by + fh), (bx - fw, by + fh - 10)
      ],
      1
  )
  inner = poly_mask(
      [
          (bx - fw + th, by - fh + th), (bx + fw - th, by - fh + th), (bx + fw - th, by + fh - th),
          (bx - fw + th, by + fh - th)
      ],
      1
  )
  frame = np.clip(outer - inner, 0, 1)
  # bevel: the normal points away from the frame's centre line
  dl, dr, dt, db = XX - (bx - fw), (bx + fw) - XX, YY - (by - fh), (by + fh) - YY
  dmin = np.minimum(np.minimum(dl, dr), np.minimum(dt, db))
  nx = np.where(dl == dmin, -1, np.where(dr == dmin, 1, 0)).astype(np.float32)
  ny = np.where(dt == dmin, -1, np.where(db == dmin, 1, 0)).astype(np.float32)
  prof = np.cos(np.clip(dmin / th, 0, 1) * math.pi)    # outer edge faces out, inner edge faces in
  n = np.stack([nx * prof, ny * prof, np.full_like(XX, 0.8)], -1)
  metal = shade(n, look['metal'], amb=0.32, spec=1.2, shin=18)
  metal *= (1 + 0.05 * GRAIN)[..., None]
  C.put(frame, metal)
  C.rgb *= (1 - outline(frame, 4, 0.6))[..., None]
  prong = poly_mask([(bx - 5, by - fh + 8), (bx + 5, by - fh + 8), (bx + 5, by + 12), (bx - 5, by + 12)], 1)
  C.put(
      prong,
      shade(
          np.stack([(XX - bx) / 6, np.zeros_like(XX), np.ones_like(XX)], -1), look['metal'], amb=0.4, spec=1.0, shin=24
      )
  )

  # ---- a feather tucked behind the buckle (Unique / Legendary)
  if look['feather']:
    fc, fd = look['feather']
    ax, ay, ang, Lf, Wf = bx - 34, by - 24, math.radians(-120), 215, 46
    ca, sa = math.cos(ang), math.sin(ang)
    u = ((XX - ax) * ca + (YY - ay) * sa) / Lf
    w = (-(XX - ax) * sa + (YY - ay) * ca)
    w = w - 26 * np.clip(u, 0, 1) ** 2                       # the shaft curves
    uc = np.clip(u, 0, 1)
    half = Wf * np.clip(np.sin(uc * math.pi * 0.92 + 0.12), 0, 1) ** 0.6 * (1 - 0.35 * uc) * np.where(w < 0, 1.0, 0.72)
    half = half * (1 - 0.14 * (((uc * 7) % 1) > 0.84)) * (u > 0.08)  # notches where the barbs split
    m = ((u > 0) & (u < 1) & (np.abs(w) < half)).astype(np.float32)
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
    barbs = 0.5 + 0.5 * np.sin((u * Lf * 0.9 + np.abs(w) * 1.3) * 0.9)
    tone = np.clip(1 - np.abs(w) / (half + 1e-3), 0, 1)
    col = np.asarray(fd, np.float32) * (1 - tone[..., None] * 0.8) + np.asarray(fc, np.float32) * (tone[..., None] * 0.8)
    col *= (0.82 + 0.25 * barbs)[..., None]
    rib = (np.abs(w) < 2.4) & (u > -0.06) & (u < 0.95)
    col[rib] = np.asarray(fc, np.float32) * 1.15
    feather = Canvas()
    feather.put(m, np.clip(col, 0, 255))
    # behind the buckle: paint it under what's there
    under = m * (1 - C.a * (frame + prong > 0.1))
    C.rgb = C.rgb * (1 - under[..., None]) + feather.rgb * under[..., None]
    C.a = np.maximum(C.a, under)

  # ---- a gem on the buckle (Unique / Legendary)
  if look['gem']:
    gc, gh = look["gem"]
    gx, gy, gr = bx, by - fh + 4, 24
    pts = [(gx, gy - gr * 1.25), (gx + gr, gy), (gx, gy + gr * 1.25), (gx - gr, gy)]
    setting = poly_mask([(gx, gy - gr * 1.6), (gx + gr * 1.35, gy), (gx, gy + gr * 1.6), (gx - gr * 1.35, gy)], 1)
    C.put(
        setting,
        shade(np.stack([(XX - gx) / 30, (YY - gy) / 30, np.ones_like(XX)], -1), look['metal'], amb=0.4, spec=1, shin=24)
    )
    m = poly_mask(pts, 0.8)
    fac = np.where(XX < gx, np.where(YY < gy, 1.25, 0.8), np.where(YY < gy, 1.0, 0.6))
    col = np.asarray(gc, np.float32) * fac[..., None]
    glow = np.exp(-(((XX - gx + 5) / 7) ** 2 + ((YY - gy + 7) / 7) ** 2))
    col = col * (1 - glow[..., None]) + np.asarray(gh, np.float32) * glow[..., None]
    C.put(m, np.clip(col, 0, 255))
    C.rgb *= (1 - outline(m, 3, 0.5))[..., None]

  # ---- a soft highlight on the band's top edge (the paintings have one)
  img = np.nan_to_num(np.dstack([np.clip(C.rgb, 0, 255), C.a * 255])).astype(np.uint8)
  im = Image.fromarray(img)
  bbox = im.getbbox()
  im = im.crop(bbox)
  side = int(max(im.size) * 1.08)
  sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
  sq.paste(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
  out = sq.resize((160, 160), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
  return out

if __name__ == '__main__':
  only = [int(a) for a in sys.argv[1:]] or range(4)
  for r in only:
    belt(LOOKS[r]).save(os.path.join(OUT, f'belt_r{r}.png'), optimize=True)
    print('wrote', f'belt_r{r}.png')
