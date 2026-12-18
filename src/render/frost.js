// Frost skill effects for the archer's Frost path (Dark fantasy): solid ice instead of just white dust.
//   decal   rime spreading on the ground, fading out
//   shards  ice splinters thrown in a cone or a ring, tumbling, landing and melting (Ice Shot, Frost Nova)
//   spikes  clusters of ice crystals bursting up from the ground (Frost Nova, a sprung Frost Trap)
//   wave    a frost shockwave rolling out over the ground
//   charge  frost mist drawn into the arrow while the archer draws
//   trap    the set trap: an iron ring with ice crystals and a pulsing frost rune
//   cloud   Blizzard's storm cloud turning overhead
// Everything here is short-lived and owned by this module: Effects.update() ticks it.
import * as THREE from 'three';
import { traceFrostArrow } from './frost-mastery.js';

const R = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

function makeIceFragment(angle, distance) {
  return {
    angle,
    offset: new THREE.Vector3(Math.sin(angle) * distance, 0, Math.cos(angle) * distance),
    duration: R(0.15, 0.26),
    lift: R(1.3, 2.8),
    spin: R(-6, 6),
    size: R(0.14, 0.26),
  };
}

// ---- textures, drawn once
let rimeTex = null, runeTex = null, cloudTex = null;
function rime() {
  if (rimeTex) return rimeTex;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  // frost feathers: branching strokes from many seeds, brighter towards the middle
  g.lineCap = 'round';
  const feather = (x, y, a, len, w, depth) => {
    if (depth > 4 || len < 3) return;
    const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
    g.strokeStyle = `rgba(255,255,255,${0.55 - depth * 0.08})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    for (let k = 1; k <= 3; k++) { const t = k / 4, bx = x + (x2 - x) * t, by = y + (y2 - y) * t;
      feather(bx, by, a + 0.9, len * 0.38, w * 0.6, depth + 1); feather(bx, by, a - 0.9, len * 0.38, w * 0.6, depth + 1); }
  };
  for (let i = 0; i < 26; i++) { const a = Math.random() * TAU, r = Math.random() * N * 0.32; feather(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r, Math.random() * TAU, R(18, 46), R(1, 2.2), 0); }
  for (let i = 0; i < 900; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * N * 0.46; g.fillStyle = `rgba(255,255,255,${R(0.1, 0.5)})`; g.fillRect(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r, R(1, 2.5), R(1, 2.5)); }
  // soft round edge
  g.globalCompositeOperation = 'destination-in';
  const gr = g.createRadialGradient(N / 2, N / 2, N * 0.12, N / 2, N / 2, N * 0.5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.75, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, N, N);
  rimeTex = new THREE.CanvasTexture(c); rimeTex.colorSpace = THREE.SRGBColorSpace; return rimeTex;
}
function rune() {
  if (runeTex) return runeTex;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), m = N / 2;
  g.translate(m, m);
  g.lineJoin = 'round';
  g.strokeStyle = '#d9faff';
  g.shadowColor = '#38bfff';
  g.shadowBlur = 8;
  g.lineWidth = 3;
  g.beginPath();
  for (let ray = 0; ray < 6; ray++) {
    g.moveTo(0, -14); g.lineTo(0, -117);
    for (const sign of [-1, 1]) {
      g.moveTo(0, -14); g.lineTo(sign * 24, -42); g.lineTo(0, -63);
      g.moveTo(0, -66); g.lineTo(sign * 27, -90);
      g.moveTo(0, -89); g.lineTo(sign * 13, -102);
      g.moveTo(sign * 24, -42); g.lineTo(sign * 34, -59);
    }
    g.rotate(TAU / 6);
  }
  g.stroke();
  runeTex = new THREE.CanvasTexture(c); runeTex.colorSpace = THREE.SRGBColorSpace; return runeTex;
}
function cloud() {
  if (cloudTex) return cloudTex;
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  for (let i = 0; i < 260; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * N * 0.4, s = R(14, 46);
    const gr = g.createRadialGradient(N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r, 0, N / 2 + Math.cos(a) * r, N / 2 + Math.sin(a) * r, s);
    const l = Math.round(R(60, 120)); gr.addColorStop(0, `rgba(${l},${l + 8},${l + 16},0.22)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, N, N); }
  cloudTex = new THREE.CanvasTexture(c); cloudTex.colorSpace = THREE.SRGBColorSpace; return cloudTex;
}

// ---- shapes and the ice material
const CRYSTAL = (() => { const g = new THREE.OctahedronGeometry(0.5, 0); g.scale(0.32, 1.7, 0.32); return g; })();   // a long, pointed crystal
const SHARD = (() => { const g = new THREE.OctahedronGeometry(0.5, 0); g.scale(0.25, 0.9, 0.12); return g; })();     // a flat splinter
const iceMat = (opacity = 0.92) => new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.08, metalness: 0.05, emissive: 0x24465a, emissiveIntensity: 0.9, transparent: true, opacity, flatShading: true, depthWrite: true });
const ORB = new THREE.IcosahedronGeometry(1, 0), TRAP_RING = new THREE.TorusGeometry(0.55, 0.06, 6, 20).rotateX(-Math.PI / 2);
// a frozen creature's shell, shared by all of them (20 Nov 2026: was a smooth pale ball, read as a blob, not ice): a jagged
// lump (each corner pushed in or out a little, the same for every face that shares it, so it stays closed), clear in the
// middle, its edges glowing a cold blue (a rim term in the shader)
const ICE_BLOCK = (() => { const g = new THREE.IcosahedronGeometry(0.7, 1), p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; let f = seen.get(k); if (f == null) seen.set(k, f = 0.84 + Math.random() * 0.32); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f, p.getZ(i) * f); }
  g.computeVertexNormals(); return g; })();
