# Rusty iron in Dark fantasy (4 Dec 2026, the user: Poly Haven textures, rusty iron): Poly Haven's "Rusty Metal 02" (CC0, a 1 m
# square) is white-painted sheet metal spotted with rust. Its rust is kept and its paint becomes dark iron, for the code-built iron
# (M.iron in src/render/world.js: bollards, lamp posts, lanterns, braziers, barrel hoops, signs; T.iron in src/render/textures.js):
#   public/img/iron/iron_c.webp: the rust (picked out by its orange: red well over blue) a warm orange, the rest a dark grey that
#     keeps the paint's own light and shade; the material's grey tint (0x8a847c) brings the iron to the old drawn iron's darkness;
#   iron_n.webp: the scan's normal; iron_arm.webp: R its ambient occlusion, G roughness (iron 0.5, rust 0.92), B metalness (iron
#     0.8, rust 0.1): three.js reads roughness from G and metalness from B.
# Usage: python3 -I tools/iron_textures.py <folder with rust_Diffuse.jpg, rust_nor_gl.jpg, rust_arm.jpg> public
import sys, os, numpy as np
from PIL import Image
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/iron'
os.makedirs(OUT, exist_ok=True)
c = np.asarray(Image.open(f'{D}/rust_Diffuse.jpg').convert('RGB')).astype(np.float32) / 255
arm = np.asarray(Image.open(f'{D}/rust_arm.jpg').convert('RGB')).astype(np.float32) / 255
m = np.clip((c[..., 0] - c[..., 2] - 0.3) / 0.25, 0, 1)[..., None]   # rust: red well over blue (the paint is a warm grey, so the line is high: about a third of the surface rusted)
l = (c * np.array([0.3, 0.59, 0.11], np.float32)).sum(-1, keepdims=True); l = l / l.mean()   # the paint's light and shade, round 1
iron = np.clip(0.35 * (1 + (l - 1) * 1.5), 0, 1) * np.array([1, 1, 1], np.float32)   # dark grey (sRGB 0.35: with the tint, the old iron's darkness)
rust = np.clip(c * np.array([1.25, 1.0, 0.8], np.float32) * 0.95, 0, 1)   # the scan's own rust, a little warmer
out = iron * (1 - m * 0.9) + rust * m * 0.9
Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/iron_c.webp', 'WEBP', quality=86, method=6)
Image.open(f'{D}/rust_nor_gl.jpg').convert('RGB').save(f'{OUT}/iron_n.webp', 'WEBP', quality=88, method=6)
a = np.concatenate([arm[..., :1], 0.5 + m * 0.42, 0.8 - m * 0.7], -1)
Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(f'{OUT}/iron_arm.webp', 'WEBP', quality=88, method=6)
print('rust cover', round(float(m.mean()), 3))
