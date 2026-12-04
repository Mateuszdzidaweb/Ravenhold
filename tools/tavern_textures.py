# The tavern's floor in Dark fantasy (4 Dec 2026, the user: tavern interiors): Poly Haven's "Old Wooden Floor 02" (CC0), its 1K
# colour, normal and AO/roughness maps written as WEBP for the game (src/render/world.js buildTavern):
#   public/img/tavern/floor_c.webp, floor_n.webp, floor_arm.webp (R ambient occlusion, G roughness, B 0: not metal)
# Usage: python3 tools/tavern_textures.py <folder with f_diff.jpg, f_nor_gl.jpg, f_arm.jpg> public
import sys, os, numpy as np
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/tavern'
os.makedirs(OUT, exist_ok=True)
Image.open(f'{D}/f_diff.jpg').convert('RGB').save(f'{OUT}/floor_c.webp', 'WEBP', quality=86, method=6)
Image.open(f'{D}/f_nor_gl.jpg').convert('RGB').save(f'{OUT}/floor_n.webp', 'WEBP', quality=88, method=6)
a = np.asarray(Image.open(f'{D}/f_arm.jpg').convert('RGB')).copy(); a[..., 2] = 0
Image.fromarray(a).save(f'{OUT}/floor_arm.webp', 'WEBP', quality=88, method=6)
