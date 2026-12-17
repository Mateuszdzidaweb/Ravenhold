# Paints the skill gems' and gem sockets' inventory icons (20 Nov 2026; shared/gems.js GEMS, SOCKETS), in the look of the
# crafting stones' (tools/paint-stones.py): 160 px, transparent, painted at 4x. A gem is a cut stone seen from the front,
# a flat table and crown facets lit from the upper left, darker pavilion facets running to the point, its colour glowing
# inside and spilling out round it, with a glyph engraved on the face glowing white-hot. No grade numeral: the game
# overlays it. A socket is a ring of dark metal seen from above (a bezel with a hollow centre), steel for I, brass for II,
# notched once or twice at the top.
# Run: python3 tools/paint-gems.py [ids]   (needs numpy, Pillow; writes public/img/items/gem_<id>.png, socket1.png, socket2.png)
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S = 640
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'items')
YY, XX = np.mgrid[0:S, 0:S].astype(np.float32)
def hexrgb(h): return np.array([int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16)], np.float32)
def arc(cx, cy, r, a0, a1, n=12): return [(cx + r * math.cos(math.radians(a)), cy + r * math.sin(math.radians(a))) for a in np.linspace(a0, a1, n)]
def oval(cx, cy, rx, ry, rot, n=28):   # a closed ellipse, its long axis turned rot degrees
  c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
  return [(cx + rx * math.cos(a) * c - ry * math.sin(a) * s, cy + rx * math.cos(a) * s + ry * math.sin(a) * c) for a in np.linspace(0, 2 * math.pi, n)]
def arrow(x0, y0, x1, y1, h=30, spread=32):   # strokes: a shaft from (x0, y0) to the tip (x1, y1) and two barbs at the tip
  a = math.atan2(y0 - y1, x0 - x1)
  return [[(x0, y0), (x1, y1)]] + [[(x1, y1), (x1 + h * math.cos(a + d), y1 + h * math.sin(a + d))] for d in (math.radians(spread), -math.radians(spread))]
def rays(cx, cy, r0, r1, angles):   # short strokes radiating from (cx, cy), from r0 out to r1, one per angle (degrees)
  return [[(cx + r0 * math.cos(math.radians(d)), cy + r0 * math.sin(math.radians(d))), (cx + r1 * math.cos(math.radians(d)), cy + r1 * math.sin(math.radians(d)))] for d in angles]

def flame(cx, by, h, w):   # a tongue of flame: a closed outline rising from a base at (cx, by), h tall and w half-wide, its tip leaning right
  return [(cx - w, by), (cx - w * 0.7, by - h * 0.42), (cx - w * 0.25, by - h * 0.3), (cx + w * 0.05, by - h), (cx + w * 0.45, by - h * 0.55), (cx + w * 0.3, by - h * 0.38), (cx + w, by), (cx - w, by)]

