// Procedural texture painter — every surface is generated at load time on a canvas,
// so the prototype ships with zero binary assets. Swap for photo-scanned PBR sets later.
import * as THREE from 'three';
import { sharpable } from './sharp-textures.js';

// ---- seeded value noise + fbm
let seed = 1337;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const PERM = new Uint8Array(512);

{
  const p = [...Array(256).keys()];
  for (let index = 255; index > 0; index--) {
    const j = Math.floor(rand() * (index + 1));
    [p[index], p[j]] = [p[j], p[index]];
  }
  for (let index = 0; index < 512; index++) {
    PERM[index] = p[index & 255];
  }
}

const fade = t => t * t * (3 - 2 * t);

function vnoise(x, y, period = 256) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const h = (a, b) =>
    PERM[(PERM[((a % period) + period) % period & 255] + (((b % period) + period) % period & 255)) & 511] / 255;
  const u = fade(xf);
  const v = fade(yf);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}

// tileable fbm: freq must divide period
function fbm(x, y, freq, oct = 4, period = freq) {
  let a = 0;
  let amp = 0.5;
  let f = freq;
  let p = period;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    a += amp * vnoise(x * f, y * f, p);
    n += amp;
    amp *= 0.5;
    f *= 2;
    p *= 2;
  }
  return a / n;
}

const PI2 = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

const smooth = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

function canvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

function finish(c, { srgb = true, repeat = true } = {}) {
  const texture = new THREE.CanvasTexture(c);
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

// paint per-pixel: fn(u,v) -> [r,g,b, height]; also derives a tangent-space normal map from height
function paint(size, fn, nStrength = 3) {
  const col = canvas(size);
  const hgt = canvas(size);
  const nrm = canvas(size);
  const context = col.getContext('2d');
  const hc = hgt.getContext('2d');
  const nc = nrm.getContext('2d');
  const ci = context.createImageData(size, size);
  const hi = hc.createImageData(size, size);
  const ni = nc.createImageData(size, size);
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, h = 0.5] = fn(x / size, y / size, x, y);
      const i = (y * size + x) * 4;
      ci.data[i] = clamp(r) * 255;
      ci.data[i + 1] = clamp(g) * 255;
      ci.data[i + 2] = clamp(b) * 255;
      ci.data[i + 3] = 255;
      hi.data[i] = hi.data[i + 1] = hi.data[i + 2] = clamp(h) * 255;
      hi.data[i + 3] = 255;
      H[y * size + x] = clamp(h);
    }
  }
  const k = (nStrength * size) / 512;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const yu = (y - 1 + size) % size;
      const yd = (y + 1) % size;
      const dx = (H[y * size + xr] - H[y * size + xl]) * k;
      const dy = (H[yd * size + x] - H[yu * size + x]) * k;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      // canvas y runs down while texture v runs up -> flip the y slope
      ni.data[i] = (-dx * inv * 0.5 + 0.5) * 255;
      ni.data[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      ni.data[i + 2] = (inv * 0.5 + 0.5) * 255;
      ni.data[i + 3] = 255;
    }
  }
  context.putImageData(ci, 0, 0);
  hc.putImageData(hi, 0, 0);
  nc.putImageData(ni, 0, 0);
  return { map: finish(col), bump: finish(hgt, { srgb: false }), normal: finish(nrm, { srgb: false }), canvas: col };
}

// tileable jittered-grid voronoi: returns [F1, F2, cellId]
function voronoi(u, v, n, jitter = 0.8, sx = 1) {
  const x = u * n * sx;
  const y = v * n;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let f1 = 9;
  let f2 = 9;
  let id = 0;
  const nx = Math.round(n * sx);
  for (let j = -1; j <= 1; j++) {
    for (let index = -1; index <= 1; index++) {
      const cx = xi + index;
      const cy = yi + j;
      const wx = ((cx % nx) + nx) % nx;
      const wy = ((cy % n) + n) % n;
      const hsh = PERM[(PERM[wx & 255] + wy) & 511];
      const hsh2 = PERM[(hsh + 71) & 511];
      const px = cx + 0.5 + (hsh / 255 - 0.5) * jitter;
      const py = cy + 0.5 + (hsh2 / 255 - 0.5) * jitter;
      const distance = Math.hypot((x - px) / 1, y - py);
      if (distance < f1) {
        f2 = f1;
        f1 = distance;
        id = hsh * 7 + hsh2;
      } else if (distance < f2) f2 = distance;
    }
  }
  return [f1, f2, id];
}

