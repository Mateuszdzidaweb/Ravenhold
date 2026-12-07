// Earthbreaker's effects (the warrior's third way, 6 Dec 2026; docs/warrior-paths.md), Dark fantasy:
//   fissure  a crack splitting the ground along a line, glowing molten as it opens, cooling to a dark scar (Fault Line)
//   spikes   jagged stone spikes bursting up in widening rings, each ring later than the last (Spire Wave)
//   erupt    the ground bursting again: rock chunks thrown up, a few short spikes, dust (Tremor's eruption, the aftershocks)
//   maul     a huge spectral maul forming high above a spot and crashing down onto it (Titan's Fall)
// Performance: every shape and material is shared and made once (spikes and rocks are one InstancedMesh per cast, freed after;
// the crack line two planes with MeshBasicMaterials, the program the other effects keep alive). No lights: the Effects flash.
// Keepers (one far-away instance of each shared material) compile their shaders at load, so the first cast doesn't hitch.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { QuakeVFX } from './quake-vfx.js';
import { cliffTex } from './textures.js';

const R = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

// ---- shapes, made once
const STRIP = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);   // a flat strip from z 0 to 1 (scaled to the crack's length and width)
const SPIKE = (() => { const g = new THREE.ConeGeometry(0.5, 1, 5, 2).translate(0, 0.5, 0), p = g.attributes.position, seen = new Map();   // a jagged stone spike, base at y 0
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0.99) continue; const k = `${p.getX(i).toFixed(3)},${y.toFixed(3)},${p.getZ(i).toFixed(3)}`; let f = seen.get(k); if (!f) seen.set(k, f = [R(0.75, 1.2), R(-0.06, 0.06)]); p.setXYZ(i, p.getX(i) * f[0], y + (y > 0.01 ? f[1] : 0), p.getZ(i) * f[0]); }
  g.computeVertexNormals(); return g; })();
const ROCK = new THREE.DodecahedronGeometry(0.5, 0);
const MARKP = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);   // Titan's Fall's mark on the ground (scaled to its radius; MARK_MAT draws it)
// the maul: a long head and a haft, in one geometry, standing upright with its head's centre at the origin
const MAUL = (() => { const head = new THREE.CylinderGeometry(0.62, 0.62, 2.4, 8).rotateZ(Math.PI / 2), cap = new THREE.CylinderGeometry(0.78, 0.7, 0.32, 8).rotateZ(Math.PI / 2),
    band = new THREE.CylinderGeometry(0.7, 0.7, 0.22, 8).rotateZ(Math.PI / 2), haft = new THREE.CylinderGeometry(0.13, 0.17, 4.4, 6).translate(0, 2.8, 0), pommel = new THREE.OctahedronGeometry(0.3, 0).translate(0, 5.05, 0);
  const parts = [head, cap.clone().translate(-1.3, 0, 0), cap.translate(1.3, 0, 0), band, haft, pommel].map(g => g.toNonIndexed()), n = parts.reduce((a, g) => a + g.attributes.position.count, 0);   // an eight-sided war maul: flared ends, a band round the middle, a long haft and a pommel
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return g; })();

// ---- the crack line's texture (64 × 512, drawn once): a jagged white line down the middle with short branches, soft at its edges
let crackT = null;
function crackLine() {
  if (crackT) return crackT;
  const W = 64, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  const pts = []; let x = W / 2; for (let y = 0; y <= H; y += 16) { x = Math.max(W * 0.3, Math.min(W * 0.7, x + R(-7, 7))); pts.push([x, y]); }
  for (const [w, a] of [[18, 0.22], [9, 0.55], [3.5, 1]]) { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); }
  g.globalAlpha = 0.85; g.lineWidth = 1.6;
  for (let i = 2; i < pts.length - 2; i += 3) { let [bx, by] = pts[i], a = (Math.random() < 0.5 ? -1 : 1) * R(0.5, 1.1); g.beginPath(); g.moveTo(bx, by);
    for (let j = 0; j < 3; j++) { a += R(-0.3, 0.3); bx += Math.sin(a) * 7; by += Math.cos(a) * 7; g.lineTo(Math.max(1, Math.min(W - 1, bx)), by); } g.stroke(); }
  crackT = new THREE.CanvasTexture(c); crackT.colorSpace = THREE.SRGBColorSpace; return crackT;
}

