// Lightning skill effects for the archer's Lightning path (Dark fantasy; 19 Nov 2026, the user: make the lightning skills
// look better, with better animations). Real bolts instead of the old 1-pixel lines: thick, jagged and branching, with a
// white-hot core in a blue glow, flickering into a new shape a few times before they go.
//   bolt      a bolt from a to b with side branches. Every bolt on screen is drawn by ONE mesh of camera-facing ribbons
//   arc       a chain arc from one enemy to the next (Lightning Arrow's forks, Forked Volley, Storm Rod, Ball Lightning)
//   strike    a bolt from the sky: a thick bolt, light on the ground, arcs crawling over it, scorched earth (Stormcaller's arrows)
//   charge    sparks and small arcs drawn into the hand while the archer draws or casts
//   arrowTick a charged arrow crackling in flight; hit: a branching burst where it lands
//   beam      Lightning Arrow: a thick bolt from the bow into the enemy, and from enemy to enemy as it leaps, the air glowing after
//   charString Lightning Arrow's draw: the bowstring turned to lightning; twinNock: Forked Volley's two arrows of light on it
//   muzzle    the release off the bow: sparks thrown ahead, a brief light
//   shockTick Forked Volley's Shock on an enemy: sparks and small arcs, more with each stack
//   rod       Storm Rod: an iron rod planted in the ground, crystal at the top, copper coils, its reach marked round it
//   throwRod  the rod hurled like a javelin, crackling, landing with a crack of thunder
//   orb       Ball Lightning: a swirling ball of plasma with tendrils and arcs to the ground
//   markTick  Conductive Mark: a rune turning over the marked enemy, small arcs crawling over it (one draw call for all)
//   called    Stormcaller's cast: a bolt from the sky into his raised hand
//   aura      while Stormcaller lasts: arcs flickering round him
// Effects.update() ticks it. Cost: three persistent meshes (bolts, ground light, runes), each one draw call; a rod or an
// orb adds a few small meshes with shared shapes and materials. Nothing is allocated per frame.
import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;
const GLOW = new THREE.Color(0.3, 0.46, 1.0);   // the blue of the glow (linear); the core is a blue-white
// option sets for the small crackles made every frame (reused: nothing allocated per frame)
const O_SPARK = { w: 0.016, life: 0.05, br: 0, rough: 0.3, every: 1 }, O_CRAWL = { w: 0.018, life: 0.08, br: 0, rough: 0.28, every: 1, a: 0.85 }, O_SHOCK = { w: 0.014, life: 0.06, br: 0, rough: 0.34, every: 1, a: 0.9 }, O_SHOCK5 = { w: 0.022, life: 0.09, br: 1, rough: 0.25, every: 1 },
  O_AFTER = { w: 0.05, life: 0.45, br: 0, rough: 0.07, every: 0.09, a: 0.42 }, O_STRING = { w: 0.014, life: 0.05, br: 0, rough: 0.2, every: 1, a: 0.7 }, O_NOCK = { w: 0.02, life: 0.05, br: 0, rough: 0.05, every: 1, a: 0.8 },
  O_PULL = { w: 0.014, life: 0.06, br: 0, rough: 0.28, every: 1 }, O_TEND = { w: 0.022, life: 0.07, br: 0, rough: 0.3, every: 1 }, O_GROUND = { w: 0.03, life: 0.12, br: 1, rough: 0.2 },
  O_DOWN = { w: 0.02, life: 0.09, br: 0, rough: 0.25, every: 1 };
const PA = { x: 0, y: 0, z: 0 }, PB = { x: 0, y: 0, z: 0 }, pt = (o, x, y, z) => { o.x = x; o.y = y; o.z = z; return o; };

// ---- bolts: camera-facing ribbons, all in one buffer
const MAXSEG = 2048, MAXB = 72, MAIN_PTS = 33, BR_PTS = 9, MAXBR = 4;
const BOLT_VERT = `attribute vec3 aOther; attribute vec4 aInfo; varying float vX; varying float vA;
void main() {
  vec4 a = modelViewMatrix * vec4(position, 1.0), b = modelViewMatrix * vec4(aOther, 1.0);
  vec2 d = (b.xy - a.xy) * (aInfo.w > 0.5 ? -1.0 : 1.0); d = length(d) > 1e-5 ? normalize(d) : vec2(1.0, 0.0);
  // the width, but never more than a set share of the view: a sky bolt's top, near the camera, would be metres wide on screen
  a.xy += vec2(-d.y, d.x) * aInfo.x * min(aInfo.y, -a.z * 0.0062); vX = aInfo.x; vA = aInfo.z;
  gl_Position = projectionMatrix * a; }`;
const BOLT_FRAG = `uniform vec3 uGlow; varying float vX; varying float vA;
void main() { float x = abs(vX), core = 1.0 - smoothstep(0.1, 0.36, x), glow = (1.0 - x) * (1.0 - x);
  gl_FragColor = vec4(uGlow * glow * 1.3 + vec3(0.82, 0.9, 1.0) * core * 2.1, vA); }`;

