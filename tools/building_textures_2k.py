# The building kit's photo scans at 2048 px for the High preset, and their AO/roughness maps for every preset (3 Dec 2026,
# the user: the buildings could look better). Same Poly Haven scans (CC0) and the same grade as tools/building_textures.py;
# the game swaps them into buildings.glb's materials at load (src/render/models.js), so the kit needn't be rebuilt:
#   public/img/buildings/<key>_c_2k.webp, <key>_n_2k.webp   (2048 px: colour, normal)
#   public/img/buildings/<key>_arm.webp                      (1024 px: R ambient occlusion, G roughness)
#   public/img/buildings/stone_c.webp, stone_n.webp          (1024 px, for the code-built stonework: walls, towers, plinths)
# Usage: python3 tools/building_textures_2k.py <folder of the 2K scans (diff, nor_gl, arm)> public
import sys, os, numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from building_textures import SPEC, toned
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/buildings'
os.makedirs(OUT, exist_ok=True)
for key, (scan, *_, rot) in SPEC.items():
    img, n = toned(D, key, 2048)
    img.save(f'{OUT}/{key}_c_2k.webp', 'WEBP', quality=84, method=6); n.save(f'{OUT}/{key}_n_2k.webp', 'WEBP', quality=88, method=6)
    if key == 'stone':   # the town walls, towers and other code-built stonework use the same scan on every preset (src/render/textures.js)
        img.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/stone_c.webp', 'WEBP', quality=86, method=6); n.resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/stone_n.webp', 'WEBP', quality=88, method=6)
    a = Image.open(f'{D}/{scan}_arm_2k.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)
    a = np.asarray(a).copy(); a[..., 2] = 0; a = Image.fromarray(a)
    if rot: a = a.transpose(Image.ROTATE_90)   # AO and roughness are plain numbers: turned like the colour, no vector fix
    a.save(f'{OUT}/{key}_arm.webp', 'WEBP', quality=88, method=6)
    ao = np.asarray(a).astype(np.float32)[..., 0] / 255
    print(key, scan, 'mean', round(float(np.asarray(img).mean() / 255), 3), 'AO mean', round(float(ao.mean()), 3))
