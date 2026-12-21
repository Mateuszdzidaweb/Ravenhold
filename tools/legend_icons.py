# A picture for each Legendary (shared/items.js LEGENDARIES), made from its base's best painted or rendered picture:
# its own colour grade, a glow in its colour round the outline, and small accents (embers, sparks, drips, frost, stars,
# holy rays). Writes public/models/items/icons/legend/<id>.png at 160 px; shared/item-icons.js legendIconUrl finds them.
# python3 tools/legend_icons.py [ids] (no ids: every one; existing pictures come out the same, so new ones can be added
# alone)
import os, math, random
from PIL import Image, ImageFilter, ImageDraw, ImageChops

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
M = os.path.join(ROOT, 'public', 'models')
OUT = os.path.join(M, 'items', 'icons', 'legend')
os.makedirs(OUT, exist_ok=True)
SIZE = 160

# id: (source picture, gradient [shadow, mid, highlight], how much of the grade (0-1), glow colour, accent[, glow
# strength])
LEG = {
    'emberheart':  (
        'items/icons/archer/bow_r3.png', [(40, 8, 4), (200, 70, 20), (255, 210, 120)], 0.4, (255, 110, 30), 'embers',
        0.6
    ),
    'sorrowmaker': (
        'items/icons/crossbow_v2.png', [(10, 14, 40), (70, 110, 220), (220, 235, 255)], 0.75, (110, 160, 255), 'bolts'
    ),
    'widow':       (
        'items/icons/archer/gloves_r3.png', [(16, 6, 22), (110, 40, 120), (170, 230, 90)], 0.75, (150, 220, 70), 'drips'
    ),
    'blacktide':   (
        'items/icons/archer/amulet_r3.png', [(4, 8, 20), (30, 70, 120), (200, 235, 255)], 0.75, (120, 200, 255), 'frost'
    ),
    'pilgrim':     (
        'items/icons/archer/boots_r3.png', [(20, 20, 22), (120, 118, 112), (235, 230, 215)], 0.8, (210, 205, 190),
        'motes'
    ),
    'nightfall':   (
        'armour/icons/body_t4.png', [(6, 4, 18), (60, 40, 110), (190, 170, 255)], 0.75, (130, 90, 255), 'stars'
    ),
    'wolfsbane':   (
        'armour/icons/helmet_t4.png', [(18, 12, 8), (120, 90, 60), (240, 220, 180)], 0.75, (230, 150, 60), 'motes'
    ),
    'oathbreaker': (
        'items/icons/sword2_v2.png', [(30, 4, 4), (150, 20, 20), (255, 170, 140)], 0.7, (230, 40, 30), 'embers'
    ),
    'hangman':     (
        'items/icons/hammer_v2.png', [(8, 6, 6), (70, 50, 48), (210, 170, 160)], 0.75, (110, 210, 170), 'drips_dark',
        1.4
    ),
    'saintsruin':  (
        'items/icons/shield_v2.png', [(40, 26, 6), (200, 150, 50), (255, 245, 200)], 0.7, (255, 210, 110), 'rays'
    ),
    # Frostfang Glacier's bosses' own, and the Legendary belt
    'prism':          (
        'items/icons/archer/amulet_r3.png', [(14, 6, 28), (120, 70, 200), (240, 220, 255)], 0.8, (190, 140, 255),
        'crystals'
    ),
    'wardenstride':   (
        'items/icons/archer/boots_r3.png', [(8, 14, 22), (70, 110, 140), (220, 240, 255)], 0.8, (140, 200, 240), 'frost'
    ),
    'heraldveil':     (
        'items/icons/archer/helmet_r3.png', [(14, 12, 20), (150, 140, 170), (250, 245, 255)], 0.85, (200, 185, 255),
        'motes'
    ),
    'glacierbreaker': (
        'items/icons/archer/bow_r3.png', [(4, 14, 28), (60, 130, 200), (225, 245, 255)], 0.8, (120, 210, 255), 'frost',
        1.2
    ),
    'remedy':         (
        'items/icons/archer/belt_r3.png', [(10, 18, 10), (60, 130, 70), (230, 255, 200)], 0.6, (140, 230, 120),
        'bubbles'
    ),
    # (the Legendary ring, The Ouroboros, is painted whole by tools/paint-ring-icons.py ouroboros)
}
import sys
ONLY = set(sys.argv[1:])

