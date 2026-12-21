// Vegetation: real 3D grass blades (instanced clumps + wildflowers) and naturally branching trees
// (oak, birch, pine, cypress, bushes) with leaf/needle cards, fake crown AO and wind.
import * as THREE from 'three';
import { Batch } from './builder.js';

const PI = Math.PI;
let seed = 4242;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
// the map editor's 3D view builds the world more than once: buildWorld keeps the seed it started with and starts every
// later build from it, so trees and grass come out where the game puts them (the game builds once)
let seed0 = null;

export function natureSeed() {
  if (seed0 === null) seed0 = seed;
  else seed = seed0;
}

// read or put back the sequence (world.js: extra trees that mustn't move anything after them)
export const natureState = v => (v === undefined ? seed : (seed = v));
const rr = (a, b) => a + rnd() * (b - a);

const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const vnoise = (x, z) => {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = x - xi;
  const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf);
  const v = zf * zf * (3 - 2 * zf);
  return (
    (hash(xi, zi) * (1 - u) + hash(xi + 1, zi) * u) * (1 - v) +
    (hash(xi, zi + 1) * (1 - u) + hash(xi + 1, zi + 1) * u) * v
  );
};

export const field = (x, z) => vnoise(x * 0.07, z * 0.07) * 0.65 + vnoise(x * 0.23 + 9, z * 0.23) * 0.35;