export function makeTextures(opts = {}) {
  const T = {};
  const G = !!opts.grim;

  // Dark fantasy's wilds (Poly Haven scans CC0; tools/nature_textures.py): the meadow floor
  // (sparse_grass), dirt tracks (forest_ground_04), oak and pine bark (bark_brown_02) and boulders (mossy_rock) the
  // High graphics preset: the ground's scans at 2048 px instead of 1024 (tools/ground_textures_2k.py; about 60 MB more
  // on the graphics card, read once at load: a change of preset shows them after a reload). Every preset gets the
  // scans' ambient occlusion and roughness (R and G of *_arm.webp, 1024 px), so stones and clods sit in their shadows
  // and the light catches them. They always load at 1024 px and the 2048 px files are swapped in while
  // the graphics allow it (src/render/sharp-textures.js: High, or Auto at its top level), and out again when they don't
  if (opts.photoNature) {
    const tl = new THREE.TextureLoader();
    const photo = (url, srgb) => {
      const texture = tl.load(url);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    };
    // (the ground's; bark and boulders stay at 1024: small on screen)
    for (const k of ['meadow', 'track', 'bark', 'rock']) {
      const g = k === 'meadow' || k === 'track';
      T[k + 'P'] = {
        map: photo(`/img/nature/${k}_c.webp`, true),
        normal: photo(`/img/nature/${k}_n.webp`),
        arm: g ? photo(`/img/nature/${k}_arm.webp`) : null,
      };
      if (g) {
        sharpable(T[k + 'P'].map, `/img/nature/${k}_c_2k.webp`);
        sharpable(T[k + 'P'].normal, `/img/nature/${k}_n_2k.webp`);
      }
    }
    // the harbour shore past the quay wall (coast_sand_rocks_02, tools/coast_textures.py)
    T.coastP = { map: photo('/img/nature/coast_c.webp', true), normal: photo('/img/nature/coast_n.webp') };
    T.litterP = { map: photo('/img/nature/litter_c.webp', true), normal: photo('/img/nature/litter_n.webp') };
    // birch bark made from bark_bluegum (tools/birch_textures.py) // leaf litter under the wild trees
    // (forest_leaves_02, tools/litter_textures.py)
    T.birchP = { map: photo('/img/nature/birch_c.webp', true), normal: photo('/img/nature/birch_n.webp') };
    // photographed tufts (tools/grass_atlas.py)
    T.grassTufts = photo('/img/nature/grass_tufts.webp', true);
    T.grassTufts.wrapS = T.grassTufts.wrapT = THREE.ClampToEdgeWrapping;
    // the town walls, towers and other code-built stonework: the building kit's wall scan (castle_wall_slates,
    // tools/building_textures_2k.py)
    T.stoneP = {
      map: photo('/img/buildings/stone_c.webp', true),
      normal: photo('/img/buildings/stone_n.webp'),
      arm: photo('/img/buildings/stone_arm.webp'),
    };
    sharpable(T.stoneP.map, '/img/buildings/stone_c_2k.webp');
    sharpable(T.stoneP.normal, '/img/buildings/stone_n_2k.webp');
    // the town walls, towers and gate in larger fortress stones (ambientCG Bricks076A, was old_stone_wall: a 2 m scan,
    // 1024 px; tools/building_variants.py): their boxes' UVs run a unit per 3 m, so 1.25 repeats lay it about 1.2x its
    // real size like the kit's stone
    T.fortP = {
      map: photo('/img/buildings/fort_c.webp', true),
      normal: photo('/img/buildings/fort_n.webp'),
      arm: photo('/img/buildings/fort_arm.webp'),
    };
    for (const t of Object.values(T.fortP)) {
      t.repeat.set(1.25, 1.25);
    }
    T.quayP = {
      map: photo('/img/buildings/quay_c.webp', true),
      normal: photo('/img/buildings/quay_n.webp'),
      arm: photo('/img/buildings/quay_arm.webp'),
    }; // the quay's boardwalk (weathered_brown_planks)
    T.soilP = {
      map: photo('/img/nature/soil_c.webp', true),
      normal: photo('/img/nature/soil_n.webp'),
      arm: photo('/img/nature/soil_arm.webp'),
    }; // the farm's ploughed fields (ambientCG Ground103, 512 px)
    T.mudP = {
      map: photo('/img/buildings/mud_c.webp', true),
      normal: photo('/img/buildings/mud_n.webp'),
      arm: photo('/img/buildings/mud_arm.webp'),
    }; // the wet mud round the lake, the pond and the bog (Poly Haven brown_mud_02)
    // ground patches out in the wilds (Poly Haven forest_leaves_02, aerial_grass_rock, burned_ground_01)
    T.leavesP = {
      map: photo('/img/buildings/leaves_c.webp', true),
      normal: photo('/img/buildings/leaves_n.webp'),
      arm: photo('/img/buildings/leaves_arm.webp'),
    };
    T.rockyP = {
      map: photo('/img/buildings/rocky_c.webp', true),
      normal: photo('/img/buildings/rocky_n.webp'),
      arm: photo('/img/buildings/rocky_arm.webp'),
    };
    T.burntP = {
      map: photo('/img/buildings/burnt_c.webp', true),
      normal: photo('/img/buildings/burnt_n.webp'),
      arm: photo('/img/buildings/burnt_arm.webp'),
    };
    T.furrowP = {
      map: photo('/img/buildings/furrow_c.webp', true),
      normal: photo('/img/buildings/furrow_n.webp'),
      arm: photo('/img/buildings/furrow_arm.webp'),
    }; // the fields' ploughed beds (Poly Haven farm_furrows)
    T.paveP = {
      map: photo('/img/buildings/pave_c.webp', true),
      normal: photo('/img/buildings/pave_n.webp'),
      arm: photo('/img/buildings/pave_arm.webp'),
    }; // the pavements round the buildings (stone_pathway_02)
    // the market stalls' canvas and the banners (ambientCG Fabric066, rough linen, a 40 cm scan at 512 px;
    // tools/building_variants.py): their UVs run a unit per 3.4 m (CANVAS_TILE in world.js); 4 repeats lay it at about
    // 85 cm, twice its real size: at 40 cm the weave didn't show from the camera
    T.clothP = {
      map: photo('/img/buildings/cloth_c.webp', true),
      normal: photo('/img/buildings/cloth_n.webp'),
      arm: photo('/img/buildings/cloth_arm.webp'),
    };
    for (const t of Object.values(T.clothP)) {
      t.repeat.set(4, 4);
    }
    // the street clutter's sacks (Poly Haven hessian_380, tight jute sacking, a 27 cm scan at 512 px;
    // tools/building_variants.py): a sack is a squashed sphere, its UVs once round (about 2 m) and once top to bottom
    // (about 1 m), so 4 x 2 repeats lay it at about 50 cm
    T.sackP = {
      map: photo('/img/buildings/sack_c.webp', true),
      normal: photo('/img/buildings/sack_n.webp'),
      arm: photo('/img/buildings/sack_arm.webp'),
    };
    for (const t of Object.values(T.sackP)) {
      t.repeat.set(4, 2);
    }
    // the inside walls of the tavern, the farmhouse and your house (Poly Haven clay_plaster, near white: tinted per
    // room). Was painted in code
    T.clayP = {
      map: photo('/img/buildings/clayp_c.webp', true),
      normal: photo('/img/buildings/clayp_n.webp'),
      arm: photo('/img/buildings/clayp_arm.webp'),
    };
    // (the walls' UVs run a unit per 3 m: the plaster at 2 m)
    for (const t of Object.values(T.clayP)) {
      t.repeat.set(1.5, 1.5);
    }
    // the market square's flagstones (monastery_stone_floor): colour, and in alpha a height (src/render/world.js's
    // ground shader)
    T.flagsP = photo('/img/buildings/flags_ch.webp', true);
    // tools/bush_atlas.py; tree_sprays: tools/tree_atlas.py
    for (const [k, f] of [
      ['bushCards', 'bush_clusters'],
      ['fernCards', 'fern_fronds'],
      ['treeSprays', 'tree_sprays'],
    ]) {
      T[k] = photo(`/img/nature/${f}.webp`, true);
      T[k].wrapS = T[k].wrapT = THREE.ClampToEdgeWrapping;
    }
  }
  // cobblestone: rounded setts with dark mortar and moss in the joints
  // Dark fantasy: a photo-scanned street (Poly Haven's "Cobblestone Floor 08" by Rob Tuytel, CC0; 2 m square), its
  // colour darkened and warmed towards the concept. Shrunk to 1024 px webp in public/img/ground/ (690 KB). The loader
  // hands back the textures at once and fills them when the files arrive.
  if (opts.photoCobble) {
    const tl = new THREE.TextureLoader();
    const photo = (url, srgb) => {
      const texture = tl.load(url);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    };
    T.cobble = {
      map: photo('/img/ground/cobble_c.webp', true),
      normal: photo('/img/ground/cobble_n.webp'),
      bump: photo('/img/ground/cobble_h.webp'),
      arm: photo('/img/ground/cobble_arm.webp'),
    };
    for (const k of ['map', 'normal', 'bump']) {
      sharpable(T.cobble[k], `/img/ground/cobble_${{ map: 'c', normal: 'n', bump: 'h' }[k]}_2k.webp`);
    }
  } else if (G) {
    T.cobble = paint(
      1024,
      (u, v) => {
        // High fantasy keeps its original painted cobbles
        // rounded setts: polygon cells with their corners eaten away, domed crowns, a random tilt per stone,
        // grit packed in the joints. Height drives the normal map, so the sun rakes across every stone.
        const N = 12;
        const [f1, f2, id] = voronoi(u, v, N, 0.85);
        const edge = f2 - f1;
        const round = 1 - smooth(0.42, 0.62, f1); // cut corners -> rounded outline
        const stone = smooth(0.015, 0.07, edge) * round;
        const dome = Math.sqrt(Math.max(0, Math.min(1, edge / 0.34))) * (1 - Math.pow(Math.min(1, f1 / 0.62), 2) * 0.6);
        const a = (id % 360) * 0.01745;
        const tilt = (((id * 31) % 100) / 100) * 0.25;
        const tiltH = (Math.cos(a) * ((u * N) % 1) + Math.sin(a) * ((v * N) % 1)) * tilt;
        const n = fbm(u, v, 64, 4);
        const n2 = fbm(u + 0.7, v + 0.3, 8, 4);
        const fine = vnoise(u * 400, v * 400, 400);
        const tint = (id % 97) / 97;
        const warm = ((id * 7) % 31) / 31;
        const dk = ((id * 13) % 17) / 17;
        let base = 0.3 + tint * 0.17 - (dk < 0.15 ? 0.1 : 0) + (n - 0.5) * 0.12 + (fine - 0.5) * 0.06;
        base *= 0.72 + 0.36 * dome;
        base *= 0.85 + 0.2 * (1 - smooth(0.5, 0.8, n2));
        let r = base * (1.12 + warm * 0.1);
        let g = base * 1.0;
        let b = base * (0.84 - warm * 0.08);
        const gap = 0.13 + n * 0.07;
        const sand = [gap * 1.3, gap * 1.1, gap * 0.8];
        r = r * stone + sand[0] * (1 - stone);
        g = g * stone + sand[1] * (1 - stone);
        b = b * stone + sand[2] * (1 - stone);
        return [
          r,
          g,
          b,
          stone * (0.2 + dome * 0.6 + tiltH) + (1 - stone) * 0.05 + (n - 0.5) * 0.06 + (fine - 0.5) * 0.03,
        ];
      },
      3.5,
    );
  } else {
    T.cobble = paint(512, (u, v) => {
      const [f1, f2, id] = voronoi(u, v, 14, 0.75);
      const edge = f2 - f1;
      const stone = smooth(0.04, 0.16, edge);
      const n = fbm(u, v, 16, 4);
      const tint = (id % 97) / 97;
      const dome = smooth(0.0, 0.5, edge);
      const base = 0.42 + tint * 0.22 + (n - 0.5) * 0.25;
      const moss = smooth(0.55, 0.75, fbm(u + 0.3, v, 8, 3)) * (1 - stone);
      let r = base * 1.02;
      let g = base * 0.95;
      let b = base * 0.85;
      r = r * (0.65 + 0.35 * dome) * stone + 0.13 * (1 - stone);
      g = g * (0.65 + 0.35 * dome) * stone + 0.12 * (1 - stone);
      b = b * (0.65 + 0.35 * dome) * stone + 0.09 * (1 - stone);
      r = r * (1 - moss) + 0.18 * moss;
      g = g * (1 - moss) + 0.24 * moss;
      b = b * (1 - moss) + 0.1 * moss;
      return [r, g, b, stone * (0.5 + dome * 0.5) + (n - 0.5) * 0.1];
    });
  }

  // lime plaster with patches where it has fallen off revealing rubble stone
  T.plaster = paint(512, (u, v) => {
    const n = fbm(u, v, 4, 5);
    const stain = fbm(u + 0.5, v, 8, 4);
    const drip = fbm(u * 1, v * 0.25, 16, 3);
    const patch = G ? smooth(0.5, 0.56, fbm(u + 0.17, v + 0.4, 4, 5)) : smooth(0.6, 0.66, fbm(u + 0.17, v + 0.4, 4, 5));
    const [f1, f2, id] = voronoi(u, v, 20, 0.6, 1.6);
    const stoneEdge = smooth(0.03, 0.12, f2 - f1);
    const st = (id % 53) / 53;
    const pr =
      (G ? 0.72 : 0.86) +
      (n - 0.5) * (G ? 0.2 : 0.12) -
      stain * (G ? 0.18 : 0.08) -
      (drip > 0.6 ? (drip - 0.6) * (G ? 0.6 : 0.3) : 0);
    const plaster = [pr, pr * 0.96, pr * 0.88];
    const sv = (0.45 + st * 0.2) * stoneEdge + 0.2 * (1 - stoneEdge);
    const stone = [sv * 1.0, sv * 0.96, sv * 0.9];
    const m = patch;
    return [
      plaster[0] * (1 - m) + stone[0] * m,
      plaster[1] * (1 - m) + stone[1] * m,
      plaster[2] * (1 - m) + stone[2] * m,
      0.6 + n * 0.1 - m * (0.3 - stoneEdge * 0.25),
    ];
  });

  // ashlar / rubble stone blocks
  T.stone = paint(512, (u, v) => {
    const rows = 10;
    const ry = v * rows;
    const row = Math.floor(ry);
    const off = (row % 2) * 0.5;
    const cols = 5;
    const rx = u * cols + off;
    const col = Math.floor(rx);
    const fx = rx - col;
    const fy = ry - row;
    const mortar = Math.min(smooth(0, 0.05, fx), smooth(0, 0.05, 1 - fx), smooth(0, 0.08, fy), smooth(0, 0.08, 1 - fy));
    const id = PERM[(PERM[((col % cols) + cols) % cols & 255] + row) & 511] / 255;
    const n = fbm(u, v, 16, 4);
    const b = (G ? 0.4 : 0.5) + id * (G ? 0.22 : 0.18) + (n - 0.5) * (G ? 0.3 : 0.2);
    const c = [b * 1.0, b * 0.95, b * 0.86];
    const m = G ? 0.16 : 0.28;
    return [
      c[0] * mortar + m * (1 - mortar),
      c[1] * mortar + m * 0.95 * (1 - mortar),
      c[2] * mortar + m * 0.88 * (1 - mortar),
      mortar * 0.8 + n * 0.2,
    ];
  });

  // clay roof tiles (neutral, tinted per building via material colour)
  T.roof = paint(512, (u, v) => {
    const rows = 12;
    const cols = 10;
    const ry = v * rows;
    const row = Math.floor(ry);
    const fy = ry - row;
    const rx = u * cols + (row % 2) * 0.5;
    const col = Math.floor(rx);
    const fx = rx - col;
    const id = PERM[(PERM[((col % cols) + cols) % cols & 255] + row * 3) & 511] / 255;
    const barrel = Math.sin(fx * Math.PI);
    const lap = smooth(0.0, 0.18, fy) * (1 - smooth(0.9, 1.0, fy) * 0.5);
    const n = fbm(u, v, 16, 3);
    const lichen = smooth(0.62, 0.8, fbm(u + 0.2, v + 0.7, 8, 4));
    let l = (0.62 + barrel * 0.38) * (0.55 + 0.45 * lap) * (0.85 + id * 0.3) * (0.9 + n * 0.2);
    let r = l;
    let g = l * 0.97;
    let b = l * 0.95;
    r = r * (1 - lichen * 0.6) + 0.55 * lichen * 0.6;
    g = g * (1 - lichen * 0.6) + 0.58 * lichen * 0.6;
    b = b * (1 - lichen * 0.6) + 0.4 * lichen * 0.6;
    return [r, g, b, barrel * lap];
  });

  // wood planks (neutral brown, tint per use)
  // Dark fantasy: Poly Haven's "Weathered Planks" scan (CC0, 2 m square, like a boxGeo tile; tools/wood_textures.py),
  // turned so the planks run along u like the drawn wood's. Texture rotation turns the normal map's frame too
  if (opts.photoNature) {
    const tl = new THREE.TextureLoader();
    const photo = (url, srgb) => {
      const texture = tl.load(url);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      texture.center.set(0.5, 0.5);
      texture.rotation = Math.PI / 2;
      return texture;
    };
    T.wood = {
      map: photo('/img/wood/planks_c.webp', true),
      normal: photo('/img/wood/planks_n.webp'),
      arm: photo('/img/wood/planks_arm.webp'),
      photo: true,
    };
  } else {
    T.wood = paint(512, (u, v) => {
      const planks = 6;
      const py = v * planks;
      const p = Math.floor(py);
      const fy = py - p;
      const id = PERM[(p * 13) & 255] / 255;
      const grain = fbm(u * 0.3 + id, fy * 0.1 + p * 0.37, 32, 4);
      const ring = Math.sin((grain * 18 + u * 4) * Math.PI) * 0.5 + 0.5;
      const seam = Math.min(smooth(0, 0.04, fy), smooth(0, 0.04, 1 - fy));
      const endSeam = smooth(0, 0.006, Math.abs(((u + id) % 0.5) - 0.25) - 0.0 + 0.0);
      const l = (0.5 + id * 0.18 + ring * 0.12) * seam * (0.6 + 0.4 * endSeam);
      if (G) return [l * 0.88, l * 0.76, l * 0.62, seam * (0.5 + ring * 0.4)];
      return [l * 1.0, l * 0.78, l * 0.55, seam * (0.6 + ring * 0.3)];
    });
  }

  // grass meadow with clover and dry patches
  T.grass = paint(512, (u, v) => {
    const n = fbm(u, v, 8, 5);
    const d = fbm(u + 0.4, v + 0.2, 4, 4);
    const fine = vnoise(u * 256, v * 256, 256);
    const dry = smooth(0.55, 0.75, d);
    const g = 0.36 + (n - 0.5) * 0.25 + (fine - 0.5) * 0.12;
    // olive green, drier patches
    if (G) {
      return [g * (0.62 + dry * 0.38), g * (0.84 - dry * 0.06), g * (0.4 + dry * 0.04), 0.5 + (fine - 0.5) * 0.4];
    }
    return [g * (0.55 + dry * 0.5), g * (1.05 - dry * 0.1), g * (0.32 + dry * 0.12), 0.5 + (fine - 0.5) * 0.4];
  });

  // packed dirt with pebbles
  T.dirt = paint(512, (u, v) => {
    const n = fbm(u, v, 8, 5);
    const fine = vnoise(u * 200, v * 200, 200);
    const [f1] = voronoi(u, v, 40, 0.9);
    const pebble = 1 - smooth(0.12, 0.2, f1);
    const l = 0.42 + (n - 0.5) * 0.25 + (fine - 0.5) * 0.1 + pebble * 0.12;
    if (G) return [l * 0.82, l * 0.72, l * 0.58, 0.5 + pebble * 0.5 + (fine - 0.5) * 0.3];
    return [l * 0.95, l * 0.78, l * 0.58, 0.5 + pebble * 0.4 + (fine - 0.5) * 0.2];
  });

  // bark
  T.bark = paint(256, (u, v) => {
    const n = fbm(u * 4, v * 0.5, 8, 4);
    const s = Math.abs(Math.sin((u * 14 + n * 2) * Math.PI));
    const l = 0.25 + s * 0.15 + n * 0.1;
    return [l, l * 0.8, l * 0.62, s];
  });

  // water normal map (tileable)
  {
    const size = 256;
    const c = canvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const H = (x, y) => fbm(x / size, y / size, 8, 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (H(x + 1, y) - H(x - 1, y)) * 6;
        const dy = (H(x, y + 1) - H(x, y - 1)) * 6;
        const nz = 1 / Math.hypot(dx, dy, 1);
        const i = (y * size + x) * 4;
        img.data[i] = (-dx * nz * 0.5 + 0.5) * 255;
        img.data[i + 1] = (-dy * nz * 0.5 + 0.5) * 255;
        img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    T.waterNormal = finish(c, { srgb: false });
  }

  // grass blade sprite (alpha) for instanced tufts
  {
    const c = canvas(128);
    const ctx = c.getContext('2d');
    for (let index = 0; index < 26; index++) {
      const x = 20 + rand() * 88;
      const h = 50 + rand() * 70;
      const lean = (rand() - 0.5) * 30;
      const w = 3 + rand() * 3;
      const linearGradient = ctx.createLinearGradient(0, 128, 0, 128 - h);
      linearGradient.addColorStop(0, '#3d5a1e');
      linearGradient.addColorStop(1, rand() > 0.85 ? '#c9c27a' : '#8fae4a');
      ctx.fillStyle = linearGradient;
      ctx.beginPath();
      ctx.moveTo(x - w, 128);
      ctx.quadraticCurveTo(x + lean * 0.3, 128 - h * 0.6, x + lean, 128 - h);
      ctx.lineTo(x + w, 128);
      ctx.fill();
    }
    T.grassBlade = finish(c, { repeat: false });
  }

  // leaf cluster card (neutral; hue comes from vertex colour)
  {
    const c = canvas(256);
    const ctx = c.getContext('2d');
    for (let index = 0; index < 170; index++) {
      const r = Math.sqrt(rand()) * 112;
      const a = rand() * 6.28;
      const x = 128 + Math.cos(a) * r;
      const y = 128 + Math.sin(a) * r;
      const l = 150 + rand() * 105 - r * 0.45;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * 6.28);
      ctx.fillStyle = `rgb(${l * 0.9},${l},${l * 0.75})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, 5 + rand() * 4, 11 + rand() * 6, 0, 0, 6.28);
      ctx.fill();
      ctx.strokeStyle = `rgba(0,0,0,0.25)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(0, 10);
      ctx.stroke();
      ctx.restore();
    }
    T.leaves = finish(c, { repeat: false });
  }

  // ---------------------------------------------------------------- storybook building set
  // fieldstone: irregular rounded river stones in lime mortar, warm multicolour
  T.fieldstone = paint(
    512,
    (u, v) => {
      const [f1, f2, id] = voronoi(u, v, 7, 0.9, 1.4);
      const edge = f2 - f1;
      const stone = smooth(0.03, 0.1, edge);
      const dome = Math.sqrt(Math.min(1, edge / 0.35));
      const n = fbm(u, v, 32, 4);
      const t = (id % 89) / 89;
      const w = ((id * 11) % 23) / 23;
      const base = (0.42 + t * 0.25 + (n - 0.5) * 0.15) * (0.7 + 0.35 * dome);
      const c = [base * (1.05 + w * 0.12), base * (0.98 + w * 0.02), base * (0.86 - w * 0.1)];
      const m = 0.62 + (n - 0.5) * 0.1;
      const mortar = [m, m * 0.97, m * 0.9];
      return [
        c[0] * stone + mortar[0] * (1 - stone),
        c[1] * stone + mortar[1] * (1 - stone),
        c[2] * stone + mortar[2] * (1 - stone),
        stone * (0.3 + dome * 0.7),
      ];
    },
    5,
  );
  // wooden shingles: staggered rows, varied lengths, silver-grey weathering
  T.shingle = paint(
    512,
    (u, v) => {
      const rows = 14;
      const ry = v * rows;
      const row = Math.floor(ry);
      const fy = ry - row;
      const off = PERM[(row * 7) & 255] / 255;
      const cols = 9;
      const rx = u * cols + off;
      const col = Math.floor(rx);
      const fx = rx - col;
      const id = PERM[(PERM[((col % cols) + cols) % cols & 255] + row * 5) & 511] / 255;
      const grain = fbm(u * 3 + id, v * 0.4, 16, 3);
      const gap = Math.min(smooth(0, 0.06, fx), smooth(0, 0.06, 1 - fx));
      const lap = smooth(0, 0.25, fy);
      const l = (0.42 + id * 0.25 + (grain - 0.5) * 0.25) * (0.55 + 0.45 * lap) * (0.5 + 0.5 * gap);
      const moss = smooth(0.62, 0.8, fbm(u + 0.4, v + 0.2, 8, 4)) * 0.6;
      return [
        l * (1.0 - moss * 0.3),
        l * (0.95 + moss * 0.15),
        l * (0.85 - moss * 0.3),
        lap * gap * (0.6 + grain * 0.4),
      ];
    },
    4,
  );
  // thatch: dense straw fibres running down the slope, dark weathered streaks
  T.thatch = paint(
    512,
    (u, v) => {
      const fib = vnoise(u * 180, v * 9, 180);
      const fib2 = vnoise(u * 400 + 3, v * 14, 400);
      const n = fbm(u, v, 8, 4);
      const rows = 6;
      const fy = (v * rows) % 1;
      const layer = smooth(0, 0.35, fy);
      const l = (0.38 + fib * 0.32 + fib2 * 0.12) * (0.6 + 0.4 * layer) * (0.8 + n * 0.3);
      const dark = smooth(0.55, 0.8, fbm(u * 2, v * 0.5, 8, 3)) * 0.45;
      return [l * (1.05 - dark * 0.5), l * (0.88 - dark * 0.45), l * (0.55 - dark * 0.3), fib * 0.6 + layer * 0.4];
    },
    4,
  );
  // leaded glass: diamond lattice (window texture; glow uses the same map)
  {
    const c = canvas(256);
    const x = c.getContext('2d');
    const linearGradient = x.createLinearGradient(0, 0, 256, 256);
    linearGradient.addColorStop(0, '#5a6a6a');
    linearGradient.addColorStop(1, '#2a3434');
    x.fillStyle = linearGradient;
    x.fillRect(0, 0, 256, 256);
    for (let index = 0; index < 60; index++) {
      x.fillStyle = `rgba(${200 + rand() * 55},${200 + rand() * 40},${150 + rand() * 60},${0.06 + rand() * 0.1})`;
      x.fillRect(rand() * 256, rand() * 256, 30, 30);
    }
    x.strokeStyle = '#141414';
    x.lineWidth = 5;
    for (let k = -256; k < 512; k += 42) {
      x.beginPath();
      x.moveTo(k, 0);
      x.lineTo(k + 256, 256);
      x.stroke();
      x.beginPath();
      x.moveTo(k, 256);
      x.lineTo(k + 256, 0);
      x.stroke();
    }
    x.lineWidth = 12;
    x.strokeRect(0, 0, 256, 256);
    T.leaded = finish(c, { repeat: false });
  }
  // birch bark: chalk white with dark lenticels and black knots
  T.birch = paint(256, (u, v) => {
    const n = fbm(u, v, 8, 4);
    const mark = smooth(0.62, 0.7, vnoise(u * 6, v * 60, 60)) * smooth(0.4, 0.6, vnoise(u * 3 + 5, v * 8, 8));
    const knot = smooth(0.78, 0.86, fbm(u + 0.3, v * 0.5, 8, 3));
    const l = 0.86 + (n - 0.5) * 0.12 - mark * 0.7 - knot * 0.6;
    return [l, l * 0.98, l * 0.93, 1 - mark - knot];
  });
  // pine needle clump card
  {
    const c = canvas(256);
    const x = c.getContext('2d');
    for (let b = 0; b < 7; b++) {
      const by = 30 + b * 32;
      const len = 110 - Math.abs(b - 3) * 12;
      x.strokeStyle = '#3a2a1a';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(128 - len, by + 10);
      x.lineTo(128 + len, by - 6);
      x.stroke();
      for (let index = 0; index < 90; index++) {
        const t = rand() * 2 - 1;
        const px = 128 + t * len;
        const py = by + 2 - t * 8;
        const a = (rand() < 0.5 ? -1 : 1) * (0.5 + rand() * 0.6);
        const l2 = 10 + rand() * 12;
        const g2 = 120 + rand() * 100;
        x.strokeStyle = `rgb(${g2 * 0.55},${g2},${g2 * 0.6})`;
        x.lineWidth = 1.6;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + Math.cos(a) * l2 * 0.4, py + Math.sin(a) * l2);
        x.stroke();
      }
    }
    T.needles = finish(c, { repeat: false });
  }
  // detailed broadleaf cluster: individual shaded leaves with veins
  {
    const c = canvas(512);
    const x = c.getContext('2d');
    const leaf = (px, py, a, s, l) => {
      x.save();
      x.translate(px, py);
      x.rotate(a);
      x.scale(s, s);
      const linearGradient = x.createLinearGradient(-10, 0, 10, 0);
      linearGradient.addColorStop(0, `rgb(${l * 0.75},${l * 0.85},${l * 0.55})`);
      linearGradient.addColorStop(1, `rgb(${l},${l},${l * 0.8})`);
      x.fillStyle = linearGradient;
      x.beginPath();
      x.moveTo(0, -22);
      x.bezierCurveTo(13, -14, 12, 10, 0, 22);
      x.bezierCurveTo(-12, 10, -13, -14, 0, -22);
      x.fill();
      x.strokeStyle = `rgba(0,0,0,0.3)`;
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(0, -20);
      x.lineTo(0, 24);
      x.stroke();
      for (let k = -2; k <= 2; k++) {
        x.beginPath();
        x.moveTo(0, k * 7);
        x.lineTo(8, k * 7 - 6);
        x.moveTo(0, k * 7);
        x.lineTo(-8, k * 7 - 6);
        x.stroke();
      }
      x.restore();
    };
    // twig
    x.strokeStyle = '#3a2a1a';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(256, 500);
    x.quadraticCurveTo(250, 300, 270, 120);
    x.stroke();
    for (let index = 0; index < 95; index++) {
      const r = Math.pow(rand(), 0.7) * 210;
      const a = rand() * 6.28;
      const px = 256 + Math.cos(a) * r;
      const py = 250 + Math.sin(a) * r * 0.95;
      leaf(px, py, rand() * 6.28, 0.9 + rand() * 0.9, 140 + rand() * 115 - r * 0.2);
    }
    T.leaves2 = finish(c, { repeat: false });
  }

  // round soft sprite for particles
  {
    const c = canvas(64);
    const ctx = c.getContext('2d');
    const radialGradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    radialGradient.addColorStop(0, 'rgba(255,255,255,1)');
    radialGradient.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = radialGradient;
    ctx.fillRect(0, 0, 64, 64);
    T.soft = finish(c, { repeat: false });
  }
  // market canvas: a tight weave, near white, so a stall's stripe colours come from the material. Weathered: one tile
  // is a whole stall (CANVAS_TILE in world.js), with broad grime, a few dark stains (old rain, smoke, spilt wares) and
  // rain streaks running down the slope (along v); its darkest about half its palest, which is what reads at the game's
  // distance (the weave doesn't). Also the tents' grime (world.js)
  T.canvas = paint(
    256,
    (u, v, x, y) => {
      const warp = 0.5 + 0.5 * Math.sin(u * PI2 * 64);
      const weft = 0.5 + 0.5 * Math.sin(v * PI2 * 64);
      const cross = ((x >> 1) + (y >> 1)) & 1 ? warp : weft;
      const n = fbm(u, v, 2, 4);
      const stain = smooth(0.58, 0.74, fbm(u + 0.31, v + 0.17, 3, 4));
      const sp = fbm(u, v, 32, 2);
      // thin runs down the slope, here and there
      const streak = smooth(0.5, 0.7, fbm(u, 0.37, 24, 2)) * smooth(0.35, 0.65, fbm(u + 0.5, v, 3, 2));
      const l =
        (0.92 + (cross - 0.5) * 0.06 + (n - 0.5) * 0.42 + (sp - 0.5) * 0.06) * (1 - stain * 0.42) * (1 - streak * 0.3);
      return [l, l * 0.97 - stain * 0.02, l * 0.92 - stain * 0.04, 0.5 + (cross - 0.5) * 0.4 - stain * 0.1];
    },
    1.4,
  );
  // forged iron: hammer pits, a dark scale and rust in the hollows; near white, the material sets its darkness. In Dark
  // fantasy Poly Haven's "Rusty Metal 02" instead, its paint turned to dark iron and its rust kept
  // (tools/iron_textures.py), with its normal and a roughness/metalness map: rough, dull rust on smoother dark metal
  if (opts.photoNature) {
    const tl = new THREE.TextureLoader();
    const ph = (url, srgb) => {
      const texture = tl.load(url);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      return texture;
    };
    T.iron = {
      map: ph('/img/iron/iron_c.webp', true),
      normal: ph('/img/iron/iron_n.webp'),
      arm: ph('/img/iron/iron_arm.webp'),
      photo: true,
    };
  } else {
    T.iron = paint(
      256,
      (u, v) => {
        const pits = fbm(u, v, 16, 3);
        const rust = smooth(0.56, 0.72, fbm(u + 0.4, v + 0.9, 8, 4));
        const n = fbm(u, v, 64, 2);
        const l = 0.8 + (pits - 0.5) * 0.35 + (n - 0.5) * 0.12;
        return [l + rust * 0.55, l + rust * 0.18, l - rust * 0.12, pits * 0.8 + n * 0.2];
      },
      2.2,
    );
  }
  return T;
}

