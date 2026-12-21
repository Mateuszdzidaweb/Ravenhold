// Fire skill effects for the archer's Fire path (Dark fantasy): real flames instead of orange dots.
//   flames   every flame on screen is one card in a single instanced mesh (one draw call for all of them), drawn by a
//            small noise shader that licks upward; spawned like particles, they live under a second
// burst an explosion: fireball, fire shockwave, a ring of flames, embers, smoke and scorched ground (Explosive Arrow,
//            Meteor Arrow, a pyre going off)
//   scorch   burnt ground with glowing cracks that cool down
//   line     fire bursting up along a line as an arrow passes (Incendiary Shot, Phoenix Arrow)
//   phoenix  a bird of flame flying a line (Phoenix Arrow)
//   meteor   a target circle, then a burning rock crashing down (Meteor Arrow)
//   pillar   a column of fire round the archer (Kindle); sigil: the fire ring at their feet while it lasts
//   ground   a lasting fire patch: flames inside, a wall of flame round its edge (Flame Vault, Meteor's afterburn)
//   body     flames licking up a burning creature
// Cheap on purpose (PERFORMANCE.md): no lights of its own (it borrows the effects' one flash light), shared shapes and
// shaders, textures drawn once, nothing allocated per frame except new flames written into preallocated arrays.
import * as THREE from 'three';
import { fallingCinders, plumage } from './flame-path.js';

const R = (a, b) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

// ---- the flame card shader
const FLAME_VERT = `
attribute vec3 iPos; attribute vec3 iSize; attribute vec2 iAge;   // iSize: width, height, heat; iAge: life 0-1, seed
uniform vec3 uRight; varying vec2 vUv; varying vec3 vA;
void main(){
  vUv = uv; vA = vec3(iAge, iSize.z);
  float grow = smoothstep(0.0, 0.18, iAge.x);
  vec2 s = iSize.xy * vec2(1.35 * mix(0.55, 1.0, grow), 1.15 * grow * mix(1.0, 0.5, iAge.x));   // (FLAME_W: a little wider and taller than asked, the fire inside the card is narrower)
  vec3 wp = iPos + uRight * (position.x * s.x) + vec3(0.0, position.y * s.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;

// each card is now a small body of fire, not one teardrop: noise warped by noise (fbm, three octaves) rising through a
// soft column, breaking into several tongues that split and rejoin; a white-yellow core low in the middle, orange, then
// deep red at the edges and tips. Cards are drawn a little wider (FLAME_W, in FLAME_VERT) for the tongues.
const FLAME_FRAG = `
uniform float uTime; varying vec2 vUv; varying vec3 vA;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.5 * n(p); p = p * 2.03 + vec2(1.7, 9.2); s += 0.25 * n(p); p = p * 2.01 + vec2(8.3, 2.8); return s + 0.125 * n(p); }   // 0 to 0.875
void main(){
  float age = vA.x, seed = vA.y, hot = vA.z, t = uTime * 1.7 + seed * 31.0;
  float y = vUv.y, x = (vUv.x - 0.5) * 2.0;
  vec2 p = vec2(vUv.x * 2.4 + seed * 5.0, y * 1.7 - t);
  vec2 w = vec2(fbm(p + vec2(0.0, t * 0.35)), fbm(p * 1.3 + vec2(5.2, 1.3)));   // the warp: tongues sway and curl
  float f = fbm(p * 1.5 + (w - 0.44) * 1.8 + vec2(0.0, -t * 0.6));
  float sway = y * (w.x - 0.44) * 1.25 + y * y * 0.14;
  float column = abs(x + sway + (f - 0.44) * y * 0.58);
  float width = 0.85 - y * 0.68 + (w.y - 0.44) * 0.36;
  float fuel = 1.0 - column / max(0.09, width) - y * 0.93 + (f - 0.44) * (1.2 + y);
  float foot = smoothstep(0.0, 0.09 + 0.11 * column, y);
  float edge = 1.0 - smoothstep(0.79, 1.0, max(abs(x), y));
  float fade = 1.0 - smoothstep(0.42, 1.0, age);
  float opacity = smoothstep(-0.14, 0.38, fuel) * foot * edge * fade;
  if (opacity < 0.01) discard;
  float heat = clamp(fuel * 0.87 + hot * 0.18 - age * 0.31 - y * 0.16, 0.0, 1.0);
  vec3 col = mix(vec3(0.26, 0.006, 0.001), vec3(1.0, 0.083, 0.002), smoothstep(0.0, 0.41, heat));
  col = mix(col, vec3(1.25, 0.42, 0.012), smoothstep(0.4, 0.74, heat));
  col = mix(col, vec3(1.4, 0.92, 0.34), smoothstep(0.74, 1.0, heat));
  gl_FragColor = vec4(col * opacity * 0.84, opacity * 0.72);
}`;

// ---- the fireball shader: a lumpy, boiling sphere that burns out from the edge
const BALL_VERT = `
uniform float uAge; varying vec3 vN, vV; varying float vNoise;
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
  vNoise = n3(normal * 3.4 + vec3(0.0, -uAge * 5.0, uAge * 2.0)) * 0.7 + n3(normal * 7.0 - vec3(uAge * 3.0)) * 0.3;
  vec3 p = position * (1.0 + (vNoise - 0.5) * 0.8);   // lumpy, boiling
  vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

