// Frostfang Glacier's inside (moved out of src/render/glacier.js 17 Nov 2026): the land, the floor, the furnishings and the
// objectives of any dungeon with the 'ice' theme. Loaded only when someone first goes into one (src/main.js ensureDungeon),
// so its code isn't in the first download; the ice cave's mouth on the main map stays in glacier.js.
import * as THREE from 'three';
import { dungeonTextures } from '../textures.js';
import { GLACIER } from '../../../shared/glacier.js';
import { drawDungeon, inPoly, insideShape } from '../../../shared/dshape.js';
import { many, lightPools } from '../cave.js';
import { modelCharacter } from '../models.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { R, TAU, placeIn, BOX, SHARD, ROCK, SNOWROCK, rockMat as plainRockMat, PINE, hash, noise, iceMat as plainIceMat, chunked } from '../glacier.js';
import { propInstance } from '../models.js';

// ---------------------------------------------------------------- the new look (19 Nov 2026, the user: improve the frost
// dungeon too). It was pale and flat: snow with no texture, low-poly boulders in flat colours, a soft blue light that
// washed the shadows out. Now (Dark fantasy; PERFORMANCE.md has the numbers):
//  - light: a low, warm winter sun and a dim blue sky light, so the sun's shadows lie deep blue on the snow (lighting.js);
//  - snow: wind ripples and grain in a small normal map made here (no download), so the low sun picks them out;
//  - rock: the wilds' photographed rock (shared with them) projected from three sides onto the cliffs, crags and boulders,
//    the snow on their tops kept white;
//  - ice: dark blue at the foot, bright at the tips, a pale rim where it turns away from you;
//  - the Ice Gate: a frozen camp (a tent, crates, a barrel) round a campfire, the one warm light in the glacier.
const TILE_ROCK = 5.0;
// wind-rippled snow, 256 px, tiling: ripples bent by a slower wave, and grain; its normals packed into a texture
function snowNormals() {
  const N = 256, h = new Float32Array(N * N), grain = new Float32Array(64 * 64);
  for (let i = 0; i < grain.length; i++) grain[i] = Math.random();
  const gv = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, a = (i, j) => grain[((j & 63) * 64) + (i & 63)];
    return (a(xi, yi) * (1 - fx) + a(xi + 1, yi) * fx) * (1 - fy) + (a(xi, yi + 1) * (1 - fx) + a(xi + 1, yi + 1) * fx) * fy; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N;
    const rip = Math.sin(TAU * (u * 2 + v * 7) + 1.6 * Math.sin(TAU * (u * 3 - v * 1)) + 0.8 * Math.sin(TAU * (v * 2 + u * 1)));
    h[j * N + i] = 0.55 * Math.pow(0.5 + 0.5 * rip, 1.6) + 0.35 * gv(u * 64, v * 64) + 0.12 * gv(u * 16, v * 16); }
  const data = new Uint8Array(N * N * 4), at = (i, j) => h[((j + N) % N) * N + ((i + N) % N)];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const dx = (at(i + 1, j) - at(i - 1, j)) * 2.2, dy = (at(i, j + 1) - at(i, j - 1)) * 2.2, l = Math.hypot(dx, dy, 1), k = (j * N + i) * 4;
    data[k] = (-dx / l * 0.5 + 0.5) * 255; data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; data[k + 2] = (1 / l * 0.5 + 0.5) * 255; data[k + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
// the rock scan projected from three sides, as GLSL: c = the scan's colour at world position p with world normal n
const TRI_GLSL = `vec3 triRock(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = p / ${TILE_ROCK.toFixed(1)};
  vec3 c = texture2D(t, q.zy).rgb * w.x + texture2D(t, q.xz).rgb * w.y + texture2D(t, q.xy).rgb * w.z; return mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 0.15) * 6.4; }`;
// snow-capped rock (the SNOWROCK shape's vertex colours say where the snow lies): the scan on the rock, the snow left white
function rockMat(P) {
  const m = plainRockMat(); if (!P) return m;
  m.onBeforeCompile = sh => {
    sh.uniforms.uRock = { value: P.map };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
    vWp = (mm * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(mm) * objectNormal); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uRock; varying vec3 vWp; varying vec3 vWn;\n' + TRI_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float rk = 1.0 - smoothstep(0.45, 0.8, dot(vColor.rgb, vec3(0.333))); diffuseColor.rgb *= mix(vec3(1.0), triRock(uRock, vWp, normalize(vWn)) * 1.15, rk); }`);
  };
  m.customProgramCacheKey = () => 'iceRock'; return m;
}
// ice: deep blue at the foot, bright at the tips (the SHARD shape stands 0 to 1.8 high), a pale rim where it turns away.
// Dark fantasy: the ice scan (ICE_TEX, set by buildGlacier) projected from three sides in the world: cracked plates through it
let ICE_TEX = null;
const TRI_ICE = `vec3 triIce(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = p / 3.0;
  return (texture2D(t, q.zy).rgb * w.x + texture2D(t, q.xz).rgb * w.y + texture2D(t, q.xy).rgb * w.z) / 0.0937; }`;   // over the scan's mean (tools/glacier_textures.py)
function iceMat(hex, o = {}) {
  const m = plainIceMat(hex, o), T = ICE_TEX;
  m.onBeforeCompile = sh => {
    if (T) sh.uniforms.uIce = { value: T.map };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vIceY;' + (T ? ' varying vec3 vIp; varying vec3 vIn;' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n  vIceY = position.y;' + (T ? `
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
    vIp = (mm * vec4(transformed, 1.0)).xyz; vIn = normalize(mat3(mm) * objectNormal); }` : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIceY;' + (T ? ' varying vec3 vIp; varying vec3 vIn; uniform sampler2D uIce;\n' + TRI_ICE : ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n  float iy = smoothstep(0.0, 1.8, vIceY); diffuseColor.rgb *= 0.45 + 0.75 * iy;' + (T ? '\n  diffuseColor.rgb *= mix(vec3(1.0), triIce(uIce, vIp, normalize(vIn)), 0.6);' : ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); totalEmissiveRadiance += vec3(0.55, 0.8, 1.0) * (fr * 0.55 + iy * 0.12); }`);
  };
  m.customProgramCacheKey = () => T ? 'iceShardT' : 'iceShard'; return m;
}


// ---------------------------------------------------------------- the glacier
// the floor: packed snow over the walkable ground, the lake's blue ice with cracks, open water black-blue, the crevasse
// falling away to deep blue; snow drifts and sastrugi streaks. Drawn sharp, blurred once (never filter many shapes)
function floorTexture(G, photo) {
  const B = G.bounds, S = 4, W = Math.round((B.maxX - B.minX) * S), H = Math.round((B.maxZ - B.minZ) * S);
  const a = document.createElement('canvas'); a.width = W; a.height = H; const g = a.getContext('2d'), P = (x, z) => [(x - B.minX) * S, (z - B.minZ) * S];
  g.fillStyle = '#e4ebf0'; g.fillRect(0, 0, W, H);   // outside the paths the land's own colours (terrain) do the work
  drawDungeon(g, { ...G, holes: [] }, P, S, '#7d92a2', null, 1.2); drawDungeon(g, { ...G, holes: [] }, P, S, '#a6b6c2', null, -0.4);
  g.globalCompositeOperation = 'source-atop';
  // wind streaks and drifts
  for (let i = 0; i < 900; i++) { const x = Math.random() * W, y = Math.random() * H, l = R(20, 70); g.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,175,195,0.16)'; g.lineWidth = R(1, 3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + l * 0.18); g.stroke(); }
  for (let i = 0; i < 260; i++) { const x = Math.random() * W, y = Math.random() * H, r = R(10, 40), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(240,248,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  for (let i = 0; i < 160; i++) { const x = Math.random() * W, y = Math.random() * H, r = R(14, 50), gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(60,90,120,0.22)'); gr.addColorStop(1, 'rgba(60,90,120,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }   // blue hollows
  // trodden trails along the ways between places: a faint bluish rut down the middle (fainter under the trodden-snow scan: trailMask)
  g.lineCap = 'round'; const ra = photo ? 0.4 : 1;
  for (const t of G.tunnels) { const [x1, y1] = P(t.x1, t.z1), [x2, y2] = P(t.x2, t.z2);
    for (const [w, a] of [[1.6, 0.1], [0.7, 0.14]]) { g.strokeStyle = `rgba(90,115,140,${a * ra})`; g.lineWidth = w * S; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    const n = Math.hypot(x2 - x1, y2 - y1) / 3; for (let i = 0; i < n; i++) { const t2 = i / n, px = x1 + (x2 - x1) * t2 + R(-2, 2), py = y1 + (y2 - y1) * t2 + R(-2, 2); g.fillStyle = `rgba(70,95,120,${0.3 * ra})`; g.fillRect(px, py, 1.5, 2); } }
  g.globalCompositeOperation = 'source-over';
  // the lake: clear blue ice, darker in the middle, white frost at the shore, cracks
  const lake = (G.polys || [])[0];
  if (lake) {
  g.save(); g.beginPath(); lake.pts.forEach(([x, z], i) => { const [p, q] = P(x, z); i ? g.lineTo(p, q) : g.moveTo(p, q); }); g.closePath(); g.clip();
  const [lx, lz] = P(lake.x, lake.z), lg = g.createRadialGradient(lx, lz, 0, lx, lz, lake.r * 1.5 * S); lg.addColorStop(0, '#2e5a70'); lg.addColorStop(0.65, '#4c7c92'); lg.addColorStop(1, '#9ab8c6'); g.fillStyle = lg; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(235,248,255,0.55)'; g.lineWidth = 1.4;
  for (let i = 0; i < 70; i++) { let [x, y] = P(lake.x + R(-30, 30), lake.z + R(-18, 18)), ang = R(0, TAU); g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { ang += R(-0.6, 0.6); x += Math.cos(ang) * R(8, 22); y += Math.sin(ang) * R(8, 22); g.lineTo(x, y); } g.stroke(); }
  g.restore();
  }
  // the Colossus's hall and the Frost Hall: floors of old blue ice, rings of frost runes, cracks running out from the middle
  for (const [id, k] of [['throne', 1], ['frost_hall', 0.7], ['shrine', 0.6]]) { const r = G.rooms.find(q => q.id === id); if (!r) continue; const [x, y] = P(r.x, r.z), rr = r.r * S;
    const ig = g.createRadialGradient(x, y, 0, x, y, rr * 0.9); ig.addColorStop(0, '#24506a'); ig.addColorStop(0.7, '#3e7290'); ig.addColorStop(1, 'rgba(120,160,185,0)');
    g.globalAlpha = k; g.fillStyle = ig; g.beginPath(); g.arc(x, y, rr * 0.9, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.strokeStyle = 'rgba(200,236,255,0.7)'; g.lineWidth = 2.5; for (const f of [0.38, 0.62]) { g.beginPath(); g.arc(x, y, rr * f, 0, TAU); g.stroke(); }
    g.fillStyle = 'rgba(200,236,255,0.75)'; for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; g.save(); g.translate(x + Math.cos(a) * rr * 0.5, y + Math.sin(a) * rr * 0.5); g.rotate(a); g.fillRect(-1.5, -6, 3, 12); g.fillRect(-5, -1.5, 10, 3); g.restore(); }   // runes
    g.strokeStyle = 'rgba(225,245,255,0.5)'; g.lineWidth = 1.3;
    for (let i = 0; i < 14; i++) { let px = x, py = y, ang = R(0, TAU); g.beginPath(); g.moveTo(px, py); for (let j = 0; j < 5; j++) { ang += R(-0.5, 0.5); px += Math.cos(ang) * rr * 0.17; py += Math.sin(ang) * rr * 0.17; g.lineTo(px, py); } g.stroke(); } }
  // open water and the crevasse
  for (const h of G.holes || []) {
    if (h.pts) { const hx = h.pts.map(p => p[0]), x0 = Math.min(...hx), x1 = Math.max(...hx); g.save(); g.beginPath(); h.pts.forEach(([x, z], i) => { const [p, q] = P(x, z); i ? g.lineTo(p, q) : g.moveTo(p, q); }); g.closePath(); g.clip();
      const cg = g.createLinearGradient(P(x0, 0)[0], 0, P(x1, 0)[0], 0); cg.addColorStop(0, '#2a5a78'); cg.addColorStop(0.25, '#0a1e2c'); cg.addColorStop(0.5, '#02070c'); cg.addColorStop(0.75, '#0a1e2c'); cg.addColorStop(1, '#2a5a78'); g.fillStyle = cg; g.fillRect(0, 0, W, H); g.restore(); continue; }
    const [x, y] = P(h.x, h.z), r = h.r * S, wg = g.createRadialGradient(x, y, 0, x, y, r * 1.15); wg.addColorStop(0, '#061822'); wg.addColorStop(0.8, '#0c2a3a'); wg.addColorStop(0.92, '#d8eef8'); wg.addColorStop(1, 'rgba(216,238,248,0)');
    g.fillStyle = wg; g.beginPath(); g.arc(x, y, r * 1.15, 0, TAU); g.fill(); }
  const b = document.createElement('canvas'); b.width = W; b.height = H; const bx = b.getContext('2d'); bx.filter = 'blur(1.2px)'; bx.drawImage(a, 0, 0);
  const t = new THREE.CanvasTexture(b); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Dark fantasy's snow scans (4 Dec 2026, the user: glacier snow and ice): where the trodden-snow scan lies and which way, 2 px a
// metre, read by the land's shader. R: the trails along the ways between places (soft-edged), G: the ice floors (the lake, the
// Colossus's hall, the Frost Hall, the shrine: no snow there), B: the way's direction (its angle over pi, so the boot prints run
// along it). Drawn sharp, blurred once
function trailMask(G) {
  const B = G.bounds, S = 2, W = Math.round((B.maxX - B.minX) * S), H = Math.round((B.maxZ - B.minZ) * S);
  const a = document.createElement('canvas'); a.width = W; a.height = H; const g = a.getContext('2d'), P = (x, z) => [(x - B.minX) * S, (z - B.minZ) * S];
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.lineCap = 'round';
  for (const [w, r] of [[2.6, 120], [1.5, 255]]) for (const t of G.tunnels) { const [x1, y1] = P(t.x1, t.z1), [x2, y2] = P(t.x2, t.z2);
    let an = Math.atan2(t.z2 - t.z1, t.x2 - t.x1); if (an < 0) an += Math.PI; if (an >= Math.PI) an -= Math.PI;
    g.strokeStyle = `rgb(${r},0,${Math.round(an / Math.PI * 255)})`; g.lineWidth = w * S; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(0,255,0)';
  const lake = (G.polys || [])[0]; if (lake) { g.beginPath(); lake.pts.forEach(([x, z], i) => { const [p, q] = P(x, z); i ? g.lineTo(p, q) : g.moveTo(p, q); }); g.closePath(); g.fill();
    g.lineJoin = 'round'; for (const [w, a] of [[3.2, 0.12], [1.8, 0.14]]) { g.strokeStyle = `rgba(0,255,0,${a})`; g.lineWidth = w * S; g.stroke(); } }   // (a faint band past the shore: the frost rim, 5 Dec 2026)
  for (const [id, k] of [['throne', 1], ['frost_hall', 0.7], ['shrine', 0.6]]) { const r = G.rooms.find(q => q.id === id); if (!r) continue; const [x, y] = P(r.x, r.z), rr = r.r * S * 0.9;
    const ig = g.createRadialGradient(x, y, 0, x, y, rr); ig.addColorStop(0, `rgba(0,255,0,${k})`); ig.addColorStop(0.7, `rgba(0,255,0,${k})`); ig.addColorStop(1, 'rgba(0,255,0,0)'); g.fillStyle = ig; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); }
  const b = document.createElement('canvas'); b.width = W; b.height = H; const bx = b.getContext('2d'); bx.filter = 'blur(1.5px)'; bx.drawImage(a, 0, 0);
  const t = new THREE.CanvasTexture(b); t.flipY = false; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;   // (row 0 at minZ, as the shader reads it)
}
// ---- the land round the paths (14 Nov 2026, after the snowy cliffs of Diablo IV): one height-mapped mesh. The walkable
// ground is flat at 0; beyond it the land rises in snow-capped rock cliffs on the far side (away from the camera, which
// looks from +x +z, so they never hide the hero) and drops into misty chasms on the near side; the crevasse is a real drop.
// Heights come from each point's distance to the paths (a distance transform on a 0.5 m grid), so cliffs follow every edge.
export function terrain(G = GLACIER) {
  const B = G.bounds, pad = 26, s = 0.5, x0 = B.minX - pad, z0 = B.minZ - pad, nx = Math.ceil((B.maxX - B.minX + 2 * pad) / s) + 1, nz = Math.ceil((B.maxZ - B.minZ + 2 * pad) / s) + 1;
  const cre = (G.holes || []).find(h => h.pts), D = new Float32Array(nx * nz), INF = 1e9, polys = G.polys || [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * s, z = z0 + j * s;
    const walk = (insideShape(G.rooms, G.tunnels, x, z) || polys.some(p => inPoly(p.pts, x, z))) && !(cre && inPoly(cre.pts, x, z));
    D[j * nx + i] = walk ? 0 : INF; }
  // two-pass chamfer distance, in metres
  const a = s, b = s * Math.SQRT2;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + a); if (j > 0) { d = Math.min(d, D[k - nx] + a); if (i > 0) d = Math.min(d, D[k - nx - 1] + b); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + b); } D[k] = d; }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i < nx - 1) d = Math.min(d, D[k + 1] + a); if (j < nz - 1) { d = Math.min(d, D[k + nx] + a); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + b); if (i > 0) d = Math.min(d, D[k + nx - 1] + b); } D[k] = d; }
  const dist = (x, z) => { const i = Math.max(1, Math.min(nx - 2, Math.round((x - x0) / s))), j = Math.max(1, Math.min(nz - 2, Math.round((z - z0) / s))); return [D[j * nx + i], D[j * nx + i + 1] - D[j * nx + i - 1], D[(j + 1) * nx + i] - D[(j - 1) * nx + i]]; };
  // height at a point: rise (strata ledges) or fall (a cliff, then a slope down to a forest far below), by which way the edge faces
  const height = (x, z) => { const [d, gx, gz] = dist(x, z); if (d <= 0.15) return [0, d, 0];
    const gl = Math.hypot(gx, gz) || 1, face = (gx + gz) / gl * 0.7071 + (noise(x * 0.05, z * 0.05) - 0.5) * 0.9;
    let w = THREE.MathUtils.smoothstep(face, -0.15, 0.3); if (cre && inPoly(cre.pts, x, z)) w = 1;
    const tall = 6 + 10 * noise(x * 0.07 + 9, z * 0.07), t = tall * THREE.MathUtils.smoothstep(d, 0.2, 4) / 2.4, up = (Math.floor(t) + THREE.MathUtils.smoothstep(t - Math.floor(t), 0.3, 1)) * 2.4 + noise(x * 0.4, z * 0.4) * 0.6 * Math.min(1, d / 3);
    const down = -8 * THREE.MathUtils.smoothstep(d, 0.2, 1.5) - 12 * THREE.MathUtils.smoothstep(d, 3, 20) + noise(x * 0.2, z * 0.2) * 1.5 * Math.min(1, d / 6);
    return [up + (down - up) * w, d, w]; };
  // the mesh, 1 m apart; colours: white where it's flat (the paths, where the floor texture shows), snow on gentle tops, dark
  // banded rock on steep faces, sinking into blue murk the deeper it goes
  const S = 1, mx = Math.round((nx - 1) * s / S) + 1, mz = Math.round((nz - 1) * s / S) + 1, W = (mx - 1) * S, H = (mz - 1) * S;
  const geo = new THREE.PlaneGeometry(W, H, mx - 1, mz - 1).rotateX(-Math.PI / 2); geo.translate(x0 + W / 2, 0, z0 + H / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv, flat = [];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), [h, d] = height(x, z); pos.setY(i, h); flat.push(d <= 0.15);
    uv.setXY(i, (x - B.minX) / (B.maxX - B.minX), 1 - (z - B.minZ) / (B.maxZ - B.minZ)); }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal, col = new Float32Array(pos.count * 3), snow = [0.86, 0.9, 0.95], murk = [0.12, 0.17, 0.24];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let c;
    if (flat[i]) c = [1, 1, 1];
    else { const band = 0.8 + 0.2 * Math.sin(y * 3.1 + noise(x * 0.3, z * 0.3) * 4), k = THREE.MathUtils.smoothstep(nrm.getY(i) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.3, 0.72, 0.9);
      // some faces are old glacier ice instead of rock: pale blue, banded with the years
      const icy = THREE.MathUtils.smoothstep(noise(x * 0.045 + 50, z * 0.045 - 20), 0.58, 0.68);
      const rock = [0.25 * band, 0.29 * band, 0.35 * band].map((v, q) => v + ([0.36, 0.6, 0.74][q] * (0.85 + 0.15 * band) - v) * icy); c = rock.map((v, q) => v + (snow[q] - v) * k);
      const deep = THREE.MathUtils.smoothstep(-y, 1, 17); c = c.map((v, q) => v + (murk[q] - v) * deep * 0.85); }
    col.set(c, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { geo, height: (x, z) => height(x, z)[0], info: height };
}
// ---- the objectives (milestone 1): three iron braziers on the lake, frosted over until lit, and the Ice Wall. Their state
// comes from the server (me.dg: br, open) through set(); the fire is the shared particle pool, the glow one additive disc
// each, the wall one instanced mesh per barrier. No lights.
function objectives(g, out, G) {
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,170,90,1)'); gr.addColorStop(0.4, 'rgba(255,110,40,0.5)'); gr.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.85, flatShading: true }), iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.6, metalness: 0.6, flatShading: true });
  const makeBrazier = (B, i) => {
    const b = new THREE.Group(); b.position.set(B.x, 0, B.z); g.add(b);
    const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; m.receiveShadow = true; b.add(m); return m; };
    add(new THREE.CylinderGeometry(0.42, 0.55, 0.7, 7), stone, 0.35);
    add(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 6), iron, 0.86);
    add(new THREE.CylinderGeometry(0.78, 0.38, 0.38, 10, 1, true), iron, 1.18).material.side = THREE.DoubleSide;
    for (let k = 0; k < 4; k++) { const leg = add(new THREE.BoxGeometry(0.09, 0.5, 0.09), iron, 1.0); leg.position.set(Math.cos(k * Math.PI / 2) * 0.5, 1.0, Math.sin(k * Math.PI / 2) * 0.5); leg.rotation.z = Math.cos(k * Math.PI / 2) * 0.5; leg.rotation.x = -Math.sin(k * Math.PI / 2) * 0.5; }
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x1a1412, emissive: 0x2a0a02, emissiveIntensity: 0.4, roughness: 0.9, flatShading: true });
    add(new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), coalMat, 1.12);
    const frost = add(new THREE.SphereGeometry(0.66, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), new THREE.MeshStandardMaterial({ color: 0xe6eef4, roughness: 0.95, flatShading: true }), 1.1);   // a mound of snow in the cold bowl, over the coals
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.set(B.x, 0.06, B.z); g.add(glow);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.position.set(B.x, 1.7, B.z); g.add(halo);
    const em = { type: 'fire', zone: G.key, pos: new THREE.Vector3(B.x, 1.3, B.z), rate: 0, scale: 0.9 }; out.emitters.push(em);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 1.6), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(B.x, 1, B.z); g.add(pick);
    pick.userData.brazier = i;
    return { pick, coalMat, frost, glow, halo, em, lit: false };
  };
  const light = (b, lit) => { b.lit = lit; b.em.rate = lit ? 34 : 0; b.coalMat.emissive.set(lit ? 0xff5a14 : 0x2a0a02); b.coalMat.emissiveIntensity = lit ? 2.2 : 0.4; b.frost.visible = !lit; b.glow.material.opacity = lit ? 0.6 : 0; b.halo.material.opacity = lit ? 0.45 : 0; };
  const braziers = (G.braziers || []).map(makeBrazier);
  // the Colossus's hall: four braziers that always burn (his ice armour melts beside them)
  const hall = (G.hallBraziers || []).map(B => { const b = makeBrazier(B, -1); b.pick.removeFromParent(); light(b, true); return b; });
  // the Ice Wall: blocks of clear blue ice across each barrier, jagged spikes along the top; bottoms at y = 0 so it can sink
  const BLOCK = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), wallMat = iceMat(0xbfe6ff, { emissive: 0x1a4a6a, emissiveIntensity: 0.7, roughness: 0.1, transparent: true, opacity: 0.88 });
  const sealMat = iceMat(0x8cb8ff, { emissive: 0x2a5ab0, emissiveIntensity: 1.1, roughness: 0.08, transparent: true, opacity: 0.9 });
  const runeOff = new THREE.MeshStandardMaterial({ color: 0x1c2a3a, emissive: 0x0a1420, roughness: 0.6, flatShading: true }), runeOn = new THREE.MeshStandardMaterial({ color: 0xbff2ff, emissive: 0x40b8ff, emissiveIntensity: 2.2, roughness: 0.2, flatShading: true });
  const walls = (G.gates || []).map(gate => {
    const grp = new THREE.Group(); g.add(grp); const blocks = [], spikes = [], runes = [];
    for (const t of gate.segs) { const L = Math.hypot(t.x2 - t.x1, t.z2 - t.z1), n = Math.ceil(L / 1.05), ry = Math.atan2(t.x2 - t.x1, t.z2 - t.z1) + Math.PI / 2;
      for (let i = 0; i <= n; i++) { const k = i / n, x = t.x1 + (t.x2 - t.x1) * k, z = t.z1 + (t.z2 - t.z1) * k, h = R(2.6, 3.8);
        blocks.push({ x: x + R(-0.15, 0.15), y: 0, z: z + R(-0.15, 0.15), sx: R(1.1, 1.4), sy: h, sz: gate.w * R(0.9, 1.15), ry: ry + R(-0.12, 0.12), rz: R(-0.05, 0.05) });
        spikes.push({ x: x + R(-0.3, 0.3), y: h - 0.4, z: z + R(-0.3, 0.3), s: R(0.6, 1.1), rx: R(-0.3, 0.3), ry: R(0, TAU), rz: R(-0.3, 0.3) }); } }
    const mat = gate.opens === 'runes' ? sealMat : wallMat; grp.add(many(BLOCK, mat, blocks)); grp.add(many(SHARD, mat, spikes));
    if (gate.opens === 'runes') for (const t of gate.segs) for (let k = 0; k < 3; k++) {   // three rune stones set in each face of the seal: they light as you gather the runes
      const L = Math.hypot(t.x2 - t.x1, t.z2 - t.z1), nx = -(t.z2 - t.z1) / L, nz = (t.x2 - t.x1) / L, th = G.boss, mx = (t.x1 + t.x2) / 2, mz = (t.z1 + t.z2) / 2;
      const side = Math.hypot(mx + nx - th.x, mz + nz - th.z) > Math.hypot(mx - nx - th.x, mz - nz - th.z) ? 1 : -1;   // on the face you walk up to (away from his hall)
      const f = 0.3 + k * 0.2, m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), runeOff); m.scale.y = 1.5;
      m.position.set(t.x1 + (t.x2 - t.x1) * f + nx * side * (gate.w / 2 + 0.35), 1.9, t.z1 + (t.z2 - t.z1) * f + nz * side * (gate.w / 2 + 0.35)); grp.add(m); runes.push({ m, k }); }
    return { gate, grp, open: false, melt: 0, pts: blocks.map(b => [b.x, b.z]), runes };
  });
  return {
    braziers, walls, hall,
    // the server's state: br = lit flags, open = ids of opened gates. `fresh`: show it as it is, no effects (just went in)
    set(ob, fresh) {
      braziers.forEach((b, i) => { const lit = !!ob?.br?.[i]; if (lit !== b.lit) light(b, lit); });
      walls.forEach(w => { for (const r of w.runes) r.m.material = r.k < (ob?.ru || 0) ? runeOn : runeOff;
        const open = !!ob?.open?.includes(w.gate.id); if (open === w.open) return; w.open = open;
        if (!open) { w.grp.visible = true; w.grp.scale.y = 1; w.melt = 0; } else if (fresh) { w.grp.visible = false; } else w.melt = 0.0001; });
    },
    // the wall sinking and clearing as it melts (2.5 s)
    tick(dt, time, camera) {
      for (const w of walls) if (w.melt > 0 && w.grp.visible) { w.melt += dt / 2.5; const k = Math.min(1, w.melt); w.grp.scale.y = 1 - k * k; w.grp.position.y = -k * 0.3; if (k >= 1) { w.grp.visible = false; w.melt = 0; } }
      for (const b of braziers.concat(hall)) if (b.lit) { b.halo.quaternion.copy(camera.quaternion); const f = 0.85 + 0.15 * Math.sin(time * 9 + b.em.pos.x) * Math.sin(time * 5.3); b.glow.material.opacity = 0.55 * f; b.halo.material.opacity = 0.42 * f; }
    },
  };
}
// footprints (Dark fantasy, 5 Dec 2026, the user: footprints in the glacier snow): your own boot prints left behind you in the
// snow (not on the ice floors), left and right of the way you walk, fading over 14 s. One small canvas, a pool of PRINTS planes in
// one instanced mesh that multiplies the snow (white = no change: no sorting, no alpha); each print's age in its instance colour
// (1 new, 0 gone) turns its dent from blue-grey to white, the colours sent to the GPU only when a print is laid or four times a second while any is fading
const PRINTS = 48, PRINT_LIFE = 14;
function footprints(G, g) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 32, 64);
  for (const [cy, rx, ry] of [[23, 13, 22], [50, 11, 13]]) { const gr = x.createRadialGradient(16, cy, 0, 16, cy, ry);   // the sole and the heel, soft-edged dents
    gr.addColorStop(0, 'rgb(110,110,110)'); gr.addColorStop(0.6, 'rgb(150,150,150)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.save(); x.translate(16, cy); x.scale(rx / ry, 1); x.translate(-16, -cy); x.fillStyle = gr; x.fillRect(0, cy - ry, 32, ry * 2); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: t, blending: THREE.MultiplyBlending, premultipliedAlpha: true, transparent: true, depthWrite: false, fog: false });
  mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>',   // the dent's depth (from the canvas) times the print's age
    'diffuseColor.rgb = mix(vec3(1.0), vec3(0.55, 0.62, 0.74), clamp((1.0 - diffuseColor.g) * 2.2 * vColor.r, 0.0, 1.0));'); };
  mat.customProgramCacheKey = () => 'footprint';
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.42).rotateX(-Math.PI / 2), mat, PRINTS);
  m.frustumCulled = false; m.renderOrder = 1; m.count = 0; g.add(m);
  const born = new Float32Array(PRINTS).fill(-1e9), o = new THREE.Object3D(), col = new THREE.Color(), lake = (G.polys || [])[0]?.pts,
    ice = ['throne', 'frost_hall', 'shrine'].map(id => G.rooms.find(r => r.id === id)).filter(Boolean);
  const onIce = (px, pz) => (lake && inPoly(lake, px, pz)) || ice.some(r => Math.hypot(px - r.x, pz - r.z) < r.r * 0.8);
  for (let i = 0; i < PRINTS; i++) m.setColorAt(i, col.setScalar(0));
  let t0 = 0, next = 0, n = 0, lx = null, lz = 0, left = 0, side = 1, fade = 0;
  return (dt, hero) => {
    t0 += dt;
    if (hero && hero.d.hp > 0) {
      if (lx == null) { lx = hero.x; lz = hero.z; }
      const dx = hero.x - lx, dz = hero.z - lz, d = Math.hypot(dx, dz);
      if (d > 3 || hero.d.st === 'roll') { lx = hero.x; lz = hero.z; left = 0.3; }   // a jump or a roll: no prints
      else if (d > 0.001) { lx = hero.x; lz = hero.z; left -= d;
        if (left <= 0) { left = 0.5; side = -side; const ux = dx / d, uz = dz / d, px = hero.x - uz * 0.12 * side, pz = hero.z + ux * 0.12 * side;
          if (!onIce(px, pz)) { const i = next; next = (next + 1) % PRINTS; n = Math.min(PRINTS, n + 1); m.count = n;
            o.position.set(px, 0.025, pz); o.rotation.set(0, Math.atan2(ux, uz) + Math.PI, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.instanceMatrix.needsUpdate = true;
            born[i] = t0; m.setColorAt(i, col.setScalar(1)); m.instanceColor.needsUpdate = true; } } }
    }
    if ((fade -= dt) > 0 || !n) return; fade = 0.25;   // the fading, four times a second
    let any = false; for (let i = 0; i < n; i++) { const k = Math.min(1, (t0 - born[i]) / PRINT_LIFE); m.setColorAt(i, col.setScalar(1 - k * k)); if (k < 1) any = true; }
    m.instanceColor.needsUpdate = true; if (!any) { n = 0; next = 0; m.count = 0; }   // all gone: start the pool again
  };
}
export function buildGlacier(out, G = GLACIER) {
  const g = new THREE.Group(); g.name = G.key; const B = G.bounds, uTime = out.uTime || { value: 0 }, inGlacier = G.inside, place = placeIn(G), Z = G.key;
  const T = terrain(G);
  // Dark fantasy (4 Dec 2026, the user: more Poly Haven textures): the cliffs in a cliff-face scan and the snow's relief from a snow scan
  // (tools/dungeon_textures.py), instead of the wilds' boulder scan and the ripples drawn here
  const DT = out.tex?.rockP ? dungeonTextures() : null;
  const P = DT?.cliff || out.tex?.rockP, snowN = DT?.snowN || snowNormals();
  const landMat = new THREE.MeshStandardMaterial({ map: floorTexture(G, !!DT?.snowC), vertexColors: true, roughness: 0.75, metalness: 0.02 });
  // detail no texture could hold at this size, worked out per pixel from the world position: grain and banding in the rock
  // faces, soft unevenness in the snow, and glints: a few specks of snow that catch the light and twinkle
  // the snow scans (tools/glacier_textures.py): the open snow's colour at the scale of its relief, and trodden snow along the trails
  const SC = DT?.snowC ? { snow: DT.snowC, trail: DT.trail, ice: DT.ice, mask: trailMask(G) } : null;
  ICE_TEX = DT?.ice || null;   // every iceMat made from here on wears the ice scan
  landMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = uTime; sh.uniforms.uSnowN = { value: snowN }; sh.uniforms.uRock = { value: P?.map || snowN };
    if (SC) Object.assign(sh.uniforms, { uSnowC: { value: SC.snow }, uTrailC: { value: SC.trail.map }, uTrailN: { value: SC.trail.normal }, uIce: { value: SC.ice.map }, uIceN: { value: SC.ice.normal }, uMask: { value: SC.mask }, uMin: { value: new THREE.Vector2(B.minX, B.minZ) }, uSize: { value: new THREE.Vector2(B.maxX - B.minX, B.maxZ - B.minZ) } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform float uTime; uniform sampler2D uSnowN; uniform sampler2D uRock;
      ${SC ? 'uniform sampler2D uSnowC, uTrailC, uTrailN, uIce, uIceN, uMask; uniform vec2 uMin, uSize;\n' + TRI_ICE : ''}
      ${TRI_GLSL}
      float gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float rk = 1.0 - smoothstep(0.4, 0.75, dot(vColor.rgb, vec3(0.333)));
      float n1 = gN(vWp.xz * 0.9 + vWp.y * 0.6), n2 = gN(vWp.xz * 3.7 - vWp.y * 2.9), n3 = gN(vWp.xz * 0.25);
      diffuseColor.rgb *= mix(0.93 + 0.12 * n1 + 0.06 * n3, 0.62 + 0.42 * n1 * (0.6 + 0.8 * n2) + 0.12 * sin(vWp.y * 7.0 + n1 * 6.0), rk);
      ${P ? `if (rk > 0.02) { vec3 tx;${SC ? ` float icy = smoothstep(0.16, 0.3, vColor.b - vColor.r);   // (each scan read only where it shows)
        if (icy < 0.01) tx = triRock(uRock, vWp, normalize(vWn)); else if (icy > 0.99) tx = triIce(uIce, vWp, normalize(vWn)) * 0.9; else tx = mix(triRock(uRock, vWp, normalize(vWn)), triIce(uIce, vWp, normalize(vWn)) * 0.9, icy);` : ' tx = triRock(uRock, vWp, normalize(vWn));'} diffuseColor.rgb *= mix(vec3(1.0), tx, rk * 0.9); }` : ''}   // the photographed rock on the cliffs (and the ice scan on their faces of old glacier ice)
      ${SC ? `// the snow scans: open snow, and trodden snow along the trails, its boot prints turned to run along the way (each over its mean: detail, not a change of light)
      vec3 mk = texture2D(uMask, (vWp.xz - uMin) / uSize).rgb; float an = mk.b * 3.14159265; vec2 tv = vec2(cos(an), sin(an)), tu = vec2(tv.y, -tv.x);
      vec2 tuv = vec2(dot(vWp.xz, tu), dot(vWp.xz, tv)) / 2.0; float ig = smoothstep(0.3, 0.7, mk.g), fr = smoothstep(0.02, 0.3, mk.g) * (1.0 - ig);   // the ice, and a rim of frost round it (5 Dec 2026, the user: the frozen lake's edge)
      float tr = mk.r * (1.0 - mk.g), snw = (1.0 - rk) * (1.0 - ig) * smoothstep(0.3, 0.8, normalize(vWn).y);
      if (snw > 0.01) { vec3 sc = tr < 0.99 ? texture2D(uSnowC, vWp.xz / 5.5).rgb / 0.383 : vec3(1.0), tc = tr > 0.01 ? texture2D(uTrailC, tuv).rgb / 0.4095 : vec3(1.0);
        diffuseColor.rgb *= mix(vec3(1.0), mix(sc, tc * 0.97, tr), snw); }
      // the ice floors (the lake, the halls): the ice scan's cracked plates under the painted blue, glassy
      vec2 iuv = vWp.xz / 6.5; if (ig > 0.01) diffuseColor.rgb *= mix(vec3(1.0), pow(texture2D(uIce, iuv).rgb / 0.0937, vec3(0.6)), ig * 0.75);   // (its seams softened: pow 0.6)
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.16, 1.26) + vec3(0.02, 0.03, 0.05), fr * 0.7);   // hoar frost: a little paler and bluer than the snow` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${SC ? 'roughnessFactor = mix(roughnessFactor, 0.32, ig);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float sn = (1.0 - rk) * smoothstep(0.5, 0.9, normalize(vWn).y);   // wind ripples and grain in the snow, which the low sun picks out
        vec3 a = texture2D(uSnowN, vWp.xz / 5.5).xyz * 2.0 - 1.0, b = texture2D(uSnowN, vWp.xz / 1.9 + 0.37).xyz * 2.0 - 1.0;
        vec3 d = vec3(a.x + b.x * 0.5, 0.0, -(a.y + b.y * 0.5)) * 0.55 * sn;
        ${SC ? `sn *= 1.0 - ig; d *= 1.0 - max(ig, fr * 0.6); vec3 tn = tr > 0.01 ? texture2D(uTrailN, tuv).xyz * 2.0 - 1.0 : vec3(0.0); d = mix(d, vec3(tu.x * tn.x - tv.x * tn.y, 0.0, tu.y * tn.x - tv.y * tn.y) * 0.8 * sn, tr);
        vec3 inn = ig > 0.01 ? texture2D(uIceN, iuv).xyz * 2.0 - 1.0 : vec3(0.0); d += vec3(inn.x, 0.0, -inn.y) * ig * smoothstep(0.5, 0.9, normalize(vWn).y);` : ''}
        normal = normalize(normal + (viewMatrix * vec4(d, 0.0)).xyz); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec2 c = vWp.xz * 7.0, ci = floor(c); float h = gH(ci); vec2 o = vec2(gH(ci + 17.0), gH(ci + 31.0)) * 0.6 + 0.2;
        float d = length(fract(c) - o), tw = 0.5 + 0.5 * sin(uTime * (2.0 + h * 3.0) + h * 60.0);
        float glint = step(0.985, h) * smoothstep(0.12, 0.0, d) * tw * (1.0 - rk) * smoothstep(-0.5, 0.0, vWp.y);
        totalEmissiveRadiance += vec3(0.85, 0.93, 1.0) * glint * 2.2; }`);
  };
  const land = new THREE.Mesh(T.geo, landMat);
  land.receiveShadow = true; land.castShadow = true; g.add(land);
  // at the foot of the cliffs: snow-capped boulders; on the cliff tops, great blue ice shards; along the lips of the chasms,
  // nothing (the drop shows). Everything sits on the land's height there.
  const rocks = [], shards = [], pines = [], crags = [];
  for (let x = B.minX - 20; x <= B.maxX + 20; x += 1.4) for (let z = B.minZ - 20; z <= B.maxZ + 20; z += 1.4) {
    const px = x + R(-0.5, 0.5), pz = z + R(-0.5, 0.5), [h, d] = T.info(px, pz);
    if (d < 0.6) continue;
    if (d < 2.6 && h > -0.4) { if (Math.random() < 0.6) rocks.push({ x: px, y: h + R(0.1, 0.4), z: pz, sx: R(0.7, 1.3), sy: R(0.6, 1.3), sz: R(0.7, 1.3), ry: R(0, TAU) }); }
    // crags: tall rock standing out of the rising cliffs, so they read as walls and not slopes from the high camera
    if (d > 1.2 && d < 4.5 && h > 1.2 && Math.random() < 0.3) { const sy = R(1.6, 3.4) + h * 0.25; crags.push({ x: px, y: h * 0.4, z: pz, sx: R(1.2, 2.2), sy, sz: R(1.0, 1.8), ry: R(0, TAU) }); }
    else if (d < 7 && h > 2 && Math.random() < 0.12) shards.push({ x: px, y: h - 0.6, z: pz, s: R(2, 4.4), rx: R(-0.3, 0.3), ry: R(0, TAU), rz: R(-0.3, 0.3) });
    // frosted dead pines: thin on the cliff tops, a forest on the slopes far below the ledges
    if (d > 2.5 && ((h > 1 && Math.random() < 0.035) || (h < -7 && d > 5 && Math.random() < 0.045))) pines.push({ x: px + R(-0.5, 0.5), y: h - 0.2, z: pz + R(-0.5, 0.5), s: h > 0 ? R(5, 9.5) : Math.min(R(5, 9.5), -h - 1.5), rx: R(-0.06, 0.06), ry: R(0, TAU), rz: R(-0.06, 0.06) });   // down in the chasms their tops stay below the path
  }
  const rockM = rockMat(P);
  chunked(SNOWROCK, rockM, rocks, g, c => c.setHSL(0.6, R(0.05, 0.15), R(0.75, 0.95)));
  chunked(SNOWROCK, rockM, crags, g, c => c.setHSL(0.6, R(0.05, 0.12), R(0.6, 0.85)));
  chunked(SHARD, iceMat(0xffffff), shards, g, c => c.setHSL(R(0.53, 0.58), R(0.5, 0.8), R(0.45, 0.72)));
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), pineTint = c => c.setHSL(0.6, 0.1, R(0.6, 1));
  chunked(PINE, pineMat, pines.filter(p => p.y > 0), g, pineTint); chunked(PINE, pineMat, pines.filter(p => p.y <= 0), g, pineTint, false);   // down in the chasms their shadows fall on nothing you see
  // mist lying in the chasms: big soft sheets at different depths
  const mistTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, color: 0xa8bccc, transparent: true, opacity: 0.32, depthWrite: false });
  const mistGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (let n = 0, tries = 0; n < 40 && tries < 2000; tries++) { const x = R(B.minX - 15, B.maxX + 15), z = R(B.minZ - 15, B.maxZ + 15), [h, d] = T.info(x, z);
    if (h > -5 || d < 4) continue; const m = new THREE.Mesh(mistGeo, mistMat); m.scale.set(R(14, 26), 1, R(10, 20)); m.position.set(x, R(-9, -3), z); m.rotation.y = R(0, TAU); g.add(m); n++; }
  // ---- every place gets its furniture: clusters of ice crystals, snow-capped rocks, tall crystal spikes,
  // kept off the middle so fights have room
  const clusters = [], boulders = [];
  const gt = place('gate'), clearOfCamp = (x, z) => !gt || Math.hypot(x - (gt.x - 2.5), z - (gt.z + 4)) > 4;   // the Ice Gate's camp keeps its ground
  for (const r of [...G.rooms, ...(G.polys || [])]) { const arena = r.id === 'throne', n = Math.round(r.r * (arena ? 0.7 : 0.9));
    for (let i = 0; i < n; i++) { const a = R(0, TAU), d = r.r * (arena ? R(0.8, 0.95) : R(0.45, 0.9)), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!inGlacier(x, z, 0.8) || !clearOfCamp(x, z)) continue; const k = Math.random();
      if (k < 0.65) for (let j = 0; j < 4; j++) clusters.push({ x: x + R(-0.5, 0.5), y: -0.1, z: z + R(-0.5, 0.5), s: R(0.45, 1.1), rx: R(-0.5, 0.5), ry: R(0, TAU), rz: R(-0.5, 0.5) });
      else if (k < 0.9) boulders.push({ x, y: R(0.2, 0.5), z, sx: R(0.6, 1.3), sy: R(0.5, 0.9), sz: R(0.6, 1.2), ry: R(0, TAU) });
      else for (let j = 0; j < 3; j++) clusters.push({ x: x + R(-0.4, 0.4), y: -0.1, z: z + R(-0.4, 0.4), s: R(1.2, 1.9), rx: R(-0.3, 0.3), ry: R(0, TAU), rz: R(-0.3, 0.3) }); } }   // a tall crystal spike
  g.add(many(SHARD, iceMat(0x8ccbe6), clusters));
  { const m = many(SNOWROCK, rockM, boulders), c = new THREE.Color(); boulders.forEach((_, i) => m.setColorAt(i, c.setHSL(0.6, 0.08, R(0.7, 0.95)))); g.add(m); }
  // ---- crystals that glow (the grotto, the geode, the Colossus's hall): emissive, with cool light pooled under them
  const glowing = [], pools = [];
  for (const [id, n, col] of [['grotto', 9, [0.1, 0.32, 0.46]], ['geode', 7, [0.22, 0.12, 0.42]], ['grotto_deep', 5, [0.1, 0.3, 0.44]], ['throne', 8, [0.12, 0.28, 0.44]], ['frost_hall', 4, [0.1, 0.28, 0.4]]]) {
    const r = place(id); if (!r) continue;
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-0.2, 0.2), d = r.r * R(0.72, 0.9), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d; if (!inGlacier(x, z, 0.3)) continue;
      glowing.push({ x, y: 0, z, s: R(1.0, 1.9), rx: R(-0.25, 0.25), ry: R(0, TAU), rz: R(-0.25, 0.25), purple: id === 'geode' }); pools.push({ x, z, r: 3.2, col, flick: 0 }); }
  }
  const glowMat = (hex, e) => new THREE.MeshStandardMaterial({ color: hex, emissive: e, emissiveIntensity: 1.6, roughness: 0.15, flatShading: true });
  g.add(many(SHARD, glowMat(0xbff2ff, 0x2a9ccc), glowing.filter(c => !c.purple)));
  g.add(many(SHARD, glowMat(0xe6ccff, 0x7a3ad0), glowing.filter(c => c.purple)));
  // ---- the frozen lake: wrecked fishing boats held in the ice, a broken hut, posts sticking up
  const wood = [], lake = (G.polys || [])[0];
  for (const [x, z, ry] of [[786, 12, 0.6], [812, -1, 2.1], [798, 4, -0.4]]) { if (!lake || !inGlacier(x, z, 1.2)) continue;
    wood.push({ x, y: 0.25, z, sx: 1.4, sy: 0.5, sz: 3.4, ry, rz: 0.15 }, { x: x + Math.sin(ry) * 0.2, y: 0.55, z: z + Math.cos(ry) * 0.2, sx: 0.12, sy: 1.6, sz: 0.12, ry }); }
  if (lake) for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = lake.x + Math.cos(a) * 30, z = lake.z + Math.sin(a) * 18.5; if (inPoly(lake.pts, x, z)) wood.push({ x, y: 0.6, z, sx: 0.18, sy: 1.2, sz: 0.18, rz: R(-0.2, 0.2) }); }
  g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0x5e4a3a, roughness: 0.9 }), wood));
  g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.95 }), wood.filter(w => w.sy < 1).map(w => ({ ...w, y: w.y + w.sy / 2 + 0.04, sy: 0.1, sx: w.sx * 0.85, sz: w.sz * 0.9 }))));   // snow lying on the boats
  // open water: dark, faintly moving, a rim of slush
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x1e5468, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88, depthWrite: false });
  for (const h of G.holes || []) if (!h.pts) { const w = new THREE.Mesh(new THREE.CircleGeometry(h.r, 32).rotateX(-Math.PI / 2), waterMat); w.position.set(h.x, 0.03, h.z); w.renderOrder = 1; g.add(w); }
  // ---- the crevasse: ice teeth leaning out over the drop on both sides, and the two bridges of packed ice across it
  const cre = (G.holes || []).find(h => h.pts), teeth = [];
  if (cre) for (let i = 0; i < cre.pts.length; i++) { const [ax, az] = cre.pts[i], [bx, bz] = cre.pts[(i + 1) % cre.pts.length];
    for (let k = 0; k < 4; k++) { const t = k / 4, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if ((G.bridges || []).some(b => Math.abs(z - b.z1) < b.w)) continue; teeth.push({ x, y: -0.6, z, s: R(0.8, 1.6), rx: R(-0.6, 0.6), ry: R(0, TAU), rz: R(-0.6, 0.6) }); } }
  g.add(many(SHARD, iceMat(0x7fbcd8), teeth));
  // the bridges: natural spans of rock over the drop, snow packed on top, rock bulging underneath, icicles hanging off
  const slabs = [], under = [], icicles = [];
  for (const b of G.bridges || []) { const L = Math.hypot(b.x2 - b.x1, b.z2 - b.z1), n = Math.ceil(L / 1.2);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = b.x1 + (b.x2 - b.x1) * t, z = b.z1 + (b.z2 - b.z1) * t, sag = Math.sin(t * Math.PI);
      slabs.push({ x, y: -0.1, z: z + R(-0.05, 0.05), sx: L / n * 1.02, sy: 0.24, sz: b.w + R(0, 0.2), ry: R(-0.04, 0.04) });
      const sy = 1.0 + (1 - sag) * 2.6; under.push({ x, y: -0.3 - sy, z, sx: L / n * 0.9 + 0.4, sy, sz: b.w * R(0.45, 0.55), ry: R(0, TAU) });
      if (Math.random() < 0.7) icicles.push({ x: x + R(-0.4, 0.4), y: -0.4, z: z + (Math.random() < 0.5 ? -1 : 1) * b.w * 0.45, s: R(0.5, 1.0), rx: Math.PI }); } }
  g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.9 }), slabs));
  g.add(many(SNOWROCK, rockM, under));
  g.add(many(SHARD, iceMat(0xcfeefa), icicles));
  // ---- the Frozen Falls: a cascade of ice down the east wall, mist at its foot
  const fl = place('falls'), fall = [];
  if (fl) for (let i = 0; i < 26; i++) { const a = R(-0.9, 0.9), d = fl.r + R(0.2, 2.5); fall.push({ x: fl.x + Math.cos(a) * d, y: R(0, 1.5), z: fl.z + Math.sin(a) * d, sx: R(1.2, 2.2), sy: R(3.5, 7), sz: R(0.9, 1.6), ry: R(0, TAU), rx: R(-0.15, 0.15) }); }
  g.add(many(SHARD, iceMat(0xd8f0fa, { emissiveIntensity: 0.4 }), fall.map(f => ({ ...f, s: undefined }))));   // (glowing less since 19 Nov 2026, so the sun shapes its facets)
  if (fl) for (let i = 0; i < 3; i++) out.emitters.push({ type: 'mist', zone: Z, pos: new THREE.Vector3(fl.x + fl.r - 2, 0.3, fl.z + (i - 1) * 4), rate: 5 });
  // ---- the Frozen Shrine: a ring of frozen statues (warriors held in the ice), an altar
  const sh = place('shrine'), statues = [];
  // warriors caught in the ice mid-swing, facing the altar, each held in a clear block: posed once and never animated
  const blocks = [];
  if (sh) {
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3, x = sh.x + Math.cos(a) * sh.r * 0.72, z = sh.z + Math.sin(a) * sh.r * 0.72, face = Math.atan2(-Math.cos(a), -Math.sin(a));
    const c = modelCharacter('frozen_warrior');
    if (c) { c.root.position.set(x, 0, z); c.root.rotation.y = face; c.swing(); c.update(0.22 + (i % 3) * 0.12, 0); c.root.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.add(c.root); }
    else statues.push({ x, y: 0.9, z, sx: 0.7, sy: 1.8, sz: 0.5, ry: -a });
    blocks.push({ x, y: -0.15, z, sx: 1.7, sy: 1.25, sz: 1.3, ry: face + R(-0.3, 0.3) }); }
  if (statues.length) g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0xa8c8d8, roughness: 0.25, transparent: true, opacity: 0.8 }), statues));
  g.add(many(SHARD, new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x15405c, emissiveIntensity: 0.6, roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.38, depthWrite: false, flatShading: true }), blocks, false));
  // the altar: two steps of dark stone, snow lying on top, a crystal glowing on it
  g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0x66707e, roughness: 0.85 }), [{ x: sh.x, y: 0.12, z: sh.z, sx: 3.2, sy: 0.24, sz: 2.0 }, { x: sh.x, y: 0.55, z: sh.z, sx: 2.2, sy: 0.7, sz: 1.2 }]));
  g.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0xe2eaf0, roughness: 0.95 }), [{ x: sh.x, y: 0.93, z: sh.z, sx: 2.1, sy: 0.08, sz: 1.1 }, { x: sh.x - 1.1, y: 0.26, z: sh.z, sx: 0.9, sy: 0.05, sz: 1.9 }]));
  g.add(many(SHARD, glowMat(0xbff2ff, 0x2a9ccc), [{ x: sh.x, y: 0.95, z: sh.z, s: 0.7, ry: 0.4 }, { x: sh.x + 0.3, y: 0.95, z: sh.z + 0.15, s: 0.45, rz: 0.4 }, { x: sh.x - 0.3, y: 0.95, z: sh.z - 0.1, s: 0.4, rz: -0.35 }]));
  pools.push({ x: sh.x, z: sh.z, r: 5, col: [0.12, 0.3, 0.46], flick: 0 });
  }
  // ---- the Colossus's hall: a ring of tall ice pillars and a throne of piled shards
  const th = place('throne'), pillars = [];
  if (th) {
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = th.x + Math.cos(a) * th.r * 0.88, z = th.z + Math.sin(a) * th.r * 0.88; if (!inGlacier(x, z, 0.4)) continue; pillars.push({ x, y: 0, z, s: R(2.8, 3.6) }); }
  g.add(many(SHARD, iceMat(0xd8f4ff), pillars));
  for (const r of [th.r * 0.5, th.r * 0.56]) { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.08, r, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending })); ring.position.set(th.x, 0.05, th.z); g.add(ring); }
  }
  // ---- the Ice Gate: the last camp before the ice, a tent, crates and a barrel round a campfire (the game's own props),
  // its fire the one warm light in the glacier: a real light, flickering (a single one: PERFORMANCE.md)
  const gate = place('gate'); let camp = null;
  if (gate) {
    const fx = gate.x - 1, fz = gate.z + 3.6, put = (type, x, z, ry, s = 1) => { const o = propInstance(type, x, z, ry, s); if (o) { o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); g.add(o); } };
    put('campfire', fx, fz, 0.4); put('tent', gate.x - 4.2, gate.z + 4.4, 0.5, 0.9); put('crate', gate.x + 2.4, gate.z + 4.6, 0.3); put('crate', gate.x + 3.1, gate.z + 3.8, 1.1, 0.8); put('barrel', gate.x - 5.2, gate.z + 1.8, 0);
    out.emitters.push({ type: 'fire', zone: Z, pos: new THREE.Vector3(fx, 0.35, fz), rate: 22, scale: 0.6 }, { type: 'ember', zone: Z, pos: new THREE.Vector3(fx, 0.6, fz), rate: 2 });
    pools.push({ x: fx, z: fz, r: 4.5, col: [0.32, 0.15, 0.05], flick: 1 });
    camp = new THREE.PointLight(0xff9548, 8, 11, 1.8); camp.position.set(fx, 1.2, fz); g.add(camp);
  }
  const prints = DT ? footprints(G, g) : null;
  { let t = 0; g.userData.tick = (dt, at, hero) => { t += dt; if (camp) camp.intensity = 8 * (1 - 0.13 * Math.sin(t * 9) * Math.sin(t * 5.3) - 0.06 * Math.sin(t * 23)); prints?.(dt, hero); }; }   // src/main.js calls it while you're here
  // light pooled under the glowing crystals, and the daylight at the Ice Gate (half as strong since 19 Nov 2026: with the
  // dimmer sky light they read as loud discs)
  for (const q of pools) if (q.flick === 0) q.col = q.col.map(v => v * 0.5);
  g.add(lightPools(pools, uTime));
  // snow falling everywhere you look, and a few drifting ice motes
  out.emitters.push({ type: 'snow', zone: Z, pos: out.motesPos || new THREE.Vector3(), rate: 70, r: 18 });
  out.emitters.push({ type: 'gust', zone: Z, pos: out.motesPos || new THREE.Vector3(), rate: 40, r: 14 });   // and blown low along the ground
  if (G.braziers?.length || G.gates?.length) out.glacierObj = objectives(g, out, G);   // the objectives, where a dungeon has them (Frostfang Glacier)
  // the way out: back through the Ice Gate
  const E = G.exit;
  const glow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a3a48, emissive: 0x000000, transparent: true, opacity: 0.3 })); glow.position.set(E.x, 0.06, E.z); g.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3.4), new THREE.MeshBasicMaterial({ visible: false })); pick.position.set(E.x, 1.5, E.z); g.add(pick);
  out.pickables.push({ mesh: pick, kind: 'portal', id: `${G.key}-out`, label: `Leave ${G.key === 'glacier' ? 'the glacier' : G.name}`, glow });
  g.traverse(o => { if (o.isMesh && o.material?.transparent) (out.noAO ||= []).push(o); });
  g.visible = false;
  return g;
}