// midpoint displacement: n points (2^k + 1) from a to b into out, each level's kink a little over half the last
function jag(out, n, ax, ay, az, bx, by, bz, rough) {
  out[0] = ax; out[1] = ay; out[2] = az; const e = (n - 1) * 3; out[e] = bx; out[e + 1] = by; out[e + 2] = bz;
  let amp = Math.hypot(bx - ax, by - ay, bz - az) * rough;
  for (let step = n - 1; step > 1; step >>= 1, amp *= 0.56) {
    const h = step >> 1;
    for (let i = h; i < n; i += step) { const i0 = (i - h) * 3, i1 = (i + h) * 3, o = i * 3;
      out[o] = (out[i0] + out[i1]) / 2 + R(-amp, amp); out[o + 1] = (out[i0 + 1] + out[i1 + 1]) / 2 + R(-amp, amp) * 0.8; out[o + 2] = (out[i0 + 2] + out[i1 + 2]) / 2 + R(-amp, amp); }
  }
}

// ---- textures, drawn once
function runeTex() {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), m = N / 2;
  g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = 3; g.beginPath(); g.arc(m, m, 54, 0, TAU); g.stroke();
  g.lineWidth = 1.5; g.beginPath(); g.arc(m, m, 46, 0, TAU); g.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.lineWidth = i % 3 ? 1.5 : 3; g.beginPath(); g.moveTo(m + Math.cos(a) * 46, m + Math.sin(a) * 46); g.lineTo(m + Math.cos(a) * (i % 3 ? 50 : 54), m + Math.sin(a) * (i % 3 ? 50 : 54)); g.stroke(); }
  g.lineWidth = 6; g.beginPath(); g.moveTo(m + 8, m - 34); g.lineTo(m - 12, m + 2); g.lineTo(m + 6, m + 2); g.lineTo(m - 8, m + 34); g.stroke();   // the bolt
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
}

const ORB_VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ORB_FRAG = `uniform float uT, uA, uK; varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
vec2 rot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
void main() { vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
  float core = smoothstep(0.38, 0.0, r), shell = smoothstep(0.52, 0.36, r) * 0.5, halo = pow(1.0 - r, 2.4) * 0.55;
  float f = smoothstep(0.07, 0.0, abs(n(rot(p, uT * 1.9) * 2.8 + uT) - 0.5)) + smoothstep(0.06, 0.0, abs(n(rot(p, -uT * 1.3) * 3.6 + 5.0 - uT * 0.7) - 0.5));
  f *= smoothstep(0.9, 0.3, r);
  vec3 c = vec3(0.42, 0.56, 1.0) * (halo + shell + f * 1.5) + vec3(1.0) * core * (2.0 + 0.6 * sin(uT * 31.0));
  gl_FragColor = vec4(c * uK, uA); }`;