const BALL_FRAG = `
uniform float uAge; varying vec3 vN, vV; varying float vNoise;
void main(){
  float f = clamp(dot(vN, vV), 0.0, 1.0), burn = vNoise * 1.35 + f * 0.2 - 0.15 - uAge * 1.5;
  float a = smoothstep(0.0, 0.25, burn) * (1.0 - smoothstep(0.75, 1.0, uAge));
  if (a < 0.01) discard;
  vec3 col = mix(vec3(0.45, 0.025, 0.0), vec3(1.0, 0.18, 0.015), smoothstep(0.2, 0.6, burn));
  col = mix(col, vec3(1.0, 0.55, 0.18), smoothstep(0.7, 1.0, burn) * (1.0 - uAge));
  gl_FragColor = vec4(col * 1.1, a * 0.75);
}`;

// ---- burnt ground: a dark scorch with a net of cracks that glow, then cool
const SCORCH_FRAG = `
uniform sampler2D uTex; uniform float uGlow, uFade, uTime; varying vec2 vUv;
void main(){
  vec4 s = texture2D(uTex, vUv);   // r: scorch, g: cracks
  float flick = 0.8 + 0.2 * sin(uTime * 7.0 + vUv.x * 13.0 + vUv.y * 9.0);
  float c = s.g * uGlow * flick;
  vec3 col = mix(vec3(0.03, 0.022, 0.018), vec3(1.0, 0.11, 0.008) * 1.4, clamp(c, 0.0, 1.0));
  float a = max(s.r * 0.82, c) * uFade;
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}`;

const PLAIN_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---- the fire sigil (Kindle): a ring of runes, drawn additively
const SIGIL_FRAG = `
uniform sampler2D uTex; uniform float uA, uTime; varying vec2 vUv;
void main(){ float s = texture2D(uTex, vUv).a * uA * (0.75 + 0.25 * sin(uTime * 5.0)); if (s < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.14, 0.01) * 1.5, s); }`;

// textures, drawn once (no canvas filters: draw sharp, PERFORMANCE.md)
let scorchTex = null;
let sigilTex = null;

function scorch() {
  if (scorchTex) return scorchTex;
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const m = N / 2;
  context.fillStyle = '#000';
  context.fillRect(0, 0, N, N);
  // red channel: the scorch, uneven round blobs
  context.globalCompositeOperation = 'lighter';
  for (let index = 0; index < 60; index++) {
    const a = Math.random() * TAU;
    const r = Math.sqrt(Math.random()) * N * 0.3;
    const s = R(18, 52);
    const x = m + Math.cos(a) * r;
    const y = m + Math.sin(a) * r;
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, s);
    radialGradient.addColorStop(0, 'rgba(70,0,0,1)');
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - s, y - s, 2 * s, 2 * s);
  }
  // green channel: glowing embers, clustered towards the middle
  for (let index = 0; index < 170; index++) {
    const a = Math.random() * TAU;
    const r = Math.pow(Math.random(), 1.4) * N * 0.36;
    const s = R(2, 7);
    const x = m + Math.cos(a) * r;
    const y = m + Math.sin(a) * r;
    const radialGradient = context.createRadialGradient(x, y, 0, x, y, s);
    radialGradient.addColorStop(0, `rgba(0,${Math.round(R(90, 200))},0,1)`);
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = radialGradient;
    context.fillRect(x - s, y - s, 2 * s, 2 * s);
  }
  {
    // a dull glow in the middle
    const radialGradient = context.createRadialGradient(m, m, 0, m, m, N * 0.22);
    radialGradient.addColorStop(0, 'rgba(0,90,0,1)');
    radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = radialGradient;
    context.fillRect(0, 0, N, N);
  }
  // fade both to the edge
  context.globalCompositeOperation = 'destination-in';
  const radialGradient = context.createRadialGradient(m, m, N * 0.18, m, m, N * 0.5);
  radialGradient.addColorStop(0, 'rgba(0,0,0,1)');
  radialGradient.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = radialGradient;
  context.fillRect(0, 0, N, N);
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#000';
  context.fillRect(0, 0, N, N);
  scorchTex = new THREE.CanvasTexture(canvas);
  return scorchTex;
}