def grade(im, stops, k):
    r, g, b, a = im.split()
    L = Image.merge('RGB', (r, g, b)).convert('L')
    lut = []
    for c in range(3):
        ch = []
        for i in range(256):
            t = i / 255
            s0, s1, s2 = stops[0][c], stops[1][c], stops[2][c]
            ch.append(int(s0 + (s1 - s0) * t * 2) if t < 0.5 else int(s1 + (s2 - s1) * (t - 0.5) * 2))
        lut.append(ch)
    mapped = Image.merge('RGB', [L.point(lut[c]) for c in range(3)])
    out = Image.blend(Image.merge('RGB', (r, g, b)), mapped, k)
    return Image.merge('RGBA', (*out.split(), a))

def fit(im):
    w, h = im.size
    s = (SIZE * 0.84) / max(w, h)
    im = im.resize((max(1, int(w * s)), max(1, int(h * s))), Image.LANCZOS)
    c = Image.new('RGBA', (SIZE, SIZE))
    c.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    return c

def glow(alpha, col, radius, strength):
    a = alpha.filter(ImageFilter.GaussianBlur(radius)).point(lambda v: min(255, int(v * strength)))
    g = Image.new('RGBA', (SIZE, SIZE), col + (0,))
    g.putalpha(a)
    return g