// ---------------------------------------------------------------- wind shaders
function windLeaves(mat, uTime, flutter = 1) {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
      float hgt = max(0.0, wp0.y - 1.2);
      float w = sin(uTime * 1.4 + wp0.x * 0.35 + wp0.z * 0.27) * 0.6 + sin(uTime * 2.9 + wp0.x * 1.3 + wp0.y * 0.7) * 0.25;
      transformed.x += w * 0.022 * hgt; transformed.z += w * 0.015 * hgt;
      transformed += objectNormal * sin(uTime * 7.0 + wp0.x * 9.0 + wp0.y * 11.0 + wp0.z * 5.0) * 0.025 * ${flutter.toFixed(
        2,
      )};`,
      );
  };
  mat.customProgramCacheKey = () => 'leafwind' + flutter;
  return mat;
}

// ---------------------------------------------------------------- grass
// Grass that bends when walked through (Dark fantasy): eight pushers, (x, 0, z, strength). Slot 0 is the hero now, 1-5
// the hero's last steps (springing back up with a little sway as they age), 6-7 the nearest other walkers.
export const GRASS_PUSH = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -9999, 0)) };
const trail = [];
let trailT = 0;

export function grassPush(dt, hero, others = []) {
  const P = GRASS_PUSH.value;
  trailT -= dt;
  for (const t of trail) {
    t.age += dt;
  }
  if (hero && trailT <= 0 && (!trail[0] || Math.hypot(trail[0].x - hero.x, trail[0].z - hero.z) > 0.35)) {
    trail.unshift({ x: hero.x, z: hero.z, age: 0 });
    trailT = 0.09;
  }
  while (trail.length > 5 || (trail.length && trail[trail.length - 1].age > 1.8)) {
    trail.pop();
  }
  if (hero) P[0].set(hero.x, 0, hero.z, 1);
  else P[0].w = 0;
  for (let index = 0; index < 5; index++) {
    const t = trail[index];
    if (!t) {
      P[1 + index].w = 0;
      continue;
    }
    // springs back, overshoots a little
    const a = t.age + 0.12;
    P[1 + index].set(t.x, 0, t.z, Math.max(-0.12, Math.exp(-2.3 * a) * Math.cos(4.2 * a)));
  }
  for (let index = 0; index < 2; index++) {
    const other = others[index];
    if (other) P[6 + index].set(other.x, 0, other.z, 0.8);
    else P[6 + index].w = 0;
  }
}

// photographed tufts on cards (Dark fantasy): each clump is five cards leaning out and one upright (12 triangles), each
// showing one of five tufts from public/img/nature/grass_tufts.webp (tools/grass_atlas.py; green on the top row, dried
// below)
function makeGrassCards({ uTime, count, accept, area, tufts, chunk }) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  // five cards round the middle, each leaning out like a petal (seen from the high camera, upright cards were thin
  // crosses), and one upright through the middle so the clump has no hole in it
  for (let k = 0; k < 6; k++) {
    const mid = k === 5;
    const a = mid ? 0.9 : (k * PI * 2) / 5 + 0.3;
    const ox = -Math.sin(a);
    const cosine = Math.cos(a);
    const rx = Math.cos(a);
    const sine = Math.sin(a);
    const tilt = mid ? 0.05 : 0.62;
    const b = pos.length / 3;
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      const out = (mid ? 0 : 0.02) + Math.sin(tilt) * v * 0.5;
      const up = Math.cos(tilt) * v * 0.5 + v * 0.06;
      pos.push((u - 0.5) * 0.8 * rx + ox * out, up, (u - 0.5) * 0.8 * sine + cosine * out);
      nor.push(0, 1, 0);
      uv.push(u, v);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ map: tufts, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uPush = GRASS_PUSH;
    shader.vertexShader =
      'uniform float uTime; uniform vec4 uPush[8]; attribute float aCell; attribute float aDry; varying float vGH;\n' +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n vMapUv = vec2((aCell + uv.x) / 5.0, (1.0 - aDry) * 0.5 + uv.y * 0.498); vGH = uv.y;',
        )
        .replace(
          '#include <project_vertex>',
          `
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0), iw = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float hh = uv.y * uv.y;
        // wind: gusts rolling across the meadow, all blowing one way
        float gust = sin(uTime * 1.6 + iw.x * 0.21 + iw.z * 0.13) * 0.6 + sin(uTime * 3.1 + iw.x * 0.9 + iw.z * 0.7) * 0.25 + 0.25;
        wp.x += gust * 0.085 * hh; wp.z += gust * 0.05 * hh;
        // walked through: pushed away from each pusher and pressed down, springing back behind
        vec2 push = vec2(0.0); float press = 0.0;
        for (int i = 0; i < 8; i++) { vec4 P = uPush[i]; vec2 d = iw.xz - P.xz; float L = length(d) + 1e-4, f = P.w * (1.0 - smoothstep(0.15, 0.85, L)); push += d / L * f; press = max(press, f); }
        push /= max(1.0, length(push));   // the hero and their last steps overlap: never more than one push
        wp.xz += push * 0.15 * hh; wp.y -= press * 0.08 * uv.y * (wp.y - iw.y + 0.1);   // a gentle lean and press (softened 18 Nov 2026, the user: too big)
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`,
        );
    shader.fragmentShader =
      'varying float vGH;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb *= mix(0.5, 1.08, smoothstep(0.0, 0.7, vGH));',
        ) // darker in the roots
        .replace(
          '#include <normal_fragment_maps>',
          'normal = normalize((viewMatrix * vec4(0.15, 1.0, 0.1, 0.0)).xyz);',
        ); // lit like the ground it grows from, from both sides
  };
  mat.customProgramCacheKey = () => 'grasscards';
  const list = [];
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);
  let tries = 0;
  while (list.length < count && tries < count * 6) {
    tries++;
    const x = rr(area.minX, area.maxX);
    const z = rr(area.minZ, area.maxZ);
    const d = accept(x, z);
    if (d <= 0) continue;
    // thicker: fewer bare patches
    const f = field(x, z);
    if (rnd() > d * (0.6 + f * 0.7)) continue;
    const w = rr(0.7, 1.4) * (0.82 + f * 0.36);
    const dry = rnd() < 0.05 + (1 - f) * 0.1 ? 1 : 0;
    const cell = Math.floor(rnd() * 5);
    // each clump stretched its own way
    rotation.setFromAxisAngle(Y, rr(0, PI * 2));
    sc.set(w * rr(0.8, 1.25), w * rr(0.75, 1.2), w * rr(0.8, 1.25));
    matrix.compose(p.set(x, 0, z), rotation, sc);
    const t = new THREE.Color()
      .setHSL(0, 0, (0.74 + f * 0.26) * (dry ? 0.72 : 1))
      .multiply(new THREE.Color(rr(0.92, 1.05), 1, rr(0.85, 1.0)));
    list.push([matrix.clone(), t, cell, dry]);
  }
  const grp = new THREE.Group();
  const cells = new Map();
  for (const item of list) {
    p.setFromMatrixPosition(item[0]);
    const k = Math.floor(p.x / chunk) + ',' + Math.floor(p.z / chunk);
    (cells.get(k) || cells.set(k, []).get(k)).push(item);
  }
  for (const ids of cells.values()) {
    const g = geometry.clone();
    const ac = new Float32Array(ids.length);
    const ad = new Float32Array(ids.length);
    const part = new THREE.InstancedMesh(g, mat, ids.length);
    ids.forEach(([mm, c, cell, dry], index) => {
      part.setMatrixAt(index, mm);
      part.setColorAt(index, c);
      ac[index] = cell;
      ad[index] = dry;
    });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(ac, 1));
    g.setAttribute('aDry', new THREE.InstancedBufferAttribute(ad, 1));
    part.receiveShadow = true;
    part.computeBoundingSphere();
    part.boundingSphere.radius += 1.2;
    grp.add(part);
  }
  geometry.dispose();
  return { grp, n: list.length };
}

// (the dry palette's straw clumps and greener hollows)
const STRAW = new THREE.Color(1.25, 1.0, 0.55);
const LUSH = new THREE.Color(0.74, 1.0, 0.7);

export function makeGrass({ uTime, count, accept, area, palette = 'lush', chunk = 0, tufts = null }) {
  // 70% more clumps than the blades had (1.4 looked thin)
  if (tufts && chunk) {
    return makeGrassCards({ uTime, count: Math.round(count * 1.7), accept, area, tufts, chunk }).grp;
  }
  // one clump = 9 curved, tapering blades; uv.y = height fraction (drives wind + colour)
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const idx = [];
  const P = {
    lush: [
      [0.25, 0.6, 0.1],
      [0.23, 0.55, 0.36],
    ],
    dry: [
      [0.2, 0.45, 0.05],
      [0.18, 0.36, 0.16],
    ], // Dark fantasy: olive, matching the photo meadow
    fae: [
      [0.27, 0.6, 0.1],
      [0.25, 0.55, 0.36],
    ],
  }[palette] || [
    [0.25, 0.6, 0.1],
    [0.23, 0.55, 0.36],
  ];
  const cRoot = new THREE.Color().setHSL(...P[0]);
  const cTip = new THREE.Color().setHSL(...P[1]);
  const colour = new THREE.Color();
  for (let b = 0; b < 9; b++) {
    const bx = rr(-0.18, 0.18);
    const bz = rr(-0.18, 0.18);
    const h = rr(0.16, 0.42);
    const w = rr(0.025, 0.045);
    const lean = rr(0, PI * 2);
    const curve = rr(0.15, 0.5);
    const face = rr(0, PI);
    const cosine = Math.cos(lean);
    const sine = Math.sin(lean);
    const sx = Math.cos(face);
    const sz = Math.sin(face);
    const base = pos.length / 3;
    const tipCol = cTip.clone().offsetHSL(rr(-0.02, 0.03), 0, rr(-0.06, 0.08));
    for (let j = 0; j <= 4; j++) {
      const t = j / 4;
      const cx = bx + cosine * curve * h * t * t;
      const cy = h * t;
      const cz = bz + sine * curve * h * t * t;
      const ww = w * (1 - t * 0.92);
      pos.push(cx - sx * ww, cy, cz - sz * ww, cx + sx * ww, cy, cz + sz * ww);
      for (let k = 0; k < 2; k++) {
        nor.push(cosine * 0.25, palette === 'dry' ? 0.55 : 1, sine * 0.25);
        /* Dark fantasy: blades lit less from straight above so they don't glare white */ uv.push(k, t);
        colour.copy(cRoot).lerp(tipCol, Math.pow(t, 0.8));
        col.push(colour.r, colour.g, colour.b);
      }
      if (j < 4) {
        const a = base + j * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(idx);
  geometry.normalizeNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      float hh = uv.y * uv.y; vec4 iw = instanceMatrix * vec4(0., 0., 0., 1.);
      float gust = sin(uTime * 1.7 + iw.x * 0.25 + iw.z * 0.18) * 0.65 + sin(uTime * 3.3 + iw.x * 1.1 + iw.z * 0.9) * 0.3;
      transformed.x += gust * 0.11 * hh; transformed.z += gust * 0.06 * hh;`,
      );
  };
  mat.customProgramCacheKey = () => 'grassblades';

  const mesh = new THREE.InstancedMesh(geometry, mat, count);
  const matrix = new THREE.Matrix4();
  const rotation = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const ic = new THREE.Color();
  let n = 0;
  let tries = 0;
  const flowers = [];
  while (n < count && tries < count * 6) {
    tries++;
    const x = rr(area.minX, area.maxX);
    const z = rr(area.minZ, area.maxZ);
    const d = accept(x, z);
    if (d <= 0) continue;
    // patchy meadows
    const f = field(x, z);
    if (rnd() > d * (0.35 + f * 0.9)) continue;
    const s = rr(0.8, 1.15) * (0.8 + f * 0.4);
    rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr(0, PI * 2));
    sc.set(s, s * rr(0.8, 1.3), s);
    p.set(x, 0, z);
    matrix.compose(p, rotation, sc);
    mesh.setMatrixAt(n, matrix);
    ic.setHSL(0, 0, 0.72 + f * 0.3).lerp(new THREE.Color(1.0, 0.95, 0.75), (1 - f) * 0.12);
    if (palette === 'dry') {
      // some clumps dried to straw. By patches about a dozen metres across, not clump by clump: whole stretches gone to
      // straw, greener hollows between (worked out once, at load)
      const pt = vnoise(x * 0.075 + 41, z * 0.075 - 17) * 0.7 + vnoise(x * 0.21 - 5, z * 0.21 + 23) * 0.3;
      const dryP = THREE.MathUtils.smoothstep(pt, 0.45, 0.62);
      const lush = 1 - THREE.MathUtils.smoothstep(pt, 0.3, 0.44);
      ic.setHSL(0, 0, 0.62 + f * 0.3 - lush * 0.12);
      if (rnd() < 0.04 + dryP * 0.85 + (1 - f) * 0.1) {
        ic.multiply(STRAW);
      } else if (lush > 0) ic.lerp(ic.clone().multiply(LUSH), lush);
    }
    mesh.setColorAt(n, ic);
    if (f > 0.55 && rnd() < 0.07) flowers.push([x + rr(-0.3, 0.3), z + rr(-0.3, 0.3)]);
    n++;
  }
  mesh.count = n;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  const grp = new THREE.Group();
  if (!chunk) {
    grp.add(mesh);
  } else {
    // split into square chunks so the ones off screen are skipped (the close camera only sees a fraction of the meadow)
    const cells = new Map();
    const matrix = new THREE.Matrix4();
    const colour = new THREE.Color();
    const pp = new THREE.Vector3();
    for (let index = 0; index < n; index++) {
      mesh.getMatrixAt(index, matrix);
      pp.setFromMatrixPosition(matrix);
      const k = Math.floor(pp.x / chunk) + ',' + Math.floor(pp.z / chunk);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(index);
    }
    for (const ids of cells.values()) {
      const part = new THREE.InstancedMesh(geometry, mat, ids.length);
      ids.forEach((id, index) => {
        mesh.getMatrixAt(id, matrix);
        part.setMatrixAt(index, matrix);
        mesh.getColorAt(id, colour);
        part.setColorAt(index, colour);
      });
      part.receiveShadow = true;
      part.computeBoundingSphere();
      part.boundingSphere.radius += 0.6;
      grp.add(part);
    }
    mesh.dispose();
  }

  // wildflowers: stem + 5-petal head + centre
  if (flowers.length) {
    const fp = [];
    const fn = [];
    const fc = [];
    const fi = [];
    const head = new THREE.CircleGeometry(0.05, 5);
    head.rotateX(-PI / 2);
    head.translate(0, 0.26, 0);
    const stem = new THREE.PlaneGeometry(0.012, 0.26);
    stem.translate(0, 0.13, 0);
    for (const [geo, isHead] of [
      [stem, false],
      [head, true],
    ]) {
      const o = fp.length / 3;
      const positions = geo.attributes.position;
      for (let index = 0; index < positions.count; index++) {
        fp.push(positions.getX(index), positions.getY(index), positions.getZ(index));
        fn.push(0, 1, 0);
        if (isHead) fc.push(1, 1, 1);
        else fc.push(0.25, 0.45, 0.15);
      }
      for (const i of geo.index.array) {
        fi.push(i + o);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3));
    geometry.setIndex(fi);
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 });
    const fim = new THREE.InstancedMesh(geometry, material, flowers.length);
    const cols =
      palette === 'dry' ? [0xd8c890, 0xb89a6a, 0xc8b0a0] : [0xffffff, 0xffe066, 0xb48aff, 0xff6a6a, 0x8ab8ff];
    flowers.forEach(([x, z], index) => {
      const s = rr(0.8, 1.3);
      matrix.compose(p.set(x, 0, z), rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr(0, 6)), sc.set(s, s, s));
      fim.setMatrixAt(index, matrix);
      fim.setColorAt(index, ic.set(cols[Math.floor(rnd() * cols.length)]));
    });
    fim.receiveShadow = true;
    fim.frustumCulled = false;
    grp.add(fim);
  }
  return grp;
}