const ENCASE_MAT = new THREE.MeshStandardMaterial({ color: 0xb4ccd8, transparent: true, opacity: 0.22, roughness: 0.06, metalness: 0, emissive: 0x1c3a4c, emissiveIntensity: 0.5, flatShading: true, depthWrite: false });
ENCASE_MAT.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2); totalEmissiveRadiance += vec3(0.5, 0.78, 1.0) * rim * 0.9; diffuseColor.a = min(1.0, diffuseColor.a + rim * 0.5); }`); };
ENCASE_MAT.customProgramCacheKey = () => 'iceshell';
const ENCASE_CRYSTAL = iceMat(0.9);
// a glassy dome: brightest at its rim, see-through in the middle
const domeMat = () => new THREE.ShaderMaterial({
  uniforms: { uA: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec3 vN, vV; void main() { vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform float uA; varying vec3 vN, vV; void main() { float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2); gl_FragColor = vec4(vec3(0.5, 0.78, 1.0) * (0.18 + 0.9 * fr), uA * (0.08 + 0.8 * fr)); }',
});

export class Frost {
  constructor(fx) { this.fx = fx; this.scene = fx.scene; this.live = []; }

  // run something for `dur` seconds; fn(k 0→1, dt); cleanup removes the object and frees what it owns
  _run(obj, dur, fn, own = []) { if (obj) this.scene.add(obj); this.live.push({ obj, dur, t: 0, fn, own }); }
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const L = this.live[i]; L.t += dt; L.fn?.(Math.min(1, L.t / L.dur), dt);
      if (L.t >= L.dur) { if (L.obj) this.scene.remove(L.obj); for (const o of L.own) o.dispose?.(); this.live.splice(i, 1); }
    }
  }

  shot(from, to, onImpact, { hailIndex = null, finisher = false, accent = null } = {}) {
    const single = hailIndex === null;
    const distance = from.distanceTo(to);
    const speed = 32;
    const flight = Math.max(0.08, distance / speed);
    const direction = to.clone().sub(from).setY(0).normalize();
    const side = new THREE.Vector3(-direction.z, 0, direction.x);
    const via = from.clone().lerp(to, 0.5);
    if (single) {
      via.y += distance * 0.06;
      this.fx.pierceRing(from, direction, 0x68dfff, 0.48, 0.19);
    } else {
      const bend = Math.min(1, distance / 7);
      via.addScaledVector(side, (hailIndex % 2 ? -1 : 1) * bend * (finisher ? 0.45 : 1.65));
      via.y += bend * (finisher ? 3.6 : 1.1 + (hailIndex % 3) * 0.55);
    }
    this.coldRelease(from, direction, single ? 14 : 4);
    this.fx.arrow(from, to, single, finisher ? 0xbafaff : 0x69dfff, 'frost', { via, speed });
    const curve = new THREE.QuadraticBezierCurve3(from, via, to);
    this.iceRibbon(curve, side, flight, single || finisher);
    traceFrostArrow(this, accent, { curve, side, flight, isBarrage: !single, finisher });
    this._run(null, flight, progress => {
      if (progress === 1) onImpact();
    });
  }

  iceRibbon(curve, side, flight, bright) {
    const segments = 20, linger = bright ? 0.19 : 0.12;
    const bands = [-1, -0.48, -0.16, 0, 0.16, 0.48, 1];
    const palette = [0x000000, 0x165ab5, 0x45e9ff, 0xeaffff, 0x45e9ff, 0x165ab5, 0x000000];
    const geometry = new THREE.PlaneGeometry(1, 1, bands.length - 1, segments);
    const positions = geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
    const colours = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
    const tint = new THREE.Color();
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const fade = 1 - Math.floor(vertex / bands.length) / segments;
      tint.setHex(palette[vertex % bands.length]).multiplyScalar(fade * fade);
      colours.setXYZ(vertex, tint.r, tint.g, tint.b);
    }
    geometry.setAttribute('color', colours);
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    });
    material.forceSinglePass = true;
    const ribbon = new THREE.Mesh(geometry, material), point = new THREE.Vector3();
    ribbon.frustumCulled = false;
    ribbon.visible = false;
    this._run(ribbon, flight + linger, progress => {
      const elapsed = progress * (flight + linger);
      const head = Math.min(1, elapsed / flight), tail = Math.max(0, (elapsed - linger) / flight);
      ribbon.visible = true;
      material.opacity = (bright ? 0.92 : 0.68) * Math.min(1, (1 - progress) * (flight + linger) / linger);
      for (let row = 0; row <= segments; row++) {
        const fraction = row / segments;
        curve.getPoint(head + (tail - head) * fraction, point);
        const width = (bright ? 0.33 : 0.19) * (1 - fraction * 0.8);
        for (let column = 0; column < bands.length; column++) {
          const offset = bands[column] * width;
          positions.setXYZ(row * bands.length + column, point.x + side.x * offset, point.y, point.z + side.z * offset);
        }
      }
      positions.needsUpdate = true;
    }, [geometry, material]);
  }

  // rime on the ground: spreads quickly, holds, melts away
  decal(pos, r, dur = 3) {
    const mat = new THREE.MeshBasicMaterial({ map: rime(), color: 0xe4f2fa, transparent: true, opacity: 0, depthWrite: false });
    const geo = new THREE.PlaneGeometry(2 * r, 2 * r).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.set(pos.x, 0.03 + Math.random() * 0.006, pos.z); m.rotation.y = Math.random() * TAU; m.renderOrder = 2;
    this._run(m, dur, k => { const grow = Math.min(1, k * dur / 0.35); m.scale.setScalar(0.4 + 0.6 * (1 - (1 - grow) ** 3)); mat.opacity = 0.85 * Math.min(grow, (1 - k) / 0.35); }, [geo, mat]);
  }

  iceShotImpact(target, aim, skill, area) {
    const radius = skill.burst * area;
    const reach = skill.reach * area;
    this.burst(target, 9, 0.9);
    this.decal(target, radius, 2.5);

    const fragments = [];
    const fanCount = 21;
    const burstCount = 16;
    for (let index = 0; index < fanCount; index++) {
      const angle = aim + skill.cone * (2 * index / (fanCount - 1) - 1);
      const distance = index % 5 === 0 ? reach : R(radius, reach);
      fragments.push(makeIceFragment(angle, distance));
    }
    for (let index = 0; index < burstCount; index++) {
      const distance = index % 2 === 0 ? radius : R(0.4, 0.95) * radius;
      fragments.push(makeIceFragment(TAU * index / burstCount, distance));
    }

    const material = iceMat();
    const mesh = new THREE.InstancedMesh(SHARD, material, fragments.length);
    const pose = new THREE.Object3D();
    mesh.frustumCulled = false;
    this._run(mesh, 1.8, progress => {
      const melt = 1 - THREE.MathUtils.smoothstep(progress, 0.6, 1);
      for (let index = 0; index < fragments.length; index++) {
        const fragment = fragments[index];
        const travel = Math.min(1, progress / fragment.duration);
        pose.position.copy(target).addScaledVector(fragment.offset, travel);
        pose.position.y = THREE.MathUtils.lerp(target.y, 0.03, travel) + fragment.lift * travel * (1 - travel);
        pose.rotation.set(Math.PI / 2 + (1 - travel) * fragment.spin, fragment.angle, 0);
        pose.scale.setScalar(fragment.size * melt);
        pose.updateMatrix();
        mesh.setMatrixAt(index, pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      material.opacity = 0.92 * melt;
    }, [material, mesh]);
  }

  // ice splinters: from `at`, along `dir` within ±spread (π: all round), out to about `reach` metres
  shards(at, dir, reach = 6, spread = 0.5, n = 28, ring = 0, ringReach = 3) {   // ring: as many more flung out all round (to ringReach), in the same mesh
    const mat = iceMat(), mesh = new THREE.InstancedMesh(SHARD, mat, n + ring); mesh.frustumCulled = false; mesh.castShadow = true;
    const S = [], q = new THREE.Quaternion(), e = new THREE.Euler(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3();
    n += ring;
    for (let i = 0; i < n; i++) {
      const round = i >= n - ring, a = round ? R(0, Math.PI * 2) : Math.atan2(dir.z, dir.x) + R(-spread, spread), sp = R(0.5, 1) * (round ? ringReach : reach) * 1.6;
      S.push({ p: at.clone(), v: new THREE.Vector3(Math.cos(a) * sp, R(1, 3.5), Math.sin(a) * sp), r: new THREE.Vector3(R(0, 6), R(0, 6), R(0, 6)), w: new THREE.Vector3(R(-14, 14), R(-14, 14), R(-14, 14)), s: R(0.14, 0.3), down: false });
    }
    this._run(mesh, 1.8, (k, dt) => {
      for (let i = 0; i < n; i++) {
        const s = S[i];
        if (!s.down) { s.v.y -= 14 * dt; s.v.multiplyScalar(1 - dt * 1.2); s.p.addScaledVector(s.v, dt); s.r.addScaledVector(s.w, dt);
          if (s.p.y <= 0.03) { s.p.y = 0.03; s.down = true; s.r.x = Math.PI / 2; s.r.z = 0; } }
        const melt = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1;
        q.setFromEuler(e.set(s.r.x, s.r.y, s.r.z)); m4.compose(s.p, q, sc.setScalar(s.s * melt)); mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true; mat.opacity = 0.92 * Math.min(1, (1 - k) / 0.25);
    }, [mat, mesh]);
    // a puff of frost where it breaks
    for (let i = 0; i < 14; i++) this.fx.norm.spawn(at.x, at.y, at.z, R(-1.2, 1.2), R(0, 1.2), R(-1.2, 1.2), R(0.5, 0.9), R(0.2, 0.35), 0.6, [0.86, 0.92, 0.95, 0.55], [0.8, 0.88, 0.92, 0], 0, 2);
  }

  // clusters of crystals bursting up in a ring (or rings) around `pos`
  spikes(pos, radius, n = 14, rings = 1, life = 1.8) {
    const per = 3, total = n * per * rings, mat = iceMat(0.95), mesh = new THREE.InstancedMesh(CRYSTAL, mat, total);
    mesh.frustumCulled = false; mesh.castShadow = true;
    const S = [], q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    for (let ring = 0; ring < rings; ring++) for (let i = 0; i < n; i++) {
      const a = (i + ring * 0.5) / n * TAU + R(-0.12, 0.12), r = radius * (rings > 1 ? (0.45 + 0.55 * ring / (rings - 1)) : R(0.6, 1)) * R(0.9, 1.05);
      const cx = pos.x + Math.cos(a) * r, cz = pos.z + Math.sin(a) * r, delay = r / radius * 0.18;
      for (let j = 0; j < per; j++) {   // a main crystal and two smaller ones leaning out
        const lean = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(R(0.25, 0.7)).add(new THREE.Vector3(R(-0.25, 0.25), 1, R(-0.25, 0.25))).normalize();
        S.push({ x: cx + R(-0.15, 0.15), z: cz + R(-0.15, 0.15), q: new THREE.Quaternion().setFromUnitVectors(up, lean), h: (j ? R(0.35, 0.6) : R(0.7, 1.1)) * (0.75 + 0.5 * r / radius), w: j ? R(0.5, 0.75) : 1, delay });
      }
    }
    this._run(mesh, life, k => {
      const t = k * life;
      for (let i = 0; i < S.length; i++) {
        const s = S[i], g = Math.min(1, Math.max(0, (t - s.delay) / 0.12)), grow = 1 - (1 - g) ** 3, sink = t > life - 0.5 ? (t - (life - 0.5)) / 0.5 : 0;
        p.set(s.x, -sink * s.h * 0.8, s.z); m4.compose(p, s.q, sc.set(s.w * s.h * 0.55 * grow + 1e-4, s.h * grow + 1e-4, s.w * s.h * 0.55 * grow + 1e-4)); mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true; mat.opacity = 0.95 * Math.min(1, (1 - k) / 0.2);
    }, [mat, mesh]);
    // ice dust thrown up where they break through
    for (let i = 0; i < n * rings; i++) { const a = Math.random() * TAU, r = radius * R(0.4, 1);
      this.fx.norm.spawn(pos.x + Math.cos(a) * r, 0.2, pos.z + Math.sin(a) * r, Math.cos(a) * R(0.5, 1.5), R(1, 2.5), Math.sin(a) * R(0.5, 1.5), R(0.5, 0.9), R(0.12, 0.22), 0.4, [0.88, 0.93, 0.96, 0.8], [0.8, 0.88, 0.92, 0], 3, 1); }
  }

  // a frost shockwave rolling out over the ground
  wave(pos, radius, dur = 0.45) {
    const geo = new THREE.RingGeometry(0.82, 1, 64).rotateX(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ color: 0xcfe8f6, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(geo, mat); m.position.set(pos.x, 0.06, pos.z); m.renderOrder = 3;
    this._run(m, dur, k => { const e = 1 - (1 - k) ** 2; m.scale.setScalar(0.3 + e * radius); mat.opacity = 0.8 * (1 - k); }, [geo, mat]);
    // mist rolling out with it
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, sp = radius / dur * R(0.7, 1);
      this.fx.norm.spawn(pos.x + Math.cos(a) * 0.3, R(0.1, 0.4), pos.z + Math.sin(a) * 0.3, Math.cos(a) * sp, R(0, 0.3), Math.sin(a) * sp, R(0.6, 1), R(0.35, 0.55), R(0.9, 1.4), [0.85, 0.91, 0.95, 0.45], [0.82, 0.88, 0.92, 0], 0, 3.5); }
    this.fx.flash.color.set(0xa8d4f0); this.fx.flash.position.set(pos.x, 1, pos.z); this.fx.flash.intensity = Math.max(this.fx.flash.intensity, 22);
  }

  // frost mist drawn into the arrow while it's drawn
  charge(p, dur = 0.25) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * TAU, b = R(-0.6, 0.9), r = R(0.4, 0.7), life = R(dur * 0.6, dur);
      const sx = p.x + Math.cos(a) * Math.cos(b) * r, sy = p.y + Math.sin(b) * r, sz = p.z + Math.sin(a) * Math.cos(b) * r;
      this.fx.add.spawn(sx, sy, sz, (p.x - sx) / life, (p.y - sy) / life, (p.z - sz) / life, life, R(0.05, 0.09), 0.14, [0.7, 0.86, 1, 0.2], [0.9, 0.97, 1, 1]);
    }
  }

  // the set trap: iron ring, ice crystals pointing out of it, a frost rune glowing in the ground
  trap(x, z) {
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const ringGeo = new THREE.TorusGeometry(0.55, 0.06, 6, 24).rotateX(-Math.PI / 2), ringMat = new THREE.MeshStandardMaterial({ color: 0x5a6670, roughness: 0.45, metalness: 0.8 });
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.y = 0.05; ring.castShadow = true; g.add(ring);
    const imat = iceMat(0.9);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, c = new THREE.Mesh(CRYSTAL, imat), h = R(0.28, 0.45);
      c.position.set(Math.cos(a) * 0.55, h * 0.3, Math.sin(a) * 0.55); c.scale.set(h * 0.5, h, h * 0.5); c.castShadow = true;
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6).normalize()); g.add(c); }
    const runeGeo = new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), runeMat = new THREE.MeshBasicMaterial({ map: rune(), color: 0x9fd6ff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
    const rn = new THREE.Mesh(runeGeo, runeMat); rn.position.y = 0.035; rn.renderOrder = 2; g.add(rn);
    const rimeGeo = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2), rimeMat = new THREE.MeshBasicMaterial({ map: rime(), color: 0xe4f2fa, transparent: true, opacity: 0.5, depthWrite: false });
    const rm = new THREE.Mesh(rimeGeo, rimeMat); rm.position.y = 0.03; rm.renderOrder = 1; g.add(rm);
    let armed = true, age = 0;
    g.userData.tick = (time, dt) => {
      if (!armed || !g.visible) return;
      age += dt;
      const grow = 1 - (1 - Math.min(1, age / 0.32)) ** 3;
      const pulse = 0.5 + 0.5 * Math.sin(time * 3);
      rn.scale.setScalar(0.35 + 0.65 * grow);
      runeMat.opacity = 0.55 + 0.33 * pulse;
      imat.emissiveIntensity = 1.1 + pulse;
      for (const crystal of g.children) {
        if (crystal.geometry === CRYSTAL) crystal.scale.y = crystal.scale.x * 2 * grow;
      }
    };
    g.userData.arm = value => {
      armed = !!value;
      age = 0;
      runeMat.opacity = armed ? 0.8 : 0.07;
      for (const crystal of g.children) if (crystal.geometry === CRYSTAL) crystal.visible = armed;
    };
    g.userData.dispose = () => { for (const o of [ringGeo, ringMat, imat, runeGeo, runeMat, rimeGeo, rimeMat]) o.dispose(); };
    return g;
  }

  springTrap(pos, radius) {
    const geometry = new THREE.PlaneGeometry(2 * radius, 2 * radius).rotateX(-Math.PI / 2);
    const material = new THREE.MeshBasicMaterial({ map: rune(), color: 0x83dfff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const sigil = new THREE.Mesh(geometry, material);
    sigil.position.set(pos.x, 0.065, pos.z);
    sigil.scale.setScalar(0.25);
    sigil.renderOrder = 3;
    this._run(sigil, 0.76, progress => {
      sigil.scale.setScalar(1 - 0.75 * (1 - Math.min(1, progress * 3)) ** 3);
      material.opacity = 1 - THREE.MathUtils.smoothstep(progress, 0.34, 1);
    }, [geometry, material]);
    this.column(pos, radius * 0.68);
    this.spikes(pos, radius * 0.78, 10);
    this.decal(pos, radius, 3.5);
    this._run(null, 0.44, progress => {
      if (progress === 1) this.shards(pos.clone().setY(0.65), new THREE.Vector3(1, 0, 0), radius, Math.PI, 30);
    });
  }

  wardRise(root) {
    let emitted = 0;
    this._run(null, 0.65, progress => {
      while (emitted < progress * 24) {
        const step = emitted++ / 24, angle = step * TAU * 0.85, radius = 0.94 - 0.55 * step;
        for (const sign of [-1, 1]) {
          const radialX = sign * Math.cos(angle), radialZ = sign * Math.sin(angle);
          this.fx.add.spawn(root.x + radialX * radius, root.y + 0.1 + step * 1.65, root.z + radialZ * radius,
            -radialZ - radialX, 1.1, radialX - radialZ, 0.32, 0.16, 0.015, [0.52, 0.93, 1, 0.95], [0.1, 0.42, 1, 0], 0, 2);
        }
      }
    });
  }

  // a short cold flash of light at a point
  flash(p, i = 14) { const f = this.fx.flash; f.color.set(0xa8d4f0); f.position.set(p.x, p.y + 0.6, p.z); f.intensity = Math.max(f.intensity, i); }

  // ---- the Frost rework (14 Nov 2026): solid ice for every skill, on top of the pieces above
  // crystals bursting out of a point in every direction (an Ice Shot landing, the last hail arrow), then breaking up
  burst(p, n = 8, size = 1, life = 0.9) {
    const mat = iceMat(0.95), mesh = new THREE.InstancedMesh(CRYSTAL, mat, n); mesh.frustumCulled = false;
    const S = [], m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + R(-0.3, 0.3), b = R(-0.15, 1.0), dir = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
      S.push({ dir, q: new THREE.Quaternion().setFromUnitVectors(up, dir), h: R(0.35, 0.7) * size, w: R(0.5, 0.9) });
    }
    this._run(mesh, life, k => {
      const grow = 1 - (1 - Math.min(1, k * life / 0.1)) ** 3, gone = k > 0.72 ? (k - 0.72) / 0.28 : 0;
      for (let i = 0; i < n; i++) { const s = S[i], h = s.h * grow * (1 - gone) + 1e-4; pos.copy(p).addScaledVector(s.dir, h * 0.45); m4.compose(pos, s.q, sc.set(s.w * h * 0.45, h, s.w * h * 0.45)); mesh.setMatrixAt(i, m4); }
      mesh.instanceMatrix.needsUpdate = true; mat.opacity = 0.95 * (1 - gone * 0.6);
    }, [mat, mesh]);
    for (let i = 0; i < 16; i++) this.fx.add.spawn(p.x, p.y, p.z, R(-2, 2), R(-0.5, 2.5), R(-2, 2), R(0.25, 0.5), R(0.08, 0.16), 0.03, [0.85, 0.94, 1, 1], [0.6, 0.8, 1, 0], 3, 2);
    this.flash(p, 16 * size);
    const at = p.clone(); setTimeout(() => this.shards(at, new THREE.Vector3(1, 0, 0), 1.3 * size, Math.PI, 10 + Math.round(6 * size)), life * 700);
  }

  // a dome of ice swelling over a spot (Frost Nova's burst; Frost Ward going up round the archer); it can shatter at the end
  dome(pos, r, dur = 0.55, shatter = true, lift = 0) {
    const geo = new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), mat = domeMat();
    const m = new THREE.Mesh(geo, mat); m.position.set(pos.x, 0.02 + lift, pos.z); m.renderOrder = 5;
    const at = new THREE.Vector3(pos.x, 0.6, pos.z);
    this._run(m, dur, k => { const g = Math.min(1, k * dur / (dur * 0.55)), e = 1 - (1 - g) ** 3; m.scale.setScalar(0.15 + e * r); mat.uniforms.uA.value = Math.min(1, (1 - k) / 0.3) * (0.7 + 0.3 * g); }, [geo, mat]);
    if (shatter) setTimeout(() => { this.shards(at, new THREE.Vector3(1, 0, 0), r * 1.1, Math.PI, 20 + Math.round(r * 4)); this.flash(at, 20); }, dur * 880);
    this.flash(at, 18);
  }

  // a sprung trap: a column of ice shooting up at the centre with crystals leaning out around its foot
  column(pos, h = 2.4, life = 1.7) {
    const n = 7, mat = iceMat(0.95), mesh = new THREE.InstancedMesh(CRYSTAL, mat, n); mesh.frustumCulled = false; mesh.castShadow = true;
    const S = [], m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    S.push({ x: pos.x, z: pos.z, q: new THREE.Quaternion(), h, w: 0.28, delay: 0 });
    for (let i = 1; i < n; i++) { const a = i / (n - 1) * TAU + R(-0.2, 0.2), lean = new THREE.Vector3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize();
      S.push({ x: pos.x + Math.cos(a) * 0.3, z: pos.z + Math.sin(a) * 0.3, q: new THREE.Quaternion().setFromUnitVectors(up, lean), h: h * R(0.35, 0.55), w: R(0.3, 0.45), delay: 0.05 }); }
    this._run(mesh, life, k => {
      const t = k * life, sink = t > life - 0.5 ? (t - (life - 0.5)) / 0.5 : 0;
      for (let i = 0; i < n; i++) { const s = S[i], g = Math.min(1, Math.max(0, (t - s.delay) / 0.14)), grow = 1 - (1 - g) ** 3;
        p.set(s.x, -sink * s.h * 0.9, s.z); m4.compose(p, s.q, sc.set(s.w * s.h * grow + 1e-4, s.h * grow + 1e-4, s.w * s.h * grow + 1e-4)); mesh.setMatrixAt(i, m4); }
      mesh.instanceMatrix.needsUpdate = true; mat.opacity = 0.95 * Math.min(1, (1 - k) / 0.2);
    }, [mat, mesh]);
    for (let i = 0; i < 18; i++) this.fx.norm.spawn(pos.x, 0.2, pos.z, R(-1.5, 1.5), R(2, 5), R(-1.5, 1.5), R(0.6, 1), R(0.1, 0.2), 0.3, [0.88, 0.93, 0.96, 0.85], [0.8, 0.88, 0.92, 0], 4, 1);
    this.flash(new THREE.Vector3(pos.x, 1, pos.z), 24);
  }

  // Ice Shot's crystal (20 Nov 2026): a cluster of ice growing out of the ground where the arrow struck over d seconds, frost
  // motes rising off it, trembling just before it goes; then it bursts: crystals flung out, a ring of frost rolling out to r,
  // rime left on the ground (one mesh while it grows; the burst is burst + wave + decal)
  crystal(pos, r, d = 0.8) {
    const n = 8, mat = iceMat(0.95), mesh = new THREE.InstancedMesh(CRYSTAL, mat, n); mesh.frustumCulled = false; mesh.castShadow = true;
    const S = [], m4 = new THREE.Matrix4(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
    S.push({ x: pos.x, z: pos.z, q: new THREE.Quaternion(), h: 1.75, w: 0.3 });
    for (let i = 1; i < n; i++) { const a = i / (n - 1) * TAU + R(-0.3, 0.3), lean = new THREE.Vector3(Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55).normalize();
      S.push({ x: pos.x + Math.cos(a) * 0.26, z: pos.z + Math.sin(a) * 0.26, q: new THREE.Quaternion().setFromUnitVectors(up, lean), h: R(0.7, 1.1), w: R(0.3, 0.42) }); }
    this._run(mesh, d, k => {
      const g = 1 - (1 - k) ** 2, shake = k > 0.75 ? (k - 0.75) * 0.12 : 0;
      for (let i = 0; i < n; i++) { const s = S[i]; p.set(s.x + R(-shake, shake), 0, s.z + R(-shake, shake)); m4.compose(p, s.q, sc.set(s.w * s.h * g + 1e-4, s.h * g + 1e-4, s.w * s.h * g + 1e-4)); mesh.setMatrixAt(i, m4); }
      mesh.instanceMatrix.needsUpdate = true;
      if (Math.random() < 0.5) this.fx.add.spawn(pos.x + R(-0.3, 0.3), R(0.2, 0.2 + g), pos.z + R(-0.3, 0.3), 0, R(0.2, 0.6), 0, R(0.3, 0.5), R(0.06, 0.1), 0.02, [0.85, 0.94, 1, 0.9], [0.6, 0.8, 1, 0]);
    }, [mat, mesh]);
    // the burst (made more of, 20 Nov 2026): crystals flung out, a ring of ice spikes erupting outward through the blast, the
    // ring of frost rolling out to its reach, rime, a bright cold flash
    setTimeout(() => { this.burst(new THREE.Vector3(pos.x, 0.7, pos.z), 16, 1.5); this.spikes(pos, r * 0.72, 10, 1, 1.1); this.wave(pos, r); this.decal(pos, r * 0.9, 3.5); this.flash(pos, 34); }, d * 1000);
  }
  // the bowstring frosting over while he draws (a, m, b: top nock, the pull point, bottom nock: meshy-hero.js stringPts; k:
  // how far into the draw): rime glinting along it, thicker as the draw fills, and the cold gathering at the arrow's head
  frostString(a, m, b, k, d = null) {
    for (let i = 0; i < 2 + Math.round(k * 3); i++) { const u = Math.random(), from = Math.random() < 0.5 ? a : b;
      this.fx.add.spawn(from.x + (m.x - from.x) * u, from.y + (m.y - from.y) * u, from.z + (m.z - from.z) * u, R(-0.05, 0.05), R(-0.05, 0.08), R(-0.05, 0.05), R(0.12, 0.22), R(0.035, 0.06), 0.02, [0.85, 0.95, 1, 0.95], [0.6, 0.8, 1, 0]); }
    if (d && Math.random() < 0.8) { const hx = m.x + d.x * 0.62, hz = m.z + d.z * 0.62; this.fx.add.spawn(hx, m.y, hz, R(-0.1, 0.1), R(-0.05, 0.1), R(-0.1, 0.1), R(0.08, 0.14), 0.07 + 0.05 * k, 0.02, [0.85, 0.95, 1, 1], [0.6, 0.82, 1, 0], 0); }
  }
  // the release (p: the bow; d: flat, normalised aim): a puff of cold mist thrown forward, ice glints in a cone (n: how many)
  coldRelease(p, d, n = 14) {
    for (let i = 0; i < n; i++) { const sp = R(2, 5.5); this.fx.add.spawn(p.x, p.y, p.z, d.x * sp + R(-1, 1), R(-0.3, 0.9), d.z * sp + R(-1, 1), R(0.15, 0.3), R(0.04, 0.08), 0.02, [0.88, 0.96, 1, 1], [0.6, 0.8, 1, 0], 4); }
    for (let i = 0; i < Math.ceil(n / 3); i++) this.fx.norm.spawn(p.x, p.y, p.z, d.x * R(1, 2.5) + R(-0.4, 0.4), R(0, 0.4), d.z * R(1, 2.5) + R(-0.4, 0.4), R(0.4, 0.7), R(0.18, 0.28), R(0.5, 0.8), [0.85, 0.92, 0.96, 0.4], [0.8, 0.88, 0.92, 0], 0, 1.5);
  }



  // the orb of ice hurled into the sky that opens a Blizzard: rises on an arc, trailing frost, and bursts where the cloud forms
  orb(from, to, dur = 0.65, then) {
    const mat = iceMat(0.95), m = new THREE.Mesh(ORB, mat); m.scale.setScalar(0.22); m.position.copy(from);
    const glow = new THREE.Mesh(ORB, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fd0ff).multiplyScalar(2.2), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); glow.scale.setScalar(1.6); m.add(glow);
    const p = new THREE.Vector3();
    this._run(m, dur, (k, dt) => {
      p.lerpVectors(from, to, k); p.y += Math.sin(k * Math.PI) * 1.2; m.position.copy(p); m.rotation.x += dt * 9; m.rotation.y += dt * 6; m.scale.setScalar(0.22 + k * 0.2);
      for (let i = 0; i < 2; i++) this.fx.add.spawn(p.x, p.y, p.z, R(-0.4, 0.4), R(-0.8, 0.2), R(-0.4, 0.4), R(0.3, 0.6), R(0.1, 0.2), 0.03, [0.8, 0.92, 1, 0.9], [0.6, 0.8, 1, 0]);
      this.flash(p, 10);
    }, [mat, glow.material]);
    setTimeout(() => { this.shards(to, new THREE.Vector3(1, 0, 0), 2.5, Math.PI, 16); this.flash(to, 30); then?.(); }, dur * 1000);
  }

  // a Frost Trap thrown: the iron ring tumbling through the air to where it lands
  throwTrap(from, to, dur = 0.45) {
    const g = new THREE.Group(), ringMat = new THREE.MeshStandardMaterial({ color: 0x5a6670, roughness: 0.45, metalness: 0.8 }), imat = iceMat(0.9);
    g.add(new THREE.Mesh(TRAP_RING, ringMat));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, c = new THREE.Mesh(CRYSTAL, imat); c.position.set(Math.cos(a) * 0.5, 0.05, Math.sin(a) * 0.5); c.scale.set(0.16, 0.32, 0.16); c.rotation.x = Math.cos(a) * 0.5; c.rotation.z = -Math.sin(a) * 0.5; g.add(c); }
    g.position.copy(from); g.scale.setScalar(0.85);
    const p = new THREE.Vector3(), d = from.distanceTo(to);
    let glints = 0;
    this._run(g, dur, progress => {
      p.lerpVectors(from, to, progress);
      p.y += Math.sin(progress * Math.PI) * (0.6 + d * 0.08);
      g.position.copy(p);
      g.rotation.set(progress * TAU, progress * Math.PI, 0);
      while (glints < progress * 30) {
        const angle = glints++ * 2.4;
        this.fx.add.spawn(p.x + Math.cos(angle) * 0.38, p.y, p.z + Math.sin(angle) * 0.38,
          0, -0.45, 0, 0.26, 0.13, 0.01, [0.54, 0.94, 1, 1], [0.15, 0.42, 1, 0]);
      }
    }, [ringMat, imat]);
  }

  // a frozen creature: a rough block of ice with crystals jutting out of it, sized to the body (r: half-width, h: height)
  encase(r, h) {
    const g = new THREE.Group();
    const block = new THREE.Mesh(ICE_BLOCK, ENCASE_MAT); block.scale.set(r * 1.25 / 0.7, h * 0.58 / 0.7, r * 1.25 / 0.7); block.position.y = h * 0.5; g.add(block);
    const n = 6, mesh = new THREE.InstancedMesh(CRYSTAL, ENCASE_CRYSTAL, n), m4 = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) { const a = i / n * TAU + R(-0.3, 0.3), lean = new THREE.Vector3(Math.cos(a) * R(0.7, 1.2), 1, Math.sin(a) * R(0.7, 1.2)).normalize(), s = R(0.35, 0.6) * Math.min(1.4, h * 0.6);
      m4.compose(new THREE.Vector3(Math.cos(a) * r * 0.7, h * R(0.15, 0.6), Math.sin(a) * r * 0.7), new THREE.Quaternion().setFromUnitVectors(up, lean), new THREE.Vector3(s * 0.45, s, s * 0.45)); mesh.setMatrixAt(i, m4); }
    mesh.instanceMatrix.needsUpdate = true; g.add(mesh);
    g.userData.dispose = () => mesh.dispose();
    return g;
  }
  // ...and the ice breaking off it when it thaws or dies
  thaw(pos, r, h) { this.shards(new THREE.Vector3(pos.x, h * 0.5, pos.z), new THREE.Vector3(1, 0, 0), 1.2 + r, Math.PI, 14); this.flash(pos, 10); }

  // Blizzard's storm cloud: two layers turning against each other over the area
  cloud(x, z, r) {
    const g = new THREE.Group(); g.position.set(x, 7, z);
    const mats = [];
    for (let i = 0; i < 2; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: cloud(), color: i ? 0x8a96a2 : 0x5c6670, transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 3, r * 3).rotateX(Math.PI / 2), mat); m.position.y = i * 0.6; m.renderOrder = 4; g.add(m); mats.push(mat);
    }
    const c0 = mats[0].color.clone(), c1 = mats[1].color.clone(); let lastT = 0, fl = 0;   // (24 Nov 2026) lightning inside the cloud: it flashes pale when userData.flash is called, fading over a third of a second
    g.userData.tick = (t, fade) => { const dt = Math.max(0, t - lastT); lastT = t; fl = Math.max(0, fl - dt * 3.5); g.children[0].rotation.y = t * 0.25; g.children[1].rotation.y = -t * 0.18;
      mats[0].opacity = 0.85 * fade; mats[1].opacity = 0.6 * fade; mats[0].color.copy(c0).multiplyScalar(1 + fl * 1.4); mats[1].color.copy(c1).multiplyScalar(1 + fl * 1.8); };
    g.userData.flash = () => { fl = 1; };
    g.userData.dispose = () => { for (const m of g.children) { m.geometry.dispose(); m.material.dispose(); } };
    return g;
  }
}

// an ice arrowhead: a long pale crystal (frost arrows in Dark fantasy)
let ICE_HEAD_MAT = null;   // shared by every frost arrow's head (a material freed with each arrow made the next one compile its shader again)
export function iceHead(heavy) {
  const m = new THREE.Mesh(CRYSTAL, ICE_HEAD_MAT ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8f0ff).multiplyScalar(1.6) }));
  const s = heavy ? 0.16 : 0.11; m.scale.set(s * 0.6, s, s * 0.6); m.rotation.x = Math.PI / 2; m.userData.sharedGeo = true; m.userData.sharedMat = true;   // CRYSTAL and the material are shared
  return m;
}
