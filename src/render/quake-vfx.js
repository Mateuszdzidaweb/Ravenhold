// Earthbreaker's particles and molten cracks (the warrior's third way, Dark fantasy), with three.quarks (MIT, npm three.quarks
// 0.16.0: the newest that works with three 0.170). Started on Titan's Fall as a prototype (6 Dec 2026, the user: the skills' effects
// didn't look good, try third-party tools on one skill), then given to all six the same day (the user: do the same for the other five).
//   impact(pos, r, preset)  a blow on the ground: smoke rolling out (a 4 × 4 flipbook painted here), sparks, embers rising, a shockwave
//                           ring and molten cracks that flow and cool. Presets: titan, tremor, erupt, echo, rift
//   line(from, dir, len, w) Fault Line: a molten crack opening along the line, dust and sparks thrown up at its tip as it runs
//   roar(pos)               Bedrock Roar: a ring of dust driven out, gold grit rising, a shockwave
//   wave(pos, r, reach)     Spire Wave: a ring of dust and grit rolling out with the spikes
//   follow(obj)             embers shed by a moving thing (the falling maul)
// Performance: every system is built once (a few of each kind, pooled and restarted per use) in one BatchedRenderer; the textures
// are painted at load (canvas, no filters); a crack decal's material is per use (its uniforms), the program kept alive by a keeper.
// No lights. Per-use settings (counts, speeds, sizes) are swapped on the pooled systems, not rebuilt.
import * as THREE from 'three';
import { BatchedRenderer, ParticleSystem, RenderMode, ConstantValue, IntervalValue, ConstantColor, ColorRange, Gradient, PiecewiseBezier, Bezier,
  SizeOverLife, ColorOverLife, FrameOverLife, RotationOverLife, ApplyForce, LimitSpeedOverLife, CircleEmitter, HemisphereEmitter, PointEmitter, SphereEmitter,
  Vector3 as QV3, Vector4 as QV4 } from 'three.quarks';

const R = (a, b) => a + Math.random() * (b - a);

// ---- textures, painted once
// smoke: 16 frames of a puff that swells and thins (clusters of soft circles, each frame drawn from the same cluster)
function smokeSheet() {
  const N = 512, T = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  const blobs = []; for (let i = 0; i < 18; i++) { const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 0.28; blobs.push([Math.cos(a) * d, Math.sin(a) * d, R(0.14, 0.3), R(0.5, 1), R(-0.4, 0.4), R(-0.4, 0.4)]); }
  for (let f = 0; f < 16; f++) { const ox = (f % 4) * T + T / 2, oy = Math.floor(f / 4) * T + T / 2, k = f / 15, spread = 0.7 + 0.6 * k, fade = 1 - 0.55 * k;
    for (const [x, y, r, a, dx, dy] of blobs) { const cx = ox + (x * spread + dx * 0.12 * k) * T, cy = oy + (y * spread + dy * 0.12 * k) * T, rr = r * T * (0.8 + 0.5 * k);
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr); const al = 0.42 * a * fade;
      gr.addColorStop(0, `rgba(255,255,255,${al})`); gr.addColorStop(0.55, `rgba(235,235,235,${al * 0.55})`); gr.addColorStop(1, 'rgba(220,220,220,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glowDot() {   // a soft round glow (sparks, embers)
  const N = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(c);
}
function ringTex() {   // a shockwave ring, soft on both sides
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 60, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.9, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
  return new THREE.CanvasTexture(c);
}
// the crater's cracks: white lines on transparent (red: the line, green: its glow halo), radiating and branching
function crackStar() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.translate(N / 2, N / 2); g.lineCap = 'round'; g.lineJoin = 'round';
  const paths = []; const todo = []; for (let i = 0; i < 9; i++) todo.push([R(-6, 6), R(-6, 6), i / 9 * Math.PI * 2 + R(-0.25, 0.25), N * R(0.28, 0.45), 6, 2]);
  while (todo.length) { let [x, y, a, len, w, depth] = todo.pop(); const pts = [[x, y]];
    for (let i = 1; i <= 7; i++) { a += R(-0.4, 0.4); x += Math.cos(a) * len / 7; y += Math.sin(a) * len / 7; pts.push([x, y]); if (depth > 0 && i === 3 && Math.random() < 0.8) todo.push([x, y, a + (Math.random() < 0.5 ? 0.7 : -0.7), len * 0.5, w * 0.6, depth - 1]); }
    paths.push([pts, w]); }
  const stroke = (col, wk) => { g.strokeStyle = col; for (const [pts, w] of paths) for (let i = 1; i < pts.length; i++) { g.lineWidth = Math.max(1, w * wk * (1 - i / 9)); g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); } };
  stroke('rgba(0,255,0,0.3)', 3.2); stroke('rgba(0,255,0,0.55)', 1.8); stroke('rgba(255,255,0,1)', 0.75);   // green halo, red+green line
  const rad = g.createRadialGradient(0, 0, 0, 0, 0, N * 0.1); rad.addColorStop(0, 'rgba(0,0,255,1)'); rad.addColorStop(1, 'rgba(0,0,255,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad; g.fillRect(-N / 2, -N / 2, N, N);   // blue: the crater's hot heart
  return new THREE.CanvasTexture(c);
}

// Fault Line's crack along its length (64 × 512): the same channels as crackStar (red the line, green its halo), no heart
function crackRun() {
  const W = 64, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round';
  const pts = []; let x = W / 2; for (let y = 0; y <= H; y += 14) { x = Math.max(W * 0.3, Math.min(W * 0.7, x + R(-6, 6))); pts.push([x, y]); }
  const branches = []; for (let i = 2; i < pts.length - 2; i += 3) { let [bx, by] = pts[i], a = (Math.random() < 0.5 ? -1 : 1) * R(0.5, 1.1); const b = [[bx, by]]; for (let j = 0; j < 3; j++) { a += R(-0.3, 0.3); bx += Math.sin(a) * 6; by += Math.cos(a) * 6; b.push([Math.max(1, Math.min(W - 1, bx)), by]); } branches.push(b); }
  const stroke = (col, w, bw) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); pts.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); g.lineWidth = bw; for (const b of branches) { g.beginPath(); b.forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py)); g.stroke(); } };
  stroke('rgba(0,255,0,0.3)', 16, 5); stroke('rgba(0,255,0,0.55)', 8, 3); stroke('rgba(255,255,0,1)', 3, 1.3);
  return new THREE.CanvasTexture(c);
}