const RING_VERT = `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const RING_FRAG = `uniform float uT; varying vec2 vP;
void main() { float a = atan(vP.y, vP.x) / 6.2831853; float dash = step(0.45, fract(a * 36.0 - uT * 0.6));
  gl_FragColor = vec4(vec3(0.42, 0.56, 1.0) * 1.2, (0.08 + 0.28 * dash) * (0.75 + 0.25 * sin(uT * 4.0))); }`;

export class Lightning {
  constructor(fx) {
    this.fx = fx; this.scene = fx.scene; this.t = 0; this.live = [];
    // the bolts' buffer: 4 vertices a segment
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(MAXSEG * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.aOther = new THREE.BufferAttribute(new Float32Array(MAXSEG * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.aInfo = new THREE.BufferAttribute(new Float32Array(MAXSEG * 16), 4).setUsage(THREE.DynamicDrawUsage);
    const idx = new Uint16Array(MAXSEG * 6); for (let s = 0; s < MAXSEG; s++) idx.set([s * 4, s * 4 + 1, s * 4 + 2, s * 4 + 2, s * 4 + 1, s * 4 + 3], s * 6);
    geo.setAttribute('position', this.aPos); geo.setAttribute('aOther', this.aOther); geo.setAttribute('aInfo', this.aInfo); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setDrawRange(0, 0);
    this.boltMesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG, uniforms: { uGlow: { value: GLOW } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    this.boltMesh.frustumCulled = false; this.boltMesh.renderOrder = 6; this.scene.add(this.boltMesh);
    this.bolts = Array.from({ length: MAXB }, () => ({ on: false, main: new Float32Array(MAIN_PTS * 3), br: Array.from({ length: MAXBR }, () => new Float32Array(BR_PTS * 3)), brN: 0 }));
    // light thrown on the ground under a strike or a hit (additive soft discs, one draw call)
    const soft = fx.add.points.material.uniforms.uTex.value;
    this.glowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 24);
    this.glowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.glowMesh.setColorAt(0, new THREE.Color()); this.glowMesh.count = 0; this.glowMesh.frustumCulled = false; this.glowMesh.renderOrder = 3; this.scene.add(this.glowMesh);
    this.glows = [];
    // Conductive Mark's runes: one instance per marked enemy, filled each frame by markTick (one draw call)
    this.runeMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex(), color: GLOW.clone().multiplyScalar(1.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 32);
    this._mm = new THREE.Matrix4(); this._mv = new THREE.Vector3(); this._gm = new THREE.Matrix4(); this._gc = new THREE.Color();
    this.runeMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.runeMesh.count = 0; this.runeMesh.frustumCulled = false; this.runeMesh.renderOrder = 6; this.scene.add(this.runeMesh); this.markN = 0;
    (this.scene.userData.noAO ||= []).push(this.boltMesh, this.glowMesh, this.runeMesh);
    // Storm Rod and Ball Lightning: shapes and materials shared by every rod and orb (made once, never freed)
    this.uT = { value: 0 };
    const vane = new THREE.PlaneGeometry(0.06, 0.2);
    this.ROD = {
      shaft: new THREE.CylinderGeometry(0.026, 0.034, 1.5, 6).translate(0, 0.75, 0), coil: new THREE.TorusGeometry(0.055, 0.012, 5, 14).rotateX(Math.PI / 2),
      head: new THREE.OctahedronGeometry(0.075, 0).scale(1, 1.9, 1), vane, ring: new THREE.RingGeometry(0.985, 1, 120),
      iron: new THREE.MeshStandardMaterial({ color: 0x24262c, metalness: 0.85, roughness: 0.38 }),
      copper: new THREE.MeshStandardMaterial({ color: 0xb4683c, metalness: 0.9, roughness: 0.32, emissive: 0x2a3c80, emissiveIntensity: 0.6 }),
      crystal: new THREE.MeshBasicMaterial({ color: GLOW.clone().multiplyScalar(3) }),
      vaneMat: new THREE.MeshStandardMaterial({ color: 0x8a96b8, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x1a2860, emissiveIntensity: 0.8 }),
      ringMat: new THREE.ShaderMaterial({ vertexShader: RING_VERT, fragmentShader: RING_FRAG, uniforms: { uT: this.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      orbMat: new THREE.ShaderMaterial({ vertexShader: ORB_VERT, fragmentShader: ORB_FRAG, uniforms: { uT: this.uT, uA: { value: 1 }, uK: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      plane: new THREE.PlaneGeometry(1, 1),
    };
    // shader keepers (as in effects.js): a far-away, never-seen mesh for each, compiled with the rest at load
    for (const m of [this.ROD.iron, this.ROD.copper, this.ROD.crystal, this.ROD.vaneMat, this.ROD.ringMat, this.ROD.orbMat]) { const k = new THREE.Mesh(this.ROD.plane, m); k.position.y = -500; this.scene.add(k); }
  }

  // ---- bolts
  // o: w half-width (m), life (s), rough (how jagged), every (s between new shapes), br (branches), down (branches lean
  // down: sky bolts), a (brightness), flash (light intensity, 0 for none)
  bolt(a, b, o = {}) {
    let B = this.bolts.find(x => !x.on); if (!B) { B = this.bolts[0]; for (const x of this.bolts) if (x.t / x.life > B.t / B.life) B = x; }
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    B.on = true; B.ax = a.x; B.ay = a.y; B.az = a.z; B.bx = b.x; B.by = b.y; B.bz = b.z; B.len = len;
    B.w = o.w ?? 0.06; B.life = o.life ?? 0.2; B.rough = o.rough ?? 0.16; B.every = o.every ?? 0.05; B.brN = Math.min(MAXBR, o.br ?? 2); B.down = o.down ?? 0; B.a = o.a ?? 1;
    B.n = len > 5 ? 33 : len > 1.2 ? 17 : len > 0.4 ? 9 : 5; B.t = 0; B.next = 0;
    if (o.flash) { const f = this.fx.flash; f.color.set(0x8aa4ff); f.position.set(b.x, Math.max(1, b.y), b.z); f.intensity = Math.max(f.intensity, o.flash); }
    return B;
  }
  _shape(B) {
    jag(B.main, B.n, B.ax, B.ay, B.az, B.bx, B.by, B.bz, B.rough);
    const dx = (B.bx - B.ax) / (B.len || 1), dy = (B.by - B.ay) / (B.len || 1), dz = (B.bz - B.az) / (B.len || 1);
    for (let k = 0; k < B.brN; k++) {
      const i = Math.floor(R(0.2, 0.75) * (B.n - 1)) * 3, l = B.len * R(0.14, 0.32);
      let ex = dx + R(-0.9, 0.9), ey = dy + R(-0.5, 0.5) - B.down, ez = dz + R(-0.9, 0.9); const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
      const x = B.main[i], y = B.main[i + 1], z = B.main[i + 2];
      jag(B.br[k], BR_PTS, x, y, z, x + ex * l, Math.max(0.03, y + ey * l), z + ez * l, 0.3);
    }
  }
  // a polyline into the buffer from segment s; returns the next free segment
  _line(s, P, n, w, a, taper) {
    const pos = this.aPos.array, oth = this.aOther.array, inf = this.aInfo.array;
    for (let j = 0; j < n - 1 && s < MAXSEG; j++, s++) {
      const p = j * 3, q = p + 3, wa = taper ? w * (1 - 0.75 * j / (n - 1)) : w, wb = taper ? w * (1 - 0.75 * (j + 1) / (n - 1)) : w;
      for (let v = 0; v < 4; v++) {
        const o = (s * 4 + v) * 3, end = v >> 1, A = end ? q : p, Bq = end ? p : q;
        pos[o] = P[A]; pos[o + 1] = P[A + 1]; pos[o + 2] = P[A + 2]; oth[o] = P[Bq]; oth[o + 1] = P[Bq + 1]; oth[o + 2] = P[Bq + 2];
        const k = (s * 4 + v) * 4; inf[k] = v & 1 ? 1 : -1; inf[k + 1] = end ? wb : wa; inf[k + 2] = a; inf[k + 3] = end;
      }
    }
    return s;
  }

  // ---- the moments
  arc(from, to, small = false) {
    this.bolt(from, to, { w: small ? 0.028 : 0.055, life: small ? 0.1 : 0.2, br: small ? 0 : 2, rough: 0.17, flash: small ? 0 : 18 });
    if (small) return;
    for (let i = 0; i < 10; i++) this.fx.add.spawn(to.x, to.y, to.z, R(-3, 3), R(-1, 3), R(-3, 3), R(0.1, 0.25), 0.1, 0.02, [0.85, 0.9, 1, 1], [0.5, 0.6, 1, 0], 6);
    this.glow(to.x, to.z, 1.4, 0.18, 0.5);
  }
  // Lightning Arrow (20 Nov 2026): no arrow, a thick bolt from the bow into the enemy, and the same thick bolt for each leap on
  // to the next enemy: a heavy jagged main bolt with branches, a thinner one flickering over it, a burst where it strikes; and
  // the air along it left glowing a moment after (a soft, straighter channel that fades over 0.45 s)
  beam(from, to, first = false) {
    this.bolt(from, to, { w: first ? 0.11 : 0.085, life: first ? 0.22 : 0.18, br: 3, rough: 0.12, every: 0.035, flash: first ? 28 : 20 });
    this.bolt(from, to, { w: 0.04, life: 0.14, br: 1, rough: 0.22, every: 0.03 });
    this.bolt(from, to, O_AFTER);
    this.hit(to, first);
  }
  // Lightning Arrow's draw: the bowstring turned to lightning, brighter and thicker as the draw fills (k 0-1), sparks off his
  // hand (a, m, b: top nock, the pull point, bottom nock: meshy-hero.js stringPts)
  charString(a, m, b, k) {
    O_STRING.a = 0.55 + 0.45 * k; O_STRING.w = 0.012 + 0.014 * k;
    this.bolt(a, m, O_STRING); this.bolt(m, b, O_STRING);
    if (Math.random() < 0.6) this.fx.add.spawn(m.x, m.y, m.z, R(-0.8, 0.8), R(-0.4, 0.9), R(-0.8, 0.8), R(0.08, 0.18), R(0.04, 0.07), 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0], 5);
  }
  // Forked Volley's draw: two arrows of lightning nocked one above the other on the string (m: the pull point, d: his aim,
  // flat and normalised), glowing at their heads, brightening as the draw fills (k 0-1)
  twinNock(m, d, k) {
    O_NOCK.a = 0.5 + 0.5 * k;
    for (const s of [-1, 1]) { const y = m.y + s * 0.05, hx = m.x + d.x * 0.62, hz = m.z + d.z * 0.62;
      this.bolt(pt(PA, m.x, y, m.z), pt(PB, hx, y, hz), O_NOCK);
      if (Math.random() < 0.7) this.fx.add.spawn(hx, y, hz, R(-0.3, 0.3), R(-0.2, 0.3), R(-0.3, 0.3), R(0.05, 0.1), R(0.07, 0.1), 0.02, [0.92, 0.95, 1, 1], [0.6, 0.7, 1, 0], 4); }
  }
  // a release off the bow (p; d: flat, normalised): sparks thrown out ahead in a cone, a brief light (big: Lightning Arrow's)
  muzzle(p, d, big = false) {
    for (let i = 0; i < (big ? 16 : 10); i++) { const sp = R(2, 6); this.fx.add.spawn(p.x, p.y, p.z, d.x * sp + R(-1.2, 1.2), R(-0.4, 1.1), d.z * sp + R(-1.2, 1.2), R(0.08, 0.2), R(0.05, 0.09), 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0], 5); }
    const f = this.fx.flash; f.color.set(0x8aa4ff); f.position.set(p.x, Math.max(1, p.y), p.z); f.intensity = Math.max(f.intensity, big ? 16 : 9);
    this.glow(p.x, p.z, big ? 1.6 : 1.1, 0.15, 0.6);
  }
  // Forked Volley's Shock on an enemy (n stacks, 1-5): no rune (that's Conductive Mark), sparks snapping over it and small arcs
  // crawling across it, faster and brighter the more it holds; at 5 a jagged arc to the ground now and then
  shockTick(p, body, dt, n = 1) {
    const h = (body?.[2] ?? 1.8), r = (body?.[1] ?? 0.5) * 0.9;
    // one spark of light circling it for each Shock (you can count them), whiter and bigger when full
    for (let i = 0; i < n; i++) { const a = this.t * 3.2 + i * TAU / n, rr = r * 1.25 + 0.15; this.fx.add.spawn(p.x + Math.cos(a) * rr, h * 0.62 + Math.sin(this.t * 5 + i) * 0.06, p.z + Math.sin(a) * rr, 0, 0, 0, 0.05, n >= 5 ? 0.12 : 0.085, 0.02, [0.9, 0.95, 1, 1], [0.55, 0.65, 1, 0.6], 0); }
    if (Math.random() < dt * (1.5 + n * 1.6)) { const a = R(0, TAU), b = a + R(0.5, 1.6), y = R(0.25, h * 0.85); this.bolt(pt(PA, p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r), pt(PB, p.x + Math.cos(b) * r, y + R(-0.3, 0.3), p.z + Math.sin(b) * r), O_SHOCK); }
    if (Math.random() < dt * n * 4) this.fx.add.spawn(p.x + R(-r, r), R(0.3, h * 0.9), p.z + R(-r, r), R(-1.2, 1.2), R(-0.5, 1.2), R(-1.2, 1.2), R(0.08, 0.18), R(0.05, 0.08), 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0], 5);
    if (n >= 5 && Math.random() < dt * 1.2) { const a = R(0, TAU); this.bolt(pt(PA, p.x, h * R(0.4, 0.8), p.z), pt(PB, p.x + Math.cos(a) * R(0.6, 1.1), 0.03, p.z + Math.sin(a) * R(0.6, 1.1)), O_SHOCK5); }
  }
  // a charged Shock (9 Dec 2026: stunned, and its next hit lands harder): arcs caging it, head to foot, and a blue flicker at its feet
  chargedTick(p, body, dt) {
    const h = (body?.[2] ?? 1.8), r = (body?.[1] ?? 0.5) * 1.05;
    if (Math.random() < dt * 16) { const a = R(0, TAU), b = a + R(-0.9, 0.9); this.bolt(pt(PA, p.x + Math.cos(a) * r * 0.6, h * R(0.85, 1.05), p.z + Math.sin(a) * r * 0.6), pt(PB, p.x + Math.cos(b) * r, R(0.05, h * 0.35), p.z + Math.sin(b) * r), O_CRAWL); }
    if (Math.random() < dt * 10) { const a = R(0, TAU), b = a + R(1.2, 2.6), y = R(0.3, h); this.bolt(pt(PA, p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r), pt(PB, p.x + Math.cos(b) * r, y + R(-0.5, 0.5), p.z + Math.sin(b) * r), O_SHOCK); }
    if (Math.random() < dt * 24) this.fx.add.spawn(p.x + R(-r, r), R(0.2, h), p.z + R(-r, r), R(-0.6, 0.6), R(0.2, 1.4), R(-0.6, 0.6), R(0.1, 0.22), R(0.06, 0.1), 0.02, [0.92, 0.96, 1, 1], [0.45, 0.6, 1, 0], 4);
    if (Math.random() < dt * 5) this.glow(p.x, p.z, 1.6 + r, 0.25, 0.7);
  }
  // the moment a Shock takes: a bolt down onto it, arcs spilling off it to the ground, a burst of sparks
  shockBurst(p, body) {
    const h = (body?.[2] ?? 1.8), top = { x: p.x + R(-0.3, 0.3), y: h + 2.6, z: p.z + R(-0.3, 0.3) };
    this.bolt(top, { x: p.x, y: h * 0.7, z: p.z }, { w: 0.05, life: 0.18, br: 2, rough: 0.16, flash: 18 });
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + R(-0.4, 0.4), l = R(0.6, 1.1); this.bolt({ x: p.x, y: h * 0.6, z: p.z }, { x: p.x + Math.cos(a) * l, y: 0.03, z: p.z + Math.sin(a) * l }, { w: 0.025, life: R(0.12, 0.2), br: 1, rough: 0.24 }); }
    this.glow(p.x, p.z, 2, 0.35, 0.8);
    for (let i = 0; i < 14; i++) this.fx.add.spawn(p.x, h * 0.6, p.z, R(-3, 3), R(0, 3), R(-3, 3), R(0.12, 0.3), R(0.05, 0.09), 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0], 8);
  }
  // the charged hit lands: the charge bursts out of it, arcs flung wide and down into the ground
  discharge(p, body) {
    const h = (body?.[2] ?? 1.8), c = { x: p.x, y: h * 0.55, z: p.z };
    this.hit(c, true);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R(-0.3, 0.3), l = R(1.3, 2.2); this.bolt(c, { x: p.x + Math.cos(a) * l, y: R(0.03, h * 0.5), z: p.z + Math.sin(a) * l }, { w: 0.035, life: R(0.14, 0.24), br: 2, rough: 0.2, flash: i ? 0 : 26 }); }
    this.glow(p.x, p.z, 3, 0.4, 1);
  }
  // a bolt from the sky onto the ground at p (Stormcaller's arrows)
  strike(p, big = false) {
    const k = big ? 1.4 : 1, top = { x: p.x + R(-1.5, 1.5), y: 11, z: p.z + R(-1.5, 1.5) }, at = { x: p.x, y: 0.03, z: p.z };
    this.bolt(top, at, { w: 0.1 * k, life: 0.32, br: 4, down: 0.7, rough: 0.12, every: 0.06, flash: 34 * k });
    this.bolt(top, at, { w: 0.035 * k, life: 0.22, br: 1, rough: 0.2, a: 0.6 });   // a second, thinner channel beside it
    this.glow(p.x, p.z, 3.2 * k, 0.45, 1);
    for (let i = 0; i < 18 * k; i++) this.fx.add.spawn(p.x, 0.15, p.z, R(-4, 4), R(1, 5), R(-4, 4), R(0.2, 0.45), R(0.06, 0.12), 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 9);
    for (let i = 0; i < 4; i++) { const a = R(0, TAU), l = R(0.6, 1.6); this.bolt(at, { x: p.x + Math.cos(a) * l, y: 0.03, z: p.z + Math.sin(a) * l }, { w: 0.022, life: 0.14, br: 0, rough: 0.25 }); }   // crawling over the ground
    this.fx.fire.scorch(at, 0.8 * k, 5, 0.25);
  }
  // a charged arrow's hit: arcs bursting out of the hit, one into the ground
  hit(p, heavy = false) {
    const k = heavy ? 1.3 : 1;
    for (let i = 0; i < 5; i++) { const a = R(0, TAU), l = R(0.5, 1.1) * k, up = R(-0.7, 0.4); this.bolt(p, { x: p.x + Math.cos(a) * l, y: Math.max(0.05, p.y + up * l), z: p.z + Math.sin(a) * l }, { w: 0.03, life: R(0.08, 0.14), br: 1, rough: 0.22 }); }
    this.bolt(p, { x: p.x + R(-0.4, 0.4), y: 0.03, z: p.z + R(-0.4, 0.4) }, { w: 0.04, life: 0.14, br: 1, flash: 20 * k });
    this.glow(p.x, p.z, 1.3 * k, 0.2, 0.6);
    for (let i = 0; i < 12 * k; i++) this.fx.add.spawn(p.x, p.y, p.z, R(-3, 3), R(-0.5, 3), R(-3, 3), R(0.12, 0.3), R(0.06, 0.1), 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 7);
  }
  // in flight: little arcs jumping off the arrow, sparks behind it
  arrowTick(p, heavy) {
    if (Math.random() < (heavy ? 0.75 : 0.55)) { const l = R(0.12, heavy ? 0.4 : 0.3); this.bolt(p, pt(PB, p.x + R(-l, l), p.y + R(-l, l), p.z + R(-l, l)), O_SPARK); }
    if (Math.random() < 0.6) this.fx.add.spawn(p.x, p.y, p.z, R(-0.6, 0.6), R(-0.6, 0.6), R(-0.6, 0.6), R(0.1, 0.22), heavy ? 0.12 : 0.08, 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0]);
  }
  // drawing power into the hand: sparks pulled in, arcs flicking from round it into it, a pop at the end
  charge(p, dur = 0.25, size = 1) {
    this._run(dur, k => {
      if (Math.random() < 0.7) { const a = R(0, TAU), e = R(-0.6, 0.8), r = R(0.25, 0.5) * size; O_PULL.w = 0.014 + 0.012 * k; this.bolt(pt(PA, p.x + Math.cos(a) * r, p.y + e * r, p.z + Math.sin(a) * r), p, O_PULL); }
      for (let i = 0; i < 2; i++) { const a = R(0, TAU), e = R(-0.6, 0.8), r = R(0.3, 0.6) * size, s = r / R(0.15, 0.25); this.fx.add.spawn(p.x + Math.cos(a) * r, p.y + e * r, p.z + Math.sin(a) * r, -Math.cos(a) * s, -e * s, -Math.sin(a) * s, R(0.12, 0.2), 0.07, 0.03, [0.9, 0.94, 1, 1], [0.6, 0.7, 1, 0.5]); }
    }, () => { for (let i = 0; i < 8; i++) this.fx.add.spawn(p.x, p.y, p.z, R(-1.5, 1.5), R(-1, 1.5), R(-1.5, 1.5), R(0.1, 0.2), 0.1, 0.02, [0.95, 0.97, 1, 1], [0.5, 0.6, 1, 0]); });
  }
  // Stormcaller: the sky answers his raised hand
  called(hand, feet) {
    const top = { x: hand.x + R(-1, 1), y: 12, z: hand.z + R(-1, 1) };
    this.bolt(top, hand, { w: 0.12, life: 0.4, br: 4, rough: 0.12, every: 0.07, flash: 30 });
    this.bolt(top, hand, { w: 0.04, life: 0.25, br: 1, rough: 0.2, a: 0.6 });
    for (let i = 0; i < 4; i++) { const a = R(0, TAU), l = R(0.9, 1.8); this.bolt(hand, { x: feet.x + Math.cos(a) * l, y: 0.03, z: feet.z + Math.sin(a) * l }, { w: 0.03, life: 0.22, br: 1, rough: 0.2 }); }   // down through him into the ground
    this.glow(feet.x, feet.z, 3, 0.6, 1.1);
    for (let i = 0; i < 26; i++) this.fx.add.spawn(hand.x, hand.y, hand.z, R(-3, 3), R(-1, 4), R(-3, 3), R(0.25, 0.55), R(0.06, 0.12), 0.02, [0.92, 0.95, 1, 1], [0.5, 0.6, 1, 0], 8);
  }
  // while Stormcaller lasts: arcs flicking round him (p: his feet; called every frame)
  aura(p, dt) {
    if (Math.random() > dt * 7) return;
    const a = R(0, TAU), b = a + R(0.6, 1.6), r = R(0.4, 0.6), y = R(0.5, 1.8);
    this.bolt(pt(PA, p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r), pt(PB, p.x + Math.cos(b) * r, y + R(-0.5, 0.5), p.z + Math.sin(b) * r), O_CRAWL);
  }
  // Conductive Mark, every frame it's on: the rune turning over the enemy, arcs crawling over it
  markTick(p, body, dt) {
    const h = (body?.[2] ?? 1.8), r = (body?.[1] ?? 0.5);
    if (this.markN < 32) { const i = this.markN++, sc = 0.85 + 0.08 * Math.sin(this.t * 6 + i), m = this._mm;
      m.makeRotationY(this.t * 1.4 + i); m.scale(this._mv.set(sc, 1, sc)); m.setPosition(p.x, h + 0.35, p.z); this.runeMesh.setMatrixAt(i, m); }
    if (Math.random() < dt * 3) { const a = R(0, TAU), b = a + R(0.8, 2.2), y = R(0.3, h * 0.9); this.bolt(pt(PA, p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r), pt(PB, p.x + Math.cos(b) * r, y + R(-0.4, 0.4), p.z + Math.sin(b) * r), O_CRAWL); }
  }
  // the moment the mark takes: arcs pouring down round it from where the rune sits, a ring on the ground
  markBurst(p, body) {
    const h = (body?.[2] ?? 1.8) + 0.35, r = (body?.[1] ?? 0.5) + 0.2;
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R(-0.3, 0.3); this.bolt({ x: p.x, y: h, z: p.z }, { x: p.x + Math.cos(a) * r, y: R(0.2, h * 0.6), z: p.z + Math.sin(a) * r }, { w: 0.025, life: R(0.12, 0.2), br: 1, rough: 0.2, flash: i ? 0 : 16 }); }
    this.glow(p.x, p.z, 1.8, 0.35, 0.8);
  }
  // the end of a Ball Lightning: it bursts
  pop(c) {
    for (let i = 0; i < 7; i++) { const a = R(0, TAU), e = R(-0.7, 0.5), l = R(0.8, 1.6); this.bolt(c, { x: c.x + Math.cos(a) * l, y: Math.max(0.03, c.y + e * l), z: c.z + Math.sin(a) * l }, { w: 0.03, life: R(0.1, 0.18), br: 1, rough: 0.22, flash: i ? 0 : 22 }); }
    for (let i = 0; i < 18; i++) this.fx.add.spawn(c.x, c.y, c.z, R(-3, 3), R(-1, 3), R(-3, 3), R(0.15, 0.35), R(0.06, 0.12), 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 6);
    this.glow(c.x, c.z, 2, 0.3, 0.7);
  }
  // light thrown on the ground: x, z, size (m), life (s), brightness
  glow(x, z, size, life, k = 1) {
    if (this.glows.length >= 24) this.glows.shift();
    this.glows.push({ x, z, size, life, k, t: 0 });
  }

  // ---- Storm Rod: planted where it lands; r: its reach (the ring)
  rod(x, z, r) {
    const g = new THREE.Group(), D = this.ROD; g.rotation.set(R(-0.08, 0.08), R(0, TAU), R(-0.08, 0.08));
    const part = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = geo === D.shaft; g.add(m); return m; };
    part(D.shaft, D.iron, -0.12);
    for (const y of [0.98, 1.08, 1.18]) part(D.coil, D.copper, y);
    const head = part(D.head, D.crystal, 1.5);
    for (let k = 0; k < 3; k++) { const v = new THREE.Mesh(D.vane, D.vaneMat); v.position.set(Math.cos(k * TAU / 3) * 0.05, 1.27, Math.sin(k * TAU / 3) * 0.05); v.rotation.y = -k * TAU / 3; g.add(v); }
    const ring = new THREE.Mesh(D.ring, D.ringMat); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(r); ring.position.y = 0.045; ring.renderOrder = 3;
    const holder = new THREE.Group(); holder.position.set(x, 0, z); holder.add(g, ring);   // the ring stays flat while the rod leans
    let next = 0; const TIP = { x, y: 1.38, z };
    holder.userData.tick = t => {
      if (!holder.visible) return;   // still in the air (throwRod)
      head.scale.setScalar(1 + 0.18 * Math.sin(t * 17) + (Math.random() < 0.1 ? 0.25 : 0)); head.rotation.y = t * 2;
      if (t > next) { next = t + R(0.08, 0.22); const tip = TIP;
        if (Math.random() < 0.55) { const a = R(0, TAU), l = R(0.3, 0.7); this.bolt(tip, pt(PB, x + Math.cos(a) * l, R(0.9, 1.9), z + Math.sin(a) * l), O_SPARK); }   // sparking off the crystal
        else { const a = R(0, TAU), l = R(0.5, 1.3); this.bolt(pt(PA, x, R(0.2, 1.1), z), pt(PB, x + Math.cos(a) * l, 0.03, z + Math.sin(a) * l), O_DOWN); }   // down into the ground
        if (Math.random() < 0.4) this.fx.add.spawn(x, 1.5, z, R(-1, 1), R(0, 1.5), R(-1, 1), R(0.15, 0.3), 0.08, 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 4); }
    };
    this._noAO(ring, true); holder.userData.dispose = () => this._noAO(ring, false);   // shared shapes and materials: nothing to free
    return holder;
  }
  // the rod hurled from the hand to where it stands: a crackling rod on a high arc, landing with a strike; dur s
  throwRod(from, to, dur, onLand) {
    const D = this.ROD, g = new THREE.Group(), shaft = new THREE.Mesh(D.shaft, D.iron), head = new THREE.Mesh(D.head, D.crystal);
    shaft.rotation.x = Math.PI / 2; shaft.position.z = -0.75; head.rotation.x = Math.PI / 2; head.position.z = -1.45; g.add(shaft, head); this.scene.add(g);
    const p = new THREE.Vector3(), prev = new THREE.Vector3().copy(from), h = Math.max(1.2, from.distanceTo(to) * 0.18);
    this._run(dur, k => {
      p.lerpVectors(from, to, k); p.y += h * 4 * k * (1 - k); g.position.copy(p); if (p.distanceToSquared(prev) > 1e-6) { g.lookAt(prev); }   // the head leads (the shaft trails back towards where it was)
      prev.copy(p); this.arrowTick({ x: p.x, y: p.y, z: p.z }, true);
    }, () => {
      this.scene.remove(g);
      const at = { x: to.x, y: 0.03, z: to.z };
      this.bolt({ x: to.x + R(-1, 1), y: 11, z: to.z + R(-1, 1) }, { x: to.x, y: 1.45, z: to.z }, { w: 0.08, life: 0.25, br: 3, rough: 0.13, down: 0.5, flash: 30 });   // the sky finds it
      for (let i = 0; i < 5; i++) { const a = R(0, TAU), l = R(0.8, 2); this.bolt({ x: to.x, y: 0.4, z: to.z }, { x: to.x + Math.cos(a) * l, y: 0.03, z: to.z + Math.sin(a) * l }, { w: 0.025, life: 0.18, br: 1, rough: 0.22 }); }
      this.glow(to.x, to.z, 3, 0.5, 1); this.fx.fire.scorch(at, 0.9, 7, 0.2);
      if (this.fx.zones) for (const Z of this.fx.zones.values()) if (Z.k === 'rod' && Math.hypot(Z.x - to.x, Z.z - to.z) < 1) Z.showAt = Math.min(Z.showAt, Math.max(Z.t, 0.001));   // the rod it became stands there now
      for (let i = 0; i < 16; i++) this.fx.add.spawn(to.x, 0.3, to.z, R(-3, 3), R(1, 4), R(-3, 3), R(0.2, 0.45), R(0.06, 0.12), 0.02, [0.9, 0.94, 1, 1], [0.5, 0.6, 1, 0], 9);
      onLand?.();
    });
  }

  // ---- Ball Lightning: a swirling ball of plasma (a quad turned to the camera), tendrils, arcs to the ground
  orb() {
    const g = new THREE.Group(), D = this.ROD, ball = new THREE.Mesh(D.plane, D.orbMat); ball.scale.setScalar(1.7); ball.renderOrder = 6; g.add(ball);
    let next = 0, nextG = 0.2; const c = new THREE.Vector3();
    g.userData.tick = t => {
      if (this.fx.camera) ball.quaternion.copy(this.fx.camera.quaternion);
      if (!g.visible) return;
      g.getWorldPosition(c); const s = g.scale.x;
      if (t > next) { next = t + R(0.03, 0.07); const a = R(0, TAU), e = R(-0.8, 0.8), l = R(0.45, 1.0) * s; O_TEND.w = 0.022 * s; this.bolt(c, pt(PB, c.x + Math.cos(a) * l, c.y + e * l, c.z + Math.sin(a) * l), O_TEND); }   // tendrils
      if (t > nextG && s > 0.8) { nextG = t + R(0.18, 0.4); const a = R(0, TAU), l = R(0.3, 1.6); this.bolt(c, pt(PB, c.x + Math.cos(a) * l, 0.03, c.z + Math.sin(a) * l), O_GROUND); this.glow(PB.x, PB.z, 1.2, 0.2, 0.5); }   // into the ground
      if (Math.random() < 0.5) this.fx.add.spawn(c.x + R(-0.2, 0.2), c.y + R(-0.2, 0.2), c.z + R(-0.2, 0.2), R(-1.2, 1.2), R(-0.8, 1.2), R(-1.2, 1.2), R(0.12, 0.25), 0.1, 0.02, [0.85, 0.9, 1, 1], [0.5, 0.6, 1, 0]);
    };
    this._noAO(ball, true); g.userData.dispose = () => this._noAO(ball, false);
    return g;
  }

  // a see-through card kept out of the ambient-occlusion pass while it's in the scene (it would shade a square: post.js)
  _noAO(o, on) { const L = (this.scene.userData.noAO ||= []), i = L.indexOf(o); if (on && i < 0) L.push(o); else if (!on && i >= 0) L.splice(i, 1); }
  // a short-lived job run each frame for dur seconds (k: 0..1), then end()
  _run(dur, step, end) { this.live.push({ t: 0, dur, step, end }); }

  update(dt) {
    this.t += dt; this.uT.value = this.t;
    for (let i = this.live.length - 1; i >= 0; i--) { const L = this.live[i]; L.t += dt; if (L.t >= L.dur) { this.live.splice(i, 1); L.end?.(); } else L.step(L.t / L.dur); }
    // the bolts: a new shape every so often, brightness flickering and fading; written into the buffer
    let s = 0;
    for (const B of this.bolts) {
      if (!B.on) continue; B.t += dt; if (B.t >= B.life) { B.on = false; continue; }
      if (B.t >= B.next) { this._shape(B); B.next = B.t + B.every; B.fl = R(0.7, 1); }
      const k = B.t / B.life, a = B.a * B.fl * (k < 0.15 ? 1.25 : (1 - k) ** 0.7) * (Math.random() < 0.12 ? 0.55 : 1);
      s = this._line(s, B.main, B.n, B.w, a, false);
      for (let j = 0; j < B.brN; j++) s = this._line(s, B.br[j], BR_PTS, B.w * 0.6, a * 0.75, true);
    }
    const g = this.boltMesh.geometry; g.setDrawRange(0, s * 6);
    if (s) for (const at of [this.aPos, this.aOther, this.aInfo]) { at.clearUpdateRanges(); at.addUpdateRange(0, s * 4 * at.itemSize); at.needsUpdate = true; }
    // light on the ground
    let n = 0; const m = this._gm, col = this._gc;
    for (let i = this.glows.length - 1; i >= 0; i--) { const G = this.glows[i]; G.t += dt; if (G.t >= G.life) { this.glows.splice(i, 1); continue; }
      const k = G.t / G.life, sz = G.size * (0.8 + 0.4 * k); m.makeScale(sz, 1, sz); m.setPosition(G.x, 0.05, G.z); this.glowMesh.setMatrixAt(n, m);
      this.glowMesh.setColorAt(n, col.copy(GLOW).multiplyScalar(G.k * 0.75 * (1 - k) ** 2)); n++; }
    this.glowMesh.count = n; if (n) { this.glowMesh.instanceMatrix.needsUpdate = true; this.glowMesh.instanceColor.needsUpdate = true; }
    // the marks gathered since last frame
    this.runeMesh.count = this.markN; if (this.markN) this.runeMesh.instanceMatrix.needsUpdate = true; this.markN = 0;
  }
}
