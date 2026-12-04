# The harbour shore in Dark fantasy (4 Dec 2026, the user: Poly Haven textures, harbour shore): Poly Haven's "Coast Sand Rocks 02"
# (CC0, a 15 m square of coastal mud, stones and grass), its 1K colour and normal maps written as WEBP for the shore strip north and
# south of the quay wall (T.coastP in src/render/textures.js, the shore in src/render/world.js). Its brightness is already the
# meadow scan's, so the colour is kept as it is.
# Usage: python3 -I tools/coast_textures.py <folder with coast_Diffuse.jpg, coast_nor_gl.jpg> public
import sys
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/nature'
Image.open(f'{D}/coast_Diffuse.jpg').convert('RGB').save(f'{OUT}/coast_c.webp', 'WEBP', quality=86, method=6)
Image.open(f'{D}/coast_nor_gl.jpg').convert('RGB').save(f'{OUT}/coast_n.webp', 'WEBP', quality=88, method=6)