// molten cracks: dark scorched lines with lava inside that flows and cools over uAge 0 → 1. uOpen reveals them: radially for a
// crater (uLine 0), along the length for Fault Line (uLine 1), with a white-hot front where they're opening
const LAVA_VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const LAVA_FRAG = `uniform sampler2D uMap; uniform float uAge, uTime, uOpen, uLine, uHot; varying vec2 vUv;
  float n2(vec2 p) { return sin(p.x * 1.7 + sin(p.y * 2.3 + uTime * 1.3)) * sin(p.y * 1.9 + sin(p.x * 1.4 - uTime * 1.1)); }
  void main() { vec4 t = texture2D(uMap, vUv); float line = t.r, halo = t.g, heart = t.b;
    float along = uLine > 0.5 ? 1.0 - vUv.y : length(vUv - 0.5) * 2.0;
    if (along > uOpen) discard;
    float front = uOpen < 0.999 ? smoothstep(uOpen - 0.08, uOpen, along) : 0.0;
    vec2 q = (uLine > 0.5 ? vec2(vUv.x * 2.0, vUv.y * 30.0) : (vUv - 0.5) * 18.0); float flow = 0.6 + 0.4 * n2(q + vec2(uTime * 0.8, -uTime * 0.6));
    float heat = clamp(1.0 - uAge * 1.35, 0.0, 1.0) * uHot;
    vec3 hot = mix(vec3(0.9, 0.16, 0.02), vec3(1.0, 0.55, 0.12), flow * heat);
    vec3 lava = hot * (1.25 * heat * flow + 0.2 * heat) + vec3(1.0, 0.75, 0.4) * front * 1.4;
    vec3 scar = vec3(0.05, 0.03, 0.02);
    float a = max(line, halo * 0.4) * (1.0 - smoothstep(0.75, 1.0, uAge));
    vec3 col = mix(scar, lava, line * (0.35 + 0.65 * max(heat, front))) + vec3(0.8, 0.22, 0.03) * halo * heat * 0.35 + vec3(1.0, 0.4, 0.08) * heart * heat * heat * 0.9;
    gl_FragColor = vec4(col, max(a, heart * heat * heat * 0.35)); }`;

