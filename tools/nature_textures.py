# Prepares Poly Haven scans (CC0) for the wilds in Dark fantasy: 1024 px webp in
# public/img/nature/. Usage: python3 tools/nature_textures.py <folder of 2K scans> public/img/nature
import sys, numpy as np
from PIL import Image
D, OUT = sys.argv[1], sys.argv[2]
# key: (scan, brightness scale (linear), saturation kept, colour cast (linear))
SPEC = {
    'meadow': ('sparse_grass', 1.25, 0.9, (0.78, 1.0, 0.72)), 'track': ('forest_ground_04', 1.0, 0.9, (1, 1, 1)),
    'bark': ('bark_brown_02', 1.0, 0.85, (1, 1, 1)), 'rock': ('mossy_rock', 1.0, 0.85, (1, 1, 1))
}
for key, (scan, gain, sat, cast) in SPEC.items():
    c = np.asarray(Image.open(f'{D}/{scan}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255
    lin = c ** 2.2
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = np.clip((lum + (lin - lum) * sat) * gain * np.array(cast), 0, 1)
    out = lin ** (1 / 2.2)
    Image.fromarray((out * 255 + 0.5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(
        f'{OUT}/{key}_c.webp', 'WEBP', quality=86, method=6
    )
    Image.open(f'{D}/{scan}_nor_gl_2k.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(
        f'{OUT}/{key}_n.webp', 'WEBP', quality=90, method=6
    )
    print(key, scan, 'mean', np.round(out.reshape(-1, 3).mean(0), 3))