// ---------------------------------------------------------------- trees
export function treeMaterials(T, uTime, palette = 'lush') {
  return {
    bark: T.barkP
      ? new THREE.MeshStandardMaterial({
          map: T.barkP.map,
          normalMap: T.barkP.normal,
          color: 0xd8d0c4,
          roughness: 0.95,
        }) // Dark fantasy: photo bark
      : new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, color: 0x9a8a78, roughness: 0.95 }),
    birch: T.birchP
      ? new THREE.MeshStandardMaterial({
          map: T.birchP.map,
          normalMap: T.birchP.normal,
          normalScale: new THREE.Vector2(0.6, 0.6),
          roughness: 0.85,
        }) // Dark fantasy: a bark scan made birch
      : new THREE.MeshStandardMaterial({ map: T.birch.map, normalMap: T.birch.normal, roughness: 0.85 }),
    // Dark fantasy: oak and birch crowns are built of photographed leaf sprays (tools/tree_atlas.py, Poly Haven shrubs,
    // CC0) instead of the painted leaves; each card shows one spray, tinted per tree
    leaf: windLeaves(
      new THREE.MeshStandardMaterial({
        map: T.treeSprays || T.leaves2,
        alphaTest: T.treeSprays ? 0.5 : 0.45,
        side: THREE.DoubleSide,
        vertexColors: true,
        roughness: T.treeSprays ? 0.82 : 0.75,
      }),
      uTime,
      1,
    ),
    photoLeaf: !!T.treeSprays,
    needle: windLeaves(
      new THREE.MeshStandardMaterial({
        map: T.needles,
        alphaTest: 0.4,
        side: THREE.DoubleSide,
        vertexColors: true,
        roughness: 0.85,
      }),
      uTime,
      0.4,
    ),
    palette,
  };
}

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);

