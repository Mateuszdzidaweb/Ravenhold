// Frostfang Glacier's inside (moved out of src/render/glacier.js): the land, the floor, the furnishings and the
// objectives of any dungeon with the 'ice' theme. Loaded only when someone first goes into one
// (src/game/places/dungeon-scenes.js), so its code isn't in the first download; the ice cave's mouth on the main map
// stays in glacier.js.
import * as THREE from 'three';
import { dungeonTextures } from '../textures.js';
import { GLACIER } from '../../../shared/glacier.js';
import { drawDungeon, inPoly, insideShape } from '../../../shared/dshape.js';
import { many, lightPools } from '../cave.js';
import { modelCharacter } from '../models.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  R,
  TAU,
  placeIn,
  BOX,
  SHARD,
  ROCK,
  SNOWROCK,
  snowRockMat as rockMat,
  TRI_GLSL,
  PINE,
  hash,
  noise,
  iceMat as plainIceMat,
  chunked,
} from '../glacier.js';
import { propInstance } from '../models.js';

// ---------------------------------------------------------------- the new look (improve the frost
// dungeon too). It was pale and flat: snow with no texture, low-poly boulders in flat colours, a soft blue light that
// washed the shadows out. Now (Dark fantasy; PERFORMANCE.md has the numbers):
// - light: a low, warm winter sun and a dim blue sky light, so the sun's shadows lie deep blue on the snow
// (lighting.js);
//  - snow: wind ripples and grain in a small normal map made here (no download), so the low sun picks them out;
// - rock: the wilds' photographed rock (shared with them) projected from three sides onto the cliffs, crags and
// boulders,
//    the snow on their tops kept white;
//  - ice: dark blue at the foot, bright at the tips, a pale rim where it turns away from you;
//  - the Ice Gate: a frozen camp (a tent, crates, a barrel) round a campfire, the one warm light in the glacier.
// wind-rippled snow, 256 px, tiling: ripples bent by a slower wave, and grain; its normals packed into a texture
function snowNormals() {
  const N = 256;
  const h = new Float32Array(N * N);
  const grain = new Float32Array(64 * 64);
  for (let index = 0; index < grain.length; index++) {
    grain[index] = Math.random();
  }
  const gv = (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const a = (i, j) => grain[(j & 63) * 64 + (i & 63)];
    return (
      (a(xi, yi) * (1 - fx) + a(xi + 1, yi) * fx) * (1 - fy) + (a(xi, yi + 1) * (1 - fx) + a(xi + 1, yi + 1) * fx) * fy
    );
  };
  for (let j = 0; j < N; j++) {
    for (let index = 0; index < N; index++) {
      const u = index / N;
      const v = j / N;
      const rip = Math.sin(
        TAU * (u * 2 + v * 7) + 1.6 * Math.sin(TAU * (u * 3 - v * 1)) + 0.8 * Math.sin(TAU * (v * 2 + u * 1)),
      );
      h[j * N + index] = 0.55 * Math.pow(0.5 + 0.5 * rip, 1.6) + 0.35 * gv(u * 64, v * 64) + 0.12 * gv(u * 16, v * 16);
    }
  }
  const data = new Uint8Array(N * N * 4);
  const at = (i, j) => h[((j + N) % N) * N + ((i + N) % N)];
  for (let j = 0; j < N; j++) {
    for (let index = 0; index < N; index++) {
      const dx = (at(index + 1, j) - at(index - 1, j)) * 2.2;
      const dy = (at(index, j + 1) - at(index, j - 1)) * 2.2;
      const distance = Math.hypot(dx, dy, 1);
      const k = (j * N + index) * 4;
      data[k] = ((-dx / distance) * 0.5 + 0.5) * 255;
      data[k + 1] = ((-dy / distance) * 0.5 + 0.5) * 255;
      data[k + 2] = ((1 / distance) * 0.5 + 0.5) * 255;
      data[k + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, N, N);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// ice: deep blue at the foot, bright at the tips (the SHARD shape stands 0 to 1.8 high), a pale rim where it turns
// away. Dark fantasy: the ice scan (ICE_TEX, set by buildGlacier) projected from three sides in the world: cracked
// plates through it
let ICE_TEX = null;
const TRI_ICE = `vec3 triIce(sampler2D t, vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= w.x + w.y + w.z; vec3 q = p / 3.0;
  return (texture2D(t, q.zy).rgb * w.x + texture2D(t, q.xz).rgb * w.y + texture2D(t, q.xy).rgb * w.z) / 0.0937; }`; // over the scan's mean (tools/glacier_textures.py)

function iceMat(hex, o = {}) {
  const material = plainIceMat(hex, o);
  const T = ICE_TEX;
  material.onBeforeCompile = shader => {
    if (T) shader.uniforms.uIce = { value: T.map };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vIceY;' + (T ? ' varying vec3 vIp; varying vec3 vIn;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vIceY = position.y;' +
          (T
            ? `
  { mat4 mm = modelMatrix;
  #ifdef USE_INSTANCING
    mm = mm * instanceMatrix;
  #endif
    vIp = (mm * vec4(transformed, 1.0)).xyz; vIn = normalize(mat3(mm) * objectNormal); }`
            : ''),
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying float vIceY;' +
          (T ? ' varying vec3 vIp; varying vec3 vIn; uniform sampler2D uIce;\n' + TRI_ICE : ''),
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n  float iy = smoothstep(0.0, 1.8, vIceY); diffuseColor.rgb *= 0.45 + 0.75 * iy;' +
          (T ? '\n  diffuseColor.rgb *= mix(vec3(1.0), triIce(uIce, vIp, normalize(vIn)), 0.6);' : ''),
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
  { float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); totalEmissiveRadiance += vec3(0.55, 0.8, 1.0) * (fr * 0.55 + iy * 0.12); }`,
      );
  };
  material.customProgramCacheKey = () => (T ? 'iceShardT' : 'iceShard');
  return material;
}

// ---------------------------------------------------------------- the glacier
// the floor: packed snow over the walkable ground, the lake's blue ice with cracks, open water black-blue, the crevasse
// falling away to deep blue; snow drifts and sastrugi streaks. Drawn sharp, blurred once (never filter many shapes)
function floorTexture(G, photo) {
  const bounds = G.bounds;
  const S = 4;
  const W = Math.round((bounds.maxX - bounds.minX) * S);
  const H = Math.round((bounds.maxZ - bounds.minZ) * S);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const P = (x, z) => [(x - bounds.minX) * S, (z - bounds.minZ) * S];
  // outside the paths the land's own colours (terrain) do the work
  context.fillStyle = '#e4ebf0';
  context.fillRect(0, 0, W, H);
  drawDungeon(context, { ...G, holes: [] }, P, S, '#7d92a2', null, 1.2);
  drawDungeon(context, { ...G, holes: [] }, P, S, '#a6b6c2', null, -0.4);
  context.globalCompositeOperation = 'source-atop';
  // wind streaks and drifts
  for (let index = 0; index < 900; index++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const l = R(20, 70);
    context.strokeStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(150,175,195,0.16)';
    context.lineWidth = R(1, 3);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + l, y + l * 0.18);
    context.stroke();
  }
  for (let index = 0; index < 260; index++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = R(10, 40);
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, r);
    radialGradient.addColorStop(0, 'rgba(240,248,255,0.3)');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // blue hollows
  for (let index = 0; index < 160; index++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    const r = R(14, 50);
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, r);
    radialGradient.addColorStop(0, 'rgba(60,90,120,0.22)');
    radialGradient.addColorStop(1, 'rgba(60,90,120,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // trodden trails along the ways between places: a faint bluish rut down the middle (fainter under the trodden-snow
  // scan: trailMask)
  context.lineCap = 'round';
  const ra = photo ? 0.4 : 1;
  for (const tunnel of G.tunnels) {
    const [x1, y1] = P(tunnel.x1, tunnel.z1);
    const [x2, y2] = P(tunnel.x2, tunnel.z2);
    for (const [w, a] of [
      [1.6, 0.1],
      [0.7, 0.14],
    ]) {
      context.strokeStyle = `rgba(90,115,140,${a * ra})`;
      context.lineWidth = w * S;
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }
    const n = Math.hypot(x2 - x1, y2 - y1) / 3;
    for (let index = 0; index < n; index++) {
      const t2 = index / n;
      const px = x1 + (x2 - x1) * t2 + R(-2, 2);
      const py = y1 + (y2 - y1) * t2 + R(-2, 2);
      context.fillStyle = `rgba(70,95,120,${0.3 * ra})`;
      context.fillRect(px, py, 1.5, 2);
    }
  }
  context.globalCompositeOperation = 'source-over';
  // the lake: clear blue ice, darker in the middle, white frost at the shore, cracks
  const lake = (G.polys || [])[0];
  if (lake) {
    context.save();
    context.beginPath();
    lake.pts.forEach(([x, z], index) => {
      const [p, q] = P(x, z);
      if (index) context.lineTo(p, q);
      else context.moveTo(p, q);
    });
    context.closePath();
    context.clip();
    const [lx, lz] = P(lake.x, lake.z);
    const radialGradient = context.createRadialGradient(lx, lz, 0, lx, lz, lake.r * 1.5 * S);
    radialGradient.addColorStop(0, '#2e5a70');
    radialGradient.addColorStop(0.65, '#4c7c92');
    radialGradient.addColorStop(1, '#9ab8c6');
    context.fillStyle = radialGradient;
    context.fillRect(0, 0, W, H);
    context.strokeStyle = 'rgba(235,248,255,0.55)';
    context.lineWidth = 1.4;
    for (let index = 0; index < 70; index++) {
      let [x, y] = P(lake.x + R(-30, 30), lake.z + R(-18, 18));
      let ang = R(0, TAU);
      context.beginPath();
      context.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        ang += R(-0.6, 0.6);
        x += Math.cos(ang) * R(8, 22);
        y += Math.sin(ang) * R(8, 22);
        context.lineTo(x, y);
      }
      context.stroke();
    }
    context.restore();
  }
  // the Colossus's hall and the Frost Hall: floors of old blue ice, rings of frost runes, cracks running out from the
  // middle
  for (const [id, k] of [
    ['throne', 1],
    ['frost_hall', 0.7],
    ['shrine', 0.6],
  ]) {
    const r = G.rooms.find(q => q.id === id);
    if (!r) continue;
    const [x, y] = P(r.x, r.z);
    const rr = r.r * S;
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, rr * 0.9);
    radialGradient.addColorStop(0, '#24506a');
    radialGradient.addColorStop(0.7, '#3e7290');
    radialGradient.addColorStop(1, 'rgba(120,160,185,0)');
    context.globalAlpha = k;
    context.fillStyle = radialGradient;
    context.beginPath();
    context.arc(x, y, rr * 0.9, 0, TAU);
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = 'rgba(200,236,255,0.7)';
    context.lineWidth = 2.5;
    for (const f of [0.38, 0.62]) {
      context.beginPath();
      context.arc(x, y, rr * f, 0, TAU);
      context.stroke();
    }
    // runes
    context.fillStyle = 'rgba(200,236,255,0.75)';
    for (let index = 0; index < 16; index++) {
      const a = (index / 16) * TAU;
      context.save();
      context.translate(x + Math.cos(a) * rr * 0.5, y + Math.sin(a) * rr * 0.5);
      context.rotate(a);
      context.fillRect(-1.5, -6, 3, 12);
      context.fillRect(-5, -1.5, 10, 3);
      context.restore();
    }
    context.strokeStyle = 'rgba(225,245,255,0.5)';
    context.lineWidth = 1.3;
    for (let index = 0; index < 14; index++) {
      let px = x;
      let py = y;
      let ang = R(0, TAU);
      context.beginPath();
      context.moveTo(px, py);
      for (let j = 0; j < 5; j++) {
        ang += R(-0.5, 0.5);
        px += Math.cos(ang) * rr * 0.17;
        py += Math.sin(ang) * rr * 0.17;
        context.lineTo(px, py);
      }
      context.stroke();
    }
  }
  // open water and the crevasse
  for (const hole of G.holes || []) {
    if (hole.pts) {
      const hx = hole.pts.map(point => point[0]);
      const x0 = Math.min(...hx);
      const x1 = Math.max(...hx);
      context.save();
      context.beginPath();
      hole.pts.forEach(([x, z], index) => {
        const [p, q] = P(x, z);
        if (index) context.lineTo(p, q);
        else context.moveTo(p, q);
      });
      context.closePath();
      context.clip();
      const linearGradient = context.createLinearGradient(P(x0, 0)[0], 0, P(x1, 0)[0], 0);
      linearGradient.addColorStop(0, '#2a5a78');
      linearGradient.addColorStop(0.25, '#0a1e2c');
      linearGradient.addColorStop(0.5, '#02070c');
      linearGradient.addColorStop(0.75, '#0a1e2c');
      linearGradient.addColorStop(1, '#2a5a78');
      context.fillStyle = linearGradient;
      context.fillRect(0, 0, W, H);
      context.restore();
      continue;
    }
    const [x, y] = P(hole.x, hole.z);
    const r = hole.r * S;
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, r * 1.15);
    radialGradient.addColorStop(0, '#061822');
    radialGradient.addColorStop(0.8, '#0c2a3a');
    radialGradient.addColorStop(0.92, '#d8eef8');
    radialGradient.addColorStop(1, 'rgba(216,238,248,0)');
    context.fillStyle = radialGradient;
    context.beginPath();
    context.arc(x, y, r * 1.15, 0, TAU);
    context.fill();
  }
  const b = document.createElement('canvas');
  b.width = W;
  b.height = H;
  const bx = b.getContext('2d');
  bx.filter = 'blur(1.2px)';
  bx.drawImage(canvas, 0, 0);
  const texture = new THREE.CanvasTexture(b);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Dark fantasy's snow scans: where the trodden-snow scan lies and which way, 2 px a metre, read by the land's shader.
// R: the trails along the ways between places (soft-edged), G: the ice floors (the lake, the Colossus's hall, the Frost
// Hall, the shrine: no snow there), B: the way's direction (its angle over pi, so the boot prints run along it). Drawn
// sharp, blurred once
function trailMask(G) {
  const bounds = G.bounds;
  const S = 2;
  const W = Math.round((bounds.maxX - bounds.minX) * S);
  const H = Math.round((bounds.maxZ - bounds.minZ) * S);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const P = (x, z) => [(x - bounds.minX) * S, (z - bounds.minZ) * S];
  context.fillStyle = '#000';
  context.fillRect(0, 0, W, H);
  context.lineCap = 'round';
  for (const [w, r] of [
    [2.6, 120],
    [1.5, 255],
  ]) {
    for (const tunnel of G.tunnels) {
      const [x1, y1] = P(tunnel.x1, tunnel.z1);
      const [x2, y2] = P(tunnel.x2, tunnel.z2);
      let angle = Math.atan2(tunnel.z2 - tunnel.z1, tunnel.x2 - tunnel.x1);
      if (angle < 0) angle += Math.PI;
      if (angle >= Math.PI) angle -= Math.PI;
      context.strokeStyle = `rgb(${r},0,${Math.round((angle / Math.PI) * 255)})`;
      context.lineWidth = w * S;
      context.beginPath();
      context.moveTo(x1, y1);
      context.lineTo(x2, y2);
      context.stroke();
    }
  }
  context.globalCompositeOperation = 'lighter';
  context.fillStyle = 'rgb(0,255,0)';
  const lake = (G.polys || [])[0];
  if (lake) {
    context.beginPath();
    lake.pts.forEach(([x, z], index) => {
      const [p, q] = P(x, z);
      if (index) context.lineTo(p, q);
      else context.moveTo(p, q);
    });
    context.closePath();
    context.fill();
    // (a faint band past the shore: the frost rim)
    context.lineJoin = 'round';
    for (const [w, a] of [
      [3.2, 0.12],
      [1.8, 0.14],
    ]) {
      context.strokeStyle = `rgba(0,255,0,${a})`;
      context.lineWidth = w * S;
      context.stroke();
    }
  }
  for (const [id, k] of [
    ['throne', 1],
    ['frost_hall', 0.7],
    ['shrine', 0.6],
  ]) {
    const r = G.rooms.find(q => q.id === id);
    if (!r) continue;
    const [x, y] = P(r.x, r.z);
    const rr = r.r * S * 0.9;
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, rr);
    radialGradient.addColorStop(0, `rgba(0,255,0,${k})`);
    radialGradient.addColorStop(0.7, `rgba(0,255,0,${k})`);
    radialGradient.addColorStop(1, 'rgba(0,255,0,0)');
    context.fillStyle = radialGradient;
    context.beginPath();
    context.arc(x, y, rr, 0, TAU);
    context.fill();
  }
  const b = document.createElement('canvas');
  b.width = W;
  b.height = H;
  const bx = b.getContext('2d');
  bx.filter = 'blur(1.5px)';
  bx.drawImage(canvas, 0, 0);
  // (row 0 at minZ, as the shader reads it)
  const texture = new THREE.CanvasTexture(b);
  texture.flipY = false;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

// ---- the land round the paths (after the snowy cliffs of Diablo IV): one height-mapped mesh. The walkable
// ground is flat at 0; beyond it the land rises in snow-capped rock cliffs on the far side (away from the camera, which
// looks from +x +z, so they never hide the hero) and drops into misty chasms on the near side; the crevasse is a real
// drop. Heights come from each point's distance to the paths (a distance transform on a 0.5 m grid), so cliffs follow
// every edge.
export function terrain(G = GLACIER) {
  const bounds = G.bounds;
  const pad = 26;
  const s = 0.5;
  const x0 = bounds.minX - pad;
  const z0 = bounds.minZ - pad;
  const nx = Math.ceil((bounds.maxX - bounds.minX + 2 * pad) / s) + 1;
  const nz = Math.ceil((bounds.maxZ - bounds.minZ + 2 * pad) / s) + 1;
  const cre = (G.holes || []).find(hole => hole.pts);
  const D = new Float32Array(nx * nz);
  const INF = 1e9;
  const polys = G.polys || [];
  for (let j = 0; j < nz; j++) {
    for (let index = 0; index < nx; index++) {
      const x = x0 + index * s;
      const z = z0 + j * s;
      const walk =
        (insideShape(G.rooms, G.tunnels, x, z) || polys.some(polygon => inPoly(polygon.pts, x, z))) &&
        !(cre && inPoly(cre.pts, x, z));
      D[j * nx + index] = walk ? 0 : INF;
    }
  }
  // two-pass chamfer distance, in metres
  const a = s;
  const b = s * Math.SQRT2;
  for (let j = 0; j < nz; j++) {
    for (let index = 0; index < nx; index++) {
      const k = j * nx + index;
      let d = D[k];
      if (!d) continue;
      if (index > 0) d = Math.min(d, D[k - 1] + a);
      if (j > 0) {
        d = Math.min(d, D[k - nx] + a);
        if (index > 0) d = Math.min(d, D[k - nx - 1] + b);
        if (index < nx - 1) d = Math.min(d, D[k - nx + 1] + b);
      }
      D[k] = d;
    }
  }
  for (let j = nz - 1; j >= 0; j--) {
    for (let index = nx - 1; index >= 0; index--) {
      const k = j * nx + index;
      let d = D[k];
      if (!d) continue;
      if (index < nx - 1) d = Math.min(d, D[k + 1] + a);
      if (j < nz - 1) {
        d = Math.min(d, D[k + nx] + a);
        if (index < nx - 1) d = Math.min(d, D[k + nx + 1] + b);
        if (index > 0) d = Math.min(d, D[k + nx - 1] + b);
      }
      D[k] = d;
    }
  }
  const dist = (x, z) => {
    const i = Math.max(1, Math.min(nx - 2, Math.round((x - x0) / s)));
    const j = Math.max(1, Math.min(nz - 2, Math.round((z - z0) / s)));
    return [D[j * nx + i], D[j * nx + i + 1] - D[j * nx + i - 1], D[(j + 1) * nx + i] - D[(j - 1) * nx + i]];
  };
  // height at a point: rise (strata ledges) or fall (a cliff, then a slope down to a forest far below), by which way
  // the edge faces
  const height = (x, z) => {
    const [d, gx, gz] = dist(x, z);
    if (d <= 0.15) return [0, d, 0];
    const gl = Math.hypot(gx, gz) || 1;
    const face = ((gx + gz) / gl) * 0.7071 + (noise(x * 0.05, z * 0.05) - 0.5) * 0.9;
    let w = THREE.MathUtils.smoothstep(face, -0.15, 0.3);
    if (cre && inPoly(cre.pts, x, z)) w = 1;
    const tall = 6 + 10 * noise(x * 0.07 + 9, z * 0.07);
    const t = (tall * THREE.MathUtils.smoothstep(d, 0.2, 4)) / 2.4;
    const up =
      (Math.floor(t) + THREE.MathUtils.smoothstep(t - Math.floor(t), 0.3, 1)) * 2.4 +
      noise(x * 0.4, z * 0.4) * 0.6 * Math.min(1, d / 3);
    const down =
      -8 * THREE.MathUtils.smoothstep(d, 0.2, 1.5) -
      12 * THREE.MathUtils.smoothstep(d, 3, 20) +
      noise(x * 0.2, z * 0.2) * 1.5 * Math.min(1, d / 6);
    return [up + (down - up) * w, d, w];
  };
  // the mesh, 1 m apart; colours: white where it's flat (the paths, where the floor texture shows), snow on gentle
  // tops, dark banded rock on steep faces, sinking into blue murk the deeper it goes
  const S = 1;
  const mx = Math.round(((nx - 1) * s) / S) + 1;
  const mz = Math.round(((nz - 1) * s) / S) + 1;
  const W = (mx - 1) * S;
  const H = (mz - 1) * S;
  const geo = new THREE.PlaneGeometry(W, H, mx - 1, mz - 1).rotateX(-Math.PI / 2);
  geo.translate(x0 + W / 2, 0, z0 + H / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const flat = [];
  for (let index = 0; index < pos.count; index++) {
    const x = pos.getX(index);
    const z = pos.getZ(index);
    const [h, d] = height(x, z);
    pos.setY(index, h);
    flat.push(d <= 0.15);
    uv.setXY(
      index,
      (x - bounds.minX) / (bounds.maxX - bounds.minX),
      1 - (z - bounds.minZ) / (bounds.maxZ - bounds.minZ),
    );
  }
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const snow = [0.86, 0.9, 0.95];
  const murk = [0.12, 0.17, 0.24];
  for (let index = 0; index < pos.count; index++) {
    const x = pos.getX(index);
    const y = pos.getY(index);
    const z = pos.getZ(index);
    let c;
    if (flat[index]) {
      c = [1, 1, 1];
    } else {
      const band = 0.8 + 0.2 * Math.sin(y * 3.1 + noise(x * 0.3, z * 0.3) * 4);
      const k = THREE.MathUtils.smoothstep(nrm.getY(index) + (noise(x * 0.5, z * 0.5) - 0.5) * 0.3, 0.72, 0.9);
      // some faces are old glacier ice instead of rock: pale blue, banded with the years
      const icy = THREE.MathUtils.smoothstep(noise(x * 0.045 + 50, z * 0.045 - 20), 0.58, 0.68);
      const rock = [0.25 * band, 0.29 * band, 0.35 * band].map(
        (v, index) => v + ([0.36, 0.6, 0.74][index] * (0.85 + 0.15 * band) - v) * icy,
      );
      c = rock.map((v, index) => v + (snow[index] - v) * k);
      const deep = THREE.MathUtils.smoothstep(-y, 1, 17);
      c = c.map((v, index) => v + (murk[index] - v) * deep * 0.85);
    }
    col.set(c, index * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return { geo, height: (x, z) => height(x, z)[0], info: height };
}

// ---- the objectives (milestone 1): three iron braziers on the lake, frosted over until lit, and the Ice Wall. Their
// state
// comes from the server (me.dg: br, open) through set; the fire is the shared particle pool, the glow one additive disc
// each, the wall one instanced mesh per barrier. No lights.
function objectives(g, out, G) {
  const glowTex = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const x = canvas.getContext('2d');
    const radialGradient = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    radialGradient.addColorStop(0, 'rgba(255,170,90,1)');
    radialGradient.addColorStop(0.4, 'rgba(255,110,40,0.5)');
    radialGradient.addColorStop(1, 'rgba(255,80,20,0)');
    x.fillStyle = radialGradient;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  })();
  const stone = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.85, flatShading: true });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2a2624, roughness: 0.6, metalness: 0.6, flatShading: true });
  const makeBrazier = (B, i) => {
    const group = new THREE.Group();
    group.position.set(B.x, 0, B.z);
    g.add(group);
    const add = (geo, mat, y) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = y;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    add(new THREE.CylinderGeometry(0.42, 0.55, 0.7, 7), stone, 0.35);
    add(new THREE.CylinderGeometry(0.16, 0.24, 0.35, 6), iron, 0.86);
    add(new THREE.CylinderGeometry(0.78, 0.38, 0.38, 10, 1, true), iron, 1.18).material.side = THREE.DoubleSide;
    for (let k = 0; k < 4; k++) {
      const leg = add(new THREE.BoxGeometry(0.09, 0.5, 0.09), iron, 1.0);
      leg.position.set(Math.cos((k * Math.PI) / 2) * 0.5, 1.0, Math.sin((k * Math.PI) / 2) * 0.5);
      leg.rotation.z = Math.cos((k * Math.PI) / 2) * 0.5;
      leg.rotation.x = -Math.sin((k * Math.PI) / 2) * 0.5;
    }
    const coalMat = new THREE.MeshStandardMaterial({
      color: 0x1a1412,
      emissive: 0x2a0a02,
      emissiveIntensity: 0.4,
      roughness: 0.9,
      flatShading: true,
    });
    add(new THREE.SphereGeometry(0.62, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1), coalMat, 1.12);
    const frost = add(
      new THREE.SphereGeometry(0.66, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1),
      new THREE.MeshStandardMaterial({ color: 0xe6eef4, roughness: 0.95, flatShading: true }),
      1.1,
    ); // a mound of snow in the cold bowl, over the coals
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    glow.position.set(B.x, 0.06, B.z);
    g.add(glow);
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: glowTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    );
    halo.position.set(B.x, 1.7, B.z);
    g.add(halo);
    const em = { type: 'fire', zone: G.key, pos: new THREE.Vector3(B.x, 1.3, B.z), rate: 0, scale: 0.9 };
    out.emitters.push(em);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2, 1.6), new THREE.MeshBasicMaterial({ visible: false }));
    pick.position.set(B.x, 1, B.z);
    g.add(pick);
    pick.userData.brazier = i;
    return { pick, coalMat, frost, glow, halo, em, lit: false };
  };
  const light = (b, lit) => {
    b.lit = lit;
    b.em.rate = lit ? 34 : 0;
    b.coalMat.emissive.set(lit ? 0xff5a14 : 0x2a0a02);
    b.coalMat.emissiveIntensity = lit ? 2.2 : 0.4;
    b.frost.visible = !lit;
    b.glow.material.opacity = lit ? 0.6 : 0;
    b.halo.material.opacity = lit ? 0.45 : 0;
  };
  const braziers = (G.braziers || []).map(makeBrazier);
  // the Colossus's hall: four braziers that always burn (his ice armour melts beside them)
  const hall = (G.hallBraziers || []).map(hallBrazier => {
    const brazier = makeBrazier(hallBrazier, -1);
    brazier.pick.removeFromParent();
    light(brazier, true);
    return brazier;
  });
  // the Ice Wall: blocks of clear blue ice across each barrier, jagged spikes along the top; bottoms at y = 0 so it can
  // sink
  const BLOCK = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const wallMat = iceMat(0xbfe6ff, {
    emissive: 0x1a4a6a,
    emissiveIntensity: 0.7,
    roughness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  const sealMat = iceMat(0x8cb8ff, {
    emissive: 0x2a5ab0,
    emissiveIntensity: 1.1,
    roughness: 0.08,
    transparent: true,
    opacity: 0.9,
  });
  const runeOff = new THREE.MeshStandardMaterial({
    color: 0x1c2a3a,
    emissive: 0x0a1420,
    roughness: 0.6,
    flatShading: true,
  });
  const runeOn = new THREE.MeshStandardMaterial({
    color: 0xbff2ff,
    emissive: 0x40b8ff,
    emissiveIntensity: 2.2,
    roughness: 0.2,
    flatShading: true,
  });
  const walls = (G.gates || []).map(gate => {
    const grp = new THREE.Group();
    g.add(grp);
    const blocks = [];
    const spikes = [];
    const runes = [];
    for (const segment of gate.segs) {
      const distance = Math.hypot(segment.x2 - segment.x1, segment.z2 - segment.z1);
      const n = Math.ceil(distance / 1.05);
      const ry = Math.atan2(segment.x2 - segment.x1, segment.z2 - segment.z1) + Math.PI / 2;
      for (let index = 0; index <= n; index++) {
        const k = index / n;
        const x = segment.x1 + (segment.x2 - segment.x1) * k;
        const z = segment.z1 + (segment.z2 - segment.z1) * k;
        const h = R(2.6, 3.8);
        blocks.push({
          x: x + R(-0.15, 0.15),
          y: 0,
          z: z + R(-0.15, 0.15),
          sx: R(1.1, 1.4),
          sy: h,
          sz: gate.w * R(0.9, 1.15),
          ry: ry + R(-0.12, 0.12),
          rz: R(-0.05, 0.05),
        });
        spikes.push({
          x: x + R(-0.3, 0.3),
          y: h - 0.4,
          z: z + R(-0.3, 0.3),
          s: R(0.6, 1.1),
          rx: R(-0.3, 0.3),
          ry: R(0, TAU),
          rz: R(-0.3, 0.3),
        });
      }
    }
    const mat = gate.opens === 'runes' ? sealMat : wallMat;
    grp.add(many(BLOCK, mat, blocks));
    grp.add(many(SHARD, mat, spikes));
    // three rune stones set in each face of the seal: they light as you gather the runes
    if (gate.opens === 'runes') {
      for (const segment of gate.segs) {
        for (let k = 0; k < 3; k++) {
          const distance = Math.hypot(segment.x2 - segment.x1, segment.z2 - segment.z1);
          const nx = -(segment.z2 - segment.z1) / distance;
          const nz = (segment.x2 - segment.x1) / distance;
          const boss = G.boss;
          const mx = (segment.x1 + segment.x2) / 2;
          const mz = (segment.z1 + segment.z2) / 2;
          const side =
            // on the face you walk up to (away from his hall)
            Math.hypot(mx + nx - boss.x, mz + nz - boss.z) > Math.hypot(mx - nx - boss.x, mz - nz - boss.z) ? 1 : -1;
          const f = 0.3 + k * 0.2;
          const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), runeOff);
          mesh.scale.y = 1.5;
          mesh.position.set(
            segment.x1 + (segment.x2 - segment.x1) * f + nx * side * (gate.w / 2 + 0.35),
            1.9,
            segment.z1 + (segment.z2 - segment.z1) * f + nz * side * (gate.w / 2 + 0.35),
          );
          grp.add(mesh);
          runes.push({ m: mesh, k });
        }
      }
    }
    return { gate, grp, open: false, melt: 0, pts: blocks.map(block => [block.x, block.z]), runes };
  });
  return {
    braziers,
    walls,
    hall,
    // the server's state: br = lit flags, open = ids of opened gates. `fresh`: show it as it is, no effects (just went
    // in)
    set(ob, fresh) {
      braziers.forEach((brazier, index) => {
        const lit = !!ob?.br?.[index];
        if (lit !== brazier.lit) light(brazier, lit);
      });
      walls.forEach(wall => {
        for (const rune of wall.runes) {
          rune.m.material = rune.k < (ob?.ru || 0) ? runeOn : runeOff;
        }
        const open = !!ob?.open?.includes(wall.gate.id);
        if (open === wall.open) return;
        wall.open = open;
        if (!open) {
          wall.grp.visible = true;
          wall.grp.scale.y = 1;
          wall.melt = 0;
        } else if (fresh) {
          wall.grp.visible = false;
        } else {
          wall.melt = 0.0001;
        }
      });
    },
    // the wall sinking and clearing as it melts (2.5 s)
    tick(dt, time, camera) {
      for (const wall of walls) {
        if (wall.melt > 0 && wall.grp.visible) {
          wall.melt += dt / 2.5;
          const k = Math.min(1, wall.melt);
          wall.grp.scale.y = 1 - k * k;
          wall.grp.position.y = -k * 0.3;
          if (k >= 1) {
            wall.grp.visible = false;
            wall.melt = 0;
          }
        }
      }
      for (const brazier of braziers.concat(hall)) {
        if (brazier.lit) {
          brazier.halo.quaternion.copy(camera.quaternion);
          const f = 0.85 + 0.15 * Math.sin(time * 9 + brazier.em.pos.x) * Math.sin(time * 5.3);
          brazier.glow.material.opacity = 0.55 * f;
          brazier.halo.material.opacity = 0.42 * f;
        }
      }
    },
  };
}

// footprints (Dark fantasy): your own boot prints left behind you in the snow (not on the ice floors), left and right
// of the way you walk, fading over 14 s. One small canvas, a pool of PRINTS planes in one instanced mesh that
// multiplies the snow (white = no change: no sorting, no alpha); each print's age in its instance colour (1 new, 0
// gone) turns its dent from blue-grey to white, the colours sent to the GPU only when a print is laid or four times a
// second while any is fading
const PRINTS = 48;
const PRINT_LIFE = 14;

function footprints(G, g) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const x = canvas.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 32, 64);
  // the sole and the heel, soft-edged dents
  for (const [cy, rx, ry] of [
    [23, 13, 22],
    [50, 11, 13],
  ]) {
    const radialGradient = x.createRadialGradient(16, cy, 0, 16, cy, ry);
    radialGradient.addColorStop(0, 'rgb(110,110,110)');
    radialGradient.addColorStop(0.6, 'rgb(150,150,150)');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    x.save();
    x.translate(16, cy);
    x.scale(rx / ry, 1);
    x.translate(-16, -cy);
    x.fillStyle = radialGradient;
    x.fillRect(0, cy - ry, 32, ry * 2);
    x.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  // the dent's depth (from the canvas) times the print's age
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      'diffuseColor.rgb = mix(vec3(1.0), vec3(0.55, 0.62, 0.74), clamp((1.0 - diffuseColor.g) * 2.2 * vColor.r, 0.0, 1.0));',
    );
  };
  mat.customProgramCacheKey = () => 'footprint';
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.42).rotateX(-Math.PI / 2), mat, PRINTS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  g.add(mesh);
  const born = new Float32Array(PRINTS).fill(-1e9);
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  const lake = (G.polys || [])[0]?.pts;
  const ice = ['throne', 'frost_hall', 'shrine'].map(id => G.rooms.find(r => r.id === id)).filter(Boolean);
  const onIce = (px, pz) => (lake && inPoly(lake, px, pz)) || ice.some(r => Math.hypot(px - r.x, pz - r.z) < r.r * 0.8);
  for (let index = 0; index < PRINTS; index++) {
    mesh.setColorAt(index, col.setScalar(0));
  }
  let t0 = 0;
  let next = 0;
  let n = 0;
  let lx = null;
  let lz = 0;
  let left = 0;
  let side = 1;
  let fade = 0;
  return (dt, hero) => {
    t0 += dt;
    if (hero && hero.d.hp > 0) {
      if (lx == null) {
        lx = hero.x;
        lz = hero.z;
      }
      const dx = hero.x - lx;
      const dz = hero.z - lz;
      const distance = Math.hypot(dx, dz);
      // a jump or a roll: no prints
      if (distance > 3 || hero.d.st === 'roll') {
        lx = hero.x;
        lz = hero.z;
        left = 0.3;
      } else if (distance > 0.001) {
        lx = hero.x;
        lz = hero.z;
        left -= distance;
        if (left <= 0) {
          left = 0.5;
          side = -side;
          const ux = dx / distance;
          const uz = dz / distance;
          const px = hero.x - uz * 0.12 * side;
          const pz = hero.z + ux * 0.12 * side;
          if (!onIce(px, pz)) {
            const i = next;
            next = (next + 1) % PRINTS;
            n = Math.min(PRINTS, n + 1);
            mesh.count = n;
            o.position.set(px, 0.025, pz);
            o.rotation.set(0, Math.atan2(ux, uz) + Math.PI, 0);
            o.updateMatrix();
            mesh.setMatrixAt(i, o.matrix);
            mesh.instanceMatrix.needsUpdate = true;
            born[i] = t0;
            mesh.setColorAt(i, col.setScalar(1));
            mesh.instanceColor.needsUpdate = true;
          }
        }
      }
    }
    // the fading, four times a second
    if ((fade -= dt) > 0 || !n) return;
    fade = 0.25;
    let any = false;
    for (let index = 0; index < n; index++) {
      const k = Math.min(1, (t0 - born[index]) / PRINT_LIFE);
      mesh.setColorAt(index, col.setScalar(1 - k * k));
      if (k < 1) any = true;
    }
    // all gone: start the pool again
    mesh.instanceColor.needsUpdate = true;
    if (!any) {
      n = 0;
      next = 0;
      mesh.count = 0;
    }
  };
}

export function buildGlacier(out, G = GLACIER) {
  const group = new THREE.Group();
  group.name = G.key;
  const bounds = G.bounds;
  const uTime = out.uTime || { value: 0 };
  const inGlacier = G.inside;
  const place = placeIn(G);
  const Z = G.key;
  const T = terrain(G);
  // Dark fantasy: the cliffs in a cliff-face scan and the snow's relief from a snow scan (tools/dungeon_textures.py),
  // instead of the wilds' boulder scan and the ripples drawn here
  const DT = out.tex?.rockP ? dungeonTextures() : null;
  const cliff = DT?.cliff || out.tex?.rockP;
  const snowN = DT?.snowN || snowNormals();
  const landMat = new THREE.MeshStandardMaterial({
    map: floorTexture(G, !!DT?.snowC),
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.02,
  });
  // detail no texture could hold at this size, worked out per pixel from the world position: grain and banding in the
  // rock faces, soft unevenness in the snow, and glints: a few specks of snow that catch the light and twinkle the snow
  // scans (tools/glacier_textures.py): the open snow's colour at the scale of its relief, and trodden snow along the
  // trails
  const SC = DT?.snowC ? { snow: DT.snowC, trail: DT.trail, ice: DT.ice, mask: trailMask(G) } : null;
  ICE_TEX = DT?.ice || null; // every iceMat made from here on wears the ice scan
  landMat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uSnowN = { value: snowN };
    shader.uniforms.uRock = { value: cliff?.map || snowN };
    if (SC) {
      Object.assign(shader.uniforms, {
        uSnowC: { value: SC.snow },
        uTrailC: { value: SC.trail.map },
        uTrailN: { value: SC.trail.normal },
        uIce: { value: SC.ice.map },
        uIceN: { value: SC.ice.normal },
        uMask: { value: SC.mask },
        uMin: { value: new THREE.Vector2(bounds.minX, bounds.minZ) },
        uSize: { value: new THREE.Vector2(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ) },
      });
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
      varying vec3 vWp; varying vec3 vWn; uniform float uTime; uniform sampler2D uSnowN; uniform sampler2D uRock;
      ${
        SC
          ? 'uniform sampler2D uSnowC, uTrailC, uTrailN, uIce, uIceN, uMask; uniform vec2 uMin, uSize;\n' + TRI_ICE
          : ''
      }
      ${TRI_GLSL}
      float gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float gN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gH(i), gH(i + vec2(1, 0)), f.x), mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      float rk = 1.0 - smoothstep(0.4, 0.75, dot(vColor.rgb, vec3(0.333)));
      float n1 = gN(vWp.xz * 0.9 + vWp.y * 0.6), n2 = gN(vWp.xz * 3.7 - vWp.y * 2.9), n3 = gN(vWp.xz * 0.25);
      diffuseColor.rgb *= mix(0.93 + 0.12 * n1 + 0.06 * n3, 0.62 + 0.42 * n1 * (0.6 + 0.8 * n2) + 0.12 * sin(vWp.y * 7.0 + n1 * 6.0), rk);
      ${
        cliff
          ? `if (rk > 0.02) { vec3 tx;${
              SC
                ? ` float icy = smoothstep(0.16, 0.3, vColor.b - vColor.r);   // (each scan read only where it shows)
        if (icy < 0.01) tx = triRock(uRock, vWp, normalize(vWn)); else if (icy > 0.99) tx = triIce(uIce, vWp, normalize(vWn)) * 0.9; else tx = mix(triRock(uRock, vWp, normalize(vWn)), triIce(uIce, vWp, normalize(vWn)) * 0.9, icy);`
                : ' tx = triRock(uRock, vWp, normalize(vWn));'
            } diffuseColor.rgb *= mix(vec3(1.0), tx, rk * 0.9); }`
          : ''
      }   // the photographed rock on the cliffs (and the ice scan on their faces of old glacier ice)
      ${
        SC
          ? `// the snow scans: open snow, and trodden snow along the trails, its boot prints turned to run along the way (each over its mean: detail, not a change of light)
      vec3 mk = texture2D(uMask, (vWp.xz - uMin) / uSize).rgb; float an = mk.b * 3.14159265; vec2 tv = vec2(cos(an), sin(an)), tu = vec2(tv.y, -tv.x);
      vec2 tuv = vec2(dot(vWp.xz, tu), dot(vWp.xz, tv)) / 2.0; float ig = smoothstep(0.3, 0.7, mk.g), fr = smoothstep(0.02, 0.3, mk.g) * (1.0 - ig);   // the ice, and a rim of frost round it (5 Dec 2026, the user: the frozen lake's edge)
      float tr = mk.r * (1.0 - mk.g), snw = (1.0 - rk) * (1.0 - ig) * smoothstep(0.3, 0.8, normalize(vWn).y);
      if (snw > 0.01) { vec3 sc = tr < 0.99 ? texture2D(uSnowC, vWp.xz / 5.5).rgb / 0.383 : vec3(1.0); sc = max(mix(vec3(1.0), sc, 1.35), vec3(0.0)); vec3 tc = tr > 0.01 ? texture2D(uTrailC, tuv).rgb / 0.4095 : vec3(1.0);
        diffuseColor.rgb *= mix(vec3(1.0), mix(sc, tc * 0.97, tr), snw); }
      // the ice floors (the lake, the halls): the ice scan's cracked plates under the painted blue, glassy
      vec2 iuv = vWp.xz / 6.5; if (ig > 0.01) diffuseColor.rgb *= mix(vec3(1.0), pow(texture2D(uIce, iuv).rgb / 0.0937, vec3(0.6)), ig * 0.75);   // (its seams softened: pow 0.6)
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.16, 1.26) + vec3(0.02, 0.03, 0.05), fr * 0.7);   // hoar frost: a little paler and bluer than the snow`
          : ''
      }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
      ${SC ? 'roughnessFactor = mix(roughnessFactor, 0.32, ig);' : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      { float sn = (1.0 - rk) * smoothstep(0.5, 0.9, normalize(vWn).y);   // wind ripples and grain in the snow, which the low sun picks out
        vec3 a = texture2D(uSnowN, vWp.xz / 5.5).xyz * 2.0 - 1.0, b = texture2D(uSnowN, vWp.xz / 1.9 + 0.37).xyz * 2.0 - 1.0;
        vec3 c = sn > 0.01 ? texture2D(uSnowN, vWp.xz / 13.0 + 0.71).xyz * 2.0 - 1.0 : vec3(0.0);   // (and broad drifts, 6 Dec 2026: the snow read as flat)
        vec3 d = vec3(a.x + b.x * 0.5 + c.x * 1.2, 0.0, -(a.y + b.y * 0.5 + c.y * 1.2)) * 0.7 * sn;
        ${
          SC
            ? `sn *= 1.0 - ig; d *= 1.0 - max(ig, fr * 0.6); vec3 tn = tr > 0.01 ? texture2D(uTrailN, tuv).xyz * 2.0 - 1.0 : vec3(0.0); d = mix(d, vec3(tu.x * tn.x - tv.x * tn.y, 0.0, tu.y * tn.x - tv.y * tn.y) * 0.8 * sn, tr);
        vec3 inn = ig > 0.01 ? texture2D(uIceN, iuv).xyz * 2.0 - 1.0 : vec3(0.0); d += vec3(inn.x, 0.0, -inn.y) * ig * smoothstep(0.5, 0.9, normalize(vWn).y);`
            : ''
        }
        normal = normalize(normal + (viewMatrix * vec4(d, 0.0)).xyz); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
      { vec2 c = vWp.xz * 7.0, ci = floor(c); float h = gH(ci); vec2 o = vec2(gH(ci + 17.0), gH(ci + 31.0)) * 0.6 + 0.2;
        float d = length(fract(c) - o), tw = 0.5 + 0.5 * sin(uTime * (2.0 + h * 3.0) + h * 60.0);
        float glint = step(0.985, h) * smoothstep(0.12, 0.0, d) * tw * (1.0 - rk) * smoothstep(-0.5, 0.0, vWp.y);
        totalEmissiveRadiance += vec3(0.85, 0.93, 1.0) * glint * 2.2; }`,
      );
  };
  const land = new THREE.Mesh(T.geo, landMat);
  land.receiveShadow = true;
  land.castShadow = true;
  group.add(land);
  // at the foot of the cliffs: snow-capped boulders; on the cliff tops, great blue ice shards; along the lips of the
  // chasms, nothing (the drop shows). Everything sits on the land's height there.
  const rocks = [];
  const shards = [];
  const pines = [];
  const crags = [];
  for (let x = bounds.minX - 20; x <= bounds.maxX + 20; x += 1.4) {
    for (let z = bounds.minZ - 20; z <= bounds.maxZ + 20; z += 1.4) {
      const px = x + R(-0.5, 0.5);
      const pz = z + R(-0.5, 0.5);
      const [h, d] = T.info(px, pz);
      if (d < 0.6) continue;
      if (d < 2.6 && h > -0.4) {
        if (Math.random() < 0.6) {
          rocks.push({
            x: px,
            y: h + R(0.1, 0.4),
            z: pz,
            sx: R(0.7, 1.3),
            sy: R(0.6, 1.3),
            sz: R(0.7, 1.3),
            ry: R(0, TAU),
          });
        }
      }
      // crags: tall rock standing out of the rising cliffs, so they read as walls and not slopes from the high camera
      if (d > 1.2 && d < 4.5 && h > 1.2 && Math.random() < 0.3) {
        const sy = R(1.6, 3.4) + h * 0.25;
        crags.push({ x: px, y: h * 0.4, z: pz, sx: R(1.2, 2.2), sy, sz: R(1.0, 1.8), ry: R(0, TAU) });
      } else if (d < 7 && h > 2 && Math.random() < 0.12) {
        shards.push({ x: px, y: h - 0.6, z: pz, s: R(2, 4.4), rx: R(-0.3, 0.3), ry: R(0, TAU), rz: R(-0.3, 0.3) });
      }
      // frosted dead pines: thin on the cliff tops, a forest on the slopes far below the ledges
      // down in the chasms their tops stay below the path
      if (d > 2.5 && ((h > 1 && Math.random() < 0.035) || (h < -7 && d > 5 && Math.random() < 0.045))) {
        pines.push({
          x: px + R(-0.5, 0.5),
          y: h - 0.2,
          z: pz + R(-0.5, 0.5),
          s: h > 0 ? R(5, 9.5) : Math.min(R(5, 9.5), -h - 1.5),
          rx: R(-0.06, 0.06),
          ry: R(0, TAU),
          rz: R(-0.06, 0.06),
        });
      }
    }
  }
  const rockM = rockMat(cliff);
  chunked(SNOWROCK, rockM, rocks, group, c => c.setHSL(0.6, R(0.05, 0.15), R(0.75, 0.95)));
  chunked(SNOWROCK, rockM, crags, group, c => c.setHSL(0.6, R(0.05, 0.12), R(0.6, 0.85)));
  chunked(SHARD, iceMat(0xffffff), shards, group, c => c.setHSL(R(0.53, 0.58), R(0.5, 0.8), R(0.45, 0.72)));
  const pineMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  const pineTint = c => c.setHSL(0.6, 0.1, R(0.6, 1));
  // down in the chasms their shadows fall on nothing you see
  chunked(
    PINE,
    pineMat,
    pines.filter(pine => pine.y > 0),
    group,
    pineTint,
  );
  chunked(
    PINE,
    pineMat,
    pines.filter(pine => pine.y <= 0),
    group,
    pineTint,
    false,
  );
  // mist lying in the chasms: big soft sheets at different depths
  const mistTex = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const x = canvas.getContext('2d');
    const radialGradient = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    radialGradient.addColorStop(0, 'rgba(255,255,255,1)');
    radialGradient.addColorStop(0.5, 'rgba(255,255,255,0.45)');
    radialGradient.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = radialGradient;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(canvas);
  })();
  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    color: 0xa8bccc,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const mistGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  for (let n = 0, tries = 0; n < 40 && tries < 2000; tries++) {
    const x = R(bounds.minX - 15, bounds.maxX + 15);
    const z = R(bounds.minZ - 15, bounds.maxZ + 15);
    const [h, d] = T.info(x, z);
    if (h > -5 || d < 4) continue;
    const mesh = new THREE.Mesh(mistGeo, mistMat);
    mesh.scale.set(R(14, 26), 1, R(10, 20));
    mesh.position.set(x, R(-9, -3), z);
    mesh.rotation.y = R(0, TAU);
    group.add(mesh);
    n++;
  }
  // ---- every place gets its furniture: clusters of ice crystals, snow-capped rocks, tall crystal spikes,
  // kept off the middle so fights have room
  const clusters = [];
  const boulders = [];
  // the Ice Gate's camp keeps its ground
  const gt = place('gate');
  const clearOfCamp = (x, z) => !gt || Math.hypot(x - (gt.x - 2.5), z - (gt.z + 4)) > 4;
  for (const r of [...G.rooms, ...(G.polys || [])]) {
    // a tall crystal spike
    const arena = r.id === 'throne';
    const n = Math.round(r.r * (arena ? 0.7 : 0.9));
    for (let index = 0; index < n; index++) {
      const a = R(0, TAU);
      const d = r.r * (arena ? R(0.8, 0.95) : R(0.45, 0.9));
      const x = r.x + Math.cos(a) * d;
      const z = r.z + Math.sin(a) * d;
      if (!inGlacier(x, z, 0.8) || !clearOfCamp(x, z)) continue;
      const k = Math.random();
      if (k < 0.65) {
        for (let j = 0; j < 4; j++) {
          clusters.push({
            x: x + R(-0.5, 0.5),
            y: -0.1,
            z: z + R(-0.5, 0.5),
            s: R(0.45, 1.1),
            rx: R(-0.5, 0.5),
            ry: R(0, TAU),
            rz: R(-0.5, 0.5),
          });
        }
      } else if (k < 0.9) {
        boulders.push({ x, y: R(0.2, 0.5), z, sx: R(0.6, 1.3), sy: R(0.5, 0.9), sz: R(0.6, 1.2), ry: R(0, TAU) });
      } else {
        for (let j = 0; j < 3; j++) {
          clusters.push({
            x: x + R(-0.4, 0.4),
            y: -0.1,
            z: z + R(-0.4, 0.4),
            s: R(1.2, 1.9),
            rx: R(-0.3, 0.3),
            ry: R(0, TAU),
            rz: R(-0.3, 0.3),
          });
        }
      }
    }
  }
  group.add(many(SHARD, iceMat(0x8ccbe6), clusters));
  {
    const m = many(SNOWROCK, rockM, boulders);
    const colour = new THREE.Color();
    boulders.forEach((_, index) => m.setColorAt(index, colour.setHSL(0.6, 0.08, R(0.7, 0.95))));
    group.add(m);
  }
  // ---- crystals that glow (the grotto, the geode, the Colossus's hall): emissive, with cool light pooled under them
  const glowing = [];
  const pools = [];
  for (const [id, n, col] of [
    ['grotto', 9, [0.1, 0.32, 0.46]],
    ['geode', 7, [0.22, 0.12, 0.42]],
    ['grotto_deep', 5, [0.1, 0.3, 0.44]],
    ['throne', 8, [0.12, 0.28, 0.44]],
    ['frost_hall', 4, [0.1, 0.28, 0.4]],
  ]) {
    const r = place(id);
    if (!r) continue;
    for (let index = 0; index < n; index++) {
      const a = (index / n) * TAU + R(-0.2, 0.2);
      const d = r.r * R(0.72, 0.9);
      const x = r.x + Math.cos(a) * d;
      const z = r.z + Math.sin(a) * d;
      if (!inGlacier(x, z, 0.3)) continue;
      glowing.push({
        x,
        y: 0,
        z,
        s: R(1.0, 1.9),
        rx: R(-0.25, 0.25),
        ry: R(0, TAU),
        rz: R(-0.25, 0.25),
        purple: id === 'geode',
      });
      pools.push({ x, z, r: 3.2, col, flick: 0 });
    }
  }
  const glowMat = (hex, e) =>
    new THREE.MeshStandardMaterial({
      color: hex,
      emissive: e,
      emissiveIntensity: 1.6,
      roughness: 0.15,
      flatShading: true,
    });
  group.add(
    many(
      SHARD,
      glowMat(0xbff2ff, 0x2a9ccc),
      glowing.filter(c => !c.purple),
    ),
  );
  group.add(
    many(
      SHARD,
      glowMat(0xe6ccff, 0x7a3ad0),
      glowing.filter(c => c.purple),
    ),
  );
  // ---- the frozen lake: wrecked fishing boats held in the ice, a broken hut, posts sticking up
  const wood = [];
  const lake = (G.polys || [])[0];
  for (const [x, z, ry] of [
    [786, 12, 0.6],
    [812, -1, 2.1],
    [798, 4, -0.4],
  ]) {
    if (!lake || !inGlacier(x, z, 1.2)) continue;
    wood.push(
      { x, y: 0.25, z, sx: 1.4, sy: 0.5, sz: 3.4, ry, rz: 0.15 },
      { x: x + Math.sin(ry) * 0.2, y: 0.55, z: z + Math.cos(ry) * 0.2, sx: 0.12, sy: 1.6, sz: 0.12, ry },
    );
  }
  if (lake) {
    for (let index = 0; index < 10; index++) {
      const a = (index / 10) * TAU;
      const x = lake.x + Math.cos(a) * 30;
      const z = lake.z + Math.sin(a) * 18.5;
      if (inPoly(lake.pts, x, z)) {
        wood.push({ x, y: 0.6, z, sx: 0.18, sy: 1.2, sz: 0.18, rz: R(-0.2, 0.2) });
      }
    }
  }
  group.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0x5e4a3a, roughness: 0.9 }), wood));
  group.add(
    many(
      BOX,
      new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.95 }),
      wood
        .filter(w => w.sy < 1)
        .map(w => ({ ...w, y: w.y + w.sy / 2 + 0.04, sy: 0.1, sx: w.sx * 0.85, sz: w.sz * 0.9 })),
    ),
  ); // snow lying on the boats
  // open water: dark, faintly moving, a rim of slush
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x1e5468,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  for (const hole of G.holes || []) {
    if (!hole.pts) {
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(hole.r, 32).rotateX(-Math.PI / 2), waterMat);
      mesh.position.set(hole.x, 0.03, hole.z);
      mesh.renderOrder = 1;
      group.add(mesh);
    }
  }
  // ---- the crevasse: ice teeth leaning out over the drop on both sides, and the two bridges of packed ice across it
  const cre = (G.holes || []).find(hole => hole.pts);
  const teeth = [];
  if (cre) {
    for (let index = 0; index < cre.pts.length; index++) {
      const [ax, az] = cre.pts[index];
      const [bx, bz] = cre.pts[(index + 1) % cre.pts.length];
      for (let k = 0; k < 4; k++) {
        const t = k / 4;
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if ((G.bridges || []).some(bridge => Math.abs(z - bridge.z1) < bridge.w)) continue;
        teeth.push({ x, y: -0.6, z, s: R(0.8, 1.6), rx: R(-0.6, 0.6), ry: R(0, TAU), rz: R(-0.6, 0.6) });
      }
    }
  }
  group.add(many(SHARD, iceMat(0x7fbcd8), teeth));
  // the bridges: natural spans of rock over the drop, snow packed on top, rock bulging underneath, icicles hanging off
  const slabs = [];
  const under = [];
  const icicles = [];
  for (const bridge of G.bridges || []) {
    const distance = Math.hypot(bridge.x2 - bridge.x1, bridge.z2 - bridge.z1);
    const n = Math.ceil(distance / 1.2);
    for (let index = 0; index < n; index++) {
      const t = (index + 0.5) / n;
      const x = bridge.x1 + (bridge.x2 - bridge.x1) * t;
      const z = bridge.z1 + (bridge.z2 - bridge.z1) * t;
      const sag = Math.sin(t * Math.PI);
      slabs.push({
        x,
        y: -0.1,
        z: z + R(-0.05, 0.05),
        sx: (distance / n) * 1.02,
        sy: 0.24,
        sz: bridge.w + R(0, 0.2),
        ry: R(-0.04, 0.04),
      });
      const sy = 1.0 + (1 - sag) * 2.6;
      under.push({
        x,
        y: -0.3 - sy,
        z,
        sx: (distance / n) * 0.9 + 0.4,
        sy,
        sz: bridge.w * R(0.45, 0.55),
        ry: R(0, TAU),
      });
      if (Math.random() < 0.7) {
        icicles.push({
          x: x + R(-0.4, 0.4),
          y: -0.4,
          z: z + (Math.random() < 0.5 ? -1 : 1) * bridge.w * 0.45,
          s: R(0.5, 1.0),
          rx: Math.PI,
        });
      }
    }
  }
  group.add(many(BOX, new THREE.MeshStandardMaterial({ color: 0xdfe8ef, roughness: 0.9 }), slabs));
  group.add(many(SNOWROCK, rockM, under));
  group.add(many(SHARD, iceMat(0xcfeefa), icicles));
  // ---- the Frozen Falls: a cascade of ice down the east wall, mist at its foot
  const fl = place('falls');
  const fall = [];
  if (fl) {
    for (let index = 0; index < 26; index++) {
      const a = R(-0.9, 0.9);
      const d = fl.r + R(0.2, 2.5);
      fall.push({
        x: fl.x + Math.cos(a) * d,
        y: R(0, 1.5),
        z: fl.z + Math.sin(a) * d,
        sx: R(1.2, 2.2),
        sy: R(3.5, 7),
        sz: R(0.9, 1.6),
        ry: R(0, TAU),
        rx: R(-0.15, 0.15),
      });
    }
  }
  group.add(
    many(
      SHARD,
      iceMat(0xd8f0fa, { emissiveIntensity: 0.4 }),
      fall.map(f => ({ ...f, s: undefined })),
    ),
  ); // (glowing less, so the sun shapes its facets)
  if (fl) {
    for (let index = 0; index < 3; index++) {
      out.emitters.push({
        type: 'mist',
        zone: Z,
        pos: new THREE.Vector3(fl.x + fl.r - 2, 0.3, fl.z + (index - 1) * 4),
        rate: 5,
      });
    }
  }
  // ---- the Frozen Shrine: a ring of frozen statues (warriors held in the ice), an altar
  const sh = place('shrine');
  const statues = [];
  // warriors caught in the ice mid-swing, facing the altar, each held in a clear block: posed once and never animated
  const blocks = [];
  if (sh) {
    for (let index = 0; index < 6; index++) {
      const a = (index / 6) * TAU + 0.3;
      const x = sh.x + Math.cos(a) * sh.r * 0.72;
      const z = sh.z + Math.sin(a) * sh.r * 0.72;
      const face = Math.atan2(-Math.cos(a), -Math.sin(a));
      const c = modelCharacter('frozen_warrior');
      if (c) {
        c.root.position.set(x, 0, z);
        c.root.rotation.y = face;
        c.swing();
        c.update(0.22 + (index % 3) * 0.12, 0);
        c.root.traverse(part => {
          if (part.isMesh) part.castShadow = true;
        });
        group.add(c.root);
      } else {
        statues.push({ x, y: 0.9, z, sx: 0.7, sy: 1.8, sz: 0.5, ry: -a });
      }
      blocks.push({ x, y: -0.15, z, sx: 1.7, sy: 1.25, sz: 1.3, ry: face + R(-0.3, 0.3) });
    }
    if (statues.length) {
      group.add(
        many(
          BOX,
          new THREE.MeshStandardMaterial({ color: 0xa8c8d8, roughness: 0.25, transparent: true, opacity: 0.8 }),
          statues,
        ),
      );
    }
    group.add(
      many(
        SHARD,
        new THREE.MeshStandardMaterial({
          color: 0xc8ecff,
          emissive: 0x15405c,
          emissiveIntensity: 0.6,
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          flatShading: true,
        }),
        blocks,
        false,
      ),
    );
    // the altar: two steps of dark stone, snow lying on top, a crystal glowing on it
    group.add(
      many(BOX, new THREE.MeshStandardMaterial({ color: 0x66707e, roughness: 0.85 }), [
        { x: sh.x, y: 0.12, z: sh.z, sx: 3.2, sy: 0.24, sz: 2.0 },
        { x: sh.x, y: 0.55, z: sh.z, sx: 2.2, sy: 0.7, sz: 1.2 },
      ]),
    );
    group.add(
      many(BOX, new THREE.MeshStandardMaterial({ color: 0xe2eaf0, roughness: 0.95 }), [
        { x: sh.x, y: 0.93, z: sh.z, sx: 2.1, sy: 0.08, sz: 1.1 },
        { x: sh.x - 1.1, y: 0.26, z: sh.z, sx: 0.9, sy: 0.05, sz: 1.9 },
      ]),
    );
    group.add(
      many(SHARD, glowMat(0xbff2ff, 0x2a9ccc), [
        { x: sh.x, y: 0.95, z: sh.z, s: 0.7, ry: 0.4 },
        { x: sh.x + 0.3, y: 0.95, z: sh.z + 0.15, s: 0.45, rz: 0.4 },
        { x: sh.x - 0.3, y: 0.95, z: sh.z - 0.1, s: 0.4, rz: -0.35 },
      ]),
    );
    pools.push({ x: sh.x, z: sh.z, r: 5, col: [0.12, 0.3, 0.46], flick: 0 });
  }
  // ---- the Colossus's hall: a ring of tall ice pillars and a throne of piled shards
  const th = place('throne');
  const pillars = [];
  if (th) {
    for (let index = 0; index < 10; index++) {
      const a = (index / 10) * TAU;
      const x = th.x + Math.cos(a) * th.r * 0.88;
      const z = th.z + Math.sin(a) * th.r * 0.88;
      if (!inGlacier(x, z, 0.4)) continue;
      pillars.push({ x, y: 0, z, s: R(2.8, 3.6) });
    }
    group.add(many(SHARD, iceMat(0xd8f4ff), pillars));
    for (const r of [th.r * 0.5, th.r * 0.56]) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r - 0.08, r, 64).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: 0x8fd8ff,
          transparent: true,
          opacity: 0.4,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      ring.position.set(th.x, 0.05, th.z);
      group.add(ring);
    }
  }
  // ---- the Ice Gate: the last camp before the ice, a tent, crates and a barrel round a campfire (the game's own
  // props),
  // its fire the one warm light in the glacier: a real light, flickering (a single one: PERFORMANCE.md)
  const gate = place('gate');
  let camp = null;
  if (gate) {
    const fx = gate.x - 1;
    const fz = gate.z + 3.6;
    const put = (type, x, z, ry, s = 1) => {
      const object = propInstance(type, x, z, ry, s);
      if (object) {
        object.traverse(part => {
          if (part.isMesh) {
            part.castShadow = true;
            part.receiveShadow = true;
          }
        });
        group.add(object);
      }
    };
    put('campfire', fx, fz, 0.4);
    put('tent', gate.x - 4.2, gate.z + 4.4, 0.5, 0.9);
    put('crate', gate.x + 2.4, gate.z + 4.6, 0.3);
    put('crate', gate.x + 3.1, gate.z + 3.8, 1.1, 0.8);
    put('barrel', gate.x - 5.2, gate.z + 1.8, 0);
    out.emitters.push(
      { type: 'fire', zone: Z, pos: new THREE.Vector3(fx, 0.35, fz), rate: 22, scale: 0.6 },
      { type: 'ember', zone: Z, pos: new THREE.Vector3(fx, 0.6, fz), rate: 2 },
    );
    pools.push({ x: fx, z: fz, r: 4.5, col: [0.32, 0.15, 0.05], flick: 1 });
    camp = new THREE.PointLight(0xff9548, 8, 11, 1.8);
    camp.position.set(fx, 1.2, fz);
    group.add(camp);
  }
  const prints = DT ? footprints(G, group) : null;
  {
    // src/game/frame.js calls it while you're here
    let t = 0;
    group.userData.tick = (dt, at, hero) => {
      t += dt;
      if (camp) {
        camp.intensity = 8 * (1 - 0.13 * Math.sin(t * 9) * Math.sin(t * 5.3) - 0.06 * Math.sin(t * 23));
      }
      prints?.(dt, hero);
    };
  }
  // light pooled under the glowing crystals, and the daylight at the Ice Gate (half as strong since with the dimmer sky
  // light they read as loud discs)
  for (const pool of pools) {
    if (pool.flick === 0) pool.col = pool.col.map(v => v * 0.5);
  }
  group.add(lightPools(pools, uTime));
  // snow falling everywhere you look, and a few drifting ice motes
  out.emitters.push({ type: 'snow', zone: Z, pos: out.motesPos || new THREE.Vector3(), rate: 70, r: 18 });
  // and blown low along the ground
  out.emitters.push({ type: 'gust', zone: Z, pos: out.motesPos || new THREE.Vector3(), rate: 40, r: 14 });
  // the objectives, where a dungeon has them (Frostfang Glacier)
  if (G.braziers?.length || G.gates?.length) out.glacierObj = objectives(group, out, G);
  // the way out: back through the Ice Gate
  const exit = G.exit;
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a3a48, emissive: 0x000000, transparent: true, opacity: 0.3 }),
  );
  glow.position.set(exit.x, 0.06, exit.z);
  group.add(glow);
  const pick = new THREE.Mesh(new THREE.BoxGeometry(3, 3, 3.4), new THREE.MeshBasicMaterial({ visible: false }));
  pick.position.set(exit.x, 1.5, exit.z);
  group.add(pick);
  out.pickables.push({
    mesh: pick,
    kind: 'portal',
    id: `${G.key}-out`,
    label: `Leave ${G.key === 'glacier' ? 'the glacier' : G.name}`,
    glow,
  });
  group.traverse(part => {
    if (part.isMesh && part.material?.transparent) (out.noAO ||= []).push(part);
  });
  group.visible = false;
  return group;
}
