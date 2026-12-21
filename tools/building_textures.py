# Tones Poly Haven scans (CC0) for the Blender building kit (tools/blender_buildings.py): 1024 px, each
# surface
# brought to the brightness and saturation the game's per-building tints expect. Usage: python3
# tools/building_textures.py <folder of 2K scans> assets/tex/buildings
import sys, numpy as np
from PIL import Image
# key: (scan, target sRGB mean brightness, saturation kept, colour cast, rotate 90°)
SPEC = {'stone': ('castle_wall_slates', 0.44, 0.85, (1.0, 1.0, 1.0), False),
        'plaster': ('plastered_wall', 0.84, 0.25, (1.0, 0.98, 0.94), False),
        'timber': ('wood_planks_dirt', 0.25, 0.9, (1.0, 1.0, 1.0), True),     # grain along the beam
        'wood': ('medieval_wood', 0.31, 0.9, (1.0, 1.0, 1.0), False),
        'roof': ('roof_09', 0.62, 0.35, (1.0, 0.96, 0.92), False),            # tinted per building in the game
        'slate': ('roof_slates_02', 0.36, 0.5, (0.95, 0.98, 1.05), False)}
def tnoise(shape, cells_y, cells_x, seed):
    """Tileable value noise (smooth), cells_y by cells_x lattice."""
    h, w = shape
    g = np.random.default_rng(seed).random((cells_y, cells_x))
    def axis(n, cells):
        p = np.arange(n) * cells / n
        i0 = np.floor(p).astype(int)
        f = p - i0
        return i0, (i0 + 1) % cells, f * f * (3 - 2 * f)
    y0, y1, fy = axis(h, cells_y)
    x0, x1, fx = axis(w, cells_x)
    a, b, c, d = g[np.ix_(y0, x0)], g[np.ix_(y0, x1)], g[np.ix_(y1, x0)], g[np.ix_(y1, x1)]
    return (a * (1 - fx) + b * fx) * (1 - fy[:, None]) + (c * (1 - fx) + d * fx) * fy[:, None]
def weather(c):
    """Lime plaster that has seen weather: rain streaks running down, mottled grime, a few darker damp patches."""
    sh = c.shape[:2]
    streak = tnoise(sh, 2, 34, 7) * 0.75 + tnoise(sh, 4, 68, 8) * 0.25          # a few long vertical streaks
    streak = np.clip((streak - 0.6) * 2.8, 0, 1) * np.clip((tnoise(sh, 3, 5, 9) - 0.35) * 2.5, 0, 1)
    mott = tnoise(sh, 12, 12, 10) * 0.5 + tnoise(sh, 40, 40, 11) * 0.5
    damp = np.clip((tnoise(sh, 3, 3, 12) - 0.62) * 4, 0, 1)
    k = 1 - streak * 0.14 - (mott - 0.5) * 0.12 - damp * 0.14
    tint = np.stack([k, k * 0.985, k * 0.96], -1)                               # grime is slightly brown
    return c * tint

def rot_normal(n):   # rotate the picture 90 degrees, then the vectors with it
    a = np.asarray(n).astype(np.float32) / 127.5 - 1
    a = np.rot90(a, 1)
    x, y = a[..., 0].copy(), a[..., 1].copy()
    a[..., 0], a[..., 1] = -y, x
    return Image.fromarray(np.clip((a + 1) * 127.5 + 0.5, 0, 255).astype(np.uint8))

def toned(D, key, size):
    """(colour, normal) for one surface at size px, as the game uses them (also used by tools/building_textures_2k.py, 3 Dec 2026)."""
    scan, target, sat, cast, rot = SPEC[key]
    c = np.asarray(Image.open(f'{D}/{scan}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255
    n = Image.open(f'{D}/{scan}_nor_gl_2k.jpg').convert('RGB')
    lin = c ** 2.2
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = lum + (lin - lum) * sat
    lin *= np.array(cast)
    for _ in range(4):   # scale until the sRGB mean brightness hits the target
        m = ((lin ** (1 / 2.2)) * [0.2126, 0.7152, 0.0722]).sum(-1).mean()
        lin = np.clip(lin * (target / m) ** 2.2, 0, 1)
    out = lin ** (1 / 2.2)
    if key == 'plaster':
        out = weather(out)
    img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((size, size), Image.LANCZOS)
    n = n.resize((size, size), Image.LANCZOS)
    if rot:
        img, n = img.transpose(Image.ROTATE_90), rot_normal(n)
    return img, n

if __name__ == '__main__':
    D, OUT = sys.argv[1], sys.argv[2]
    for key in SPEC:
        img, n = toned(D, key, 1024)
        img.save(f'{OUT}/{key}_c.jpg', quality=90)
        n.save(f'{OUT}/{key}_n.jpg', quality=92)
        print(key, SPEC[key][0], 'mean', round(float(np.asarray(img).mean() / 255), 3))