const UP = new QV3(0, 1, 0), DOWN = new QV3(0, -1, 0);
const fade = (a0 = 1) => new Gradient([[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]], [[a0, 0], [a0, 0.15], [0, 1]]);
const curve = (a, b, c, d) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
const burst = n => [{ time: 0, count: new ConstantValue(n), cycle: 1, interval: 0.01, probability: 1 }];
const SPARK_COL = new Gradient([[new QV3(1, 0.95, 0.8), 0], [new QV3(1, 0.55, 0.15), 0.5], [new QV3(0.8, 0.2, 0.05), 1]], [[1, 0], [1, 0.6], [0, 1]]);
const GRIT_COL = new Gradient([[new QV3(1, 1, 1), 0], [new QV3(1, 1, 1), 1]], [[1, 0], [1, 0.7], [0, 1]]);
const iv = (a, b) => new IntervalValue(a, b), cv = v => new ConstantValue(v), c4 = (r, g, b, a) => new ConstantColor(new QV4(r, g, b, a));
const DUST = [new QV4(0.24, 0.2, 0.17, 0.7), new QV4(0.34, 0.29, 0.24, 0.55)], SOOT = [new QV4(0.12, 0.1, 0.09, 0.75), new QV4(0.2, 0.17, 0.15, 0.6)];

// a blow's look by kind (r: the blow's radius in metres; counts at r 5)
//   smoke [count, speed, size, colours], sparks [count, speed], embers [per second, seconds], ring [size × r], lava [seconds, size × r] or null
const PRESET = {
  titan:  { smoke: [24, [5, 11], [1.8, 3.0], DUST], sparks: [80, [7, 17]], embers: [55, 1.6], ring: 0.45, lava: [3.2, 2.0] },
  tremor: { smoke: [14, [3, 7], [1.3, 2.2], DUST], sparks: [30, [5, 11]], embers: [20, 0.8], ring: 0.4, lava: [1.6, 1.8] },
  erupt:  { smoke: [16, [3, 8], [1.4, 2.4], DUST], sparks: [45, [8, 15]], embers: [25, 0.8], ring: 0.4, lava: [1.4, 1.6] },
  echo:   { smoke: [7, [2, 4], [1.0, 1.6], DUST], sparks: [14, [4, 9]], embers: [0, 0], ring: 0.35, lava: null },
  rift:   { smoke: [14, [2, 6], [1.4, 2.4], SOOT], sparks: [70, [6, 14]], embers: [60, 4.5], ring: 0.45, lava: [5, 2.1] },
};

