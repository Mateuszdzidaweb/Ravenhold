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
# and (5 Dec 2026, the user: more with the textures, all of them step by step):
#   ashlar  medieval_blocks_03   grey dressed stone blocks (the town hall, instead of rubble)
#   paint   green_rough_planks   faded, peeling green paint (some houses' shutters and doors)
#   cracked damaged_plaster      plaster fallen away to the brick in patches (houseA)
#   slate2  roof_slates_03       a cooler, finer slate (the tower, so it doesn't match the hall)
#   fort    Bricks076A           big rough-faced grey blocks (the town walls, towers and gate; src/render/world.js). From ambientCG
#           (CC0), not Poly Haven (6 Dec 2026, the user: better castle walls; was old_stone_wall): its maps renamed to the scan
#           names below first (Color -> _diff_2k, NormalGL -> _nor_gl_2k, AO and Roughness -> R and G of _arm_2k)
#   flags   monastery_stone_floor  big irregular flagstones (the market square; the ground shader). The ground shader has room
#           for one more texture only (16 units, 14 used and the sun's shadow), so this one is flags_ch.webp: colour in RGB and in A
#           a height from the scan's ambient occlusion (the joints low), from which the shader works out the relief
#   quay    weathered_brown_planks  grey-brown boards with wide gaps (a boardwalk along the quay's edge; src/render/world.js)
#   mossy   worn_mossy_plasterwall  pale grimy plaster stained with moss (a few houses)
#   pave    stone_pathway_02     dark square setts (narrow pavements round the buildings and paths to their doors; src/render/world.js)
#   cloth   Fabric066            rough uneven linen (the market stalls' canvas and the banners; src/render/world.js). From ambientCG (CC0),
#           a 40 cm scan at 1K (6 Dec 2026, the user: the stall cloth and banners), renamed like fort above, laid at 85 cm. Near white and grey:
#           the stalls' and banners' colours come from their materials
#   sack    hessian_380          tight jute sacking (the sacks in the street clutter; src/render/world.js. 6 Dec 2026, the user: the sacks)
# Unlike the kit's roof and plaster (graded neutral and tinted per building), these keep their own colour: graded to the
# brightness and saturation they're shown at. 1024 px on every preset (the cloth and sack 512) (memory: 2048 px would be about four times as much):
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
       'planks': ('weathered_plank_siding', 0.26, 0.8, (1.0, 0.95, 0.9)),
       'ashlar': ('medieval_blocks_03', 0.4, 0.55, (1.0, 0.97, 0.93)),
       'paint': ('green_rough_planks', 0.3, 0.7, (0.98, 1.0, 0.96)),
       'cracked': ('damaged_plaster', 0.58, 0.55, (1.0, 0.97, 0.92)),
       'slate2': ('roof_slates_03', 0.3, 0.5, (0.95, 0.98, 1.04)),
       'fort': ('Bricks076A', 0.4, 0.6, (1.0, 0.97, 0.93)),
       'flags': ('monastery_stone_floor', 0.34, 0.7, (1.0, 0.97, 0.93)),
       'quay': ('weathered_brown_planks', 0.27, 0.75, (1.0, 0.96, 0.9)),
       'mossy': ('worn_mossy_plasterwall', 0.52, 0.8, (1.0, 0.98, 0.93)),
       'pave': ('stone_pathway_02', 0.3, 0.75, (1.0, 0.97, 0.93)),
       'cloth': ('Fabric066', 0.86, 0.0, (1.0, 1.0, 1.0)),
       'sack': ('hessian_380', 0.46, 0.8, (1.0, 0.97, 0.92))}
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/buildings'
os.makedirs(OUT, exist_ok=True)
for key, (scan, target, sat, cast) in VAR.items():
    if len(sys.argv) > 3 and key not in sys.argv[3:]: continue   # (optional: only these keys)
    SZ = 512 if key in ('cloth', 'sack') else 1024   # (the cloth and sack: 40 and 27 cm tiles, seen from the camera's height: 512 px is plenty, a quarter of the memory)
    lin = (np.asarray(Image.open(f'{D}/{scan}_diff_2k.jpg').convert('RGB')).astype(np.float32) / 255) ** 2.2
    lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = (lum + (lin - lum) * sat) * np.array(cast, np.float32)
    for _ in range(4):   # scale until the sRGB mean brightness hits the target
        m = ((lin ** (1 / 2.2)) * [0.2126, 0.7152, 0.0722]).sum(-1).mean(); lin = np.clip(lin * (target / m) ** 2.2, 0, 1)
    img = Image.fromarray((np.clip(lin ** (1 / 2.2), 0, 1) * 255 + 0.5).astype(np.uint8)).resize((SZ, SZ), Image.LANCZOS)
    if key == 'flags':
        ao = Image.open(f'{D}/{scan}_arm_2k.jpg').convert('RGB').resize((SZ, SZ), Image.LANCZOS).split()[0]
        Image.merge('RGBA', (*img.split(), ao)).save(f'{OUT}/flags_ch.webp', 'WEBP', quality=88, method=6, exact=True)
        print(key, scan, 'mean', round(float(np.asarray(img).mean() / 255), 3)); continue
    img.save(f'{OUT}/{key}_c.webp', 'WEBP', quality=86, method=6)
    Image.open(f'{D}/{scan}_nor_gl_2k.jpg').convert('RGB').resize((SZ, SZ), Image.LANCZOS).save(f'{OUT}/{key}_n.webp', 'WEBP', quality=88, method=6)
    a = np.asarray(Image.open(f'{D}/{scan}_arm_2k.jpg').convert('RGB').resize((SZ, SZ), Image.LANCZOS)).copy(); a[..., 2] = 0
    Image.fromarray(a).save(f'{OUT}/{key}_arm.webp', 'WEBP', quality=88, method=6)
    print(key, scan, 'mean', round(float(np.asarray(img).mean() / 255), 3), 'AO mean', round(float(a[..., 0].mean() / 255), 3))
