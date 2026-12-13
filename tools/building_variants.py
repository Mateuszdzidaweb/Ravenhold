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
#   (9 Dec 2026, the user: Poly Haven textures for the farm and its buildings; the places outside the town)
#   daub    patterned_clay_plaster  clay daub between the farmhouse's beams
#   reed    reed_roof_03         reed thatch (the farmhouse, barn and woodcutter's hut; a 2.5 m scan, the old thatch a 0.5 m one that tiled)
#   barnwood raw_plank_wall      rough vertical boards (the barn's walls)
#   fieldst rustic_stone_wall    rough fieldstone (the farm buildings' footings)
#   logs    wood_trunk_wall      stacked round logs (the woodcutter's hut)
#   weath   weathered_planks     grey weathered planks (the farm buildings' timbers and doors, and the fences, trough and sawhorse)
#   furrow  farm_furrows         ploughed furrows (the fields' soil; was ambientCG Ground103)
#   mud     brown_mud_02         the wet mud round the lake, the pond and the bog (9 Dec 2026)
#   leaves  forest_leaves_02     leaf litter under the trees (ground patches, 9 Dec 2026)
#   rocky   aerial_grass_rock    stony ground in the hills
#   burnt   burned_ground_01     the burned hamlet's ground
#   These seven: colour at 1024 px, the normal and AO/roughness maps at 512 (half the memory; their detail is fine at that size)
#   (9 Dec 2026, the user: improve some textures with Poly Haven)
#   crag    rock_face_03         dark layered rock (the mountains' cliffs past the map's edges; src/render/ridges.js)
#   scree   rocks_ground_05      broken stone (the mountains' ledges and lower slopes)
#   clayp   clay_plaster         rough clay plaster (the inside walls of the tavern, the farmhouse and your house; tinted per room)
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
       'sack': ('hessian_380', 0.46, 0.8, (1.0, 0.97, 0.92)),
       'daub': ('patterned_clay_plaster', 0.42, 0.6, (1.0, 0.96, 0.9)),
       'reed': ('reed_roof_03', 0.24, 0.9, (1.08, 0.98, 0.82)),
       'barnwood': ('raw_plank_wall', 0.33, 0.75, (1.0, 0.95, 0.9)),
       'fieldst': ('rustic_stone_wall', 0.34, 0.6, (1.0, 0.97, 0.93)),
       'logs': ('wood_trunk_wall', 0.32, 0.8, (1.0, 0.95, 0.9)),
       'weath': ('weathered_planks', 0.3, 0.6, (1.0, 0.97, 0.92)),
       'furrow': ('farm_furrows', 0.24, 0.85, (1.0, 0.95, 0.88)),
       'mud': ('brown_mud_02', 0.2, 0.8, (1.0, 0.96, 0.9)),
       'leaves': ('forest_leaves_02', 0.22, 0.75, (1.0, 0.95, 0.88)),
       'rocky': ('aerial_grass_rock', 0.27, 0.7, (1.0, 0.98, 0.92)),
       'burnt': ('burned_ground_01', 0.14, 0.7, (1.0, 0.97, 0.94)),
       'crag': ('rock_face_03', 0.36, 0.5, (1.0, 0.97, 0.92)),
       'scree': ('rocks_ground_05', 0.32, 0.55, (1.0, 0.97, 0.92)),
       'clayp': ('clay_plaster', 0.62, 0.25, (1.0, 0.99, 0.97))}
# reed_roof_03 is the foot of a roof, with the ridge's stakes along its top: only the plain thatch below them is used (from 28 %
# down), its top and bottom crossfaded so it tiles up the roof again (across it the scan tiles as it is)
CROP = {'reed': 0.28}
def opened(key, path):
    im = Image.open(path).convert('RGB')
    if key not in CROP: return im
    w, h = im.size; a = np.asarray(im.crop((0, int(h * CROP[key]), w, h))).astype(np.float32); n = a.shape[0]; b = int(n * 0.16)
    t = np.linspace(0, 1, b, dtype=np.float32)[:, None, None]
    a[n - b:] = a[n - b:] * (1 - t) + a[:b] * t   # the bottom fades into the top, then the top rows go: the seam is the fade
    return Image.fromarray(np.clip(a[b:], 0, 255).astype(np.uint8))
HALF = {'daub', 'reed', 'barnwood', 'fieldst', 'logs', 'weath', 'furrow', 'mud', 'leaves', 'rocky', 'burnt', 'scree', 'clayp'}   # (normal and AO/roughness at 512 px)
D, OUT = sys.argv[1], f'{sys.argv[2]}/img/buildings'
os.makedirs(OUT, exist_ok=True)
for key, (scan, target, sat, cast) in VAR.items():
    if len(sys.argv) > 3 and key not in sys.argv[3:]: continue   # (optional: only these keys)
    SZ = 512 if key in ('cloth', 'sack') else 1024   # (the cloth and sack: 40 and 27 cm tiles, seen from the camera's height: 512 px is plenty, a quarter of the memory)
    lin = (np.asarray(opened(key, f'{D}/{scan}_diff_2k.jpg')).astype(np.float32) / 255) ** 2.2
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
    SN = SZ // 2 if key in HALF else SZ
    opened(key, f'{D}/{scan}_nor_gl_2k.jpg').resize((SN, SN), Image.LANCZOS).save(f'{OUT}/{key}_n.webp', 'WEBP', quality=88, method=6)
    a = np.asarray(opened(key, f'{D}/{scan}_arm_2k.jpg').resize((SN, SN), Image.LANCZOS)).copy(); a[..., 2] = 0
    Image.fromarray(a).save(f'{OUT}/{key}_arm.webp', 'WEBP', quality=88, method=6)
    print(key, scan, 'mean', round(float(np.asarray(img).mean() / 255), 3), 'AO mean', round(float(a[..., 0].mean() / 255), 3))