def accents(kind, col, seed, alpha):
    rnd = random.Random(seed)
    layer = Image.new('RGBA', (SIZE * 2, SIZE * 2))
    d = ImageDraw.Draw(layer)
    box = alpha.getbbox() or (20, 20, 140, 140)
    x0, y0, x1, y1 = [v * 2 for v in box]
    soft = lambda x, y, r, c: d.ellipse((x - r, y - r, x + r, y + r), fill=c)
    if kind in ('embers', 'motes', 'stars'):
        n = {'embers': 22, 'motes': 16, 'stars': 26}[kind]
        for _ in range(n):
            x = rnd.uniform(x0 - 16, x1 + 16)
            y = rnd.uniform(y0 - 24, y1) if kind == 'embers' else rnd.uniform(y0 - 16, y1 + 16)
            r = rnd.uniform(1.5, 4.5) if kind != 'stars' else rnd.uniform(1, 2.6)
            c = col + (rnd.randint(150, 255),) if kind != 'stars' else (235, 225, 255, rnd.randint(140, 255))
            soft(x, y, r, c)
            if kind == 'stars' and r > 2:
                d.line((x - r * 2.5, y, x + r * 2.5, y), fill=c, width=1)
                d.line((x, y - r * 2.5, x, y + r * 2.5), fill=c, width=1)
    elif kind == 'bolts':
        for _ in range(3):
            x, y = rnd.uniform(x0, x1), y0 - 10
            pts = [(x, y)]
            for _ in range(6):
                x += rnd.uniform(-14, 14)
                y += rnd.uniform(10, 22)
                pts.append((x, y))
            d.line(pts, fill=col + (230,), width=3)
            d.line(pts, fill=(240, 245, 255, 255), width=1)
    elif kind in ('drips', 'drips_dark'):
        c = col if kind == 'drips' else (140, 20, 20)
        for _ in range(7):
            x, y = rnd.uniform(x0 + 10, x1 - 10), rnd.uniform(y0 + (y1 - y0) * 0.4, y1)
            r = rnd.uniform(3, 6)
            d.ellipse((x - r, y - r, x + r, y + r), fill=c + (230,))
            d.polygon([(x - r * 0.8, y - r * 0.3), (x + r * 0.8, y - r * 0.3), (x, y - r * 2.6)], fill=c + (230,))
    elif kind == 'frost':
        for _ in range(12):
            x, y, r = rnd.uniform(x0 - 10, x1 + 10), rnd.uniform(y0 - 10, y1 + 10), rnd.uniform(3, 7)
            d.polygon(
                [(x, y - r * 1.8), (x + r * 0.6, y), (x, y + r * 1.8), (x - r * 0.6, y)],
                fill=(220, 240, 255, rnd.randint(160, 240))
            )
    elif kind == 'crystals':   # violet shards round it (the Matron's crystals)
        for _ in range(9):
            x, y, r = rnd.uniform(x0 - 12, x1 + 12), rnd.uniform(y0 - 12, y1 + 12), rnd.uniform(4, 9)
            t = rnd.uniform(-0.6, 0.6)
            pts = [
                (x + math.sin(t) * r * 2.2, y - math.cos(t) * r * 2.2),
                (x + math.cos(t) * r * 0.7, y + math.sin(t) * r * 0.7),
                (x - math.sin(t) * r * 1.2, y + math.cos(t) * r * 1.2),
                (x - math.cos(t) * r * 0.7, y - math.sin(t) * r * 0.7)
            ]
            d.polygon(pts, fill=col + (rnd.randint(170, 240),))
            d.line(pts[:2], fill=(250, 240, 255, 220), width=1)
    elif kind == 'bubbles':   # rising bubbles: potions
        for _ in range(14):
            x, y, r = rnd.uniform(x0 - 8, x1 + 8), rnd.uniform(y0 - 24, y1), rnd.uniform(2.5, 6)
            d.ellipse((x - r, y - r, x + r, y + r), outline=col + (rnd.randint(170, 240),), width=2)
            d.ellipse((x - r * 0.45, y - r * 0.55, x - r * 0.1, y - r * 0.2), fill=(240, 255, 230, 200))
    elif kind == 'rays':
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for i in range(14):
            a = i / 14 * math.tau
            r0, r1 = 70, 160
            d.polygon(
                [
                    (cx + math.cos(a - 0.05) * r0, cy + math.sin(a - 0.05) * r0),
                    (cx + math.cos(a) * r1, cy + math.sin(a) * r1),
                    (cx + math.cos(a + 0.05) * r0, cy + math.sin(a + 0.05) * r0)
                ],
                fill=col + (90,)
            )
    return layer.resize((SIZE, SIZE), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))

for i, (lid, (src, stops, k, gcol, kind, *gs)) in enumerate(LEG.items()):
    if ONLY and lid not in ONLY: continue
    gs = gs[0] if gs else 1.0
    im = fit(Image.open(os.path.join(M, src)).convert('RGBA'))
    a = im.split()[3]
    g = grade(im, stops, k)
    # bright parts glow a little in the item's colour
    lum = g.convert('L').point(lambda v: max(0, v - 150) * 2)
    hot = Image.new('RGBA', (SIZE, SIZE), gcol + (0,))
    hot.putalpha(ImageChops.multiply(lum, a))
    out = Image.new('RGBA', (SIZE, SIZE))
    if kind == 'rays':
        out = Image.alpha_composite(out, accents(kind, gcol, i, a))
    out = Image.alpha_composite(out, glow(a, gcol, 10, 1.1 * gs))
    out = Image.alpha_composite(out, glow(a, gcol, 4, 1.4 * gs))
    out = Image.alpha_composite(out, g)
    out = Image.alpha_composite(out, hot)
    if kind != 'rays':
        out = Image.alpha_composite(out, accents(kind, gcol, i, a))
    out.save(os.path.join(OUT, lid + '.png'), optimize=True)
    print('LEGEND', lid)
