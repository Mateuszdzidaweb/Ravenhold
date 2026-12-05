# Frostfang Glacier's snow and ice in Dark fantasy (4 Dec 2026, the user: glacier snow and ice), from CC0 scans at 1K:
#   open snow      Poly Haven "Snow 02" (2 m; its relief is already snow_n.webp)  -> public/img/dungeon/snowc.webp: its colour,
#                  the dark twigs and dirt in it lifted most of the way to the snow round them (they'd repeat every tile)
#   trodden trails Poly Haven "Snow 01" (2 m; boot prints along v)               -> trail_c.webp (colour times its ambient
#                  occlusion, so the prints sit in their shade), trail_n.webp (its relief, at 512 px: still finer than the screen shows it)
#   the ice        ambientCG "Ice 003" (frozen lake ice: dark glassy plates, fine cracks) -> ice_c.webp (its green turned blue),
#                  ice_n.webp (when its folder is given)
# Prints each colour map's mean linear luminance: the glacier's shader divides by it, so the scans add detail, not a change of light.
#   python3 -I tools/glacier_textures.py <folder with snow_02_diff_1k.jpg, snow_01_*_1k.jpg> public [<folder of the ice scan>]
import sys, os, glob, numpy as np
from PIL import Image
D, PUB = sys.argv[1], sys.argv[2]; ICE = sys.argv[3] if len(sys.argv) > 3 else None; OUT = f'{PUB}/img/dungeon'; os.makedirs(OUT, exist_ok=True)
load = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
def save(a, f, q, n=1024): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((n, n), Image.LANCZOS).save(f'{OUT}/{f}.webp', 'WEBP', quality=q, method=6)
def lin_mean(c): l = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); return float((l * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(-1).mean())
s = load(f'{D}/snow_02_diff_1k.jpg'); m = np.median(s, (0, 1)); dark = np.clip((m - s).mean(-1, keepdims=True) / 0.25, 0, 1)
s = s + (m - s) * dark * 0.75   # the twigs and dirt lifted towards the snow
save(s, 'snowc', 86); print('snow', round(lin_mean(s), 4))
t = load(f'{D}/snow_01_diff_1k.jpg') * (0.55 + 0.45 * load(f'{D}/snow_01_arm_1k.jpg')[..., :1])
save(t, 'trail_c', 86); save(load(f'{D}/snow_01_nor_gl_1k.jpg'), 'trail_n', 88, 512); print('trail', round(lin_mean(t), 4))
if ICE:
    c = load(glob.glob(f'{ICE}/*_Color.jpg')[0]); l = (c * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True)
    c = np.clip(l * np.array([0.8, 0.97, 1.14], np.float32) * 0.65 + c * 0.35, 0, 1)   # its green turned to the glacier's blue
    save(c, 'ice_c', 86); save(load(glob.glob(f'{ICE}/*_NormalGL.jpg')[0]), 'ice_n', 88); print('ice', round(lin_mean(c), 4))
