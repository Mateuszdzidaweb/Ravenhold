# Paints the ring's inventory icons, one per rarity, in the look of the painted archer set and the necklaces
# (public/models/items/icons/archer/<slot>_r<0-3>.png: 160 px, transparent). Rings are for both classes (19 Nov 2026).
#   r0 an iron band and a pale stone         r1 a gold band and an amber stone
#   r2 a silver band, a blue gem, silver wings at its shoulders    r3 copper-gold, an orange gem and flame-like wings
# Run: python3 tools/paint-ring-icons.py [out folder]   (needs numpy, Pillow; writes ring_r*.png)
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 640                      # painted at 4x, scaled down to 160
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'models', 'items', 'icons', 'archer')
L = np.array([-0.55, -0.65, 0.55]); L /= np.linalg.norm(L)   # light from the upper left, toward the viewer

LOOKS = [
  dict(metal=(138, 138, 142), gem=((176, 180, 186), (250, 252, 255)), wings=None),
  dict(metal=(178, 132, 50), gem=((214, 150, 30), (255, 236, 150)), wings=None),
  dict(metal=(164, 168, 180), gem=((26, 70, 210), (160, 210, 255)), wings=(200, 206, 220)),
  dict(metal=(188, 112, 42), gem=((226, 96, 12), (255, 214, 120)), wings=(236, 130, 40)),
]

rng = np.random.default_rng(11)
def noise(scale):
  n = rng.standard_normal((S // scale + 2, S // scale + 2)).astype(np.float32)
  im = Image.fromarray(((n * 40) + 128).clip(0, 255).astype(np.uint8)).resize((S, S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(scale / 3))
  return (np.asarray(im, np.float32) - 128) / 40
GRAIN = 0.55 * noise(3) + 0.35 * noise(10) + 0.25 * noise(40)

def shade(n, base, amb=0.38, spec=0.0, shin=20):
  n = n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6)
  d = np.clip((n * L).sum(-1), 0, 1)
  h = np.array([0, 0, 1.0]); hv = L + h; hv = hv / np.linalg.norm(hv)
  sp = np.clip((n * hv).sum(-1), 0, 1) ** shin * spec
  return np.clip(np.asarray(base, np.float32) * (amb + (1 - amb) * d)[..., None] + 255 * sp[..., None], 0, 255)

class Canvas:
  def __init__(s): s.rgb = np.zeros((S, S, 3), np.float32); s.a = np.zeros((S, S), np.float32)
  def put(s, mask, rgb, alpha=1.0):
    m = (mask * alpha)[..., None]; s.rgb = s.rgb * (1 - m) + rgb * m; s.a = np.maximum(s.a, mask * alpha)

def poly_mask(pts, blur=0.8):
  im = Image.new('L', (S, S), 0); ImageDraw.Draw(im).polygon([tuple(map(float, p)) for p in pts], fill=255)
  return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def ellipse_mask(cx, cy, rx, ry, blur=0.8):
  im = Image.new('L', (S, S), 0); ImageDraw.Draw(im).ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=255)
  return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def outline(mask, w=5, k=0.55):   # a dark rim just inside a shape, like the painted icons' edges
  er = np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(w | 1)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255
  return np.clip(mask - er, 0, 1) * k

YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)

def metal(n, base, amb=0.3, spec=1.2, shin=18):   # polished metal: a bright sky above, a dark band at the horizon, a dim floor
  n = n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6)
  up = -n[..., 1]
  env = np.where(up > 0.05, 0.75 + 0.45 * up, np.where(up > -0.25, 0.18 + 0.3 * (up + 0.25) / 0.3, 0.4 - 0.15 * up))
  return np.clip(shade(n, base, amb=amb, spec=spec, shin=shin) * (0.45 + 0.75 * env)[..., None], 0, 255)

