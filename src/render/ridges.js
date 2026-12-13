// The map's edges (9 Dec 2026, the user: the map ends in grass you can't walk on; mountains and rocks as its boundaries would feel
// more natural): rocky ridges past the north, south and east edges of the town zone's bounds (ZONES.town.bounds; the walk grid
// already stops there), running out into the sea at the west as headlands. Dark fantasy only.
// The camera looks north-west from the south-east, so the north ridge can rise in cliffs, but the south and east ones rise gently
// at their foot (less steeply than the camera's line of sight) so they never hide the hero standing at the edge.
// One height function for every part (a ridged noise), sampled on a 1.25 m grid in 20 m chunks (so the ones off screen aren't
// drawn), normals from the function itself (no seams between chunks). Its look is in its shader: dark layered rock
// (Poly Haven rock_face_03, mapped from three sides) on the steep faces, the town's meadow and broken stone (rocks_ground_05)
// on ledges and at the foot, where it rises out of the ground. Scanned boulders (Poly Haven) round its foot and on its lower slopes,
// merged into each chunk. No lights; it casts and takes shadows like the land.
import * as THREE from 'three';
import { Batch } from './builder.js';
import { MODELS } from './models.js';

const STEP = 1.25, DEPTH = 40, CHUNK = 16;   // grid step (m), how far out the ridges go (m), columns per chunk
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (hash(xi, zi) * (1 - u) + hash(xi + 1, zi) * u) * (1 - v) + (hash(xi, zi + 1) * (1 - u) + hash(xi + 1, zi + 1) * u) * v; };
const ridged = (x, z) => { let a = 0, f = 1, w = 0.5; for (let o = 0; o < 4; o++) { a += w * (1 - Math.abs(vnoise(x * f, z * f) * 2 - 1)); f *= 2.03; w *= 0.5; } return a; };

// height at (x, z): each side's own profile, the highest wins (so the corners join)
export function ridgeHeight(B, x, z) {
  const side = (d, along, H, k, seed) => {   // d: metres past the edge; along: position along it
    const d0 = 0.6 + 2.2 * vnoise(along / 6 + seed, seed) + 2.4 * vnoise(along / 2.3 + seed * 7, seed) ** 2;   // where the foot starts (never inside the bounds)
    if (d <= d0) return -0.12;
    const t = d - d0, peak = H * (0.55 + 0.9 * vnoise(along / 26 + seed * 3, 5 + seed));   // peaks and saddles along the edge
    const crag = (ridged(x / 9 + seed, z / 9) * 0.35 + ridged(x / 3.1, z / 3.1 + seed) * 0.12) * Math.min(1, t / 5) * peak;
    return -0.12 + peak * (1 - Math.exp(-t / k)) + crag;
  };
  return Math.max(side(B.minZ - z, x, 22, 4.5, 1), side(z - B.maxZ, x, 13, 8, 2), side(x - B.maxX, z, 13, 8, 3));
}