function tube(b, mat, pts, r0, r1) {
  for (let index = 0; index < pts.length - 1; index++) {
    const point = pts[index];
    const c = pts[index + 1];
    const d = c.clone().sub(point);
    const len = d.length();
    const ra = r0 + (r1 - r0) * (index / (pts.length - 1));
    const rc = r0 + (r1 - r0) * ((index + 1) / (pts.length - 1));
    const geometry = new THREE.CylinderGeometry(rc, ra, len * 1.04, ra > 0.12 ? 9 : 6);
    geometry.translate(0, len / 2, 0);
    const uv = geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) {
      uv.setXY(k, uv.getX(k) * Math.max(1, ra * 8), uv.getY(k) * len);
    }
    b.addMatrix(
      mat,
      geometry,
      new THREE.Matrix4().compose(
        point,
        new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()),
        new THREE.Vector3(1, 1, 1),
      ),
    );
  }
}

function bentPath(start, dir, len, segs, bend, gravity = 0) {
  const pts = [start.clone()];
  let d = dir.clone().normalize();
  let p = start.clone();
  for (let index = 0; index < segs; index++) {
    d.add(new THREE.Vector3(rr(-bend, bend), rr(-bend, bend) * 0.5 - gravity, rr(-bend, bend))).normalize();
    p = p.clone().addScaledVector(d, len / segs);
    pts.push(p);
  }
  return pts;
}

function perpendicular(dir, angle, around) {
  const ax = Math.abs(dir.y) < 0.9 ? UP : new THREE.Vector3(1, 0, 0);
  const side = new THREE.Vector3().crossVectors(dir, ax).normalize().applyAxisAngle(dir, around);
  return dir.clone().applyAxisAngle(side, angle).normalize();
}