function sigil() {
  if (sigilTex) return sigilTex;
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  const m = N / 2;
  context.strokeStyle = '#fff';
  context.fillStyle = '#fff';
  context.lineWidth = 3;
  context.beginPath();
  context.arc(m, m, m * 0.9, 0, TAU);
  context.stroke();
  context.lineWidth = 1.5;
  context.beginPath();
  context.arc(m, m, m * 0.72, 0, TAU);
  context.stroke();
  // flame-shaped marks between the rings
  for (let index = 0; index < 8; index++) {
    const a = (index / 8) * TAU;
    context.save();
    context.translate(m + Math.cos(a) * m * 0.81, m + Math.sin(a) * m * 0.81);
    context.rotate(a + Math.PI / 2);
    context.beginPath();
    context.moveTo(0, -11);
    context.quadraticCurveTo(7, -1, 0, 9);
    context.quadraticCurveTo(-7, -1, 0, -11);
    context.fill();
    context.restore();
  }
  context.lineWidth = 2;
  context.beginPath();
  for (let index = 0; index <= 5; index++) {
    const a = ((index * 2) / 5) * TAU - Math.PI / 2;
    const x = m + Math.cos(a) * m * 0.6;
    const y = m + Math.sin(a) * m * 0.6;
    if (index) context.lineTo(x, y);
    else context.moveTo(x, y);
  }
  context.stroke();
  sigilTex = new THREE.CanvasTexture(canvas);
  return sigilTex;
}

// shared shapes
const QUAD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
const BALL = new THREE.IcosahedronGeometry(1, 3);
const GROUND = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const RING = new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2);
const ROCK = new THREE.IcosahedronGeometry(0.5, 0);
const MAX = 700; // flame cards alive at once (a big fight with a meteor and a few burning wolves stays well under)

