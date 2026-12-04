# Leaf litter under the wild trees in Dark fantasy (4 Dec 2026, the user: Poly Haven textures, leaf litter): Poly Haven's
# "Forest Leaves 02" (CC0, a 3 m square of fallen leaves, twigs and moss), its 1K colour and normal maps written as WEBP for the
# ground shader (T.litterP in src/render/textures.js, the litter mask in src/render/world.js):
#   public/img/nature/litter_c.webp: brought down to the meadow scan's brightness (the scan is near twice as bright) and a little
#     less saturated, so it sits in the same light as the grass round it;
#   public/img/nature/litter_n.webp: the normal as it is.
# Usage: python3 -I tools/litter_textures.py <folder with leaves_diff.jpg, leaves_nor_gl.jpg> public
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/nature'
W = np.array([0.3, 0.59, 0.11], np.float32)
c = np.asarray(Image.open(f'{D}/leaves_diff.jpg').convert('RGB')).astype(np.float32) / 255
m = np.asarray(Image.open(f'{OUT}/meadow_c.webp').convert('RGB')).astype(np.float32) / 255
l = (c * W).sum(-1, keepdims=True); c = l + (c - l) * 0.85   # a little less saturated
c *= (m * W).sum(-1).mean() * 1.05 / (c * W).sum(-1).mean()   # the meadow's mean brightness (a shade over: dry leaves are paler than grass)
Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/litter_c.webp', 'WEBP', quality=86, method=6)
Image.open(f'{D}/leaves_nor_gl.jpg').convert('RGB').save(f'{OUT}/litter_n.webp', 'WEBP', quality=88, method=6)