// leaf cards around a point, normals pointing out of the crown (soft, volumetric shading) + interior darkening
function cards(b, mat, centre, crown, crownR, count, radius, size, hue, light, cardsPal) {
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const idx = [];
  const colour = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const dir = new THREE.Vector3(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).normalize();
    const ctr = centre.clone().addScaledVector(dir, radius * Math.cbrt(rnd()));
    const t1 = new THREE.Vector3(rr(-1, 1), rr(-0.3, 0.3), rr(-1, 1)).normalize();
    const t2 = new THREE.Vector3().crossVectors(dir, t1).normalize();
    t1.crossVectors(t2, dir).normalize();
    const s = size * rr(0.75, 1.25);
    const base = pos.length / 3;
    const out = ctr.clone().sub(crown);
    const depth = Math.min(1, out.length() / crownR);
    const n = out.normalize().lerp(UP, 0.3).normalize();
    const shade = (0.45 + 0.55 * depth) * (0.75 + 0.25 * Math.max(0, n.y));
    let u0 = 0;
    let v0 = 0;
    let du = 1;
    let dv = 1;
    if (cardsPal.cells) {
      // a photographed spray: one cell of the 4 x 2 atlas; the photo carries the colour, so the tint is
      // the tree's hue mixed towards white (less for autumn rust)
      const [cc, rw] = cardsPal.cells[Math.floor(rnd() * cardsPal.cells.length)];
      u0 = cc / 4;
      du = 1 / 4;
      v0 = 1 - (rw + 1) / 2;
      dv = 0.5;
      colour
        .setHSL(hue + rr(-0.015, 0.015), cardsPal.sat, 0.5)
        .lerp(WHITE, cardsPal.autumn ? 0.25 : 0.5)
        .multiplyScalar(shade * rr(0.95, 1.15));
    } else {
      colour.setHSL(hue + rr(-0.02, 0.02), cardsPal.sat, light * shade * rr(0.85, 1.12));
    }
    for (const [a, bb, tu0, tv0] of [
      [-1, -1, 0, 0],
      [1, -1, 1, 0],
      [1, 1, 1, 1],
      [-1, 1, 0, 1],
    ]) {
      const tu = u0 + tu0 * du;
      const tv = v0 + tv0 * dv;
      const v = ctr
        .clone()
        .addScaledVector(t1, (a * s) / 2)
        .addScaledVector(t2, (bb * s) / 2);
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(tu, tv);
      col.push(colour.r, colour.g, colour.b);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(idx);
  b.addMatrix(mat, geometry, new THREE.Matrix4());
}

const PALS = {
  lush: { hue: 0.25, sat: 0.45, light: 0.42 },
  dry: { hue: 0.2, sat: 0.3, light: 0.33 },
  fae: { hue: 0.28, sat: 0.5, light: 0.4 },
};

// returns a Batch the caller builds (so it can be faded individually)
export function makeTree(species, x, z, s, M) {
  const batch = new Batch();
  let pal = PALS[M.palette] || PALS.lush;
  const base = new THREE.Vector3(x, 0, z);
  if (M.palette === 'dry') {
    // Dark fantasy: every tree its own shade of green, about one in six turning autumn rust
    pal =
      rnd() < 0.16
        ? { hue: rr(0.035, 0.075), sat: rr(0.55, 0.7), light: pal.light * rr(0.75, 0.9), autumn: true }
        : { hue: pal.hue + rr(-0.03, 0.025), sat: pal.sat * rr(0.85, 1.15), light: pal.light * rr(0.85, 1.1) };
  }
  if (species === 'oak' || species === 'birch') {
    const birch = species === 'birch';
    const H = (birch ? 5.5 : 3.4) * s;
    const R = (birch ? 0.15 : 0.32) * s;
    const trunk = bentPath(base, new THREE.Vector3(rr(-0.08, 0.08), 1, rr(-0.08, 0.08)), H, 4, birch ? 0.05 : 0.12);
    tube(batch, birch ? M.birch : M.bark, trunk, R, R * 0.55);
    // root flare
    if (!birch) {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * PI * 2 + rr(0, 0.6);
        tube(
          batch,
          M.bark,
          [
            base.clone().add(new THREE.Vector3(Math.cos(a) * 0.5 * s, 0, Math.sin(a) * 0.5 * s)),
            base.clone().add(new THREE.Vector3(0, 0.7 * s, 0)),
          ],
          0.09 * s,
          0.2 * s,
        );
      }
    }
    const top = trunk[trunk.length - 1];
    const crown = top.clone().add(new THREE.Vector3(0, (birch ? 0.3 : 1.0) * s, 0));
    const crownR = (birch ? 2.0 : 3.0) * s;
    const tips = [];
    const grow = (start, dir, len, r, depth) => {
      const pts = bentPath(start, dir, len, 3, 0.2, birch ? 0.12 : 0.04);
      tube(batch, birch ? M.birch : M.bark, pts, r, r * 0.6);
      const end = pts[pts.length - 1];
      if (depth === 0) {
        tips.push(end);
        return;
      }
      const kids = depth >= 2 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const along = pts[Math.min(pts.length - 1, 1 + Math.floor(rnd() * (pts.length - 1)))];
        grow(
          k === 0 ? end : along,
          perpendicular(dir, rr(0.35, birch ? 0.6 : 0.8), rr(0, PI * 2)),
          len * rr(0.55, 0.72),
          r * 0.6,
          depth - 1,
        );
      }
      if (depth === 1) tips.push(end);
    };
    const mains = birch ? 4 : 5;
    for (let k = 0; k < mains; k++) {
      const at = trunk[Math.max(2, trunk.length - 1 - (k % 2))];
      const ang = (k / mains) * PI * 2 + rr(0, 0.8);
      const dir = new THREE.Vector3(
        Math.cos(ang) * (birch ? 0.45 : 0.85),
        1,
        Math.sin(ang) * (birch ? 0.45 : 0.85),
      ).normalize();
      grow(at, dir, (birch ? 1.8 : 2.3) * s, R * 0.55, birch ? 2 : 3);
    }
    grow(top, new THREE.Vector3(0, 1, 0), (birch ? 1.6 : 1.2) * s, R * 0.4, 1);
    if (M.photoLeaf) {
      // photo sprays (oak: heart and oval leaves; birch: the narrow ones). The old cards' random draws are made and
      const pp = {
        ...pal,
        cells: birch
          ? [
              [0, 1],
              [1, 1],
              [3, 1],
            ]
          : [
              [0, 0],
              [1, 0],
              [2, 1],
              [2, 0],
            ],
      }; // thrown away first, so every tree
      // and decoration
      const junk = new Batch();
      for (const tip of tips) {
        cards(junk, M.leaf, tip, crown, crownR, birch ? 9 : 14, 1, 1, 0, 0, pal);
      }
      // placed after this one stays where it was; the sprays draw from their own stream
      const after = seed;
      seed = Math.floor(hash(x, z) * 2147483646) + 1;
      for (const tip of tips) {
        cards(
          batch,
          M.leaf,
          tip,
          crown,
          crownR,
          birch ? 9 : 14,
          (birch ? 0.8 : 1.1) * s,
          (birch ? 0.95 : 1.1) * s,
          pal.hue + (birch ? 0.02 : 0),
          pal.light,
          pp,
        );
      }
      seed = after;
    } else {
      for (const tip of tips) {
        cards(
          batch,
          M.leaf,
          tip,
          crown,
          crownR,
          birch ? 9 : 14,
          (birch ? 0.75 : 1.05) * s,
          (birch ? 0.75 : 1.05) * s,
          pal.hue + (birch ? 0.02 : 0),
          pal.light * (birch ? 1.15 : 1),
          pal,
        );
      }
    }
  } else if (species === 'pine') {
    const H = 9 * s;
    const R = 0.25 * s;
    const trunk = bentPath(base, UP, H, 5, 0.03);
    tube(batch, M.bark, trunk, R, 0.04);
    const crown = base.clone().add(new THREE.Vector3(0, H * 0.55, 0));
    for (let y = 1.8 * s; y < H - 0.4; y += rr(0.45, 0.65) * s) {
      const lenB = ((H - y) / H) * 3.0 * s + 0.4;
      const n = 6;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2 + y * 1.7;
        const dir = new THREE.Vector3(Math.cos(a), rr(-0.25, 0.05), Math.sin(a)).normalize();
        const st = base.clone().add(new THREE.Vector3(0, y, 0));
        const pts = bentPath(st, dir, lenB, 2, 0.1, 0.12);
        tube(batch, M.bark, pts, 0.04 * s, 0.015);
        const mid = pts[1];
        const end = pts[2];
        cards(
          batch,
          M.needle,
          mid.clone().lerp(end, 0.4),
          crown,
          H * 0.5,
          3,
          lenB * 0.35,
          lenB * 0.75 + 0.3,
          pal.hue + 0.06,
          pal.light * 0.8,
          pal,
        );
      }
    }
    cards(
      batch,
      M.needle,
      base.clone().add(new THREE.Vector3(0, H - 0.3, 0)),
      crown,
      H * 0.5,
      4,
      0.3,
      0.8,
      pal.hue + 0.06,
      pal.light * 0.85,
      pal,
    );
  } else if (species === 'cypress') {
    const H = 6.5 * s;
    tube(batch, M.bark, [base, base.clone().add(new THREE.Vector3(0, 1.5, 0))], 0.16, 0.12);
    const crown = base.clone().add(new THREE.Vector3(0, H * 0.55, 0));
    for (let k = 0; k < 26; k++) {
      const t = rnd();
      const y = 1.0 + t * (H - 1.0);
      const rad = Math.sin(Math.min(1, t * 1.15) * PI) * 0.75 * s + 0.15;
      cards(
        batch,
        M.needle,
        base.clone().add(new THREE.Vector3(rr(-0.15, 0.15), y, rr(-0.15, 0.15))),
        crown,
        H * 0.5,
        4,
        rad,
        0.9 * s,
        pal.hue + 0.08,
        pal.light * 0.7,
        pal,
      );
    }
  } else if (species === 'bush') {
    const crown = base.clone().add(new THREE.Vector3(0, 0.5 * s, 0));
    for (let k = 0; k < 5; k++) {
      const a = rr(0, 6.28);
      tube(
        batch,
        M.bark,
        [base, base.clone().add(new THREE.Vector3(Math.cos(a) * 0.4 * s, 0.6 * s, Math.sin(a) * 0.4 * s))],
        0.03,
        0.015,
      );
    }
    for (let k = 0; k < 4; k++) {
      const a = rr(0, 6.28);
      cards(
        batch,
        M.leaf,
        crown.clone().add(new THREE.Vector3(Math.cos(a) * 0.35 * s, rr(-0.1, 0.25) * s, Math.sin(a) * 0.35 * s)),
        crown,
        0.9 * s,
        10,
        0.5 * s,
        0.6 * s,
        pal.hue,
        pal.light * 0.95,
        pal,
      );
    }
  }
  // Dark fantasy: a baked Poly Haven tree instead (tools/ph_bake.py). The tree above is still built, and thrown away,
  // so the random draws stay the same and everything placed after it stays where it was; the choice of tree and its
  // turn come from the spot (hash), its leaves tinted by the tree's own shade like the old crowns
  const kinds = M.ph && PH_KIND[species]?.filter(t => M.ph[t]);
  if (kinds?.length) {
    const t = M.ph[kinds[Math.floor(hash(x + 0.37, z - 0.71) * kinds.length) % kinds.length]];
    const k = (PH_H[species] * s) / t.h;
    const m = new THREE.Matrix4().compose(
      base,
      new THREE.Quaternion().setFromAxisAngle(UP, hash(z - 3.1, x + 1.7) * PI * 2),
      new THREE.Vector3(k, k, k),
    );
    const batch = new Batch();
    for (const w of t.wood) {
      batch.addMatrix(w.mat, w.geo, m);
    }
    const geometry = t.cards.clone();
    const col = (geometry.attributes.color = geometry.attributes.color.clone());
    const colour = new THREE.Color();
    colour.setHSL(pal.hue, Math.min(1, pal.sat * 1.6), 0.5).lerp(WHITE, pal.autumn ? 0.3 : 0.5);
    colour.multiplyScalar(PH_BRIGHT);
    // (deeper cards darker than the bake's grey shade gave)
    for (let index = 0; index < col.count; index++) {
      const d = col.getX(index) ** 1.8;
      col.setXYZ(index, d * colour.r, d * colour.g, d * colour.b);
    }
    batch.addMatrix(t.leaf, geometry, m);
    return batch;
  }
  return batch;
}