// ---- shared materials (never disposed; the crack's two are made per cast: their opacity fades on its own)
const STONE = new THREE.MeshStandardMaterial({ color: 0x5c5248, roughness: 0.95, metalness: 0, flatShading: true });
const HOT_ROCK = new THREE.MeshStandardMaterial({ color: 0x3a2e24, roughness: 0.9, emissive: 0xc8601a, emissiveIntensity: 0.5, flatShading: true });
const SPECTRAL = new THREE.MeshStandardMaterial({ color: 0x2a241e, roughness: 0.6, metalness: 0.3, emissive: 0x6a3c0c, emissiveIntensity: 0.4, transparent: true, opacity: 0.7, flatShading: true, depthWrite: false });   // a ghostly stone maul: dark and see-through, its edges burning gold (the rim, below)
SPECTRAL.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0); totalEmissiveRadiance += vec3(1.0, 0.62, 0.2) * rim * 1.6; diffuseColor.a = min(1.0, diffuseColor.a + rim * 0.4); }`); };
SPECTRAL.customProgramCacheKey = () => 'spectralmaul';

// Titan's Fall's mark (7 Dec 2026, the user: the yellow ring didn't look good): one plane, one small shader. The ground under it
// scorched dark, a thin molten edge glowing inward, sixteen rune marks turning just inside it, and a hot ring closing from the edge
// to the middle as the maul comes down (uK 0 → 1), so the timing reads at a glance. Normal blending (it reads at noon and at night);
// a material per cast for its uniforms, the program shared (a keeper below compiles it at load).
const MARK_MAT = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uT: { value: 0 }, uR: { value: 5 }, uA: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float uK, uT, uR, uA; varying vec2 vUv;
    void main() { vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard; float m = (1.0 - d) * uR;   // m: metres in from the edge
      float edge = smoothstep(0.09, 0.0, abs(m - 0.08)), glow = exp(-m * 2.2) * 0.55;
      float a = atan(p.y, p.x) + uT * 0.35, tick = step(0.82, fract(a * 16.0 / 6.2832)) * smoothstep(0.05, 0.0, abs(m - 0.45)) ;
      float close = (1.0 - uK) * uR, ring = smoothstep(0.12, 0.0, abs((d * uR) - close)) * smoothstep(0.0, 0.1, uK);   // the closing ring, in metres from the middle
      float heat = smoothstep(close + 0.05, close + 1.2, d * uR) * 0.06 * uK;   // ground it has crossed, faintly hot
      float pulse = 0.85 + 0.15 * sin(uT * 9.0 + uK * 6.0);
      vec3 hot = vec3(0.85, 0.16, 0.02), white = vec3(1.0, 0.5, 0.12);   // (linear: shown brighter, a deep molten orange and a hot gold core)
      float lit = clamp(edge * pulse + glow * 0.35 + tick * (0.4 + 0.5 * uK) + ring + heat, 0.0, 1.0);
      vec3 col = mix(vec3(0.02, 0.006, 0.002), mix(hot, white, clamp(edge * 0.5 + ring * 0.5, 0.0, 1.0)), lit);
      float alpha = max(0.42 + 0.18 * uK, lit) * uA;   // the scorch under it all, the lines over it
      gl_FragColor = vec4(col, alpha); }` });