GLYPHS = {   # strokes (polylines) and rings in the 640 px frame, over the gem's face (centre about 322, 320)
  'brutality': dict(strokes=[[(322, 222), (294, 330), (322, 412)], [(322, 222), (350, 330), (322, 412)], [(294, 330), (350, 330)]]),
  'haste': dict(strokes=[[(262, 250), (326, 318), (262, 386)], [(330, 250), (394, 318), (330, 386)]]),
  'thrift': dict(strokes=[[(322, 226), (322, 400)], [(322, 226), (384, 318), (378, 372), (322, 400)]]),
  'reach': dict(ring=(322, 326, 62), strokes=[[(368, 280), (424, 224)], [(424, 224), (384, 228)], [(424, 224), (420, 264)]]),
  'multiply': dict(strokes=[[(322, 404), (322, 330)], [(322, 330), (258, 250)], [(322, 330), (322, 236)], [(322, 330), (386, 250)]]),
  'lingering': dict(strokes=[[(268, 238), (376, 238)], [(268, 402), (376, 402)], [(268, 238), (376, 402)], [(376, 238), (268, 402)]]),
  'executioner': dict(strokes=[[(322, 228), (322, 414)], [(322, 262), (404, 292), (410, 352), (322, 382)]]),
  'ambush': dict(ring=(322, 320, 26), strokes=[[(236, 320), (322, 258), (408, 320), (322, 382), (236, 320)]]),
  'siphon': dict(strokes=[[(322, 282), (270, 238), (238, 278), (322, 372), (406, 278), (374, 238), (322, 282)], [(322, 392), (322, 424)]]),
  'overcharge': dict(ring=(322, 320, 88), strokes=[[(342, 250), (298, 328), (338, 328), (302, 400)]]),
  'echo': dict(strokes=[arc(300, 320, 46, -62, 62), arc(300, 320, 94, -56, 56)]),
  'frenzy': dict(strokes=[[(258, 252), (298, 402)], [(310, 240), (350, 390)], [(362, 228), (402, 378)]]),
  # the archer's gems (21 Nov 2026)
  'pierce': dict(ring=(322, 320, 52), strokes=arrow(226, 320, 420, 320, 36, 34)),                        # an arrow straight through a ring
  'rain': dict(strokes=sum([arrow(x + 14, 232, x - 12, 398) for x in (258, 322, 386)], [])),             # three arrows falling side by side
  'salvo': dict(strokes=sum([arrow(322, 412, tx, ty, 30, 30) for tx, ty in ((248, 236), (322, 224), (396, 236))], [])),   # a fan from one point
  'chain': dict(strokes=[oval(x, y, 50, 28, 45) for x, y in ((262, 260), (322, 320), (382, 380))]),      # three oval links on the diagonal
  'blast': dict(ring=(322, 320, 36), strokes=[[(322 + 58 * math.cos(math.radians(d)), 320 + 58 * math.sin(math.radians(d))),
    (322 + (100 if d % 90 == 0 else 86) * math.cos(math.radians(d)), 320 + (100 if d % 90 == 0 else 86) * math.sin(math.radians(d)))] for d in range(0, 360, 45)]),
  # charge, potency, tempo (21 Nov 2026; charge took crystal's place)
  'charge': dict(ring=(322, 320, 74), strokes=[arc(415, 269, 42, 180, 300)] + rays(436, 232, 10, 38, (240, 300, 0))),   # a round charge, its fuse curling off the top right, a spark at its end
  'potency': dict(strokes=[[(322 - hw, y + h), (322, y), (322 + hw, y + h)] for y, hw, h in ((227, 64, 45), (301, 56, 38), (374, 56, 38))]),   # three chevrons rising, the top one larger
  'tempo': dict(strokes=[[(266, 232), (378, 232), (322, 320), (266, 232)], [(266, 408), (378, 408), (322, 320), (266, 408)], [(293, 320), (351, 320)]]),   # an hourglass, a bar across its waist
  # the signature gems (21 Nov 2026): one skill each
  'tether': dict(strokes=[[(258, 236), (258, 408)], [(386, 236), (386, 408)], [(258, 300), (300, 326), (344, 296), (386, 322)], [(244, 236), (272, 236)], [(372, 236), (400, 236)]]),   # two rods, a zigzag of lightning between them
  'mantle': dict(ring=(322, 322, 18), strokes=[arc(322, 320, 60, 150, 420, 20), arc(322, 320, 98, 300, 470, 16)]),                             # a storm wrapped round a point: two arcs curling about it
  'shower': dict(strokes=sum([[[(x, y), (x - 44, y + 96)], arc(x - 50, y + 108, 11, 0, 360, 12)] for x, y in ((300, 222), (362, 262), (420, 230))], [])),   # three small comets streaking down-left
  'comet': dict(ring=(292, 352, 36), strokes=[[(318, 326), (416, 228)], [(330, 352), (432, 282)], [(300, 316), (364, 226)]]),                # a round head low left, three tails off to the top right
  'vortex': dict(strokes=[[(322 + (104 - 90 * i / 70) * math.cos(math.radians(i * 15)), 320 + (104 - 90 * i / 70) * math.sin(math.radians(i * 15))) for i in range(71)]]),   # a spiral winding in
  'miasma': dict(strokes=[arc(290, 352, 32, 0, 360, 22), arc(356, 338, 40, 0, 360, 24), arc(318, 272, 26, 0, 360, 18)]),
  'cascade': dict(strokes=[[(246, 232), (318, 296), (276, 324), (336, 378)]] + rays(336, 378, 14, 34, (330, 10, 50, 90, 130))),
  # Return, Fuse, Ballista (23 Nov 2026): three more arrow gems
  'return': dict(strokes=[[(246, 294), (384, 294)], arc(384, 324, 30, -90, 90, 10), [(384, 354), (268, 354)], [(268, 354), (298, 334)], [(268, 354), (298, 374)]]),   # an arrow out, turning, and back with its head
  'fuse': dict(ring=(392, 292, 10), strokes=[[(232, 384), (258, 354), (288, 386), (316, 352), (344, 384), (370, 350), (382, 318)]] + rays(392, 292, 16, 40, (0, 45, 90, 135, 180, 225, 270, 315))),   # a fuse snaking up to a spark
  'ballista': dict(strokes=[[(322, 302), (266, 414)], [(322, 302), (378, 414)], [(322, 302), (322, 414)], arc(322, 296, 54, 200, 340, 10), [(322, 232), (322, 302)], [(322, 232), (306, 254)], [(322, 232), (338, 254)]]),   # a tripod, a bow across its head, a bolt standing up out of it
  # the gap fillers (23 Nov 2026): signature gems for the skills no gem fitted
  'cluster': dict(ring=(322, 320, 26), strokes=[arc(322 + 80 * math.cos(math.radians(d)), 320 + 80 * math.sin(math.radians(d)), 17, 0, 360, 12) for d in (45, 135, 225, 315)] + rays(322, 320, 34, 54, (0, 90, 180, 270))),   # a burst in the middle, four small ones round it
  'singularity': dict(ring=(322, 320, 20), strokes=[arc(322, 320, 92, a, a + 64, 8) for a in (0, 120, 240)] + [[(322 + 92 * math.cos(math.radians(d)), 320 + 92 * math.sin(math.radians(d))), (322 + 38 * math.cos(math.radians(d)), 320 + 38 * math.sin(math.radians(d)))] for d in (92, 212, 332)]),   # a point with three arcs falling in to it
  'minefield': dict(strokes=sum([[arc(x, y, 24, 0, 360, 14)] + rays(x, y, 28, 42, (270, 30, 150)) for x, y in ((322, 250), (260, 358), (384, 358))], [])),   # three small traps in a triangle, spikes up
  'beacon': dict(strokes=[[(322, 424), (322, 304)], [(292, 424), (352, 424)], arc(322, 262, 32, 0, 360, 16)] + rays(322, 262, 42, 68, (0, 45, 90, 135, 180, 225, 270, 315))),   # a post with a light on top, shining all round
  'snare': dict(ring=(322, 322, 34), strokes=sum([arrow(322 + 108 * math.cos(math.radians(d)), 322 + 108 * math.sin(math.radians(d)), 322 + 52 * math.cos(math.radians(d)), 322 + 52 * math.sin(math.radians(d)), 24, 30) for d in (45, 135, 225, 315)], [])),   # a trap ring with four arrows drawn in to it from all round (24 Nov 2026)
  'downpour': dict(strokes=[[(x, 226), (x - 26, 330)] for x in (262, 306, 350, 394)] + [[(238, 372)] + [(238 + i * 8, 372 + (10 if (i // 3) % 2 else -10)) for i in range(1, 22)]]),   # rain slanting down into a rippling pool (24 Nov 2026)
  # the reaction gems (23 Nov 2026): one for each element
  'shatter': dict(strokes=[[(322 + 84 * math.cos(math.radians(a)), 320 + 84 * math.sin(math.radians(a))) for a in range(30, 391, 60)], [(322, 236), (298, 296), (342, 330), (310, 404)]]),   # a crystal (a hexagon) with a crack zigzagging down through it
  'wildfire': dict(strokes=[flame(262, 400, 92, 26), flame(322, 406, 162, 34), flame(384, 400, 124, 28)]),   # three tongues of flame, the middle one tallest
  'overload': dict(ring=(322, 320, 70), strokes=[[(340, 266), (306, 322), (338, 322), (304, 378)]] + rays(322, 320, 84, 110, range(0, 360, 45))),   # a bolt in a ring, sparks flying off all round it
  'rot': dict(strokes=[[(322, 232)] + arc(322, 350, 48, -32, 212, 18) + [(322, 232)], arc(392, 262, 12, 0, 360, 10), arc(252, 286, 9, 0, 360, 10), arc(404, 318, 7, 0, 360, 8)]),   # a drop of venom, bubbles rising off it      # a bolt zigzagging down to a burst at its tip (lightning leaping on, ice bursting)                      # three bubbles of gas
  # the warrior's gems (26 Nov 2026)
  'sunder': dict(strokes=[[(262, 252), (382, 252), (382, 322), (322, 392), (262, 322), (262, 252)], [(322, 236), (334, 282), (312, 316), (330, 360), (318, 400)]]),   # a shield with a crack down it
  'concussion': dict(ring=(322, 322, 26), strokes=[arc(322, 322, 70, 0, 360, 16), arc(322, 322, 112, 0, 360, 20)]),   # rings spreading from a knock
  'aftershock': dict(strokes=[arc(322, 400, 60, 200, 340, 12), arc(322, 400, 110, 205, 335, 14), [(322, 400), (322, 406)]], ring=(322, 400, 14)),   # tremor waves over a spot
  'rally': dict(strokes=[[(272, 420), (272, 220)], [(272, 226), (392, 262), (272, 298), (272, 226)]]),   # a banner on its pole
  'widearc': dict(strokes=[arc(322, 340, 110, 200, 340, 16), [(392, 258), (420, 282), (386, 290)]]),   # a wide sweep with its point
  'shockwave': dict(strokes=[arc(322, 360, 50, 190, 350, 12), arc(322, 360, 85, 195, 345, 14), arc(322, 360, 120, 200, 340, 16)]),   # waves rolling out
  'cyclone': dict(strokes=[[(322 + r * math.cos(math.radians(a)), 322 + r * math.sin(math.radians(a))) for a, r in zip(np.linspace(0, 720, 48), np.linspace(14, 118, 48))]]),   # a spiral
  'headsman': dict(strokes=[[(282, 412), (362, 232)], [(362, 232), (412, 222), (420, 282), (372, 300), (362, 232)]]),   # an axe
  'trample': dict(strokes=[[(252, 282), (322, 342), (392, 282)], [(252, 352), (322, 412), (392, 352)], [(322, 222), (322, 260)]]),   # chevrons driven forward
  'counter': dict(ring=(322, 322, 30), strokes=[[(242, 242), (402, 402)], [(402, 242), (242, 402)]]),   # crossed blades on a boss
  # Earthbreaker's (6 Dec 2026)
  'longfault': dict(strokes=[[(232, 412), (262, 372), (250, 342), (300, 312), (290, 280), (342, 256), (336, 230), (412, 212)], [(300, 312), (322, 330)], [(342, 256), (362, 272)]]),   # a long crack across the face
  'deeptremor': dict(strokes=[[(322, 232), (302, 290), (336, 330), (312, 400)], [(242, 302), (272, 286), (302, 302)], [(342, 302), (372, 286), (402, 302)], [(232, 352), (272, 334), (312, 352)], [(332, 352), (372, 334), (412, 352)]]),   # a crack running down through waves in the ground
  'magma': dict(strokes=[[(242, 382), (282, 362), (322, 392), (362, 362), (402, 382)], [(302, 352), (294, 300), (316, 262), (322, 300), (340, 282), (342, 352)]]),   # a flame rising out of a crack
  'impale': dict(strokes=[[(252, 402), (282, 282), (302, 402)], [(302, 402), (322, 232), (342, 402)], [(342, 402), (362, 282), (392, 402)], [(242, 402), (402, 402)]]),   # three spikes
  'cataclysm': dict(strokes=[[(262, 232), (382, 232), (382, 282), (262, 282), (262, 232)], [(322, 282), (322, 342)], [(242, 402), (282, 372), (322, 402), (362, 372), (402, 402)]]),   # a maul over broken ground
}
# the warrior's might gems (17 Dec 2026) wear the glyphs of the set-aside stat gems whose hooks they use, in their own colours
for _new, _old in (('savagery', 'brutality'), ('bloodthirst', 'siphon'), ('momentum', 'haste'), ('reverb', 'echo'), ('cull', 'executioner')): GLYPHS[_new] = GLYPHS[_old]
COLS = { 'savagery': '#e0603a', 'bloodthirst': '#d8304a', 'momentum': '#f0a040', 'reverb': '#b8a0e0', 'cull': '#a82830', 'brutality': '#ff5a4a', 'haste': '#ffd04a', 'thrift': '#4ad8c8', 'reach': '#ffa040', 'multiply': '#b48cff', 'lingering': '#8ed048',
  'executioner': '#c82a3a', 'ambush': '#a8c8ff', 'siphon': '#ff6a9a', 'overcharge': '#5ad2ff', 'echo': '#c8a8ff', 'frenzy': '#ff7a2a',
  'pierce': '#e0d8c0', 'rain': '#6a9ad8', 'salvo': '#c8a868', 'chain': '#8ab4ff', 'blast': '#f06a30',
  'charge': '#bfe8ff', 'potency': '#ff9a6a', 'tempo': '#e8c870',
  'tether': '#9ac0ff', 'mantle': '#b8d8ec', 'shower': '#ff8a40', 'comet': '#ffb060', 'vortex': '#7ab8e0', 'miasma': '#a8c850', 'cascade': '#a8d0ff',
  'shatter': '#d0f0ff', 'wildfire': '#ffa030', 'overload': '#eae4ff', 'rot': '#c8d060',
  'cluster': '#ff9a50', 'singularity': '#c0b0ff', 'minefield': '#b0d0e8', 'beacon': '#ffe08a', 'snare': '#9ad8e8', 'downpour': '#7ab86a',
  'return': '#d8e8c0', 'fuse': '#ffd070', 'ballista': '#c8a878',
  'sunder': '#d8c0a0', 'concussion': '#e8e0c0', 'aftershock': '#c8a070', 'rally': '#f0d890', 'widearc': '#f0c8a0', 'shockwave': '#d0b890', 'cyclone': '#e0d0b0', 'headsman': '#c04040', 'trample': '#c8b8a0', 'counter': '#b8c8d8', 'longfault': '#e0a050', 'deeptremor': '#c8a070', 'magma': '#ff7a2a', 'impale': '#b8a890', 'cataclysm': '#e8c060' }

def poly(pts, blur=1.2):
  im = Image.new('L', (S, S), 0); ImageDraw.Draw(im).polygon(pts, fill=255)
  return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
def lines(strokes, w, ring=None):
  im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im)
  if ring: x, y, r = ring; dr.ellipse([x - r, y - r, x + r, y + r], outline=255, width=w)
  for s in strokes:
    dr.line(s, fill=255, width=w, joint='curve')
    for p in s: dr.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=255)
  return im
def blur(a, r): return np.asarray(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
def save(rgb, alpha, name):
  col = np.where(alpha[..., None] > 1e-3, rgb / np.maximum(alpha[..., None], 1e-3), 0)
  img = Image.fromarray(np.dstack([np.clip(col, 0, 255), np.clip(alpha, 0, 1) * 255]).astype(np.uint8)).resize((160, 160), Image.LANCZOS)
  os.makedirs(OUT, exist_ok=True); f = os.path.join(OUT, name); img.save(f, optimize=True); print('wrote', f)

# the gem's shape: a classic cut seen from the front: a table across the top, crown facets to the girdle, pavilion facets to the point
T0, T1, TY = 206, 438, 150          # the table's left, right and height
G0, G1, GY = 110, 534, 262          # the girdle's left, right and height
PX, PY = 322, 548                   # the point
FACETS = [  # polygon, brightness (lit from the upper left), facet kind for the inner glow
  ([(T0, TY), (T1, TY), (T1 - 50, GY - 50), (T0 + 50, GY - 50)], 1.00, 'table'),
  ([(T0, TY), (T0 + 50, GY - 50), (G0, GY)], 1.28, 'crown'), ([(T0, TY), (G0, GY), (G0 - 0, GY), (G0 + 0, GY)], 1.28, 'crown'),
  ([(T1, TY), (G1, GY), (T1 - 50, GY - 50)], 0.74, 'crown'),
  ([(T0 + 50, GY - 50), (T1 - 50, GY - 50), (T1 - 90, GY), (T0 + 90, GY)], 1.10, 'crown'),
  ([(T0 + 50, GY - 50), (T0 + 90, GY), (G0, GY)], 1.18, 'crown'), ([(T1 - 50, GY - 50), (G1, GY), (T1 - 90, GY)], 0.84, 'crown'),
  ([(G0, GY), (T0 + 90, GY), (PX, PY)], 0.78, 'pav'), ([(T0 + 90, GY), (T1 - 90, GY), (PX, PY)], 0.60, 'pav'), ([(T1 - 90, GY), (G1, GY), (PX, PY)], 0.42, 'pav'),
]
OUTLINE = [(T0, TY), (T1, TY), (G1, GY), (PX, PY), (G0, GY)]

def paint_gem(kind):
  col = hexrgb(COLS[kind]); hot = col * 0.35 + 255 * 0.65; deep = col * 0.45
  mask = poly(OUTLINE, 1.0)
  rgb = np.zeros((S, S, 3), np.float32); edge = np.zeros((S, S), np.float32)
  for pts, br, kind2 in FACETS:
    m = poly(pts, 0.8)
    base = deep + (col - deep) * (0.55 if kind2 == 'pav' else 0.85)    # the table and crown read lighter and clearer, the pavilion deep
    grad = 1 - 0.18 * ((YY - TY) / (PY - TY))                             # darker toward the point
    rgb += (base * br * grad[..., None])[..., None][..., 0] * m[..., None] if False else base * (br * grad)[..., None] * m[..., None]
    e = np.asarray(lines([pts + [pts[0]]], 3), np.float32) / 255; edge = np.maximum(edge, e)
  # inner light: the colour glowing from the heart of the stone, a soft white highlight on the upper-left crown, a glint
  heart = np.clip(1 - np.hypot(XX - 322, YY - 300) / 230, 0, 1) ** 2
  rgb += (col * 0.35 + 40) * heart[..., None] * mask[..., None]
  hi = np.clip(1 - np.hypot((XX - 200) / 70, (YY - 215) / 42), 0, 1) ** 1.6
  rgb += np.array([255, 255, 255], np.float32) * hi[..., None] * 0.55 * mask[..., None]
  glint = np.clip(1 - np.hypot(XX - 232, YY - 190) / 16, 0, 1) ** 0.7
  rgb += 255 * glint[..., None] * mask[..., None]
  rgb = rgb * (1 - 0.35 * edge[..., None]) + (hot * 0.5) * (edge * 0.45)[..., None]   # facet edges: a dark line with a bright side
  # the glyph: engraved, glowing white-hot, with bloom spilling over the face and a halo outside the stone
  G = GLYPHS[kind]; W = 22
  im = lines(G['strokes'], W, G.get('ring'))
  cut = np.asarray(im.filter(ImageFilter.GaussianBlur(1.5)), np.float32) / 255 * mask
  core = np.asarray(im.filter(ImageFilter.MinFilter(11)).filter(ImageFilter.GaussianBlur(2.2)), np.float32) / 255 * mask
  # a pale stone (near-white face) would swallow the white-hot glyph: shade the groove's walls round the strokes and bloom less,
  # in proportion to how pale the stone is (nothing at all for stones no paler than ambush/echo)
  pale = float(np.clip((col.min() / 255 - 0.66) / 0.15, 0, 1))
  if pale > 0:
    rim = np.clip(np.asarray(im.filter(ImageFilter.MaxFilter(17)).filter(ImageFilter.GaussianBlur(2.5)), np.float32) / 255 - cut, 0, 1) * mask
    k = (0.6 * pale * rim)[..., None]; rgb = rgb * (1 - k) + deep * k * 0.6
  rgb = rgb * (1 - 0.7 * cut[..., None]) + hot * (cut * 0.7)[..., None]
  rgb = rgb * (1 - core[..., None]) + np.array([255, 255, 255], np.float32) * core[..., None]
  bl = blur(cut, 16) * 0.8 + blur(cut, 44) * 0.5
  rgb += col * (bl * mask)[..., None] * 0.6 * (1 - 0.5 * pale)
  halo = np.clip(blur(mask, 40) * 1.1 - mask, 0, 1) * 0.55 + np.clip(blur(cut, 70) * 1.4 - mask, 0, 1) * 0.4
  rgb_out = rgb * mask[..., None] + ((col + hot) / 2) * (halo * (1 - mask))[..., None]
  save(rgb_out, np.clip(mask + halo * (1 - mask), 0, 1), f'gem_{kind}.png')

def paint_socket(n, col, dark):
  cx, cy, R, r = 322, 330, 232, 118
  d = np.hypot(XX - cx, YY - cy)
  ring = np.clip((R - d) / 4, 0, 1) * np.clip((d - r) / 4, 0, 1)
  ang = np.arctan2(YY - cy, XX - cx)
  bevel = 0.5 + 0.5 * np.cos(ang + math.radians(135))                       # lit from the upper left
  mid = np.clip(1 - np.abs(d - (R + r) / 2) / ((R - r) / 2), 0, 1)          # a rounded profile across the ring
  tone = 0.45 + 0.75 * bevel * mid + 0.15 * (1 - mid) * (1 - bevel)
  rgb = (np.array(dark, np.float32) + (np.array(col, np.float32) - np.array(dark, np.float32)) * tone[..., None]) * ring[..., None]
  spec = np.clip(1 - np.hypot((XX - 200) / 60, (YY - 215) / 30), 0, 1) ** 2 * ring
  rgb += 255 * spec[..., None] * 0.5
  # the notches at the top: I or II, cut dark with a bright edge
  im = Image.new('L', (S, S), 0); dr = ImageDraw.Draw(im)
  xs = [322] if n == 1 else [300, 344]
  for x in xs: dr.line([(x, cy - R + 18), (x, cy - r - 18)], fill=255, width=18)
  cut = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255 * ring
  rgb = rgb * (1 - 0.75 * cut[..., None]) + np.array(col, np.float32) * (cut * 0.25)[..., None]
  hole = np.clip((r - 6 - d) / 6, 0, 1)                                      # a faint glow in the hollow, the colour of the metal
  glow = blur(hole, 30) * 0.5 * hole
  rgb += np.array(col, np.float32) * glow[..., None] * 0.6
  halo = np.clip(blur(ring, 36) * 1.1 - ring, 0, 1) * 0.3
  alpha = np.clip(ring + glow * 0.9 + halo * (1 - ring), 0, 1)
  rgb_out = rgb + np.array(col, np.float32) * (halo * (1 - ring))[..., None] * 0.8
  save(rgb_out, alpha, f'socket{n}.png')

want = sys.argv[1:] or list(COLS) + ['socket1', 'socket2']
for k in want:
  if k == 'socket1': paint_socket(1, (200, 204, 212), (34, 36, 42))
  elif k == 'socket2': paint_socket(2, (216, 176, 96), (46, 36, 18))
  else: paint_gem(k)