// which baked Poly Haven trees stand in for each kind, and how tall they're drawn (times the tree's size)
// (birches keep their white bark; the fir, baked the same way, read as a flat pale blanket from above, so pines stay
// too)
const PH_KIND = { oak: ['island_tree_01', 'island_tree_02', 'tree_small_02'] };
const PH_H = { oak: 6.8 };
const PH_BRIGHT = 1.1;

// (both sides of a card keep its outward normal: flipped on the back, half the crown went dark)
const phLeaf = material => {
  const onBeforeCompile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.userData.phLeaf = true;
  material.onBeforeCompile = shader => {
    onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      THREE.ShaderChunk.normal_fragment_begin.replace(
        'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;',
        'float faceDirection = 1.0;',
      ),
    );
  };
  material.customProgramCacheKey = () => 'ph' + key;
  return material;
};

export function phTreeMaterials(trees, uTime) {
  const out = {};
  for (const [tag, tree] of Object.entries(trees)) {
    out[tag] = {
      ...tree,
      leaf: phLeaf(
        windLeaves(
          new THREE.MeshStandardMaterial({
            map: tree.atlas,
            alphaTest: 0.5,
            side: THREE.DoubleSide,
            vertexColors: true,
            roughness: 0.85,
          }),
          uTime,
          1,
        ),
      ),
    };
  }
  return out;
}