// Dark fantasy: real stone on the spikes and the thrown rocks (6-7 Dec 2026, the user: try Poly Haven textures on the skills).
// The cliff scan the dungeons use (its colour picture only, one copy, textures.js cliffTex) mapped from three sides (triplanar), in metres along each spike or rock
// (its own scale taken out of its instance matrix), so it needs no UVs and doesn't stretch up the tall spikes. GAIN brings the scan's
// average (about 0.15) back to the material's colour. Hot rocks glow most in the scan's dark crevices.
const TRI_GAIN = 5.8;
function stoneScan(mat, map, k, opts = {}) {   // opts.hot: the emissive follows the crevices
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => { prev?.call(mat, sh, r); sh.uniforms.triMap = { value: map };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTriP, vTriN;').replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vTriP = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      #else
        vTriP = position;
      #endif
      vTriN = normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D triMap; varying vec3 vTriP, vTriN;').replace('#include <map_fragment>', `
      vec3 triW = pow(abs(normalize(vTriN)), vec3(4.0)); triW /= dot(triW, vec3(1.0)); vec3 triP = vTriP * ${k.toFixed(3)};
      vec3 triC = texture2D(triMap, triP.yz).rgb * triW.x + texture2D(triMap, triP.xz).rgb * triW.y + texture2D(triMap, triP.xy).rgb * triW.z;
      float triL = dot(triC, vec3(0.333)) * ${TRI_GAIN.toFixed(1)};
      diffuseColor.rgb *= mix(vec3(triL), triC * ${TRI_GAIN.toFixed(1)}, 0.35);`);   // (mostly its light and shade: the scan's own sandy colour kept a third)
    if (opts.hot) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= clamp(1.7 - triL, 0.15, 1.6);'); };
  const key = mat.customProgramCacheKey?.() ?? ''; mat.customProgramCacheKey = () => key + '|stonescan'; mat.needsUpdate = true;
}
let scanned = false;
function scanStone() { if (scanned) return; scanned = true; const map = cliffTex('c');
  stoneScan(STONE, map, 0.55); stoneScan(HOT_ROCK, map, 0.55, { hot: true }); }   // (not the maul: the scan made it look paler and boxier, 7 Dec 2026)

export class Earth {
  constructor(fx) {
    this.fx = fx; this.scene = fx.scene; this.live = [];
    this.vfx = THEME.id === 'dark' ? new QuakeVFX(this.scene) : null;   // Earthbreaker's particles and molten cracks (three.quarks; quake-vfx.js)
    if (THEME.id === 'dark') scanStone();   // the stone shows the cliff scan (stoneScan, above)
    // keepers: their shaders compile with the rest at load and stay alive between casts
    for (const [geo, mat, inst] of [[SPIKE, STONE, true], [ROCK, HOT_ROCK, true], [ROCK, STONE, true], [MAUL, SPECTRAL, false], [MARKP, MARK_MAT, false]]) {
      const k = inst ? new THREE.InstancedMesh(geo, mat, 1) : new THREE.Mesh(geo, mat); k.position.y = -500; k.frustumCulled = false; k.scale.setScalar(0.001); this.scene.add(k); }
  }
  // run something for `dur` seconds; fn(k 0→1, dt); at the end the object is removed and what's in `own` disposed
  _run(obj, dur, fn, own = [], end = null) { if (obj) this.scene.add(obj); this.live.push({ obj, dur, t: 0, fn, own, end }); }
  update(dt) {
    this.vfx?.update(dt);
    for (let i = this.live.length - 1; i >= 0; i--) {
      const L = this.live[i]; L.t += dt; L.fn?.(Math.min(1, L.t / L.dur), dt);
      if (L.t >= L.dur) { L.end?.(); if (L.obj) this.scene.remove(L.obj); for (const o of L.own) o.dispose?.(); this.live.splice(i, 1); }
    }
  }

  // Fault Line: from `from` along `dir` (a unit vector on the ground) for `len` m, `w` m wide; opens at `speed` m/s
  fissure(from, dir, len, w = 1.2, speed = 36) {
    if (this.vfx) return this.vfx.line(from, dir, len, w, speed);   // (Dark: the molten crack, its dust and sparks: quake-vfx.js)
    const open = len / speed, dur = open + 1.6, rot = Math.atan2(dir.x, dir.z), tex = crackLine();
    const scar = new THREE.MeshBasicMaterial({ map: tex, color: 0x1a120c, transparent: true, opacity: 0, depthWrite: false });
    const glow = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0xff8a2a).multiplyScalar(1.8), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const g = new THREE.Group(), a = new THREE.Mesh(STRIP, scar), b = new THREE.Mesh(STRIP, glow); a.renderOrder = 2; b.renderOrder = 3; b.position.y = 0.005; g.add(a, b);
    g.position.set(from.x, 0.04, from.z); g.rotation.y = rot; g.scale.set(w * 1.6, 1, 0.01);
    (this.scene.userData.noAO ||= []).push(a, b);
    let made = 0; const n = Math.ceil(len * 2.2);
    this._run(g, dur, k => { const t = k * dur, e = Math.min(1, t / open);
      g.scale.z = Math.max(0.01, len * e);
      scar.opacity = 0.9 * Math.min(1, t / 0.1) * (t > dur - 0.6 ? (dur - t) / 0.6 : 1);
      glow.opacity = 1.1 * Math.min(1, t / 0.08) * Math.max(0, 1 - Math.max(0, t - open) / 0.9);
      while (made < n * e) { const d = made / n * len + R(-0.2, 0.2), side = R(-0.35, 0.35) * w, x = from.x + dir.x * d + dir.z * side, z = from.z + dir.z * d - dir.x * side; made++;   // stone chips and dust thrown up as it passes
        this.fx.norm.spawn(x, 0.1, z, R(-0.6, 0.6), R(1.5, 4.5), R(-0.6, 0.6), R(0.45, 0.8), R(0.05, 0.09), R(0.04, 0.07), [0.4, 0.36, 0.31, 1], [0.34, 0.3, 0.26, 0.8], 14, 0.4);
        if (made % 2) this.fx.norm.spawn(x, 0.15, z, R(-0.5, 0.5), R(0.3, 1.1), R(-0.5, 0.5), R(0.7, 1.1), R(0.3, 0.45), R(0.8, 1.2), [0.38, 0.33, 0.27, 0.45], [0.32, 0.28, 0.23, 0], 1, 2);
        if (made % 3 === 0) this.fx.add.spawn(x, 0.08, z, R(-0.3, 0.3), R(0.8, 2), R(-0.3, 0.3), R(0.25, 0.45), R(0.06, 0.1), 0.02, [1, 0.6, 0.2, 1], [0.8, 0.2, 0.02, 0], 4, 1); }
    }, [scar, glow]);
    const L = this.scene.userData.noAO; setTimeout(() => { for (const m of [a, b]) { const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); } }, dur * 1000 + 100);
  }

  // Spire Wave: rings of stone spikes bursting up from `pos` out to `radius` m, reaching the edge after `reach` s
  spikes(pos, radius, reach = 0.5, rings = 4, life = 1.5) {
    const S = []; for (let ring = 0; ring < rings; ring++) { const rr = radius * (0.3 + 0.7 * ring / (rings - 1)), n = Math.round(6 + rr * 2.2);
      for (let i = 0; i < n; i++) { const a = (i + ring * 0.5) / n * TAU + R(-0.15, 0.15), r = rr * R(0.92, 1.05), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
        const lean = out.clone().multiplyScalar(R(0.2, 0.55)).add(new THREE.Vector3(R(-0.15, 0.15), 1, R(-0.15, 0.15))).normalize();
        S.push({ x: pos.x + out.x * r, z: pos.z + out.z * r, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), lean), h: R(0.8, 1.5) * (0.8 + 0.4 * r / radius), w: R(0.35, 0.55), delay: r / radius * reach }); } }
    const mesh = new THREE.InstancedMesh(SPIKE, STONE, S.length); mesh.frustumCulled = false; mesh.castShadow = true;
    const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), sc = new THREE.Vector3(); let dusted = 0;
    this._run(mesh, life, k => { const t = k * life;
      for (let i = 0; i < S.length; i++) { const s = S[i], g = Math.min(1, Math.max(0, (t - s.delay) / 0.1)), grow = 1 - (1 - g) ** 3, sink = Math.max(0, (t - (life - 0.45)) / 0.45);
        p.set(s.x, -sink * s.h, s.z); m4.compose(p, s.q, sc.set(s.w * grow + 1e-4, s.h * grow + 1e-4, s.w * grow + 1e-4)); mesh.setMatrixAt(i, m4);
        if (g > 0 && i >= dusted) { dusted = i + 1; this.fx.norm.spawn(s.x, 0.15, s.z, R(-0.8, 0.8), R(1, 2.4), R(-0.8, 0.8), R(0.5, 0.9), R(0.25, 0.4), R(0.6, 0.9), [0.4, 0.36, 0.3, 0.55], [0.34, 0.3, 0.25, 0], 2, 2); } }
      mesh.instanceMatrix.needsUpdate = true; }, [mesh]);
  }

  // the ground bursting again at `pos`, `r` m across: rocks thrown up (hot ones with `hot`), short spikes, dust and a ring.
  // `kind`: the look of the blow in quake-vfx.js (Dark), or false for the rocks and spikes alone (a blow that draws its own)
  erupt(pos, r = 3, hot = false, n = 12, kind = hot ? 'rift' : 'erupt', spikes = true) {   // (spikes false: stones alone, the Bulwark / Fury slams, 8 Dec 2026)
    const mesh = new THREE.InstancedMesh(ROCK, hot ? HOT_ROCK : STONE, n); mesh.frustumCulled = false; mesh.castShadow = true;
    const S = [], q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r * 0.6, sp = R(1, 3.5); S.push({ p: new THREE.Vector3(pos.x + Math.cos(a) * d, 0.3, pos.z + Math.sin(a) * d), v: new THREE.Vector3(Math.cos(a) * sp, R(4, 8), Math.sin(a) * sp), r: R(0, 6), s: R(0.15, 0.38), down: false }); }
    this._run(mesh, 1.5, (k, dt) => { for (let i = 0; i < n; i++) { const s = S[i];
        if (!s.down) { s.v.y -= 18 * dt; s.p.addScaledVector(s.v, dt); s.r += dt * 7; if (s.p.y <= s.s * 0.4) { s.p.y = s.s * 0.4; s.down = true; } }
        m4.compose(s.p, q.setFromEuler(e.set(s.r, s.r * 0.7, 0)), sc.setScalar(s.s * (k > 0.7 ? (1 - k) / 0.3 : 1))); mesh.setMatrixAt(i, m4); }
      mesh.instanceMatrix.needsUpdate = true; }, [mesh]);
    if (spikes) this.spikes(pos, r * 0.55, 0.08, 2, 0.9);
    if (this.vfx) { if (kind) this.vfx.impact(pos, r, kind); }
    else { this.fx.ring(pos, r, 0xc89a4a, 0.4);
    for (let i = 0; i < 24; i++) { const a = Math.random() * TAU, sp = R(1.5, 4); this.fx.norm.spawn(pos.x + Math.cos(a) * 0.4, 0.2, pos.z + Math.sin(a) * 0.4, Math.cos(a) * sp, R(1.5, 3.5), Math.sin(a) * sp, R(0.7, 1.2), R(0.35, 0.55), R(1, 1.6), [0.4, 0.35, 0.29, 0.55], [0.34, 0.3, 0.25, 0], 2, 2.5); } }
    this.fx.flash.color.set(hot ? 0xff8a3a : 0xc89a4a); this.fx.flash.position.set(pos.x, 1, pos.z); this.fx.flash.intensity = 14;
  }

  // where Titan's Fall will land: a molten mark whose inner ring closes to the middle as the maul comes down (`t` s; MARK_MAT)
  mark(pos, r, t) {
    const mat = MARK_MAT.clone(), m = new THREE.Mesh(MARKP, mat), U = mat.uniforms; m.position.set(pos.x, 0.06, pos.z); m.scale.setScalar(r); m.renderOrder = 3; U.uR.value = r;
    (this.scene.userData.noAO ||= []).push(m);
    this._run(m, t + 0.15, k => { const s = k * (t + 0.15); U.uK.value = Math.min(1, s / t); U.uT.value = s; U.uA.value = Math.min(1, s / 0.12) * (s > t ? 1 - (s - t) / 0.15 : 1); }, [mat],
      () => { const L = this.scene.userData.noAO, i = L.indexOf(m); if (i >= 0) L.splice(i, 1); });
  }

  // Titan's Fall: the maul forms high above `pos` and comes down on it at `delay` s; land() at the impact
  maul(pos, delay = 1.2, r = 5, land = null) {
    const g = new THREE.Group(), core = new THREE.Mesh(MAUL, SPECTRAL); g.add(core); this.mark(pos, r, delay);
    const top = 7, fall = Math.min(0.3, delay * 0.3), turn = R(0, TAU); g.rotation.y = turn; let landed = false; let stopTrail = null;
    this._run(g, delay + 0.35, k => { const t = k * (delay + 0.35);
      if (t < delay - fall) { const f = t / (delay - fall); g.position.set(pos.x, top, pos.z); g.scale.setScalar(0.4 + 0.6 * f); g.rotation.z = 0.9 * (1 - f); }   // forming above, head down, swinging up into place
      else if (t < delay) { if (!stopTrail && this.vfx) stopTrail = this.vfx.follow(g); const f = (t - (delay - fall)) / fall; g.position.set(pos.x, 0.65 + (top - 0.65) * (1 - f * f), pos.z); g.scale.setScalar(1); g.rotation.z = 0; }   // crashing down
      else { if (!landed) { landed = true; stopTrail?.(); land?.(); } const f = (t - delay) / 0.35; g.position.set(pos.x, 0.65 - f * 2.4, pos.z); g.scale.setScalar(1 - f * 0.6); }   // sinking into the ground it broke
      if (t < delay && Math.random() < 0.6) this.fx.add.spawn(g.position.x + R(-1.2, 1.2), g.position.y + R(-0.5, 0.5), g.position.z + R(-0.6, 0.6), 0, R(0.5, 1.5), 0, R(0.3, 0.5), R(0.1, 0.16), 0.02, [1, 0.82, 0.45, 0.9], [0.8, 0.5, 0.15, 0]);
    }, [], () => stopTrail?.());
  }
}
