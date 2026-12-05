# Roof and wall variants for the town's buildings (5 Dec 2026, the user: roof textures and brick walls for some variation),
# Dark fantasy only. Every tiled roof wore the kit's one clay-tile scan (roof_09, tinted per building) and every plastered wall
# one plaster scan; these give some buildings a different surface (src/render/world.js picks them per building).
# Poly Haven scans (CC0), chosen with the user:
#   roof2   roof_07              darker clay tiles with moss
#   roof3   roof_3               lighter ochre clay tiles
#   thatch  thatch_roof_angled   dark weathered thatch
#   brick   medieval_red_brick   old uneven red brick (the infill between a timber house's beams, instead of plaster)
#   brick2  castle_brick_02_red  rough, broken red brick (a stone building's walls, instead of rubble)
#   planks  weathered_plank_siding  dark overlapping boards (a wooden cottage, instead of plaster; added 5 Dec 2026, the user: a wooden building)
# Unlike the kit's roof and plaster (graded neutral and tinted per building), these keep their own colour: graded to the
# brightness and saturation they're shown at. 1024 px on every preset (memory: 2048 px would be about four times as much):
#   public/img/buildings/<key>_c.webp, <key>_n.webp, <key>_arm.webp   (colour, normal, R ambient occlusion / G roughness)
# Usage: python3 tools/building_variants.py <folder of the 2K scans (diff, nor_gl, arm)> public [key ...]
import sys, os, numpy as np
from PIL import Image
# key: (scan, target sRGB mean brightness, saturation kept, colour cast)
VAR = {'roof2': ('roof_07', 0.22, 0.9, (1.0, 0.95, 0.88)),
       'roof3': ('roof_3', 0.26, 0.85, (1.04, 0.95, 0.84)),
       'thatch': ('thatch_roof_angled', 0.24, 1.0, (1.12, 0.98, 0.78)),
       'brick': ('medieval_red_brick', 0.28, 0.75, (1.0, 0.93, 0.88)),
       'brick2': ('castle_brick_02_red', 0.3, 0.7, (1.0, 0.94, 0.9)),
       'planks': ('weathered_plank_siding', 0.26, 0.8, (1.0, 0.95, 0.9))}
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/buildings'
os.makedirs(OUT, exist_ok=True)
for key, (scan, target, sat, cast) in VAR.items():
    if len(sys.argv) > 3 and key not in sys.argv[3:]: continue   # (optional: only these keys)
    lin = (np.asarray(Image.open(f'{D}/{scan}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255) ** 2.2
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = (lum + (lin - lum) * sat) * np.array(cast, np.float32)
    for _ in range(4):   # scale until the sRGB mean brightness hits the target
        m = ((lin ** (1 / 2.2)) * [0.2126, 0.7152, 0.0722]).sum(-1).mean(); lin = np.clip(lin * (target / m) ** 2.2, 0, 1)
    img = Image.fromarray((np.clip(lin ** (1 / 2.2), 0, 1) * 255 + 0.5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)
    img.save(f'{OUT}/{key}_c.webp', 'WEBP', quality=86, method=6)
    Image.open(f'{D}/{scan}_nor_gl_2k.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS).save(f'{OUT}/{key}_n.webp', 'WEBP', quality=88, method=6)
    a = np.asarray(Image.open(f'{D}/{scan}_arm_2k.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)).copy(); a[..., 2] = 0
    Image.fromarray(a).save(f'{OUT}/{key}_arm.webp', 'WEBP', quality=88, method=6)
    print(key, scan, 'mean', round(float(np.asarray(img).mean() / 255), 3), 'AO mean', round(float(a[..., 0].mean() / 255), 3))