// ---------------------------------------------------------------- bushes and ferns on cards (Dark fantasy)
// Photographed plants like the grass (tools/bush_atlas.py; Poly Haven shrub_02-04 and fern_02, CC0): a bush is a dome
// of nine cards (three upright, five leaning out, one across the top) showing one of six leaf clusters; a fern is a
// rosette of seven arching fronds. Both sway in the wind and are brushed aside by the same pushers as the grass
// (GRASS_PUSH).
function cardPlants({ uTime, list, tex, cols, rows, cards, vary, sway, pushK, shadow, chunk = 20, tint }) {
  const pos = [];
  const uv = [];
  const nor = [];
  const card = [];
  const idx = [];
  cards.forEach((c, index) => {
    const b = pos.length / 3;
    c.v.forEach((p, i) => {
      pos.push(...p);
      uv.push(...c.uv[i]);
      nor.push(0, 1, 0);
      card.push(index);
    });
    for (let q = 0; q < c.v.length - 2; q += 2) {
      idx.push(b + q, b + q + 1, b + q + 3, b + q, b + q + 3, b + q + 2);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 1));
  geometry.setIndex(idx);
  const cellUv = `float cell = mod(aCell + aCard * ${vary.toFixed(1)}, ${(cols * rows).toFixed(
    1,
  )}); vMapUv = vec2((mod(cell, ${cols.toFixed(1)}) + uv.x) / ${cols.toFixed(1)}, 1.0 - (floor(cell / ${cols.toFixed(
    1,
  )}) + 1.0 - uv.y) / ${rows.toFixed(1)});`;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.86 });
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uPush = GRASS_PUSH;
    shader.vertexShader =
      'uniform float uTime; uniform vec4 uPush[8]; attribute float aCell; attribute float aCard; varying float vGH;\n' +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\n ' + cellUv + ' vGH = clamp(position.y / 0.9, 0.0, 1.0);',
        )
        .replace(
          '#include <project_vertex>',
          `
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0), iw = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float hh = clamp(position.y, 0.0, 1.2); hh *= hh;
        float gust = sin(uTime * 1.3 + iw.x * 0.19 + iw.z * 0.11) * 0.6 + sin(uTime * 2.7 + iw.x * 0.8 + position.x * 3.0) * 0.3 + 0.2;
        wp.x += gust * ${sway.toFixed(3)} * hh; wp.z += gust * ${(sway * 0.6).toFixed(3)} * hh;
        vec2 push = vec2(0.0);
        for (int i = 0; i < 8; i++) { vec4 P = uPush[i]; vec2 d = iw.xz - P.xz; float L = length(d) + 1e-4; push += d / L * P.w * (1.0 - smoothstep(0.3, 1.4, L)); }
        push /= max(1.0, length(push)); wp.xz += push * ${pushK.toFixed(3)} * hh;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`,
        );
    shader.fragmentShader =
      'varying float vGH;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\n diffuseColor.rgb *= mix(0.45, 1.06, smoothstep(0.0, 0.85, vGH));',
        ) // shaded deep inside and low down
        .replace(
          '#include <normal_fragment_maps>',
          'normal = normalize((viewMatrix * vec4(0.2, 1.0, 0.15, 0.0)).xyz);',
        );
  };
  mat.customProgramCacheKey = () => 'cardplants' + cols + rows + vary;
  // shadows with the leaves' shapes (the shadow pass needs the same cell lookup)
  const depth = shadow
    ? new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.45,
        side: THREE.DoubleSide,
      })
    : null;
  if (depth) {
    depth.onBeforeCompile = shader => {
      shader.vertexShader =
        'attribute float aCell; attribute float aCard;\n' +
        shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n ' + cellUv);
    };
    depth.customProgramCacheKey = () => 'cardplantsdepth' + cols + rows + vary;
  }
  const grp = new THREE.Group();
  const cells = new Map();
  const o = new THREE.Object3D();
  const colour = new THREE.Color();
  for (const item of list) {
    const k = Math.floor(item.x / chunk) + ',' + Math.floor(item.z / chunk);
    (cells.get(k) || cells.set(k, []).get(k)).push(item);
  }
  for (const part of cells.values()) {
    const g = geometry.clone();
    const ac = new Float32Array(part.length);
    const mesh = new THREE.InstancedMesh(g, mat, part.length);
    part.forEach((item, index) => {
      o.position.set(item.x, 0, item.z);
      o.rotation.set(0, item.ry, 0);
      o.scale.set(item.sx, item.sy, item.sz);
      o.updateMatrix();
      mesh.setMatrixAt(index, o.matrix);
      mesh.setColorAt(index, tint(colour, item));
      ac[index] = item.cell;
    });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(ac, 1));
    mesh.receiveShadow = true;
    mesh.castShadow = !!shadow;
    if (depth) mesh.customDepthMaterial = depth;
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += 1.5;
    grp.add(mesh);
  }
  geometry.dispose();
  return grp;
}