def ring(look):
  C = Canvas()
  cx, cy, R, elev = 320, 392, 214, math.radians(34)   # lying at an angle, seen from above and in front
  tw = 23                                                # the band's half-thickness
  # ---- the band: a sweep of shaded discs round the circle, farthest first (the far side shows above the hole)
  ts = np.linspace(0, 2 * math.pi, 2000, endpoint=False)
  pts = []
  for t in ts:
    x, zf = R * math.cos(t), R * math.sin(t)            # in the ring's plane; zf > 0 toward the viewer
    pts.append((zf, cx + x, cy + zf * math.sin(elev), t))
  pts.sort()
  band_rgb = np.zeros((S, S, 3), np.float32); band_a = np.zeros((S, S), np.float32)
  for zf, x, y, t in pts:
    near = zf / R                                         # -1 far .. 1 near
    sh = max(0, -math.sin(t)) ** 6                        # the shoulders by the setting, at the far side
    rx = ry = tw * (1 + 0.45 * sh)
    x0, x1, y0, y1 = int(x - rx) - 1, int(x + rx) + 2, int(y - ry) - 1, int(y + ry) + 2
    dx = (XX[y0:y1, x0:x1] - x) / rx; dy = (YY[y0:y1, x0:x1] - y) / ry
    rr = dx * dx + dy * dy; m = rr < 1
    n = np.stack([dx, dy, np.sqrt(np.clip(1 - rr, 0, 1))], -1)
    col = metal(n, look['metal']) * (0.78 + 0.22 * (near + 1) / 2)   # the far side a little darker
    band_rgb[y0:y1, x0:x1][m] = col[m]; band_a[y0:y1, x0:x1][m] = 1
  band_rgb *= (1 + 0.05 * GRAIN)[..., None]
  band_a = np.asarray(Image.fromarray((band_a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.9)), np.float32) / 255
  C.put(band_a, band_rgb); C.rgb *= (1 - outline(band_a, 5, 0.5))[..., None]

  gx, gy = cx, cy - R * math.sin(elev) - 40             # the setting, on the far side, standing up off the band

  # ---- wings at the setting's shoulders (Unique / Legendary), like the necklaces' pendants
  if look['wings']:
    for sgn in (-1, 1):
      feathers = []
      for k in range(4):
        a = math.radians(-8 - 20 * k); ln = 150 - 22 * k
        ca, sa = math.cos(a) * sgn, math.sin(a)
        bx, by = gx + sgn * 52, gy + 22
        tip = (bx + ca * ln, by + sa * ln)
        side = (-sa * 26, ca * 26 * sgn) if sgn > 0 else (sa * 26, -ca * 26)
        feathers.append([(bx, by - 4), (tip[0] + side[0] * 0.3, tip[1] + side[1] * 0.3), tip, (bx + ca * ln * 0.55 - side[0], by + sa * ln * 0.55 - side[1]), (bx, by + 8)])
      for k, f in enumerate(reversed(feathers)):
        m = poly_mask(f, 1)
        col = metal(np.stack([(XX - gx) / 160 * sgn, (YY - gy) / 160 - 0.25, np.ones_like(XX)], -1), look['wings'], amb=0.4, spec=0.9, shin=14)
        col *= (0.86 + 0.08 * k)
        C.put(m, col); C.rgb *= (1 - outline(m, 3, 0.45))[..., None]

  # ---- the setting: a metal cup with four prongs
  cup = poly_mask([(gx - 66, gy - 4), (gx + 66, gy - 4), (gx + 40, gy + 52), (gx - 40, gy + 52)], 1)
  C.put(cup, metal(np.stack([(XX - gx) / 60, (YY - gy - 20) / 50 - 0.1, np.ones_like(XX)], -1), look['metal']) * (1 + 0.05 * GRAIN)[..., None])
  C.rgb *= (1 - outline(cup, 4, 0.55))[..., None]

  # ---- the stone: a faceted oval, its table lit from the upper left
  gc, gh = look['gem']; ry, rx = 58, 70; gy2 = gy - 22
  ang = np.arctan2((YY - gy2) / ry, (XX - gx) / rx); rad = np.hypot((XX - gx) / rx, (YY - gy2) / ry)
  oct_r = np.cos(math.pi / 8) / np.cos(((ang + math.pi / 8) % (math.pi / 4)) - math.pi / 8)   # an octagon's edge, by angle
  m = np.clip((oct_r - rad) * 40, 0, 1)
  facet = np.floor((ang + math.pi) / (math.pi / 4)).astype(np.int32) % 8
  fl = np.array([1.25, 1.05, 0.7, 0.55, 0.6, 0.8, 1.1, 1.35], np.float32)[facet]     # each facet catches the light differently
  table = rad < 0.48 * oct_r
  fl = np.where(table, 1.15, fl * np.where(rad > 0.8 * oct_r, 0.85, 1.0))
  col = np.asarray(gc, np.float32) * fl[..., None]
  glow = np.exp(-(((XX - gx + 22) / 14) ** 2 + ((YY - gy2 + 20) / 11) ** 2))
  col = col * (1 - glow[..., None]) + np.asarray(gh, np.float32) * glow[..., None]
  inner = np.exp(-(((XX - gx + 8) / 34) ** 2 + ((YY - gy2 - 18) / 22) ** 2)) * 0.35          # light coming through the stone
  col = col * (1 - inner[..., None]) + np.asarray(gh, np.float32) * inner[..., None]
  C.put(m, np.clip(col, 0, 255)); C.rgb *= (1 - outline(m, 4, 0.55))[..., None]
  for a in (math.radians(-135), math.radians(-45), math.radians(45), math.radians(135)):   # prongs over the stone's edge
    px, py = gx + math.cos(a) * rx * 0.92, gy2 + math.sin(a) * ry * 0.92
    pm = ellipse_mask(px, py, 11, 12)
    C.put(pm, metal(np.stack([(XX - px) / 11, (YY - py) / 12, np.ones_like(XX) * 0.6], -1), look['metal']))

  img = np.nan_to_num(np.dstack([np.clip(C.rgb, 0, 255), C.a * 255])).astype(np.uint8)
  im = Image.fromarray(img)
  im = im.crop(im.getbbox())
  side = int(max(im.size) * 1.12); sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(im, ((side - im.size[0]) // 2, (side - im.size[1]) // 2))
  return sq.resize((160, 160), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))

if __name__ == '__main__':
  out = sys.argv[1] if len(sys.argv) > 1 else OUT
  for r in range(4):
    ring(LOOKS[r]).save(os.path.join(out, f'ring_r{r}.png'), optimize=True)
    print('wrote', os.path.join(out, f'ring_r{r}.png'))
