// Vegetation: real 3D grass blades (instanced clumps + wildflowers) and naturally branching trees
// (oak, birch, pine, cypress, bushes) with leaf/needle cards, fake crown AO and wind.
import * as THREE from 'three';
import { Batch } from './builder.js';

const PI = Math.PI;
let seed = 4242; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
// the map editor's 3D view builds the world more than once (16 Nov 2026): buildWorld keeps the seed it started with and
// starts every later build from it, so trees and grass come out where the game puts them (the game builds once)
let seed0 = null; export function natureSeed() { if (seed0 === null) seed0 = seed; else seed = seed0; }
export const natureState = v => v === undefined ? seed : (seed = v);   // read or put back the sequence (world.js: extra trees that mustn't move anything after them)
const rr = (a, b) => a + rnd() * (b - a);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x, z) => { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi, u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (hash(xi, zi) * (1 - u) + hash(xi + 1, zi) * u) * (1 - v) + (hash(xi, zi + 1) * (1 - u) + hash(xi + 1, zi + 1) * u) * v; };
export const field = (x, z) => vnoise(x * 0.07, z * 0.07) * 0.65 + vnoise(x * 0.23 + 9, z * 0.23) * 0.35;

// ---------------------------------------------------------------- wind shaders
function windLeaves(mat, uTime, flutter = 1) {
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wp0 = modelMatrix * vec4(transformed, 1.0);
      float hgt = max(0.0, wp0.y - 1.2);
      float w = sin(uTime * 1.4 + wp0.x * 0.35 + wp0.z * 0.27) * 0.6 + sin(uTime * 2.9 + wp0.x * 1.3 + wp0.y * 0.7) * 0.25;
      transformed.x += w * 0.022 * hgt; transformed.z += w * 0.015 * hgt;
      transformed += objectNormal * sin(uTime * 7.0 + wp0.x * 9.0 + wp0.y * 11.0 + wp0.z * 5.0) * 0.025 * ${flutter.toFixed(2)};`);
  };
  mat.customProgramCacheKey = () => 'leafwind' + flutter;
  return mat;
}

// ---------------------------------------------------------------- grass
// Grass that bends when walked through (Dark fantasy, 18 Nov 2026): eight pushers, (x, 0, z, strength). Slot 0 is the hero
// now, 1-5 the hero's last steps (springing back up with a little sway as they age), 6-7 the nearest other walkers.
export const GRASS_PUSH = { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -9999, 0)) };
const trail = []; let trailT = 0;
export function grassPush(dt, hero, others = []) {
  const P = GRASS_PUSH.value; trailT -= dt;
  for (const t of trail) t.age += dt;
  if (hero && trailT <= 0 && (!trail[0] || Math.hypot(trail[0].x - hero.x, trail[0].z - hero.z) > 0.35)) { trail.unshift({ x: hero.x, z: hero.z, age: 0 }); trailT = 0.09; }
  while (trail.length > 5 || (trail.length && trail[trail.length - 1].age > 1.8)) trail.pop();
  if (hero) P[0].set(hero.x, 0, hero.z, 1); else P[0].w = 0;
  for (let i = 0; i < 5; i++) { const t = trail[i]; if (!t) { P[1 + i].w = 0; continue; }
    const a = t.age + 0.12; P[1 + i].set(t.x, 0, t.z, Math.max(-0.12, Math.exp(-2.3 * a) * Math.cos(4.2 * a))); }   // springs back, overshoots a little
  for (let i = 0; i < 2; i++) { const o = others[i]; if (o) P[6 + i].set(o.x, 0, o.z, 0.8); else P[6 + i].w = 0; }
}
// photographed tufts on cards (Dark fantasy, 18 Nov 2026): each clump is five cards leaning out and one upright (12 triangles), each showing one
// of five tufts from public/img/nature/grass_tufts.webp (tools/grass_atlas.py; green on the top row, dried below)
function makeGrassCards({ uTime, count, accept, area, tufts, chunk }) {
  const pos = [], nor = [], uv = [], idx = [];
  // five cards round the middle, each leaning out like a petal (seen from the high camera, upright cards were thin crosses),
  // and one upright through the middle so the clump has no hole in it
  for (let k = 0; k < 6; k++) {
    const mid = k === 5, a = mid ? 0.9 : k * PI * 2 / 5 + 0.3, ox = -Math.sin(a), oz = Math.cos(a), rx = Math.cos(a), rz = Math.sin(a), tilt = mid ? 0.05 : 0.62, b = pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const out = (mid ? 0 : 0.02) + Math.sin(tilt) * v * 0.5, up = Math.cos(tilt) * v * 0.5 + v * 0.06;
      pos.push((u - 0.5) * 0.8 * rx + ox * out, up, (u - 0.5) * 0.8 * rz + oz * out); nor.push(0, 1, 0); uv.push(u, v);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g0.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ map: tufts, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.88 });
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = uTime; s.uniforms.uPush = GRASS_PUSH;
    s.vertexShader = 'uniform float uTime; uniform vec4 uPush[8]; attribute float aCell; attribute float aDry; varying float vGH;\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = vec2((aCell + uv.x) / 5.0, (1.0 - aDry) * 0.5 + uv.y * 0.498); vGH = uv.y;')
      .replace('#include <project_vertex>', `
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
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'varying float vGH;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.5, 1.08, smoothstep(0.0, 0.7, vGH));')   // darker in the roots
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(0.15, 1.0, 0.1, 0.0)).xyz);');   // lit like the ground it grows from, from both sides
  };
  mat.customProgramCacheKey = () => 'grasscards';
  const list = []; const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let tries = 0;
  while (list.length < count && tries < count * 6) {
    tries++;
    const x = rr(area.minX, area.maxX), z = rr(area.minZ, area.maxZ), d = accept(x, z); if (d <= 0) continue;
    const f = field(x, z); if (rnd() > d * (0.6 + f * 0.7)) continue;   // thicker (18 Nov 2026, the user): fewer bare patches
    const w = rr(0.7, 1.4) * (0.82 + f * 0.36), dry = rnd() < 0.05 + (1 - f) * 0.1 ? 1 : 0, cell = Math.floor(rnd() * 5);
    q.setFromAxisAngle(Y, rr(0, PI * 2)); sc.set(w * rr(0.8, 1.25), w * rr(0.75, 1.2), w * rr(0.8, 1.25)); m4.compose(p.set(x, 0, z), q, sc);   // each clump stretched its own way
    const t = new THREE.Color().setHSL(0, 0, (0.74 + f * 0.26) * (dry ? 0.72 : 1)).multiply(new THREE.Color(rr(0.92, 1.05), 1, rr(0.85, 1.0)));
    list.push([m4.clone(), t, cell, dry]);
  }
  const grp = new THREE.Group(), cells = new Map();
  for (const it of list) { p.setFromMatrixPosition(it[0]); const k = Math.floor(p.x / chunk) + ',' + Math.floor(p.z / chunk); (cells.get(k) || cells.set(k, []).get(k)).push(it); }
  for (const ids of cells.values()) {
    const g = g0.clone(), ac = new Float32Array(ids.length), ad = new Float32Array(ids.length);
    const part = new THREE.InstancedMesh(g, mat, ids.length);
    ids.forEach(([mm, c, cell, dry], j) => { part.setMatrixAt(j, mm); part.setColorAt(j, c); ac[j] = cell; ad[j] = dry; });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(ac, 1)); g.setAttribute('aDry', new THREE.InstancedBufferAttribute(ad, 1));
    part.receiveShadow = true; part.computeBoundingSphere(); part.boundingSphere.radius += 1.2; grp.add(part);
  }
  g0.dispose(); return { grp, n: list.length };
}
const STRAW = new THREE.Color(1.25, 1.0, 0.55), LUSH = new THREE.Color(0.74, 1.0, 0.7);   // (the dry palette's straw clumps and greener hollows)
export function makeGrass({ uTime, count, accept, area, palette = 'lush', chunk = 0, tufts = null }) {
  if (tufts && chunk) return makeGrassCards({ uTime, count: Math.round(count * 1.7), accept, area, tufts, chunk }).grp;   // 70% more clumps than the blades had (1.4 until the user asked for thicker grass)
  // one clump = 9 curved, tapering blades; uv.y = height fraction (drives wind + colour)
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const P = { lush: [[0.25, 0.6, 0.1], [0.23, 0.55, 0.36]], dry: [[0.2, 0.45, 0.05], [0.18, 0.36, 0.16]],   // Dark fantasy (18 Nov 2026): olive, matching the photo meadow
              fae: [[0.27, 0.6, 0.1], [0.25, 0.55, 0.36]] }[palette] || [[0.25, 0.6, 0.1], [0.23, 0.55, 0.36]];
  const cRoot = new THREE.Color().setHSL(...P[0]), cTip = new THREE.Color().setHSL(...P[1]), c = new THREE.Color();
  for (let b = 0; b < 9; b++) {
    const bx = rr(-0.18, 0.18), bz = rr(-0.18, 0.18), h = rr(0.16, 0.42), w = rr(0.025, 0.045), lean = rr(0, PI * 2), curve = rr(0.15, 0.5), face = rr(0, PI);
    const lx = Math.cos(lean), lz = Math.sin(lean), sx = Math.cos(face), sz = Math.sin(face), base = pos.length / 3, tipCol = cTip.clone().offsetHSL(rr(-0.02, 0.03), 0, rr(-0.06, 0.08));
    for (let j = 0; j <= 4; j++) {
      const t = j / 4, cx = bx + lx * curve * h * t * t, cy = h * t, cz = bz + lz * curve * h * t * t, ww = w * (1 - t * 0.92);
      pos.push(cx - sx * ww, cy, cz - sz * ww, cx + sx * ww, cy, cz + sz * ww);
      for (let k = 0; k < 2; k++) { nor.push(lx * 0.25, palette === 'dry' ? 0.55 : 1, lz * 0.25); /* Dark fantasy: blades lit less from straight above so they don't glare white */ uv.push(k, t); c.copy(cRoot).lerp(tipCol, Math.pow(t, 0.8)); col.push(c.r, c.g, c.b); }
      if (j < 4) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.normalizeNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float hh = uv.y * uv.y; vec4 iw = instanceMatrix * vec4(0., 0., 0., 1.);
      float gust = sin(uTime * 1.7 + iw.x * 0.25 + iw.z * 0.18) * 0.65 + sin(uTime * 3.3 + iw.x * 1.1 + iw.z * 0.9) * 0.3;
      transformed.x += gust * 0.11 * hh; transformed.z += gust * 0.06 * hh;`);
  };
  mat.customProgramCacheKey = () => 'grassblades';

  const im = new THREE.InstancedMesh(g, mat, count); const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), ic = new THREE.Color();
  let n = 0, tries = 0; const flowers = [];
  while (n < count && tries < count * 6) {
    tries++;
    const x = rr(area.minX, area.maxX), z = rr(area.minZ, area.maxZ), d = accept(x, z); if (d <= 0) continue;
    const f = field(x, z); if (rnd() > d * (0.35 + f * 0.9)) continue;          // patchy meadows
    const s = rr(0.8, 1.15) * (0.8 + f * 0.4);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr(0, PI * 2)); sc.set(s, s * rr(0.8, 1.3), s); p.set(x, 0, z);
    m4.compose(p, q, sc); im.setMatrixAt(n, m4);
    ic.setHSL(0, 0, 0.72 + f * 0.3).lerp(new THREE.Color(1.0, 0.95, 0.75), (1 - f) * 0.12);
    if (palette === 'dry') {   // some clumps dried to straw. Since 6 Dec 2026 (the user: the wild grass looked like one even carpet) by patches
      // about a dozen metres across, not clump by clump: whole stretches gone to straw, greener hollows between (worked out once, at load)
      const pt = vnoise(x * 0.075 + 41, z * 0.075 - 17) * 0.7 + vnoise(x * 0.21 - 5, z * 0.21 + 23) * 0.3, dryP = THREE.MathUtils.smoothstep(pt, 0.45, 0.62), lush = 1 - THREE.MathUtils.smoothstep(pt, 0.3, 0.44);
      ic.setHSL(0, 0, 0.62 + f * 0.3 - lush * 0.12); if (rnd() < 0.04 + dryP * 0.85 + (1 - f) * 0.1) ic.multiply(STRAW);
      else if (lush > 0) ic.lerp(ic.clone().multiply(LUSH), lush); }
    im.setColorAt(n, ic);
    if (f > 0.55 && rnd() < 0.07) flowers.push([x + rr(-0.3, 0.3), z + rr(-0.3, 0.3)]);
    n++;
  }
  im.count = n; im.receiveShadow = true; im.frustumCulled = false;
  const grp = new THREE.Group();
  if (!chunk) grp.add(im);
  else {
    // split into square chunks so the ones off screen are skipped (the close camera only sees a fraction of the meadow)
    const cells = new Map(), mm = new THREE.Matrix4(), cc = new THREE.Color(), pp = new THREE.Vector3();
    for (let i = 0; i < n; i++) { im.getMatrixAt(i, mm); pp.setFromMatrixPosition(mm); const k = Math.floor(pp.x / chunk) + ',' + Math.floor(pp.z / chunk); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); }
    for (const ids of cells.values()) {
      const part = new THREE.InstancedMesh(g, mat, ids.length);
      ids.forEach((id, j) => { im.getMatrixAt(id, mm); part.setMatrixAt(j, mm); im.getColorAt(id, cc); part.setColorAt(j, cc); });
      part.receiveShadow = true; part.computeBoundingSphere(); part.boundingSphere.radius += 0.6; grp.add(part);
    }
    im.dispose();
  }

  // wildflowers: stem + 5-petal head + centre
  if (flowers.length) {
    const fp = [], fn = [], fc = [], fi = [];
    const head = new THREE.CircleGeometry(0.05, 5); head.rotateX(-PI / 2); head.translate(0, 0.26, 0);
    const stem = new THREE.PlaneGeometry(0.012, 0.26); stem.translate(0, 0.13, 0);
    for (const [geo, isHead] of [[stem, false], [head, true]]) { const o = fp.length / 3; const a = geo.attributes.position;
      for (let i = 0; i < a.count; i++) { fp.push(a.getX(i), a.getY(i), a.getZ(i)); fn.push(0, 1, 0); if (isHead) fc.push(1, 1, 1); else fc.push(0.25, 0.45, 0.15); }
      for (const i of geo.index.array) fi.push(i + o); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); fg.setIndex(fi);
    const fm = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 });
    const fim = new THREE.InstancedMesh(fg, fm, flowers.length);
    const cols = palette === 'dry' ? [0xd8c890, 0xb89a6a, 0xc8b0a0] : [0xffffff, 0xffe066, 0xb48aff, 0xff6a6a, 0x8ab8ff];
    flowers.forEach(([x, z], i) => { const s = rr(0.8, 1.3); m4.compose(p.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rr(0, 6)), sc.set(s, s, s)); fim.setMatrixAt(i, m4); fim.setColorAt(i, ic.set(cols[Math.floor(rnd() * cols.length)])); });
    fim.receiveShadow = true; fim.frustumCulled = false; grp.add(fim);
  }
  return grp;
}

// ---------------------------------------------------------------- trees
export function treeMaterials(T, uTime, palette = 'lush') {
  return {
    bark: T.barkP ? new THREE.MeshStandardMaterial({ map: T.barkP.map, normalMap: T.barkP.normal, color: 0xd8d0c4, roughness: 0.95 })   // Dark fantasy: photo bark (18 Nov 2026)
      : new THREE.MeshStandardMaterial({ map: T.bark.map, normalMap: T.bark.normal, color: 0x9a8a78, roughness: 0.95 }),
    birch: T.birchP ? new THREE.MeshStandardMaterial({ map: T.birchP.map, normalMap: T.birchP.normal, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.85 })   // Dark fantasy: a bark scan made birch (4 Dec 2026)
      : new THREE.MeshStandardMaterial({ map: T.birch.map, normalMap: T.birch.normal, roughness: 0.85 }),
    // Dark fantasy (4 Dec 2026, the user: the trees could look better): oak and birch crowns are built of photographed leaf sprays
    // (tools/tree_atlas.py, Poly Haven shrubs, CC0) instead of the painted leaves; each card shows one spray, tinted per tree
    leaf: windLeaves(new THREE.MeshStandardMaterial({ map: T.treeSprays || T.leaves2, alphaTest: T.treeSprays ? 0.5 : 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: T.treeSprays ? 0.82 : 0.75 }), uTime, 1),
    photoLeaf: !!T.treeSprays,
    needle: windLeaves(new THREE.MeshStandardMaterial({ map: T.needles, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }), uTime, 0.4),
    palette,
  };
}

const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color(1, 1, 1);
function tube(b, mat, pts, r0, r1) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], c = pts[i + 1], d = c.clone().sub(a), len = d.length();
    const ra = r0 + (r1 - r0) * (i / (pts.length - 1)), rc = r0 + (r1 - r0) * ((i + 1) / (pts.length - 1));
    const g = new THREE.CylinderGeometry(rc, ra, len * 1.04, ra > 0.12 ? 9 : 6); g.translate(0, len / 2, 0);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * Math.max(1, ra * 8), uv.getY(k) * len);
    b.addMatrix(mat, g, new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
  }
}
function bentPath(start, dir, len, segs, bend, gravity = 0) {
  const pts = [start.clone()]; let d = dir.clone().normalize(), p = start.clone();
  for (let i = 0; i < segs; i++) {
    d.add(new THREE.Vector3(rr(-bend, bend), rr(-bend, bend) * 0.5 - gravity, rr(-bend, bend))).normalize();
    p = p.clone().addScaledVector(d, len / segs); pts.push(p);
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
  const pos = [], nor = [], uv = [], col = [], idx = []; const c = new THREE.Color();
  for (let k = 0; k < count; k++) {
    const dir = new THREE.Vector3(rr(-1, 1), rr(-0.5, 1), rr(-1, 1)).normalize();
    const ctr = centre.clone().addScaledVector(dir, radius * Math.cbrt(rnd()));
    const t1 = new THREE.Vector3(rr(-1, 1), rr(-0.3, 0.3), rr(-1, 1)).normalize(), t2 = new THREE.Vector3().crossVectors(dir, t1).normalize(); t1.crossVectors(t2, dir).normalize();
    const s = size * rr(0.75, 1.25), base = pos.length / 3;
    const out = ctr.clone().sub(crown); const depth = Math.min(1, out.length() / crownR); const n = out.normalize().lerp(UP, 0.3).normalize();
    const shade = (0.45 + 0.55 * depth) * (0.75 + 0.25 * Math.max(0, n.y));
    let u0 = 0, v0 = 0, du = 1, dv = 1;
    if (cardsPal.cells) {   // a photographed spray: one cell of the 4 x 2 atlas; the photo carries the colour, so the tint is
      const [cc, rw] = cardsPal.cells[Math.floor(rnd() * cardsPal.cells.length)];   // the tree's hue mixed towards white (less for autumn rust)
      u0 = cc / 4; du = 1 / 4; v0 = 1 - (rw + 1) / 2; dv = 0.5;
      c.setHSL(hue + rr(-0.015, 0.015), cardsPal.sat, 0.5).lerp(WHITE, cardsPal.autumn ? 0.25 : 0.5).multiplyScalar(shade * rr(0.95, 1.15));
    } else c.setHSL(hue + rr(-0.02, 0.02), cardsPal.sat, light * shade * rr(0.85, 1.12));
    for (const [a, bb, tu0, tv0] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { const tu = u0 + tu0 * du, tv = v0 + tv0 * dv;
      const v = ctr.clone().addScaledVector(t1, a * s / 2).addScaledVector(t2, bb * s / 2);
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(tu, tv); col.push(c.r, c.g, c.b);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  b.addMatrix(mat, g, new THREE.Matrix4());
}

const PALS = { lush: { hue: 0.25, sat: 0.45, light: 0.42 }, dry: { hue: 0.2, sat: 0.3, light: 0.33 }, fae: { hue: 0.28, sat: 0.5, light: 0.4 } };

// returns a Batch the caller builds (so it can be faded individually)
export function makeTree(species, x, z, s, M) {
  const b = new Batch(); let pal = PALS[M.palette] || PALS.lush; const base = new THREE.Vector3(x, 0, z);
  if (M.palette === 'dry') {   // Dark fantasy (18 Nov 2026): every tree its own shade of green, about one in six turning autumn rust
    pal = rnd() < 0.16 ? { hue: rr(0.035, 0.075), sat: rr(0.55, 0.7), light: pal.light * rr(0.75, 0.9), autumn: true } : { hue: pal.hue + rr(-0.03, 0.025), sat: pal.sat * rr(0.85, 1.15), light: pal.light * rr(0.85, 1.1) };
  }
  if (species === 'oak' || species === 'birch') {
    const birch = species === 'birch';
    const H = (birch ? 5.5 : 3.4) * s, R = (birch ? 0.15 : 0.32) * s;
    const trunk = bentPath(base, new THREE.Vector3(rr(-0.08, 0.08), 1, rr(-0.08, 0.08)), H, 4, birch ? 0.05 : 0.12);
    tube(b, birch ? M.birch : M.bark, trunk, R, R * 0.55);
    // root flare
    if (!birch) for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + rr(0, 0.6); tube(b, M.bark, [base.clone().add(new THREE.Vector3(Math.cos(a) * 0.5 * s, 0, Math.sin(a) * 0.5 * s)), base.clone().add(new THREE.Vector3(0, 0.7 * s, 0))], 0.09 * s, 0.2 * s); }
    const top = trunk[trunk.length - 1], crown = top.clone().add(new THREE.Vector3(0, (birch ? 0.3 : 1.0) * s, 0)), crownR = (birch ? 2.0 : 3.0) * s;
    const tips = [];
    const grow = (start, dir, len, r, depth) => {
      const pts = bentPath(start, dir, len, 3, 0.2, birch ? 0.12 : 0.04); tube(b, birch ? M.birch : M.bark, pts, r, r * 0.6);
      const end = pts[pts.length - 1];
      if (depth === 0) { tips.push(end); return; }
      const kids = depth >= 2 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const along = pts[Math.min(pts.length - 1, 1 + Math.floor(rnd() * (pts.length - 1)))];
        grow(k === 0 ? end : along, perpendicular(dir, rr(0.35, birch ? 0.6 : 0.8), rr(0, PI * 2)), len * rr(0.55, 0.72), r * 0.6, depth - 1);
      }
      if (depth === 1) tips.push(end);
    };
    const mains = birch ? 4 : 5;
    for (let k = 0; k < mains; k++) {
      const at = trunk[Math.max(2, trunk.length - 1 - (k % 2))], ang = k / mains * PI * 2 + rr(0, 0.8);
      const dir = new THREE.Vector3(Math.cos(ang) * (birch ? 0.45 : 0.85), 1, Math.sin(ang) * (birch ? 0.45 : 0.85)).normalize();
      grow(at, dir, (birch ? 1.8 : 2.3) * s, R * 0.55, birch ? 2 : 3);
    }
    grow(top, new THREE.Vector3(0, 1, 0), (birch ? 1.6 : 1.2) * s, R * 0.4, 1);
    if (M.photoLeaf) {   // photo sprays (oak: heart and oval leaves; birch: the narrow ones). The old cards' random draws are made and
      const pp = { ...pal, cells: birch ? [[0, 1], [1, 1], [3, 1]] : [[0, 0], [1, 0], [2, 1], [2, 0]] };   // thrown away first, so every tree
      const junk = new Batch(); for (const t of tips) cards(junk, M.leaf, t, crown, crownR, birch ? 9 : 14, 1, 1, 0, 0, pal);   // and decoration
      const after = seed; seed = Math.floor(hash(x, z) * 2147483646) + 1;   // placed after this one stays where it was; the sprays draw from their own stream
      for (const t of tips) cards(b, M.leaf, t, crown, crownR, birch ? 9 : 14, (birch ? 0.8 : 1.1) * s, (birch ? 0.95 : 1.1) * s, pal.hue + (birch ? 0.02 : 0), pal.light, pp);
      seed = after;
    } else for (const t of tips) cards(b, M.leaf, t, crown, crownR, birch ? 9 : 14, (birch ? 0.75 : 1.05) * s, (birch ? 0.75 : 1.05) * s, pal.hue + (birch ? 0.02 : 0), pal.light * (birch ? 1.15 : 1), pal);
  } else if (species === 'pine') {
    const H = 9 * s, R = 0.25 * s;
    const trunk = bentPath(base, UP, H, 5, 0.03); tube(b, M.bark, trunk, R, 0.04);
    const crown = base.clone().add(new THREE.Vector3(0, H * 0.55, 0));
    for (let y = 1.8 * s; y < H - 0.4; y += rr(0.45, 0.65) * s) {
      const lenB = (H - y) / H * 3.0 * s + 0.4, n = 6;
      for (let k = 0; k < n; k++) {
        const a = k / n * PI * 2 + y * 1.7, dir = new THREE.Vector3(Math.cos(a), rr(-0.25, 0.05), Math.sin(a)).normalize();
        const st = base.clone().add(new THREE.Vector3(0, y, 0)); const pts = bentPath(st, dir, lenB, 2, 0.1, 0.12); tube(b, M.bark, pts, 0.04 * s, 0.015);
        const mid = pts[1], end = pts[2];
        cards(b, M.needle, mid.clone().lerp(end, 0.4), crown, H * 0.5, 3, lenB * 0.35, lenB * 0.75 + 0.3, pal.hue + 0.06, pal.light * 0.8, pal);
      }
    }
    cards(b, M.needle, base.clone().add(new THREE.Vector3(0, H - 0.3, 0)), crown, H * 0.5, 4, 0.3, 0.8, pal.hue + 0.06, pal.light * 0.85, pal);
  } else if (species === 'cypress') {
    const H = 6.5 * s; tube(b, M.bark, [base, base.clone().add(new THREE.Vector3(0, 1.5, 0))], 0.16, 0.12);
    const crown = base.clone().add(new THREE.Vector3(0, H * 0.55, 0));
    for (let k = 0; k < 26; k++) { const t = rnd(), y = 1.0 + t * (H - 1.0), rad = Math.sin(Math.min(1, t * 1.15) * PI) * 0.75 * s + 0.15;
      cards(b, M.needle, base.clone().add(new THREE.Vector3(rr(-0.15, 0.15), y, rr(-0.15, 0.15))), crown, H * 0.5, 4, rad, 0.9 * s, pal.hue + 0.08, pal.light * 0.7, pal); }
  } else if (species === 'bush') {
    const crown = base.clone().add(new THREE.Vector3(0, 0.5 * s, 0));
    for (let k = 0; k < 5; k++) { const a = rr(0, 6.28); tube(b, M.bark, [base, base.clone().add(new THREE.Vector3(Math.cos(a) * 0.4 * s, 0.6 * s, Math.sin(a) * 0.4 * s))], 0.03, 0.015); }
    for (let k = 0; k < 4; k++) { const a = rr(0, 6.28); cards(b, M.leaf, crown.clone().add(new THREE.Vector3(Math.cos(a) * 0.35 * s, rr(-0.1, 0.25) * s, Math.sin(a) * 0.35 * s)), crown, 0.9 * s, 10, 0.5 * s, 0.6 * s, pal.hue, pal.light * 0.95, pal); }
  }
  // Dark fantasy (4 Dec 2026, the user: Poly Haven trees): a baked Poly Haven tree instead (tools/ph_bake.py). The tree above is still
  // built, and thrown away, so the random draws stay the same and everything placed after it stays where it was; the
  // choice of tree and its turn come from the spot (hash), its leaves tinted by the tree's own shade like the old crowns
  const kinds = M.ph && PH_KIND[species]?.filter(t => M.ph[t]);
  if (kinds?.length) {
    const t = M.ph[kinds[Math.floor(hash(x + 0.37, z - 0.71) * kinds.length) % kinds.length]], k = PH_H[species] * s / t.h;
    const m = new THREE.Matrix4().compose(base, new THREE.Quaternion().setFromAxisAngle(UP, hash(z - 3.1, x + 1.7) * PI * 2), new THREE.Vector3(k, k, k));
    const nb = new Batch(); for (const w of t.wood) nb.addMatrix(w.mat, w.geo, m);
    const g = t.cards.clone(), col = g.attributes.color = g.attributes.color.clone(), c = new THREE.Color();
    c.setHSL(pal.hue, Math.min(1, pal.sat * 1.6), 0.5).lerp(WHITE, pal.autumn ? 0.3 : 0.5);
    c.multiplyScalar(PH_BRIGHT);
    for (let i = 0; i < col.count; i++) { const d = col.getX(i) ** 1.8; col.setXYZ(i, d * c.r, d * c.g, d * c.b); }   // (deeper cards darker than the bake's grey shade gave)
    nb.addMatrix(t.leaf, g, m); return nb;
  }
  return b;
}
// which baked Poly Haven trees stand in for each kind, and how tall they're drawn (times the tree's size)
const PH_KIND = { oak: ['island_tree_01', 'island_tree_02', 'tree_small_02'] };   // (birches keep their white bark; the fir, baked the same way, read as a flat pale blanket from above, so pines stay too)
const PH_H = { oak: 6.8 }, PH_BRIGHT = 1.1;
// (both sides of a card keep its outward normal: flipped on the back, half the crown went dark)
const phLeaf = m => { const ob = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.phLeaf = true;
  m.onBeforeCompile = s => { ob(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;', 'float faceDirection = 1.0;')); };
  m.customProgramCacheKey = () => 'ph' + key; return m; };
export function phTreeMaterials(trees, uTime) {
  const out = {};
  for (const [tag, t] of Object.entries(trees)) out[tag] = { ...t, leaf: phLeaf(windLeaves(new THREE.MeshStandardMaterial({ map: t.atlas, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85 }), uTime, 1)) };
  return out;
}

// ---------------------------------------------------------------- bushes and ferns on cards (Dark fantasy, 18 Nov 2026)
// Photographed plants like the grass (tools/bush_atlas.py; Poly Haven shrub_02-04 and fern_02, CC0): a bush is a dome of
// nine cards (three upright, five leaning out, one across the top) showing one of six leaf clusters; a fern is a rosette
// of seven arching fronds. Both sway in the wind and are brushed aside by the same pushers as the grass (GRASS_PUSH).
function cardPlants({ uTime, list, tex, cols, rows, cards, vary, sway, pushK, shadow, chunk = 20, tint }) {
  const pos = [], uv = [], nor = [], card = [], idx = [];
  cards.forEach((c, k) => { const b = pos.length / 3;
    c.v.forEach((p, i) => { pos.push(...p); uv.push(...c.uv[i]); nor.push(0, 1, 0); card.push(k); });
    for (let q = 0; q < c.v.length - 2; q += 2) idx.push(b + q, b + q + 1, b + q + 3, b + q, b + q + 3, b + q + 2); });
  const g0 = new THREE.BufferGeometry();
  g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g0.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g0.setAttribute('aCard', new THREE.Float32BufferAttribute(card, 1)); g0.setIndex(idx);
  const cellUv = `float cell = mod(aCell + aCard * ${vary.toFixed(1)}, ${(cols * rows).toFixed(1)}); vMapUv = vec2((mod(cell, ${cols.toFixed(1)}) + uv.x) / ${cols.toFixed(1)}, 1.0 - (floor(cell / ${cols.toFixed(1)}) + 1.0 - uv.y) / ${rows.toFixed(1)});`;
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.86 });
  mat.onBeforeCompile = s => {
    s.uniforms.uTime = uTime; s.uniforms.uPush = GRASS_PUSH;
    s.vertexShader = 'uniform float uTime; uniform vec4 uPush[8]; attribute float aCell; attribute float aCard; varying float vGH;\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n ' + cellUv + ' vGH = clamp(position.y / 0.9, 0.0, 1.0);')
      .replace('#include <project_vertex>', `
        vec4 wp = modelMatrix * instanceMatrix * vec4(transformed, 1.0), iw = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
        float hh = clamp(position.y, 0.0, 1.2); hh *= hh;
        float gust = sin(uTime * 1.3 + iw.x * 0.19 + iw.z * 0.11) * 0.6 + sin(uTime * 2.7 + iw.x * 0.8 + position.x * 3.0) * 0.3 + 0.2;
        wp.x += gust * ${sway.toFixed(3)} * hh; wp.z += gust * ${(sway * 0.6).toFixed(3)} * hh;
        vec2 push = vec2(0.0);
        for (int i = 0; i < 8; i++) { vec4 P = uPush[i]; vec2 d = iw.xz - P.xz; float L = length(d) + 1e-4; push += d / L * P.w * (1.0 - smoothstep(0.3, 1.4, L)); }
        push /= max(1.0, length(push)); wp.xz += push * ${pushK.toFixed(3)} * hh;
        vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = 'varying float vGH;\n' + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.45, 1.06, smoothstep(0.0, 0.85, vGH));')   // shaded deep inside and low down
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(0.2, 1.0, 0.15, 0.0)).xyz);');
  };
  mat.customProgramCacheKey = () => 'cardplants' + cols + rows + vary;
  // shadows with the leaves' shapes (the shadow pass needs the same cell lookup)
  const depth = shadow ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.45, side: THREE.DoubleSide }) : null;
  if (depth) { depth.onBeforeCompile = s => { s.vertexShader = 'attribute float aCell; attribute float aCard;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n ' + cellUv); }; depth.customProgramCacheKey = () => 'cardplantsdepth' + cols + rows + vary; }
  const grp = new THREE.Group(), cells = new Map(), o = new THREE.Object3D(), c = new THREE.Color();
  for (const it of list) { const k = Math.floor(it.x / chunk) + ',' + Math.floor(it.z / chunk); (cells.get(k) || cells.set(k, []).get(k)).push(it); }
  for (const part of cells.values()) {
    const g = g0.clone(), ac = new Float32Array(part.length), m = new THREE.InstancedMesh(g, mat, part.length);
    part.forEach((it, j) => { o.position.set(it.x, 0, it.z); o.rotation.set(0, it.ry, 0); o.scale.set(it.sx, it.sy, it.sz); o.updateMatrix(); m.setMatrixAt(j, o.matrix); m.setColorAt(j, tint(c, it)); ac[j] = it.cell; });
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(ac, 1));
    m.receiveShadow = true; m.castShadow = !!shadow; if (depth) m.customDepthMaterial = depth; m.computeBoundingSphere(); m.boundingSphere.radius += 1.5; grp.add(m);
  }
  g0.dispose(); return grp;
}
// a card: four corners (bottom-left, bottom-right, top-left, top-right) in local space, rows of two from the bottom up
const quad = (bl, br, tl, tr) => ({ v: [bl, br, tl, tr], uv: [[0, 0], [1, 0], [0, 1], [1, 1]] });
function bushCards() {
  const C = [];
  for (let k = 0; k < 3; k++) { const a = k * PI / 3, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5; C.push(quad([-x, -0.04, -z], [x, -0.04, z], [-x, 0.96, -z], [x, 0.96, z])); }
  for (let k = 0; k < 5; k++) { const a = k * PI * 2 / 5 + 0.4, ox = -Math.sin(a), oz = Math.cos(a), rx = Math.cos(a) * 0.43, rz = Math.sin(a) * 0.43, t = 0.85;
    const b0 = [ox * 0.06, -0.02, oz * 0.06], top = [ox * (0.06 + Math.sin(t) * 0.85), Math.cos(t) * 0.85, oz * (0.06 + Math.sin(t) * 0.85)];
    C.push(quad([b0[0] - rx, b0[1], b0[2] - rz], [b0[0] + rx, b0[1], b0[2] + rz], [top[0] - rx, top[1], top[2] - rz], [top[0] + rx, top[1], top[2] + rz])); }
  C.push(quad([-0.42, 0.62, 0.36], [0.42, 0.62, 0.36], [-0.42, 0.74, -0.36], [0.42, 0.74, -0.36]));   // across the top, for the high camera
  return C;
}
function fernCards() {
  const C = [];
  for (let k = 0; k < 7; k++) {
    const a = k * PI * 2 / 7 + (k % 2) * 0.2, ox = Math.cos(a), oz = Math.sin(a), rx = -oz * 0.12, rz = ox * 0.12, t1 = 0.7 + (k % 3) * 0.15, t2 = t1 + 0.45, L = 0.5;
    const p0 = [0, 0, 0], p1 = [ox * Math.sin(t1) * L, Math.cos(t1) * L, oz * Math.sin(t1) * L], p2 = [p1[0] + ox * Math.sin(t2) * L, p1[1] + Math.cos(t2) * L, p1[2] + oz * Math.sin(t2) * L];
    C.push({ v: [[p0[0] - rx, 0, p0[2] - rz], [p0[0] + rx, 0, p0[2] + rz], [p1[0] - rx, p1[1], p1[2] - rz], [p1[0] + rx, p1[1], p1[2] + rz], [p2[0] - rx * 0.7, p2[1], p2[2] - rz * 0.7], [p2[0] + rx * 0.7, p2[1], p2[2] + rz * 0.7]],
      uv: [[0, 0], [1, 0], [0, 0.5], [1, 0.5], [0, 1], [1, 1]] });   // each frond arches: two lengths, the upper one bent further out
  }
  return C;
}
export function makeBushes({ uTime, bushes, ferns, T }) {
  let s = 7331; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;   // their own sequence
  const grp = new THREE.Group();
  if (bushes.length) grp.add(cardPlants({ uTime, tex: T.bushCards, cols: 3, rows: 2, cards: bushCards(), vary: 0, sway: 0.035, pushK: 0.12, shadow: true,
    list: bushes.map(([x, z, k]) => { const w = 1.15 * k; return { x, z, ry: r() * PI * 2, sx: w * (0.85 + r() * 0.3), sy: w * (0.75 + r() * 0.3), sz: w * (0.85 + r() * 0.3), cell: Math.floor(r() * 6), l: 0.8 + r() * 0.28 }; }),
    tint: (c, it) => c.setHSL(0.1, 0.12, it.l * 0.5).multiplyScalar(2) }));
  if (ferns.length) grp.add(cardPlants({ uTime, tex: T.fernCards, cols: 5, rows: 1, cards: fernCards(), vary: 1, sway: 0.08, pushK: 0.22, shadow: false,
    list: ferns.map(([x, z, k]) => ({ x, z, ry: r() * PI * 2, sx: k, sy: k * (0.85 + r() * 0.3), sz: k, cell: Math.floor(r() * 5), l: 0.7 + r() * 0.25 })),
    tint: (c, it) => c.setRGB(it.l, it.l, it.l * 0.92) }));
  return grp;
}