// a card: four corners (bottom-left, bottom-right, top-left, top-right) in local space, rows of two from the bottom up
const quad = (bl, br, tl, tr) => ({
  v: [bl, br, tl, tr],
  uv: [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ],
});

function bushCards() {
  const C = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * PI) / 3;
    const x = Math.cos(a) * 0.5;
    const z = Math.sin(a) * 0.5;
    C.push(quad([-x, -0.04, -z], [x, -0.04, z], [-x, 0.96, -z], [x, 0.96, z]));
  }
  for (let k = 0; k < 5; k++) {
    const a = (k * PI * 2) / 5 + 0.4;
    const ox = -Math.sin(a);
    const cosine = Math.cos(a);
    const rx = Math.cos(a) * 0.43;
    const rz = Math.sin(a) * 0.43;
    const t = 0.85;
    const b0 = [ox * 0.06, -0.02, cosine * 0.06];
    const top = [ox * (0.06 + Math.sin(t) * 0.85), Math.cos(t) * 0.85, cosine * (0.06 + Math.sin(t) * 0.85)];
    C.push(
      quad(
        [b0[0] - rx, b0[1], b0[2] - rz],
        [b0[0] + rx, b0[1], b0[2] + rz],
        [top[0] - rx, top[1], top[2] - rz],
        [top[0] + rx, top[1], top[2] + rz],
      ),
    );
  }
  // across the top, for the high camera
  C.push(quad([-0.42, 0.62, 0.36], [0.42, 0.62, 0.36], [-0.42, 0.74, -0.36], [0.42, 0.74, -0.36]));
  return C;
}

function fernCards() {
  const C = [];
  for (let k = 0; k < 7; k++) {
    const a = (k * PI * 2) / 7 + (k % 2) * 0.2;
    const cosine = Math.cos(a);
    const sine = Math.sin(a);
    const rx = -sine * 0.12;
    const rz = cosine * 0.12;
    const t1 = 0.7 + (k % 3) * 0.15;
    const t2 = t1 + 0.45;
    const L = 0.5;
    const p0 = [0, 0, 0];
    const p1 = [cosine * Math.sin(t1) * L, Math.cos(t1) * L, sine * Math.sin(t1) * L];
    const p2 = [p1[0] + cosine * Math.sin(t2) * L, p1[1] + Math.cos(t2) * L, p1[2] + sine * Math.sin(t2) * L];
    C.push({
      v: [
        [p0[0] - rx, 0, p0[2] - rz],
        [p0[0] + rx, 0, p0[2] + rz],
        [p1[0] - rx, p1[1], p1[2] - rz],
        [p1[0] + rx, p1[1], p1[2] + rz],
        [p2[0] - rx * 0.7, p2[1], p2[2] - rz * 0.7],
        [p2[0] + rx * 0.7, p2[1], p2[2] + rz * 0.7],
      ],
      uv: [
        [0, 0],
        [1, 0],
        [0, 0.5],
        [1, 0.5],
        [0, 1],
        [1, 1],
      ],
    }); // each frond arches: two lengths, the upper one bent further out
  }
  return C;
}

export function makeBushes({ uTime, bushes, ferns, T }) {
  // their own sequence
  let s = 7331;
  const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const grp = new THREE.Group();
  if (bushes.length) {
    grp.add(
      cardPlants({
        uTime,
        tex: T.bushCards,
        cols: 3,
        rows: 2,
        cards: bushCards(),
        vary: 0,
        sway: 0.035,
        pushK: 0.12,
        shadow: true,
        list: bushes.map(([x, z, k]) => {
          const w = 1.15 * k;
          return {
            x,
            z,
            ry: r() * PI * 2,
            sx: w * (0.85 + r() * 0.3),
            sy: w * (0.75 + r() * 0.3),
            sz: w * (0.85 + r() * 0.3),
            cell: Math.floor(r() * 6),
            l: 0.8 + r() * 0.28,
          };
        }),
        tint: (c, item) => c.setHSL(0.1, 0.12, item.l * 0.5).multiplyScalar(2),
      }),
    );
  }
  if (ferns.length) {
    grp.add(
      cardPlants({
        uTime,
        tex: T.fernCards,
        cols: 5,
        rows: 1,
        cards: fernCards(),
        vary: 1,
        sway: 0.08,
        pushK: 0.22,
        shadow: false,
        list: ferns.map(([x, z, k]) => ({
          x,
          z,
          ry: r() * PI * 2,
          sx: k,
          sy: k * (0.85 + r() * 0.3),
          sz: k,
          cell: Math.floor(r() * 5),
          l: 0.7 + r() * 0.25,
        })),
        tint: (c, item) => c.setRGB(item.l, item.l, item.l * 0.92),
      }),
    );
  }
  return grp;
}
