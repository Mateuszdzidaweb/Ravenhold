# The ground's photo scans at 2048 px for the High preset, and their AO/roughness maps for every preset (3 Dec 2026, the user:
# better textures, better graphics). Same Poly Haven scans (CC0) as tools/nature_textures.py and the cobbles, at their 2K size:
#   public/img/nature/{meadow,track}_c_2k.webp, _n_2k.webp  (2048 px: colour, normal)
#   public/img/ground/cobble_{c,n,h}_2k.webp                     (2048 px: colour, normal, height)
#   public/img/nature/{meadow,track}_arm.webp, public/img/ground/cobble_arm.webp   (1024 px: R ambient occlusion, G roughness)
# The colour is graded like the 1024 px files the game already uses: the nature SPEC for the wilds, and for the cobbles each
# channel's mean and spread matched to cobble_c.webp (its grade was done by hand, 18 Nov 2026).
# Usage: python3 tools/ground_textures_2k.py <folder of the 2K scans> <public folder>
import sys, numpy as np
from PIL import Image
D, PUB = sys.argv[1], sys.argv[2]
NAT, GND = f'{PUB}/img/nature', f'{PUB}/img/ground'
SPEC = {'meadow': ('sparse_grass', 1.25, 0.9, (0.78, 1.0, 0.72)), 'track': ('forest_ground_04', 1.0, 0.9, (1, 1, 1))}
S2, S1 = 2048, 1024
load = lambda f: np.asarray(Image.open(f).convert('RGB')).astype(np.float32) / 255
save = lambda a, f, size, q: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f, 'WEBP', quality=q, method=6)

def arm(scan, out):   # Poly Haven's ARM: R ambient occlusion, G roughness, B metal (unused here)
    a = load(f'{D}/{scan}_arm_2k.jpg'); a[..., 2] = 0; save(a, out, S1, 88)

for key, (scan, gain, sat, cast) in SPEC.items():
    c = load(f'{D}/{scan}_diff_2k.jpg'); lin = c ** 2.2; lum = (lin * [0.2126, 0.7152, 0.0722]).sum(-1, keepdims=True)
    lin = np.clip((lum + (lin - lum) * sat) * gain * np.array(cast), 0, 1)
    save(lin ** (1 / 2.2), f'{NAT}/{key}_c_2k.webp', S2, 84)
    save(load(f'{D}/{scan}_nor_gl_2k.jpg'), f'{NAT}/{key}_n_2k.webp', S2, 88)
    arm(scan, f'{NAT}/{key}_arm.webp'); print(key, scan)

# cobbles: match the graded 1024 file, channel by channel, in linear light
ref = load(f'{GND}/cobble_c.webp') ** 2.2
c = load(f'{D}/cobblestone_floor_08_diff_2k.jpg') ** 2.2
small = (np.asarray(Image.fromarray((c ** (1 / 2.2) * 255).astype(np.uint8)).resize((S1, S1), Image.LANCZOS)).astype(np.float32) / 255) ** 2.2
for ch in range(3):
    m0, s0, m1, s1 = small[..., ch].mean(), small[..., ch].std(), ref[..., ch].mean(), ref[..., ch].std()
    c[..., ch] = (c[..., ch] - m0) * (s1 / max(s0, 1e-4)) + m1
save(np.clip(c, 0, 1) ** (1 / 2.2), f'{GND}/cobble_c_2k.webp', S2, 84)
save(load(f'{D}/cobblestone_floor_08_nor_gl_2k.jpg'), f'{GND}/cobble_n_2k.webp', S2, 88)
save(load(f'{D}/cobblestone_floor_08_disp_2k.jpg'), f'{GND}/cobble_h_2k.webp', S2, 88)
arm('cobblestone_floor_08', f'{GND}/cobble_arm.webp'); print('cobble', 'cobblestone_floor_08')