// Painted signboard / clock face helpers
// the dungeons' photo surfaces (Poly Haven scans, CC0; tools/dungeon_textures.py): loaded the first time a dungeon is
// built, not at start, so the graphics card holds them only once someone has gone into one. Each { map, normal }.
let DUNGEON_TEX = null;
const CLIFF_TEX = {};

// the cliff scan's pictures one at a time (Poly Haven, CC0; 'c' colour, 'n' normals): the dungeons' cliffs and, in Dark
// fantasy, the Earthbreaker way's stone (earth.js, colour only), one copy for both
export function cliffTex(k) {
  if (CLIFF_TEX[k]) return CLIFF_TEX[k];
  const texture = new THREE.TextureLoader().load(`/img/dungeon/cliff_${k}.webp`);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  if (k === 'c') texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return (CLIFF_TEX[k] = texture);
}

export function dungeonTextures() {
  if (DUNGEON_TEX) return DUNGEON_TEX;
  const tl = new THREE.TextureLoader();
  const photo = (f, srgb) => {
    const texture = tl.load(`/img/dungeon/${f}.webp`);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  };
  const pair = k => ({ map: photo(k + '_c', true), normal: photo(k + '_n') });
  return (DUNGEON_TEX = {
    caveFloor: pair('cavefloor'),
    caveWall: pair('cavewall'),
    cliff: { map: cliffTex('c'), normal: cliffTex('n') },
    crypt: pair('crypt'),
    snowN: photo('snow_n'),
    snowC: photo('snowc', true),
    trail: pair('trail'),
    ice: pair('ice'),
  }); // the glacier's open and trodden snow (tools/glacier_textures.py)
}

export function textTexture(draw, w = 512, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d'), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
