# Wood in Dark fantasy (4 Dec 2026, the user: Poly Haven textures, wood everywhere): Poly Haven's "Weathered Planks" (CC0, 2 m
# square), its 1K colour, normal and AO/roughness maps written as WEBP for the code-built wood (fences, the pier, stalls, racks,
# timber framing; M.wood / woodDark / timber in src/render/world.js, T.wood in src/render/textures.js):
#   public/img/wood/planks_c.webp (brightened x1.5 so the materials' brown tints, set for the drawn wood, give the same brightness),
#   planks_n.webp, planks_arm.webp (R ambient occlusion, G roughness, B 0: not metal). The planks run up the image; the game turns them.
# Usage: python3 -I tools/wood_textures.py <folder with w_diff.jpg, w_nor_gl.jpg, w_arm.jpg> public
import sys, os, numpy as np
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/wood'
os.makedirs(OUT, exist_ok=True)
c = np.asarray(Image.open(f'{D}/w_diff.jpg').convert('RGB')).astype(np.float32) * 1.5
Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(f'{OUT}/planks_c.webp', 'WEBP', quality=86, method=6)
Image.open(f'{D}/w_nor_gl.jpg').convert('RGB').save(f'{OUT}/planks_n.webp', 'WEBP', quality=88, method=6)
a = np.asarray(Image.open(f'{D}/w_arm.jpg').convert('RGB')).copy(); a[..., 2] = 0
Image.fromarray(a).save(f'{OUT}/planks_arm.webp', 'WEBP', quality=88, method=6)