export class QuakeVFX {
  constructor(scene) {
    this.scene = scene; this.batch = new BatchedRenderer(); this.batch.renderOrder = 6; scene.add(this.batch); (scene.userData.noAO ||= []).push(this.batch);
    this.tex = { smoke: smokeSheet(), dot: glowDot(), ring: ringTex(), crack: crackStar(), run: crackRun() };
    const M = (map, add) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
    this.mats = { smoke: M(this.tex.smoke, false), spark: M(this.tex.dot, true), ring: M(this.tex.ring, true), grit: M(this.tex.dot, false) };
    this.pools = { impact: [0, 1, 2, 3, 4].map(() => this.makeImpact()), line: [0, 1, 2].map(() => this.makeLine()), roar: [this.makeRoar()], wave: [0, 1].map(() => this.makeWave()), trail: [0, 1].map(() => this.makeTrail()) };
    this.turn = {}; this.moving = []; this.lava = []; this.time = 0;
    this.lavaGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.runGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
    this.keep = new THREE.Mesh(this.lavaGeo, this.lavaMat(this.tex.crack)); this.keep.position.y = -500; this.keep.scale.setScalar(0.001); scene.add(this.keep);   // keeper: the lava shader compiles at load
  }
  sys(o) { const ps = new ParticleSystem({ looping: false, worldSpace: true, autoDestroy: false, emissionOverTime: cv(0), ...o }); this.batch.addSystem(ps); this.scene.add(ps.emitter); ps.pause(); return ps; }
  take(kind) { const P = this.pools[kind], i = (this.turn[kind] = ((this.turn[kind] ?? -1) + 1) % P.length); return P[i]; }
  static flat(e) { e.rotation.x = -Math.PI / 2; return e; }   // (quarks emits along its emitter's +z: turned so a circle lies on the ground and a hemisphere opens upward)
  smoke(o = {}) { return this.sys({ duration: 0.2, shape: new CircleEmitter({ radius: 1.2, thickness: 1 }), startLife: iv(1.6, 2.6), startSpeed: iv(5, 11), startSize: iv(1.8, 3), startRotation: iv(0, 6.28),
    startColor: new ColorRange(...DUST), emissionBursts: burst(24), material: this.mats.smoke, renderMode: RenderMode.BillBoard, uTileCount: 4, vTileCount: 4, startTileIndex: cv(0),
    behaviors: [new LimitSpeedOverLife(curve(1, 0.35, 0.1, 0), 0.92), new SizeOverLife(curve(0.6, 1.2, 1.7, 2.1)), new ColorOverLife(fade(1)), new FrameOverLife(curve(0, 5, 10, 15)), new RotationOverLife(iv(-0.6, 0.6)), new ApplyForce(UP, cv(0.9))], ...o }); }
  sparks(o = {}) { return this.sys({ duration: 0.1, shape: new HemisphereEmitter({ radius: 1.0 }), startLife: iv(0.45, 1.1), startSpeed: iv(7, 17), startSize: iv(0.08, 0.16), startColor: c4(1.2, 0.7, 0.3, 1),
    emissionBursts: burst(80), material: this.mats.spark, renderMode: RenderMode.StretchedBillBoard, rendererEmitterSettings: { speedFactor: 0.06, lengthFactor: 0 },
    behaviors: [new ApplyForce(DOWN, cv(18)), new ColorOverLife(SPARK_COL)], ...o }); }
  makeImpact() {
    const smoke = this.smoke(); QuakeVFX.flat(smoke.emitter);
    const sparks = this.sparks(); QuakeVFX.flat(sparks.emitter);
    const embers = this.sys({ duration: 1.6, shape: new CircleEmitter({ radius: 4, thickness: 0.9 }), startLife: iv(0.9, 1.8), startSpeed: iv(0.1, 0.6), startSize: iv(0.07, 0.14), startColor: c4(1.1, 0.4, 0.1, 1),
      material: this.mats.spark, renderMode: RenderMode.BillBoard, behaviors: [new ApplyForce(UP, cv(1.8)), new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 0.9, 0.6, 0.2))] }); QuakeVFX.flat(embers.emitter);
    const ring = this.sys({ duration: 0.05, shape: new PointEmitter(), startLife: cv(0.55), startSpeed: cv(0), startSize: cv(2), startColor: c4(0.9, 0.5, 0.18, 0.6), emissionBursts: burst(1),
      material: this.mats.ring, renderMode: RenderMode.HorizontalBillBoard, behaviors: [new SizeOverLife(curve(1, 3.5, 5.5, 6.5)), new ColorOverLife(fade(1))] });
    return { smoke, sparks, embers, ring };
  }
  makeLine() {   // carried along the crack by update(): dust and sparks thrown up at its running tip
    const dust = this.smoke({ duration: 1, looping: true, shape: new SphereEmitter({ radius: 0.4 }), startLife: iv(0.9, 1.5), startSpeed: iv(0.5, 2), startSize: iv(0.9, 1.5), emissionBursts: [], emissionOverTime: cv(0) });
    const sparks = this.sparks({ duration: 1, looping: true, shape: new HemisphereEmitter({ radius: 0.4 }), startLife: iv(0.3, 0.7), startSpeed: iv(4, 9), startSize: iv(0.06, 0.12), emissionBursts: [], emissionOverTime: cv(0) }); QuakeVFX.flat(sparks.emitter);
    const grit = this.sys({ duration: 1, looping: true, shape: new HemisphereEmitter({ radius: 0.5 }), startLife: iv(0.5, 0.9), startSpeed: iv(3, 6), startSize: iv(0.06, 0.12), startColor: c4(0.3, 0.26, 0.22, 1),
      material: this.mats.grit, renderMode: RenderMode.BillBoard, behaviors: [new ApplyForce(DOWN, cv(16)), new ColorOverLife(GRIT_COL)] }); QuakeVFX.flat(grit.emitter);
    return { dust, sparks, grit };
  }
  makeRoar() {
    const dust = this.smoke({ duration: 0.2, shape: new CircleEmitter({ radius: 0.6, thickness: 1 }), startLife: iv(1.1, 1.7), startSpeed: iv(6, 10), startSize: iv(1, 1.7), emissionBursts: burst(22) }); QuakeVFX.flat(dust.emitter);
    const motes = this.sys({ duration: 1.2, shape: new CircleEmitter({ radius: 2.4, thickness: 1 }), startLife: iv(1, 1.8), startSpeed: iv(0.1, 0.5), startSize: iv(0.06, 0.12), startColor: c4(1.1, 0.8, 0.35, 1),
      emissionOverTime: cv(45), material: this.mats.spark, renderMode: RenderMode.BillBoard, behaviors: [new ApplyForce(UP, cv(2.2)), new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 1, 0.7, 0.2))] }); QuakeVFX.flat(motes.emitter);
    const ring = this.sys({ duration: 0.05, shape: new PointEmitter(), startLife: cv(0.6), startSpeed: cv(0), startSize: cv(1.6), startColor: c4(1.0, 0.75, 0.35, 0.7), emissionBursts: burst(1),
      material: this.mats.ring, renderMode: RenderMode.HorizontalBillBoard, behaviors: [new SizeOverLife(curve(1, 3, 4.5, 5)), new ColorOverLife(fade(1))] });
    return { dust, motes, ring };
  }
  makeWave() {   // a ring of dust and grit, its emitter widened by update() as the spikes run out
    const dust = this.smoke({ duration: 1, looping: true, shape: new CircleEmitter({ radius: 1, thickness: 0.05 }), startLife: iv(1.0, 1.6), startSpeed: iv(1.5, 3.5), startSize: iv(1.2, 2.0), emissionBursts: [] }); QuakeVFX.flat(dust.emitter);
    const grit = this.sys({ duration: 1, looping: true, shape: new CircleEmitter({ radius: 1, thickness: 0.05 }), startLife: iv(0.4, 0.8), startSpeed: iv(1, 3), startSize: iv(0.06, 0.12), startColor: c4(0.32, 0.27, 0.22, 1),
      material: this.mats.grit, renderMode: RenderMode.BillBoard, behaviors: [new ApplyForce(UP, cv(9)), new ApplyForce(DOWN, cv(22)), new ColorOverLife(GRIT_COL)] }); QuakeVFX.flat(grit.emitter);
    return { dust, grit };
  }
  makeTrail() {   // embers shed by the falling maul (per metre it travels)
    return this.sys({ duration: 5, looping: true, shape: new HemisphereEmitter({ radius: 0.9 }), startLife: iv(0.3, 0.7), startSpeed: iv(0.2, 1.2), startSize: iv(0.12, 0.3),
      startColor: new ColorRange(new QV4(1.1, 0.6, 0.2, 1), new QV4(0.9, 0.3, 0.06, 1)), emissionOverDistance: cv(9), material: this.mats.spark, renderMode: RenderMode.BillBoard,
      behaviors: [new ColorOverLife(fade(1)), new SizeOverLife(curve(1, 0.8, 0.5, 0.1))] });
  }
  lavaMat(map, line = 0, hot = 1) { return new THREE.ShaderMaterial({ vertexShader: LAVA_VERT, fragmentShader: LAVA_FRAG, transparent: true, depthWrite: false,
    uniforms: { uMap: { value: map }, uAge: { value: 0 }, uTime: { value: 0 }, uOpen: { value: 0 }, uLine: { value: line }, uHot: { value: hot } } }); }
  place(ps, x, y, z) { ps.emitter.position.set(x, y, z); ps.emitter.updateMatrixWorld(true); }
  go(...list) { for (const ps of list) { ps.restart(); ps.play(); } }
  addLava(m, dur, open) { m.renderOrder = 3; this.scene.add(m); (this.scene.userData.noAO ||= []).push(m); this.lava.push({ m, t: 0, dur, open }); }

  // a trail of embers following `obj` (the maul) until the returned stop() is called
  follow(obj) { const t = this.take('trail'); t.emitter.removeFromParent(); obj.add(t.emitter); t.emitter.position.set(0, 0, 0); t.restart(); t.play();
    let done = false; return () => { if (done) return; done = true; t.endEmit(); obj.remove(t.emitter); this.scene.add(t.emitter); }; }   // (endEmit: the embers already shed burn out)

  // a blow on the ground at `pos`, `r` m across, in the look of PRESET[kind]
  impact(pos, r, kind = 'titan') {
    const P = PRESET[kind], S = this.take('impact'), k = r / 5;
    this.place(S.smoke, pos.x, 0.4, pos.z); this.place(S.sparks, pos.x, 0.25, pos.z); this.place(S.embers, pos.x, 0.25, pos.z); this.place(S.ring, pos.x, 0.08, pos.z);
    const [sn, ssp, ssz, scol] = P.smoke; S.smoke.emissionBursts = burst(Math.round(sn * Math.max(0.6, k))); S.smoke.startSpeed = iv(ssp[0] * k, ssp[1] * k); S.smoke.startSize = iv(ssz[0], ssz[1]); S.smoke.startColor = new ColorRange(...scol); S.smoke.emitterShape.radius = Math.max(0.6, r * 0.24);
    S.sparks.emissionBursts = burst(P.sparks[0]); S.sparks.startSpeed = iv(...P.sparks[1]);
    S.embers.emitterShape.radius = r * 0.8; S.embers.emissionOverTime = cv(P.embers[0]); S.embers.duration = Math.max(0.05, P.embers[1]);
    S.ring.startSize = cv(r * P.ring);
    this.go(S.smoke, S.sparks, S.ring); if (P.embers[0]) this.go(S.embers);
    if (P.lava) { const m = new THREE.Mesh(this.lavaGeo, this.lavaMat(this.tex.crack)); m.position.set(pos.x, 0.05 + Math.random() * 0.004, pos.z); m.rotation.y = Math.random() * 6.28; m.scale.setScalar(r * P.lava[1]); this.addLava(m, P.lava[0], 0.12); }
  }
  // Fault Line: from `from` along `dir` (unit, on the ground) for `len` m, `w` m wide, its tip running at `speed` m/s
  line(from, dir, len, w = 1.2, speed = 36) {
    const S = this.take('line'), open = len / speed, m = new THREE.Mesh(this.runGeo, this.lavaMat(this.tex.run, 1));
    m.position.set(from.x, 0.045 + Math.random() * 0.004, from.z); m.rotation.y = Math.atan2(dir.x, dir.z); m.scale.set(w * 2.2, 1, len); this.addLava(m, open + 1.8, open);
    for (const ps of [S.dust, S.sparks, S.grit]) this.place(ps, from.x, 0.2, from.z);
    S.dust.emissionOverTime = cv(len * 1.6 / open); S.sparks.emissionOverTime = cv(len * 3.5 / open); S.grit.emissionOverTime = cv(len * 3 / open);
    this.go(S.dust, S.sparks, S.grit); this.moving.push({ S, from, dir, len, open, t: 0, kind: 'line' });
  }
  // Bedrock Roar at `pos`
  roar(pos) { const S = this.take('roar'); this.place(S.dust, pos.x, 0.3, pos.z); this.place(S.motes, pos.x, 0.2, pos.z); this.place(S.ring, pos.x, 0.08, pos.z); this.go(S.dust, S.motes, S.ring); }
  // Spire Wave: dust and grit rolling out from `pos` to `r` m in `reach` s
  wave(pos, r, reach = 0.5) {
    const S = this.take('wave'); for (const ps of [S.dust, S.grit]) { this.place(ps, pos.x, 0.25, pos.z); ps.emitterShape.radius = 0.5; }
    S.dust.emissionOverTime = cv(r * 5 / reach); S.grit.emissionOverTime = cv(r * 10 / reach); this.go(S.dust, S.grit); this.moving.push({ S, r, reach, t: 0, kind: 'wave' });
  }

  update(dt) {
    this.time += dt;
    for (let i = this.moving.length - 1; i >= 0; i--) { const M = this.moving[i]; M.t += dt;
      if (M.kind === 'line') { const e = Math.min(1, M.t / M.open), x = M.from.x + M.dir.x * M.len * e, z = M.from.z + M.dir.z * M.len * e; for (const ps of [M.S.dust, M.S.sparks, M.S.grit]) this.place(ps, x, 0.2, z); if (e >= 1) { M.S.dust.endEmit(); M.S.sparks.endEmit(); M.S.grit.endEmit(); this.moving.splice(i, 1); } }
      else { const e = Math.min(1, M.t / M.reach); for (const ps of [M.S.dust, M.S.grit]) ps.emitterShape.radius = Math.max(0.5, M.r * e); if (e >= 1) { M.S.dust.endEmit(); M.S.grit.endEmit(); this.moving.splice(i, 1); } } }
    this.batch.update(dt);
    for (let i = this.lava.length - 1; i >= 0; i--) { const L = this.lava[i]; L.t += dt; const u = L.m.material.uniforms; u.uAge.value = L.t / L.dur; u.uTime.value = this.time; const g = Math.min(1, L.t / L.open); u.uOpen.value = L.m.material.uniforms.uLine.value ? g : 0.3 + 0.7 * (1 - (1 - g) ** 2) + (g >= 1 ? 1 : 0);
      if (L.t >= L.dur) { this.scene.remove(L.m); L.m.material.dispose(); const A = this.scene.userData.noAO, k = A.indexOf(L.m); if (k >= 0) A.splice(k, 1); this.lava.splice(i, 1); } }
  }
}