export function buildRidges({ T, bounds: B, shadows = true }) {
  const group = new THREE.Group(); group.name = 'ridges';
  const h = (x, z) => ridgeHeight(B, x, z), E = 0.4;
  const nrm = (x, z, out) => out.set(-(h(x + E, z) - h(x - E, z)) / (2 * E), 1, -(h(x, z + E) - h(x, z - E)) / (2 * E)).normalize();

  // ---- the material: cliff on steep faces, meadow and stony grass on the flat
  // (9 Dec 2026, the user: better textures from Poly Haven) the mountains' own scans: rock_face_03 on the cliffs, rocks_ground_05 on
  // ledges and slopes (tools/building_variants.py crag, scree); before, the dungeons' cliff scan and the stony-grass patch scan
  const tl = new THREE.TextureLoader(), photo = (f, srgb) => { const t = tl.load(`/img/buildings/${f}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const cliffC = photo('crag_c', true), cliffN = photo('crag_n'), screeC = photo('scree_c', true);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, envMapIntensity: 0.3, map: T.meadowP?.map || T.grass.map, normalMap: cliffN });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tCliff: { value: cliffC }, tCliffN: { value: cliffN }, tRocky: { value: screeC }, tMead: { value: T.meadowP?.map || T.grass.map } });
    sh.vertexShader = 'varying vec3 vRP; varying vec3 vRN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRP = (modelMatrix * vec4(position, 1.0)).xyz; vRN = normal;');
    sh.fragmentShader = 'uniform sampler2D tCliff, tCliffN, tRocky, tMead; varying vec3 vRP; varying vec3 vRN; float rGrass;\n' + sh.fragmentShader
      .replace('#include <map_fragment>', `
        vec3 rw = pow(abs(normalize(vRN)), vec3(4.0)); rw /= dot(rw, vec3(1.0)); vec3 rp = vRP / 5.0;
        vec3 cliff = (texture2D(tCliff, rp.zy).rgb * rw.x + texture2D(tCliff, rp.xz).rgb * rw.y + texture2D(tCliff, rp.xy).rgb * rw.z);
        cliff = mix(cliff, texture2D(tCliff, rp.zy * 0.23 + 0.5).rgb, 0.35) * 1.05;   // (a second, larger scale mixed in so the repeat doesn't show on the tall faces)
        vec3 mead = texture2D(tMead, vRP.xz / 3.2).rgb, rocky = mix(texture2D(tRocky, vRP.xz / 4.0).rgb, mead, 0.25);
        float rN = texture2D(tCliff, vRP.xz / 23.0).r;
        rGrass = smoothstep(0.7, 0.86, normalize(vRN).y + (rN - 0.15) * 0.5);   // grass holds on the ledges and gentle slopes
        float foot = 1.0 - smoothstep(0.3, 2.2, vRP.y);   // at the foot: the meadow, as on the ground it rises from
        vec3 flatC = mix(rocky, mead, clamp(foot + smoothstep(0.88, 0.97, normalize(vRN).y) * 0.5, 0.0, 1.0));
        diffuseColor.rgb *= mix(cliff, flatC, max(rGrass, foot));`)
      .replace('#include <normal_fragment_maps>', `
        { vec3 wn = normalize(vRN), rw2 = pow(abs(wn), vec3(4.0)); rw2 /= dot(rw2, vec3(1.0)); vec3 rp2 = vRP / 5.0;
          vec3 nx = texture2D(tCliffN, rp2.zy).xyz * 2.0 - 1.0, ny = texture2D(tCliffN, rp2.xz).xyz * 2.0 - 1.0, nz = texture2D(tCliffN, rp2.xy).xyz * 2.0 - 1.0;
          float k = 1.0 - max(rGrass, 1.0 - smoothstep(0.3, 2.2, vRP.y)) * 0.75;
          wn = normalize(wn + (vec3(0.0, nx.y, nx.x) * rw2.x + vec3(ny.x, 0.0, ny.y) * rw2.y + vec3(nz.x, nz.y, 0.0) * rw2.z) * 1.1 * k);
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'ridges';

  // ---- the boulders at the foot and on the lower slopes: Poly Haven scans already loaded for the wilds
  const SCANS = ['namaqualand_boulder_05', 'boulder_01', 'rock_moss_set_01', 'rock_moss_set_02'].filter(id => MODELS.ph?.[id]?.length);
  const DIM = { namaqualand_boulder_05: 0.55, boulder_01: 0.8 }, dimmed = new Map();   // (the pale scans darkened, as in the wilds: world.js PH_DARK)
  const matFor = (id, m) => { const k = DIM[id]; if (!k) return m; if (!dimmed.has(m)) { const c = m.clone(); c.color.multiplyScalar(k); dimmed.set(m, c); } return dimmed.get(m); };
  let s = 2903; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  // ---- the strips: north and south (the whole width, out past the east edge), east (between them); x samples line up at the seams
  const X0 = B.maxX - STEP * Math.ceil((B.maxX + 72) / STEP), X1 = B.maxX + DEPTH;
  const strips = [
    { xs: [X0, X1], zs: [B.minZ - DEPTH, B.minZ], along: 'x' },
    { xs: [X0, X1], zs: [B.maxZ, B.maxZ + DEPTH], along: 'x' },
    { xs: [B.maxX, X1], zs: [B.minZ, B.maxZ], along: 'z' },
  ];
  const n = new THREE.Vector3(); let tris = 0;
  for (const S of strips) {
    const nx = Math.round((S.xs[1] - S.xs[0]) / STEP), nz = Math.round((S.zs[1] - S.zs[0]) / STEP), dz = (S.zs[1] - S.zs[0]) / nz;
    const along = S.along === 'x' ? nx : nz;
    for (let c0 = 0; c0 < along; c0 += CHUNK) {
      const c1 = Math.min(along, c0 + CHUNK), [i0, i1, j0, j1] = S.along === 'x' ? [c0, c1, 0, nz] : [0, nx, c0, c1];
      const W = i1 - i0 + 1, pos = [], nor = [], uv = [], idx = [];
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = S.xs[0] + i * STEP, z = S.zs[0] + j * dz, y = h(x, z);
        pos.push(x, y, z); nrm(x, z, n); nor.push(n.x, n.y, n.z); uv.push(x / 3.2, -z / 3.2); }
      for (let j = 0; j < j1 - j0; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W;
        if (pos[a * 3 + 1] < -0.1 && pos[(a + 1) * 3 + 1] < -0.1 && pos[b * 3 + 1] < -0.1 && pos[(b + 1) * 3 + 1] < -0.1) continue;   // (flat under the ground: skipped)
        idx.push(a, b, a + 1, a + 1, b, b + 1); }
      if (!idx.length) continue;
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere(); tris += idx.length / 3;
      const m = new THREE.Mesh(g, mat); m.castShadow = shadows; m.receiveShadow = true; group.add(m);
      // boulders in this chunk: along its foot (where it starts to rise) and a few up its slope, sunk into it
      if (!SCANS.length) continue;
      const bb = new Batch(), x0 = S.xs[0] + i0 * STEP, x1 = S.xs[0] + i1 * STEP, z0 = S.zs[0] + j0 * dz, z1 = S.zs[0] + j1 * dz;
      for (let k = 0, foot = 0, up = 0; k < 160 && (foot < 7 || up < 3); k++) {   // about seven along the foot, three up the slope
        const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), y = h(x, z); if (y < 0.1 || y > 7) continue;
        if (y < 1.5) { if (foot >= 7) continue; foot++; } else { if (up >= 3) continue; up++; }
        const id = SCANS[Math.floor(rnd() * SCANS.length)], P = MODELS.ph[id], q = P[Math.floor(rnd() * P.length)], sz = (y < 1.5 ? 1.0 + rnd() * 1.6 : 1.4 + rnd() * 2.2) / q.size.y;
        bb.add(matFor(id, q.mat), q.geo, x, y - 0.35 * sz * q.size.y, z, 0, rnd() * Math.PI * 2, 0, sz, sz * (0.7 + rnd() * 0.4), sz);
      }
      const bg = bb.build(); bg.traverse(o => { if (o.isMesh) { o.castShadow = shadows; o.receiveShadow = true; } }); group.add(bg);
    }
  }
  group.userData.tris = tris;
  return group;
}
