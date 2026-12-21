# The light and reflections from a photographed sky (more Poly Haven textures): Poly Haven's misty_pines
# HDRI (CC0, overcast pine forest) shrunk to 512 x 256 and scaled, channel by channel, so the light it sheds on the
# ground
# from above (cosine-weighted over the upper half) matches the sky main.js drew before: the same brightness and warmth
# from
# above, so scene.environmentIntensity (src/game/lighting.js) keeps its meaning and shadows stay as deep (levelled by
# its
# whole-sphere average instead, the overcast top lit the town flat and grey). Writes public/img/sky/env.hdr.
#   python3 tools/sky_env.py <misty_pines_1k.hdr> public
import sys, os, re, numpy as np
SRC, PUB = sys.argv[1], sys.argv[2]
def read_hdr(path):   # Radiance RGBE, new-style run-length rows
    b = open(path, 'rb').read()
    i = b.index(b'\n\n') + 2
    j = b.index(b'\n', i)
    h, w = map(int, re.match(rb'-Y (\d+) \+X (\d+)', b[i:j]).groups())
    p = j + 1
    out = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        assert b[p] == 2 and b[p + 1] == 2, 'only run-length rows'
        p += 4
        for c in range(4):
            x = 0
            while x < w:
                n = b[p]
                p += 1
                if n > 128:
                    n -= 128
                    out[y, x:x + n, c] = b[p]
                    p += 1
                else:
                    out[y, x:x + n, c] = np.frombuffer(b[p:p + n], np.uint8)
                    p += n
                x += n
    e = out[..., 3].astype(np.float32)
    f = np.where(e > 0, np.ldexp(1.0, (e - 136).astype(np.int32)), 0)
    return out[..., :3].astype(np.float32) * f[..., None]
def write_hdr(path, rgb):   # flat (not run-length) rows, which three.js's RGBELoader reads
    m = rgb.max(-1)
    e = np.where(m > 1e-32, np.ceil(np.log2(np.maximum(m, 1e-32))), -128).astype(np.int32)
    sc = np.where(m > 1e-32, np.ldexp(1.0, 8 - e), 0)
    px = np.dstack([np.clip(rgb * sc[..., None], 0, 255), np.where(m > 1e-32, e + 128, 0)]).astype(np.uint8)
    h, w = rgb.shape[:2]
    with open(path, 'wb') as f:
        f.write(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode() + px.tobytes())
rgb = read_hdr(SRC)
h, w = rgb.shape[:2]
rgb = rgb.reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3))   # 1024 x 512 -> 512 x 256
# each row's height (sin of elevation)
H, W = rgb.shape[:2]
el = np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi
y = np.sin(el)[:, None]
def drawn(y):   # main.js's drawn sky, by height: smoothstep blends of ground, horizon and zenith colours, times 1.2
    ss = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
    c = np.array([0.55, 0.5, 0.42]) + (np.array([1.0, 0.86, 0.66]) - [0.55, 0.5, 0.42]) * ss(-0.2, 0.05, y)[..., None]
    return (c + (np.array([0.45, 0.62, 0.9]) - c) * ss(0.05, 0.6, y)[..., None]) * 1.2
wt = np.clip(y, 0, None) * np.cos(el)[:, None]   # cosine towards straight up, times each row's share of the sphere
up = lambda img: (img * wt[..., None]).sum((0, 1)) / wt.sum() / W
want, have = up(np.broadcast_to(drawn(y[:, 0])[:, None, :], rgb.shape)), up(rgb)
rgb *= want / have
mean = have
os.makedirs(f'{PUB}/img/sky', exist_ok=True)
write_hdr(f'{PUB}/img/sky/env.hdr', rgb)
print(
    'light from above was', have.round(3), '-> now', want.round(3), os.path.getsize(f'{PUB}/img/sky/env.hdr') // 1000,
    'KB'
)