export class Fire {
  constructor(fx) {
    // keep: things that follow someone (Kindle's sigil)
    this.fx = fx;
    this.scene = fx.scene;
    this.live = [];
    this.time = 0;
    this.keep = new Map();
    // the flame pool: CPU arrays and the instanced mesh drawing them
    this.n = 0;
    this.p = new Float32Array(MAX * 3);
    this.v = new Float32Array(MAX * 3);
    this.age = new Float32Array(MAX);
    this.life = new Float32Array(MAX);
    this.size = new Float32Array(MAX * 3);
    this.seed = new Float32Array(MAX);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = QUAD.index;
    geo.setAttribute('position', QUAD.attributes.position);
    geo.setAttribute('uv', QUAD.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aAge = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iPos', this.aPos);
    geo.setAttribute('iSize', this.aSize);
    geo.setAttribute('iAge', this.aAge);
    geo.instanceCount = 0;
    this.uRight = { value: new THREE.Vector3(1, 0, 0) };
    this.uTime = { value: 0 };
    const mat = new THREE.ShaderMaterial({
      vertexShader: FLAME_VERT,
      fragmentShader: FLAME_FRAG,
      uniforms: { uRight: this.uRight, uTime: this.uTime },
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.scene.add(this.mesh);
    (this.scene.userData.noAO ||= []).push(this.mesh);
    this.geo = geo;
    this._m = new THREE.Matrix4();
    this._v = new THREE.Vector3();
  }

  // one flame: at (x, y, z) its base, w × h metres, rising with (vx, vy, vz); heat 0-1 makes it whiter
  flame(x, y, z, w, h, life, vx = 0, vy = 0, vz = 0, heat = 0) {
    if (this.n >= MAX) return;
    const i = this.n++;
    this.p[i * 3] = x;
    this.p[i * 3 + 1] = y;
    this.p[i * 3 + 2] = z;
    this.v[i * 3] = vx;
    this.v[i * 3 + 1] = vy;
    this.v[i * 3 + 2] = vz;
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i * 3] = w;
    this.size[i * 3 + 1] = h;
    this.size[i * 3 + 2] = heat;
    this.seed[i] = Math.random();
  }

  // run something for `dur` seconds: fn(k 0→1, dt); when done the object is removed and what it owns freed
  _run(obj, dur, fn, own = []) {
    if (obj) this.scene.add(obj);
    this.live.push({ obj, dur, t: 0, fn, own });
  }

  update(dt, camera) {
    this.time += dt;
    this.uTime.value = this.time;
    if (camera) {
      this._v.setFromMatrixColumn(camera.matrixWorld, 0);
      this._v.y = 0;
      if (this._v.lengthSq() > 1e-6) this.uRight.value.copy(this._v.normalize());
    }
    for (let index = this.live.length - 1; index >= 0; index--) {
      const L = this.live[index];
      L.t += dt;
      L.fn?.(Math.min(1, L.t / L.dur), dt);
      if (L.t >= L.dur) {
        if (L.obj) this.scene.remove(L.obj);
        for (const o of L.own) {
          o.dispose?.();
        }
        this.live.splice(index, 1);
      }
    }
    for (const [key, K] of this.keep) {
      if (this.time - K.seen > 0.25) {
        this.scene.remove(K.obj);
        K.dispose();
        this.keep.delete(key);
      }
    }
    // flames: age, drift, swap-remove the dead, then write what's left for the GPU
    let i = 0;
    while (i < this.n) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const j = --this.n;
        if (i !== j) {
          this.p.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.v.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.size.copyWithin(i * 3, j * 3, j * 3 + 3);
          this.age[i] = this.age[j];
          this.life[i] = this.life[j];
          this.seed[i] = this.seed[j];
        }
        continue;
      }
      this.v[i * 3 + 1] += 0.6 * dt; // hot air: flames that move speed up as they rise
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      i++;
    }
    const array = this.aPos.array;
    const S = this.aSize.array;
    const A = this.aAge.array;
    array.set(this.p.subarray(0, this.n * 3));
    S.set(this.size.subarray(0, this.n * 3));
    for (let k = 0; k < this.n; k++) {
      A[k * 2] = this.age[k] / this.life[k];
      A[k * 2 + 1] = this.seed[k];
    }
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) {
      this.aPos.addUpdateRange(0, this.n * 3);
      this.aSize.addUpdateRange(0, this.n * 3);
      this.aAge.addUpdateRange(0, this.n * 2);
      this.aPos.needsUpdate = this.aSize.needsUpdate = this.aAge.needsUpdate = true;
    }
  }

  light(x, y, z, k) {
    const flash = this.fx.flash;
    flash.color.set(0xff7a2a);
    flash.position.set(x, y, z);
    flash.intensity = Math.max(flash.intensity, k);
  }

  // ---------------------------------------------------------------- building blocks
  embers(p, n, speed = 3, up = 3) {
    for (let index = 0; index < n; index++) {
      this.fx.add.spawn(
        p.x,
        p.y,
        p.z,
        R(-speed, speed),
        R(0.5, up),
        R(-speed, speed),
        R(0.5, 1.2),
        R(0.05, 0.1),
        0.02,
        [1, 0.45, 0.1, 1],
        [1, 0.1, 0.01, 0],
        2.5,
        0.8,
      );
    }
  }

  smoke(p, n, r = 0.5) {
    for (let index = 0; index < n; index++) {
      this.fx.norm.spawn(
        p.x + R(-r, r),
        p.y + R(0, 0.5),
        p.z + R(-r, r),
        R(-0.4, 0.4),
        R(0.6, 1.4),
        R(-0.4, 0.4),
        R(1.4, 2.4),
        R(0.5, 0.8),
        R(1.6, 2.4),
        [0.13, 0.11, 0.1, 0.5],
        [0.3, 0.28, 0.27, 0],
        -0.1,
        0.6,
      );
    }
  }

  // burnt ground with glowing cracks that cool: r metres, gone after dur seconds
  scorch(pos, r, dur = 4, glow = 1.4) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: PLAIN_VERT,
      fragmentShader: SCORCH_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: { uTex: { value: scorch() }, uGlow: { value: glow }, uFade: { value: 0 }, uTime: this.uTime },
    });
    const mesh = new THREE.Mesh(GROUND, mat);
    mesh.scale.set(2 * r, 1, 2 * r);
    mesh.position.set(pos.x, 0.032 + Math.random() * 0.005, pos.z);
    mesh.rotation.y = Math.random() * TAU;
    mesh.renderOrder = 2;
    this._run(
      mesh,
      dur,
      k => {
        mat.uniforms.uFade.value = Math.min(1, (k * dur) / 0.12, ((1 - k) * dur) / 0.8);
        mat.uniforms.uGlow.value = glow * Math.max(0, 1 - k * 1.6) ** 1.5;
      },
      [mat],
    );
    return mesh;
  }

  // a fire shockwave rolling out over the ground
  wave(pos, radius, dur = 0.4) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xff6a1a).multiplyScalar(1.1),
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(RING, mat);
    mesh.position.set(pos.x, 0.07, pos.z);
    mesh.renderOrder = 3;
    this._run(
      mesh,
      dur,
      k => {
        mesh.scale.setScalar(0.3 + (1 - (1 - k) ** 2) * radius);
        mat.opacity = 0.6 * (1 - k) ** 1.5;
      },
      [mat],
    );
  }

  // a ring of flames bursting up and out (the rim of an explosion, Kindle's pillar)
  ring(pos, radius, n, h = 1, life = 0.8, out = 2) {
    for (let index = 0; index < n; index++) {
      const a = (index / n) * TAU + R(-0.1, 0.1);
      const r = radius * R(0.85, 1.05);
      this.flame(
        pos.x + Math.cos(a) * r,
        0.02,
        pos.z + Math.sin(a) * r,
        R(0.45, 0.7) * h,
        R(0.9, 1.4) * h,
        life * R(0.8, 1.2),
        Math.cos(a) * out * R(0.6, 1),
        R(0.2, 0.8),
        Math.sin(a) * out * R(0.6, 1),
        0.2,
      );
    }
  }

  // ---------------------------------------------------------------- the skills
  // an explosion of radius r: fireball, shockwave, the rim bursting into flame, embers, smoke, scorched ground
  burst(pos, r = 3, big = false, wave = true) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: BALL_VERT,
      fragmentShader: BALL_FRAG,
      uniforms: { uAge: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const ball = new THREE.Mesh(BALL, mat);
    const top = r * (big ? 0.45 : 0.36);
    const dur = big ? 0.65 : 0.45;
    ball.position.set(pos.x, 0.3, pos.z);
    ball.renderOrder = 6;
    this._run(
      ball,
      dur,
      k => {
        const e = 1 - (1 - Math.min(1, k * 2.2)) ** 3;
        ball.scale.set(top * (0.25 + 0.75 * e), top * (0.25 + 0.75 * e) * 0.85, top * (0.25 + 0.75 * e));
        ball.position.y = 0.3 + k * top * 0.7;
        mat.uniforms.uAge.value = k;
      },
      [mat],
    );
    if (wave) this.wave(pos, r * 1.1, big ? 0.5 : 0.38);
    if (wave) this.ring(pos, r * 0.85, big ? 26 : 16, big ? 1.4 : 1, big ? 1.1 : 0.8, 1.5);
    // flames all through the blast
    for (let index = 0; index < (big ? 30 : 16); index++) {
      const a = Math.random() * TAU;
      const d = Math.sqrt(Math.random()) * r * 0.7;
      this.flame(
        pos.x + Math.cos(a) * d,
        0.05,
        pos.z + Math.sin(a) * d,
        R(0.6, 1),
        R(1.2, 2.2) * (big ? 1.3 : 1),
        R(0.45, 0.8),
        Math.cos(a) * 1.2,
        R(0.5, 1.5),
        Math.sin(a) * 1.2,
        0.5,
      );
    }
    this.embers({ x: pos.x, y: 0.5, z: pos.z }, big ? 70 : 40, big ? 7 : 5, big ? 8 : 6);
    this.smoke({ x: pos.x, y: 0.4, z: pos.z }, big ? 22 : 12, r * 0.4);
    this.scorch(pos, r * 1.05, big ? 5 : 3.5, big ? 1.1 : 0.9);
    this.light(pos.x, 1.4, pos.z, big ? 55 : 38);
  }

  // flames racing along the ground from a to b (a Wildfire gem's burn passing on, events.js): like line but lighter: no
  // scorched stripe (eight of these at once in a pack fight), embers thrown up with them
  run(from, to, speed = 22) {
    const distance = Math.hypot(to.x - from.x, to.z - from.z) || 0.1;
    const n = Math.max(2, Math.round(distance * 2.2));
    const dx = (to.x - from.x) / distance;
    const dz = (to.z - from.z) / distance;
    const S = [];
    for (let index = 0; index < n; index++) {
      S.push({ k: (index + Math.random()) / n, done: false });
    }
    let t = 0;
    this._run(null, distance / speed + 0.05, (k, dt) => {
      t += dt;
      const front = (t * speed) / distance;
      for (const s of S) {
        if (!s.done && s.k <= front) {
          s.done = true;
          const side = R(-0.3, 0.3);
          const x = from.x + (to.x - from.x) * s.k - dz * side;
          const z = from.z + (to.z - from.z) * s.k + dx * side;
          this.flame(x, 0.03, z, R(0.4, 0.6), R(0.7, 1.2), R(0.5, 0.8), dx * 1.2, R(0.3, 0.8), dz * 1.2, 0.35);
          this.fx.add.spawn(
            x,
            0.3,
            z,
            R(-0.8, 0.8),
            R(1, 2.5),
            R(-0.8, 0.8),
            R(0.4, 0.8),
            R(0.05, 0.09),
            0.02,
            [1, 0.45, 0.1, 1],
            [1, 0.1, 0.01, 0],
            2,
          );
        }
      }
    });
  }

  // fire bursting up along a line, front to back as the arrow passes (speed m/s)
  line(from, to, big = false, speed = 36, density = 1) {
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const n = Math.round(distance * (big ? 4 : 2.5) * density);
    const w = big ? 1.2 : 0.9;
    const dx = (to.x - from.x) / distance;
    const dz = (to.z - from.z) / distance;
    const S = [];
    for (let index = 0; index < n; index++) {
      S.push({ k: (index + Math.random()) / n, done: false });
    }
    let t = 0;
    this._run(null, distance / speed + 0.05, (k, dt) => {
      t += dt;
      const front = (t * speed) / distance;
      for (const s of S) {
        if (!s.done && s.k <= front) {
          s.done = true;
          const side = R(-0.5, 0.5) * w;
          const x = from.x + (to.x - from.x) * s.k - dz * side;
          const z = from.z + (to.z - from.z) * s.k + dx * side;
          this.flame(
            x,
            0.03,
            z,
            R(0.45, 0.75) * (big ? 1.3 : 1),
            R(0.8, 1.5) * (big ? 1.5 : 1),
            R(0.6, 1.1),
            dx * 0.8,
            R(0.2, 0.7),
            dz * 0.8,
            0.3,
          );
          if (Math.random() < 0.5) {
            this.fx.add.spawn(
              x,
              0.3,
              z,
              R(-1, 1),
              R(1, 3),
              R(-1, 1),
              R(0.4, 0.9),
              R(0.05, 0.09),
              0.02,
              [1, 0.45, 0.1, 1],
              [1, 0.1, 0.01, 0],
              2,
            );
          }
        }
      }
    });
    // a scorched stripe along the line
    const steps = Math.max(1, Math.round(distance / (w * 1.6)));
    for (let index = 0; index < steps; index++) {
      const k = (index + 0.5) / steps;
      setTimeout(
        () =>
          this.scorch(
            { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k },
            w * 0.95,
            big ? 3.2 : 2.4,
            1.1,
          ),
        ((k * distance) / speed) * 1000,
      );
    }
  }

  // drawing a fire arrow: embers pulled into the arrowhead, a small flame catching on it
  charge(p, dur = 0.22, n = 20) {
    for (let index = 0; index < n; index++) {
      const a = Math.random() * TAU;
      const b = R(-0.6, 0.9);
      const r = R(0.4, 0.75);
      const life = R(dur * 0.6, dur);
      const sx = p.x + Math.cos(a) * Math.cos(b) * r;
      const sy = p.y + Math.sin(b) * r;
      const sz = p.z + Math.sin(a) * Math.cos(b) * r;
      this.fx.add.spawn(
        sx,
        sy,
        sz,
        (p.x - sx) / life,
        (p.y - sy) / life,
        (p.z - sz) / life,
        life,
        R(0.05, 0.09),
        0.12,
        [1, 0.2, 0.02, 0.3],
        [1, 0.5, 0.15, 1],
      );
    }
    this.flame(p.x, p.y - 0.08, p.z, 0.22, 0.4, dur + 0.15, 0, 0.2, 0, 0.6);
    this.light(p.x, p.y, p.z, 8);
  }

  // a fire arrow in flight: its head burns, trailing flame and embers
  arrowTick(p, heavy) {
    this.flame(p.x, p.y - 0.06, p.z, heavy ? 0.3 : 0.2, heavy ? 0.45 : 0.3, R(0.12, 0.22), 0, 0.3, 0, 0.6);
    if (Math.random() < (heavy ? 0.9 : 0.6)) {
      this.fx.add.spawn(
        p.x,
        p.y,
        p.z,
        R(-0.3, 0.3),
        R(0.3, 1),
        R(-0.3, 0.3),
        R(0.3, 0.6),
        R(0.05, 0.08),
        0.02,
        [1, 0.45, 0.1, 1],
        [1, 0.1, 0.01, 0],
        1,
      );
    }
  }

  // a fire arrow landing (a plain shot under Kindle, the arrows inside the skills)
  hit(p, heavy = false) {
    for (let index = 0; index < (heavy ? 7 : 4); index++) {
      this.flame(
        p.x + R(-0.25, 0.25),
        Math.max(0.02, p.y - 0.5),
        p.z + R(-0.25, 0.25),
        R(0.3, 0.5),
        R(0.5, 0.9),
        R(0.3, 0.55),
        R(-0.4, 0.4),
        R(0.4, 1),
        R(-0.4, 0.4),
        0.3,
      );
    }
    this.embers(p, heavy ? 16 : 9, 2.5, 3);
    this.light(p.x, p.y, p.z, heavy ? 16 : 10);
  }

  // Phoenix Arrow: a bird of flame, wings beating, flying from → to; the line behind it bursts into flame
  phoenix(from, to, style, width, speed = 30) {
    const distance = from.distanceTo(to);
    const dir = to.clone().sub(from).normalize();
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    const p = new THREE.Vector3();
    this._run(null, distance / speed, k => {
      p.lerpVectors(from, to, k);
      this.flame(p.x, p.y - 0.25, p.z, 0.55, 0.8, 0.16, dir.x * 4, 0.5, dir.z * 4, 0.9); // the body
      plumage(this, style, p, side, dir, width, k);
      // the tail
      for (let j = 0; j < 3; j++) {
        const u = R(0.3, 1.6);
        this.flame(
          p.x - dir.x * u * 1.4 + R(-0.15, 0.15),
          p.y - 0.3,
          p.z - dir.z * u * 1.4 + R(-0.15, 0.15),
          0.35,
          0.55,
          0.3,
          -dir.x,
          0.6,
          -dir.z,
          0.2,
        );
      }
      this.light(p.x, p.y, p.z, 26);
    });
    this.line(from, to, true, speed, 0.55);
  }

  // Meteor Arrow: a burning circle marks the spot, then a flaming rock comes down on it after `delay` seconds
  meteor(at, delay, r, style) {
    const mark = new THREE.ShaderMaterial({
      vertexShader: PLAIN_VERT,
      fragmentShader: SIGIL_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTex: { value: sigil() }, uA: { value: 0 }, uTime: this.uTime },
    });
    const ring = new THREE.Mesh(GROUND, mark);
    ring.position.set(at.x, 0.045, at.z);
    ring.renderOrder = 3;
    this._run(
      ring,
      delay,
      k => {
        ring.scale.setScalar(2 * r * (0.4 + 0.6 * k));
        ring.rotation.y = k * 2;
        mark.uniforms.uA.value = 0.5 + 0.5 * k;
      },
      [mark],
    );
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x2a1c14,
      roughness: 0.9,
      emissive: 0xff5a10,
      emissiveIntensity: 1.6,
      flatShading: true,
    });
    const rock = new THREE.Mesh(ROCK, rockMat);
    rock.scale.setScalar(1.1);
    const from = new THREE.Vector3(at.x - 5, 16, at.z + 3.5);
    const to = new THREE.Vector3(at.x, 0.6, at.z);
    this._run(
      rock,
      delay,
      k => {
        rock.position.lerpVectors(from, to, k * k);
        rock.rotation.x += 0.25;
        rock.rotation.z += 0.15;
        const position = rock.position;
        fallingCinders(this, style, position, k);
        this.flame(position.x, position.y - 0.6, position.z, 1.3, 1.6, 0.14, 0, 1, 0, 0.8); // the burning shell
        // its tail
        for (let j = 0; j < 3; j++) {
          const u = R(0.2, 1);
          this.flame(
            position.x - (to.x - from.x) * 0.06 * u * 3,
            position.y - (to.y - from.y) * 0.06 * u * 3 - 0.5,
            position.z - (to.z - from.z) * 0.06 * u * 3,
            0.8 * (1.2 - u),
            1.1 * (1.2 - u),
            0.28,
            0,
            0.5,
            0,
            0.3,
          );
        }
        this.fx.norm.spawn(
          position.x,
          position.y,
          position.z,
          0,
          0.3,
          0,
          R(1, 1.6),
          0.45,
          1.3,
          [0.12, 0.1, 0.09, 0.5],
          [0.3, 0.3, 0.3, 0],
        );
        this.light(position.x, position.y, position.z, 22);
      },
      [rockMat],
    );
  }

  // rocks thrown out of the crater
  debris(pos, n = 12) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x2a1c14,
      roughness: 0.9,
      emissive: 0xff4a08,
      emissiveIntensity: 1.1,
      flatShading: true,
    });
    const mesh = new THREE.InstancedMesh(ROCK, mat, n);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    const S = [];
    const rotation = new THREE.Quaternion();
    const e = new THREE.Euler();
    const matrix = new THREE.Matrix4();
    const sc = new THREE.Vector3();
    for (let index = 0; index < n; index++) {
      const a = Math.random() * TAU;
      const sp = R(2, 6);
      S.push({
        p: new THREE.Vector3(pos.x, 0.5, pos.z),
        v: new THREE.Vector3(Math.cos(a) * sp, R(3, 7), Math.sin(a) * sp),
        r: R(0, 6),
        s: R(0.12, 0.3),
        down: false,
      });
    }
    this._run(
      mesh,
      1.6,
      (k, dt) => {
        for (let index = 0; index < n; index++) {
          const s = S[index];
          if (!s.down) {
            s.v.y -= 16 * dt;
            s.p.addScaledVector(s.v, dt);
            s.r += dt * 8;
            if (s.p.y <= s.s * 0.4) {
              s.p.y = s.s * 0.4;
              s.down = true;
            } else if (Math.random() < 0.3) this.flame(s.p.x, s.p.y - 0.1, s.p.z, 0.2, 0.3, 0.2, 0, 0.3, 0, 0.4);
          }
          matrix.compose(
            s.p,
            rotation.setFromEuler(e.set(s.r, s.r * 0.7, 0)),
            sc.setScalar(s.s * (k > 0.75 ? (1 - k) / 0.25 : 1)),
          );
          mesh.setMatrixAt(index, matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mat.emissiveIntensity = 1.1 * (1 - k);
      },
      [mat, mesh],
    );
  }

  // Kindle: a pillar of fire round the archer
  pillar(pos) {
    this.ring(pos, 0.8, 12, 1.3, 0.9, 0.4);
    for (let index = 0; index < 4; index++) {
      this.flame(
        pos.x + R(-0.3, 0.3),
        0.05,
        pos.z + R(-0.3, 0.3),
        R(0.5, 0.8),
        R(2, 3),
        R(0.4, 0.7),
        0,
        R(1.5, 3),
        0,
        0.6,
      );
    }
    this.embers({ x: pos.x, y: 0.6, z: pos.z }, 30, 1.5, 6);
    this.wave(pos, 2.2, 0.35);
    this.light(pos.x, 1.5, pos.z, 30);
  }

  // while Kindle lasts: a fire sigil turning at the archer's feet and small flames round them. `key` is anything that
  // stays the same for that archer (their position object); it fades when no longer called
  sigil(key, pos, dt) {
    let K = this.keep.get(key);
    if (!K) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: PLAIN_VERT,
        fragmentShader: SIGIL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTex: { value: sigil() }, uA: { value: 0.55 }, uTime: this.uTime },
      });
      const obj = new THREE.Mesh(GROUND, mat);
      obj.scale.setScalar(1.9);
      obj.renderOrder = 3;
      this.scene.add(obj);
      K = { obj, dispose: () => mat.dispose(), seen: 0 };
      this.keep.set(key, K);
    }
    K.seen = this.time;
    K.obj.position.set(pos.x, 0.05, pos.z);
    K.obj.rotation.y = this.time * 0.8;
    if (Math.random() < dt * 14) {
      const a = Math.random() * TAU;
      this.flame(
        pos.x + Math.cos(a) * 0.62,
        0.03,
        pos.z + Math.sin(a) * 0.62,
        0.22,
        R(0.35, 0.6),
        R(0.35, 0.6),
        0,
        0.4,
        0,
        0.2,
      );
    }
  }

  // Flame Vault: fire bursting out where the archer springs from, and a trail of fire behind them in the air
  launch(pos) {
    this.ring(pos, 0.9, 12, 1.1, 0.7, 2.2);
    this.wave(pos, 2.6, 0.35);
    this.embers({ x: pos.x, y: 0.4, z: pos.z }, 26, 3, 4);
    this.light(pos.x, 1, pos.z, 30);
  }

  trail(p) {
    this.flame(
      p.x + R(-0.15, 0.15),
      p.y + R(0.3, 1.0),
      p.z + R(-0.15, 0.15),
      R(0.35, 0.55),
      R(0.5, 0.8),
      R(0.2, 0.35),
      0,
      0.3,
      0,
      0.4,
    );
    if (Math.random() < 0.6) {
      this.fx.add.spawn(
        p.x,
        p.y + 0.6,
        p.z,
        R(-0.6, 0.6),
        R(0.2, 1),
        R(-0.6, 0.6),
        R(0.4, 0.8),
        R(0.05, 0.08),
        0.02,
        [1, 0.45, 0.1, 1],
        [1, 0.1, 0.01, 0],
        1.5,
      );
    }
  }

  land(pos) {
    this.wave(pos, 2.2, 0.3);
    this.embers({ x: pos.x, y: 0.2, z: pos.z }, 16, 2.5, 2.5);
  }

  // a lasting fire patch (zone 'fire'): call every frame it's on. Flames all through it and a wall of flame round its
  // rim; `fade` 0-1 lets it catch and die down
  ground(x, z, r, dt, fade) {
    const area = r * r;
    const rim = TAU * r;
    let k = dt * area * 2.6 * fade;
    while (k > 0) {
      if (Math.random() < k) {
        const a = Math.random() * TAU;
        const d = Math.sqrt(Math.random()) * r * 0.85;
        this.flame(
          x + Math.cos(a) * d,
          0.02,
          z + Math.sin(a) * d,
          R(0.45, 0.75),
          R(0.7, 1.3),
          R(0.5, 0.9),
          0,
          R(0.1, 0.5),
          0,
          0.2,
        );
      }
      k -= 1;
    }
    k = dt * rim * 5 * fade;
    while (k > 0) {
      if (Math.random() < k) {
        const a = Math.random() * TAU;
        const d = r * R(0.92, 1.04);
        this.flame(
          x + Math.cos(a) * d,
          0.02,
          z + Math.sin(a) * d,
          R(0.5, 0.8),
          R(1.1, 1.8),
          R(0.45, 0.8),
          0,
          R(0.2, 0.6),
          0,
          0.35,
        );
      }
      k -= 1;
    }
    if (Math.random() < dt * 3 * fade) {
      this.fx.norm.spawn(
        x + R(-r, r) * 0.6,
        1.2,
        z + R(-r, r) * 0.6,
        R(-0.2, 0.2),
        R(0.5, 1),
        R(-0.2, 0.2),
        R(1.5, 2.5),
        0.6,
        1.8,
        [0.12, 0.1, 0.09, 0.35],
        [0.3, 0.3, 0.3, 0],
        -0.05,
        0.4,
      );
    }
    if (Math.random() < dt * 6) this.light(x, 1, z, 12 * fade);
  }

  // a burning creature: flames licking up its body (r: its half-width, h: its height), smoke off the top
  body(p, r, h, dt) {
    if (Math.random() < dt * (10 + 14 * r)) {
      const a = Math.random() * TAU;
      const d = R(0, r * 0.7);
      this.flame(
        p.x + Math.cos(a) * d,
        h * R(0.15, 0.7),
        p.z + Math.sin(a) * d,
        R(0.3, 0.5) * (0.6 + r),
        R(0.45, 0.8) * (0.5 + h * 0.4),
        R(0.3, 0.55),
        0,
        R(0.3, 0.8),
        0,
        0.25,
      );
    }
    if (Math.random() < dt * 3) {
      this.fx.norm.spawn(
        p.x,
        h + 0.2,
        p.z,
        R(-0.1, 0.1),
        R(0.5, 0.9),
        R(-0.1, 0.1),
        R(1, 1.8),
        0.25,
        0.7,
        [0.15, 0.13, 0.12, 0.35],
        [0.3, 0.3, 0.3, 0],
        -0.05,
        0.5,
      );
    }
  }
}
