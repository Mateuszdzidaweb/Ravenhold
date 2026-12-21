# Photo surfaces for the dungeons (more Poly Haven textures), from Poly Haven scans (CC0) at 2K:
#   cave floor  brown_mud_rocks_01  -> public/img/dungeon/cavefloor_{c,n}.webp
#   cave walls  rock_wall_08        -> public/img/dungeon/cavewall_{c,n}.webp
#   glacier     cliff_side (cliffs) -> public/img/dungeon/cliff_{c,n}.webp,  snow_02 (relief only) -> snow_n.webp
# crypts medieval_blocks_03 (1K; the Hollow Deep's cut stone and the burial chambers' flagstones) -> crypt_{c,n}.webp
# 1024 px. Each colour map gets the mean colour of the map it replaces (the wilds' track_c / rock_c), so the dungeon
# shaders'
# brightness factors still fit, and at most the old map's contrast (a little more on the walls).
#   python3 -I tools/dungeon_textures.py <folder of the scans> public [only these keys...]
import sys, os, glob, numpy as np
from PIL import Image
D, PUB, ONLY = sys.argv[1], sys.argv[2], set(sys.argv[3:])
OUT = f'{PUB}/img/dungeon'
os.makedirs(OUT, exist_ok=True)
load = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
save = lambda a, f, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{f}.webp', 'WEBP', quality=q, method=6)
def colour(scan, like, out, sat=1.0, con=1.0):
    c = load(glob.glob(f'{D}/{scan}_diff_*k.jpg')[0])
    ref = load(f'{PUB}/img/nature/{like}.webp')
    l = c.mean(-1, keepdims=True)
    c = l + (c - l) * sat
    c = c * (ref.mean((0, 1)) / np.maximum(c.mean((0, 1)), 1e-4))
    # no more contrast than the old map's (times con): the cave shaders brighten the scan a lot, and bright pebbles
    # sparkled
    m = c.mean((0, 1))
    c = m + (c - m) * min(1.0, ref.std() / max(c.std(), 1e-4) * con)
    save(c, out, 86)
def flatter(n, k):   # a normal map's relief times k (the cave floor's pebbles caught every torch and sparkled)
    v = n * 2 - 1
    v[..., :2] *= k
    v /= np.linalg.norm(v, axis=-1, keepdims=True)
    return (v + 1) / 2
for scan, like, key, sat, con, rel in [
    ('medieval_blocks_03', 'rock_c', 'crypt', 0.8, 1.2, 1),
    ('brown_mud_rocks_01', 'track_c', 'cavefloor', 0.9, 0.9, 0.45), ('rock_wall_08', 'rock_c', 'cavewall', 0.8, 1.2, 1),
    ('cliff_side', 'rock_c', 'cliff', 0.7, 1.2, 1)
]:
    if ONLY and key not in ONLY: continue
    colour(scan, like, key + '_c', sat, con)
    save(flatter(load(glob.glob(f'{D}/{scan}_nor_gl_*k.jpg')[0]), rel), key + '_n', 88)
    print(key, scan)
if not ONLY or 'snow' in ONLY:
    save(load(f'{D}/snow_02_nor_gl_2k.jpg'), 'snow_n', 88)
    print('snow', 'snow_02')
