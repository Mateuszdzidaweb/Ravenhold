// GPU point-sprite particles (fire, smoke, gunpowder, blood), decals and flashes.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { createTravelMark } from './travel-marks.js';
import { Frost, iceHead, excludeFrostTrail } from './frost.js';
import { createBlizzard } from './blizzard.js';
import { poisonStyle, toxicZone, venomSplash } from './poison-path.js';
import { chargeZone, lightningStyle } from './lightning-path.js';
import { WAVE_LEAD } from '../../shared/skills.js';
import { Fire } from './fire.js';
import { Lightning } from './lightning.js';
import { Earth } from './earth.js';

const DARK = THEME.id === 'dark';
// Forked Volley's arrows' streaks (arrow)
const TAIL = new THREE.Vector3();
const O_TAIL = { w: 0.045, life: 0.05, br: 0, rough: 0.09 };

const VERT = `
attribute float aSize; attribute vec4 aColor; varying vec4 vColor; uniform float uScale; uniform float uPersp;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
  float dz = -mv.z, sz = aSize * uScale * (uPersp > 0.5 ? 1.0 / max(0.1, dz) : 1.0);
  // particles drifting up into the lens (chimney smoke vs. the close camera) would become screen-sized
  if (uPersp > 0.5) { vColor.a *= smoothstep(3.0, 7.0, dz); if (dz < 3.0) sz = 0.0; }
  gl_PointSize = min(sz, 320.0); }`;

const FRAG = `
varying vec4 vColor; uniform sampler2D uTex;
void main(){ float a = texture2D(uTex, gl_PointCoord).a; if (vColor.a * a < 0.004) discard; gl_FragColor = vec4(vColor.rgb, vColor.a * a); }`;

class Pool {
  constructor(max, blending, tex, scaleU) {
    this.max = max;
    this.n = 0;
    this.p = new Float32Array(max * 3);
    this.v = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.ml = new Float32Array(max);
    this.s0 = new Float32Array(max);
    this.s1 = new Float32Array(max);
    this.c0 = new Float32Array(max * 4);
    this.c1 = new Float32Array(max * 4);
    this.g = new Float32Array(max);
    this.drag = new Float32Array(max);
    const geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.BufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.aSize = new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.aPos);
    geo.setAttribute('aColor', this.aCol);
    geo.setAttribute('aSize', this.aSize);
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: { uScale: scaleU, uPersp: Effects.persp, uTex: { value: tex } },
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  spawn(x, y, z, vx, vy, vz, life, s0, s1, c0, c1, g = 0, drag = 0) {
    if (this.n >= this.max) return;
    const i = this.n++;
    this.p.set([x, y, z], i * 3);
    this.v.set([vx, vy, vz], i * 3);
    this.life[i] = 0;
    this.ml[i] = life;
    this.s0[i] = s0;
    this.s1[i] = s1;
    this.c0.set(c0, i * 4);
    this.c1.set(c1, i * 4);
    this.g[i] = g;
    this.drag[i] = drag;
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      if (this.life[i] >= this.ml[i]) {
        // swap-remove
        const j = --this.n;
        if (i !== j) {
          for (const [arr, k] of [
            [this.p, 3],
            [this.v, 3],
            [this.c0, 4],
            [this.c1, 4],
          ]) {
            arr.copyWithin(i * k, j * k, j * k + k);
          }
          for (const arr of [this.life, this.ml, this.s0, this.s1, this.g, this.drag]) {
            arr[i] = arr[j];
          }
        }
        continue;
      }
      const d = Math.max(0, 1 - this.drag[i] * dt);
      this.v[i * 3] *= d;
      this.v[i * 3 + 1] = this.v[i * 3 + 1] * d - this.g[i] * dt;
      this.v[i * 3 + 2] *= d;
      this.p[i * 3] += this.v[i * 3] * dt;
      this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt;
      this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      i++;
    }
    const array = this.aPos.array;
    const C = this.aCol.array;
    const S = this.aSize.array;
    for (let k = 0; k < this.n; k++) {
      const t = this.life[k] / this.ml[k];
      array[k * 3] = this.p[k * 3];
      array[k * 3 + 1] = this.p[k * 3 + 1];
      array[k * 3 + 2] = this.p[k * 3 + 2];
      for (let c = 0; c < 4; c++) {
        C[k * 4 + c] = this.c0[k * 4 + c] + (this.c1[k * 4 + c] - this.c0[k * 4 + c]) * t;
      }
      if (t < 0.1) C[k * 4 + 3] *= t / 0.1;
      S[k] = this.s0[k] + (this.s1[k] - this.s0[k]) * t;
    }
    this.points.geometry.setDrawRange(0, this.n);
    this.aPos.needsUpdate = this.aCol.needsUpdate = this.aSize.needsUpdate = true;
  }
}

const R = (a, b) => a + Math.random() * (b - a);

// free a finished effect: every geometry and material in it (arrowheads, glows, tracers used to stay on the GPU),
// except shapes marked shared (frost.js crystals)
function free(obj) {
  obj.traverse(part => {
    if (!part.userData.sharedGeo) part.geometry?.dispose();
    if (!part.userData.sharedMat) {
      for (const m of Array.isArray(part.material) ? part.material : part.material ? [part.material] : []) {
        m.dispose();
      }
    }
  });
}

// Arrows: every shot used to make its own shaft, tip and glow and free them when it
// landed. Freeing the last material of a kind frees its shader too, so the next shot compiled it again: about one
// shader compile a second while an archer fought (~1.5 ms each, a small hitch). Now they share these.
const ARROW = {
  shaft: [0.7, 0.9].map(len => new THREE.CylinderGeometry(0.012, 0.012, len, 4).rotateX(Math.PI / 2)),
  tip: new THREE.ConeGeometry(0.03, 0.1, 4).rotateX(Math.PI / 2),
  glow: [0.06, 0.09].map(r => new THREE.SphereGeometry(r, 8, 6)),
  shaftMat: new THREE.MeshBasicMaterial({ color: 0x3a2a1a }),
  tipMat: new THREE.MeshBasicMaterial({ color: 0x999999 }),
  glowMats: new Map(),
  softMats: new Map(),
  lance: new THREE.CylinderGeometry(0.04, 0.0, 1.35, 6).rotateX(Math.PI / 2),
  lanceSoft: new THREE.CylinderGeometry(0.13, 0.0, 1.15, 8).rotateX(Math.PI / 2),
}; // a Pierce gem's tail of light behind the head (wide at the head, to a point behind)

const PRING = new THREE.RingGeometry(0.7, 1, 32); // pierceRing's shape, shared

const shared = m => {
  m.userData.sharedGeo = true;
  m.userData.sharedMat = true;
  return m;
};

// ---- the warrior's effects: shared shapes scaled per use (sweeps, rings, a
// shell, the crack decal's plane), each effect's own MeshBasicMaterial (the program is shared, so nothing compiles
// mid-fight)
const WARC = {
  core: new THREE.RingGeometry(0.9, 1, 40, 1, -1.15, 2.3).rotateX(-Math.PI / 2),
  glow: new THREE.RingGeometry(0.55, 1, 40, 1, -1.15, 2.3).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2),
  disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
  shell: new THREE.SphereGeometry(1, 20, 12),
  plane: new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
};

// cracked ground (Ground Slam, Leap Slam's landing): dark jagged cracks from the centre with branches, drawn once
let crackT = null;

function crackTex() {
  if (crackT) return crackT;
  const N = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = N;
  const context = canvas.getContext('2d');
  context.translate(N / 2, N / 2);
  const rad = context.createRadialGradient(0, 0, 4, 0, 0, N * 0.5);
  rad.addColorStop(0, 'rgba(30,21,14,0.6)');
  rad.addColorStop(0.3, 'rgba(30,21,14,0.22)');
  rad.addColorStop(1, 'rgba(30,21,14,0)');
  context.fillStyle = rad;
  context.fillRect(-N / 2, -N / 2, N, N);
  context.strokeStyle = 'rgba(22,14,9,0.82)';
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const todo = [];
  for (let index = 0; index < 9; index++) {
    todo.push([0, 0, (index / 9) * 6.28 + Math.random() * 0.5, N * (0.22 + Math.random() * 0.2), 3, 2]);
  }
  while (todo.length) {
    let [x, y, a, len, w, depth] = todo.pop();
    context.lineWidth = w;
    context.beginPath();
    context.moveTo(x, y);
    for (let index = 1; index <= 6; index++) {
      a += (Math.random() - 0.5) * 0.8;
      x += (Math.cos(a) * len) / 6;
      y += (Math.sin(a) * len) / 6;
      context.lineWidth = w * (1 - index / 8);
      context.lineTo(x, y);
      context.stroke();
      context.beginPath();
      context.moveTo(x, y);
      if (depth > 0 && index === 3 && Math.random() < 0.7) {
        todo.push([x, y, a + (Math.random() < 0.5 ? 0.8 : -0.8), len * 0.45, w * 0.6, depth - 1]);
      }
    }
  }
  crackT = new THREE.CanvasTexture(canvas);
  crackT.colorSpace = THREE.SRGBColorSpace;
  return crackT;
}

function glowMat(col) {
  let m = ARROW.glowMats.get(col);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col).multiplyScalar(2.4),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ARROW.glowMats.set(col, m);
  }
  return m;
}

// (a faint, wide glow)
function softMat(col) {
  let m = ARROW.softMats.get(col);
  if (!m) {
    m = new THREE.MeshBasicMaterial({
      color: new THREE.Color(col).multiplyScalar(1.6),
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    ARROW.softMats.set(col, m);
  }
  return m;
}

export class Effects {
  static persp = { value: 0 };

  constructor(scene, T) {
    this.scene = scene;
    this.uScale = { value: 40 };
    this.add = new Pool(3000, THREE.AdditiveBlending, T.soft, this.uScale);
    this.norm = new Pool(2500, THREE.NormalBlending, T.soft, this.uScale);
    scene.add(this.add.points, this.norm.points);
    (scene.userData.noAO ||= []).push(this.add.points, this.norm.points);
    this.emitters = [];
    this.acc = new Map();
    this.flash = new THREE.PointLight(0xffc070, 0, 10, 1.6);
    scene.add(this.flash);
    this.transients = [];
    // shader keepers: one far-away, never-seen mesh for each kind of plain material the short effects use (shock rings,
    // slashes, warning circles, tracers, the arrows). Compiled with the rest at load, they keep those shaders alive
    // between effects, so a fight never compiles one again
    {
      const geometry = new THREE.PlaneGeometry(0.01, 0.01);
      const keep = [
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }),
      ];
      for (const m of keep) {
        const mesh = new THREE.Mesh(geometry, m);
        mesh.position.y = -500;
        scene.add(mesh);
      }
      const l = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0.01, 0)]),
        new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true }),
      );
      l.position.y = -500;
      scene.add(l);
      for (const m of [ARROW.shaftMat]) {
        const mesh = new THREE.Mesh(geometry, m);
        mesh.position.y = -500;
        scene.add(mesh);
      }
    }
    this.frost = new Frost(this); // the Frost path's ice (frost.js)
    this.fire = new Fire(this); // the Fire path's flames (fire.js); this.camera is set by main.js
    this.light = new Lightning(this); // the Lightning path's bolts, rod, orb and rune (lightning.js, Dark fantasy)
    // the warrior's Earthbreaker way: cracks, spikes, eruptions, the maul (earth.js, Dark fantasy)
    this.earth = new Earth(this);
    // click marker + target rings
    this.marker = createTravelMark();
    this.markerT = 1;
    scene.add(this.marker);
    const geometry = new THREE.RingGeometry(0.55, 0.66, 48, 1, 0, Math.PI * 1.7);
    geometry.rotateX(-Math.PI / 2);
    this.targetRing = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.targetRing.visible = false;
    scene.add(this.targetRing);
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.62, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.6, depthWrite: false }),
    );
    this.hoverRing.visible = false;
    scene.add(this.hoverRing);
  }

  setScale(pxPerUnit, persp = false) {
    this.uScale.value = pxPerUnit;
    Effects.persp.value = persp ? 1 : 0;
  }

  setEmitters(list) {
    this.emitters = list;
  }

  clickAt(x, z, color = 0xffd478) {
    this.marker.position.set(x, 0.04, z);
    this.marker.material.color.set(color);
    this.markerT = 0;
  }

  muzzle(from, to) {
    const dir = to.clone().sub(from).normalize();
    for (let index = 0; index < 10; index++) {
      const v = dir.clone().multiplyScalar(R(2, 7));
      this.add.spawn(
        from.x,
        from.y,
        from.z,
        v.x + R(-1, 1),
        v.y + R(-0.5, 1),
        v.z + R(-1, 1),
        R(0.06, 0.14),
        R(0.4, 0.7),
        0.1,
        [1, 0.85, 0.5, 1],
        [1, 0.4, 0.1, 0],
      );
    }
    for (let index = 0; index < 16; index++) {
      const v = dir.clone().multiplyScalar(R(0.5, 2.5));
      this.norm.spawn(
        from.x,
        from.y,
        from.z,
        v.x + R(-0.3, 0.3),
        v.y + R(0.2, 0.8),
        v.z + R(-0.3, 0.3),
        R(1.2, 2.4),
        R(0.3, 0.5),
        R(1.4, 2.2),
        [0.85, 0.85, 0.82, 0.55],
        [0.7, 0.7, 0.7, 0],
        -0.15,
        1.5,
      );
    }
    this.flash.color.set(0xffc070);
    this.flash.position.copy(from);
    this.flash.intensity = 30;
    // tracer
    const g = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(
      g,
      new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending }),
    );
    this.scene.add(line);
    this.transients.push({ obj: line, t: 0, dur: 0.12 });
    this.sparks(to, 10);
  }

  // travelling magic missile with a sparkling trail and an impact burst
  bolt(from, to, hex = 0x9a7aff) {
    const colour = new THREE.Color(hex);
    const col = [colour.r, colour.g, colour.b, 1];
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8),
      new THREE.MeshBasicMaterial({ color: colour.clone().multiplyScalar(3), transparent: true }),
    );
    orb.position.copy(from);
    this.scene.add(orb);
    const dist = from.distanceTo(to);
    const dur = Math.max(0.12, dist / 26);
    this.flash.color.set(hex);
    this.flash.position.copy(from);
    this.flash.intensity = 20;
    this.transients.push({
      obj: orb,
      t: 0,
      dur,
      onUpdate: k => {
        orb.position.lerpVectors(from, to, k);
        orb.position.y += Math.sin(k * Math.PI) * 0.4;
        for (let index = 0; index < 3; index++) {
          this.add.spawn(
            orb.position.x,
            orb.position.y,
            orb.position.z,
            R(-0.5, 0.5),
            R(-0.2, 0.5),
            R(-0.5, 0.5),
            R(0.25, 0.5),
            0.3,
            0.02,
            col,
            [colour.r, colour.g, colour.b, 0],
          );
        }
        this.flash.position.copy(orb.position);
        this.flash.intensity = 14;
      },
      onEnd: () => {
        for (let index = 0; index < 40; index++) {
          this.add.spawn(
            to.x,
            to.y,
            to.z,
            R(-4, 4),
            R(-1, 4),
            R(-4, 4),
            R(0.3, 0.6),
            0.25,
            0.03,
            [1, 1, 1, 1],
            [colour.r, colour.g, colour.b, 0],
            2,
            2,
          );
        }
        this.flash.position.copy(to);
        this.flash.intensity = 35;
      },
    });
  }

  // arrow / crossbow bolt flying from a to b; returns it. o: tail (a lightning streak trailing behind it, Forked
  // Volley's arrows), and the gems' looks: ghost (a phantom arrow, shaft and head all glow in col, a spectral wake
  // behind it: a Multiply gem's second arrow), wake (the wake alone), lance (a long tail of light behind the head: a
  // Pierce gem), via (it flies a curve through that point: a Return gem's way back) with spin (turning end over end)
  // and speed (m/s, 32), catchFx (it ends in a hand: a flare there, no impact)
  arrow(from, to, heavy = false, col = 0xffe2a0, el = null, o = null) {
    const len = heavy ? 0.9 : 0.7;
    const ghost = !!o?.ghost;
    const icy = el === 'frost' && DARK;
    const gm = ghost || icy ? glowMat(col) : null;
    const m = shared(new THREE.Mesh(ARROW.shaft[heavy ? 1 : 0], gm || ARROW.shaftMat));
    this.scene.add(m);
    const tip = shared(new THREE.Mesh(ARROW.tip, gm || ARROW.tipMat));
    tip.position.z = len / 2;
    m.add(tip);
    const distance = from.distanceTo(to);
    const dur = Math.max(0.08, distance / (o?.speed || 32));
    const colour = new THREE.Color(col);
    // a crystal head
    if (icy) excludeFrostTrail(this.scene, m);
    if (icy && !ghost) {
      const h = iceHead(heavy);
      h.position.z = len / 2 + 0.05;
      m.add(h);
      tip.visible = false;
    }
    if (el || ghost) {
      // an element arrow: its head glows in the element's colour
      const glow = shared(new THREE.Mesh(ARROW.glow[heavy || ghost ? 1 : 0], glowMat(col)));
      glow.position.z = len / 2 + 0.03;
      m.add(glow);
    }
    if (o?.lance) {
      const L = shared(new THREE.Mesh(ARROW.lance, glowMat(col)));
      L.position.z = len / 2 - 0.62;
      m.add(L);
      const S = shared(new THREE.Mesh(ARROW.lanceSoft, softMat(col)));
      S.position.z = len / 2 - 0.5;
      m.add(S);
    }
    m.position.copy(from);
    m.lookAt(to);
    const FIRE = el === 'fire' && DARK && !ghost; // a burning head of real flame (fire.js)
    const back =
      o?.tail && DARK
        ? to
            .clone()
            .sub(from)
            .normalize()
            .multiplyScalar(-Math.min(0.9, distance * 0.6))
        : null;
    const via = o?.via || null;
    const wake = ghost || !!o?.wake;
    let spin = 0;
    this.transients.push({
      obj: m,
      t: 0,
      dur,
      onUpdate: k => {
        // along the curve, nose along it
        if (via) {
          const a = 1 - k;
          const position = m.position;
          position.set(
            a * a * from.x + 2 * a * k * via.x + k * k * to.x,
            a * a * from.y + 2 * a * k * via.y + k * k * to.y,
            a * a * from.z + 2 * a * k * via.z + k * k * to.z,
          );
          // (spin: tumbling end over end, as a thrown blade)
          TAIL.set(
            a * (via.x - from.x) + k * (to.x - via.x),
            a * (via.y - from.y) + k * (to.y - via.y),
            a * (via.z - from.z) + k * (to.z - via.z),
          ).add(position);
          m.lookAt(TAIL);
          if (o.spin) m.rotateX((spin += 0.6));
        } else {
          m.position.lerpVectors(from, to, k);
          m.position.y += Math.sin(k * Math.PI) * distance * 0.03;
        }
        o?.current?.(k);
        // (a fresh one each frame, gone in a few)
        if (back) this.light.bolt(TAIL.copy(m.position).add(back), m.position, O_TAIL);
        // (the wake lingers along the curve)
        if (wake) {
          for (let index = 0; index < 3; index++) {
            this.add.spawn(
              m.position.x + R(-0.06, 0.06),
              m.position.y + R(-0.06, 0.06),
              m.position.z + R(-0.06, 0.06),
              R(-0.2, 0.2),
              R(-0.05, 0.3),
              R(-0.2, 0.2),
              ghost ? R(0.3, 0.5) : R(0.45, 0.7),
              ghost ? 0.22 : 0.2,
              0.02,
              [colour.r, colour.g, colour.b, 0.6],
              [colour.r, colour.g, colour.b, 0],
            );
          }
        } else if (FIRE) {
          this.fire.arrowTick(m.position, heavy);
        } else if (o?.venomTrail) {
          o.venomTrail(k);
        } else if (el === 'lightning' && DARK) {
          // crackling (lightning.js)
          this.light.arrowTick(m.position, heavy);
        } else if (el) {
          this.trail(m.position, el, heavy);
        } else if (heavy || Math.random() < 0.5) {
          this.add.spawn(
            m.position.x,
            m.position.y,
            m.position.z,
            0,
            0,
            0,
            0.25,
            heavy ? 0.25 : 0.12,
            0.02,
            [colour.r, colour.g, colour.b, 0.8],
            [colour.r, colour.g, colour.b, 0],
          );
        }
      },
      onEnd: () => {
        if (o?.catchFx) {
          this.castFlash(to, el);
          return this.sparks(to, 6);
        }
        if (FIRE) {
          this.fire.hit(to, heavy);
          return this.earth.vfx?.elem(to, TAIL.copy(to).sub(from).setY(0).normalize(), 'fire', heavy);
        }
        return el
          ? this.impact(to, el, heavy, ghost ? null : TAIL.copy(to).sub(from).setY(0).normalize())
          : this.sparks(to, heavy ? 12 : 5);
      },
    }); // (Dark: the kit's particles too, quake-vfx.js elem)
    return m;
  }

  // a Pierce gem's arrow punching through an enemy (and a Return gem's turn): a ring in the colour bursts out round the
  // shaft, facing the flight
  pierceRing(p, dir, col, r = 0.9, dur = 0.28) {
    const mesh = new THREE.Mesh(
      PRING,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(1.8),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.userData.sharedGeo = true;
    mesh.position.copy(p);
    mesh.lookAt(p.x + dir.x, p.y + dir.y, p.z + dir.z);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: k => {
        const e = 1 - (1 - k) ** 2;
        mesh.scale.setScalar(0.2 + e * r);
        mesh.material.opacity = 0.9 * (1 - k);
      },
    });
    for (let index = 0; index < 8; index++) {
      const colour = new THREE.Color(col);
      this.add.spawn(
        p.x,
        p.y,
        p.z,
        R(-1.5, 1.5),
        R(-0.5, 1.5),
        R(-1.5, 1.5),
        R(0.15, 0.3),
        0.1,
        0.02,
        [colour.r, colour.g, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        4,
      );
    }
  }

  // a Rot gem's hit on a poisoned enemy (events.js, the hit event's rot: its stacks of poison): a burst of spores, more
  // the more stacks, dark drips flung out and a few sick-green glints, a puff of spores drifting up
  rotBurst(p, n = 1) {
    for (let index = 0; index < 8 + 5 * n; index++) {
      this.norm.spawn(
        p.x + R(-0.2, 0.2),
        p.y + R(-0.3, 0.3),
        p.z + R(-0.2, 0.2),
        R(-1.6, 1.6),
        R(0.2, 1.8),
        R(-1.6, 1.6),
        R(0.5, 0.9),
        R(0.1, 0.18),
        0.03,
        [0.42, 0.5, 0.14, 0.95],
        [0.25, 0.3, 0.08, 0],
        5,
        1.5,
      );
    }
    for (let index = 0; index < 3 + 2 * n; index++) {
      this.add.spawn(
        p.x,
        p.y,
        p.z,
        R(-1, 1),
        R(0.5, 2),
        R(-1, 1),
        R(0.3, 0.5),
        0.1,
        0.02,
        [0.6, 0.95, 0.3, 1],
        [0.3, 0.6, 0.1, 0],
        3,
      );
    }
    this.norm.spawn(
      p.x,
      p.y - 0.2,
      p.z,
      0,
      0.25,
      0,
      0.8,
      0.35 + 0.08 * n,
      1.1,
      [0.4, 0.46, 0.16, 0.4],
      [0.35, 0.4, 0.14, 0],
      0,
      1,
    );
  }

  // a small glowing sphere in a colour, its shapes shared (a Fuse gem's embers, events.js)
  ember(col, big = false) {
    return shared(new THREE.Mesh(ARROW.glow[big ? 1 : 0], glowMat(col)));
  }

  // what an element arrow leaves behind in flight
  trail(p, el, heavy) {
    const n = heavy ? 3 : 2;
    for (let index = 0; index < n; index++) {
      if (el === 'fire') {
        this.add.spawn(
          p.x + R(-0.04, 0.04),
          p.y,
          p.z + R(-0.04, 0.04),
          R(-0.2, 0.2),
          R(0.4, 1.1),
          R(-0.2, 0.2),
          R(0.25, 0.45),
          heavy ? R(0.22, 0.34) : R(0.14, 0.22),
          0.03,
          [1, 0.62, 0.22, 0.95],
          [0.85, 0.15, 0.02, 0],
        );
      } else if (el === 'lightning') {
        this.add.spawn(
          p.x + R(-0.12, 0.12),
          p.y + R(-0.12, 0.12),
          p.z + R(-0.12, 0.12),
          R(-1.5, 1.5),
          R(-1, 1),
          R(-1.5, 1.5),
          R(0.06, 0.14),
          0.07,
          0.02,
          [0.92, 0.95, 1, 1],
          [0.5, 0.6, 1, 0],
        );
      } else if (el === 'poison') {
        this.norm.spawn(
          p.x,
          p.y,
          p.z,
          R(-0.1, 0.1),
          R(-0.6, -0.1),
          R(-0.1, 0.1),
          R(0.3, 0.55),
          R(0.07, 0.11),
          0.03,
          [0.6, 0.64, 0.22, 0.9],
          [0.4, 0.44, 0.12, 0],
          4,
        );
      } else if (el === 'frost') {
        this.norm.spawn(
          p.x + R(-0.05, 0.05),
          p.y,
          p.z + R(-0.05, 0.05),
          R(-0.15, 0.15),
          R(-0.1, 0.15),
          R(-0.15, 0.15),
          R(0.35, 0.6),
          R(0.07, 0.12),
          0.02,
          [0.88, 0.93, 0.96, 0.85],
          [0.8, 0.86, 0.9, 0],
        );
        // glittering ice dust off the crystal head
        if (DARK) {
          this.add.spawn(
            p.x + R(-0.08, 0.08),
            p.y + R(-0.08, 0.08),
            p.z + R(-0.08, 0.08),
            R(-0.3, 0.3),
            R(-0.6, 0.1),
            R(-0.3, 0.3),
            R(0.2, 0.4),
            R(0.05, 0.1),
            0.02,
            [0.8, 0.92, 1, 1],
            [0.6, 0.8, 1, 0],
          );
        }
      }
    }
  }

  // an element arrow landing: each element hits differently
  impact(p, el, heavy = false, dir = null) {
    // fire, frost, lightning: the particle kit's hit on top (poison has its own, venom)
    const k = heavy ? 1.6 : 1;
    if (DARK) this.earth.vfx?.elem(p, dir, el, heavy);
    if (el === 'fire') {
      for (let index = 0; index < 14 * k; index++) {
        this.add.spawn(
          p.x,
          p.y,
          p.z,
          R(-2, 2),
          R(0.5, 3),
          R(-2, 2),
          R(0.25, 0.5),
          R(0.2, 0.35),
          0.04,
          [1, 0.7, 0.3, 1],
          [0.9, 0.2, 0.02, 0],
          2,
          1.5,
        );
      }
      this.flash.color.set(0xff8a3a);
      this.flash.position.copy(p);
      this.flash.intensity = Math.max(this.flash.intensity, 14 * k);
    } else if (el === 'lightning' && DARK) {
      this.light.hit(p, heavy);
    } else if (el === 'lightning') {
      for (let index = 0; index < 3; index++) {
        const a = R(0, 6.28);
        const to = p.clone().add(new THREE.Vector3(Math.cos(a) * R(0.5, 1.1), R(-0.6, 0.3), Math.sin(a) * R(0.5, 1.1)));
        this.arc(p, to, true);
      }
    } else if (el === 'poison') {
      for (let index = 0; index < 16 * k; index++) {
        this.norm.spawn(
          p.x,
          p.y,
          p.z,
          R(-1.6, 1.6),
          R(0.5, 2.2),
          R(-1.6, 1.6),
          R(0.4, 0.8),
          R(0.08, 0.14),
          0.04,
          [0.62, 0.66, 0.22, 0.95],
          [0.4, 0.44, 0.12, 0],
          7,
        );
      }
      this.norm.spawn(p.x, p.y, p.z, 0, 0.3, 0, 0.9, 0.3, 1.0, [0.5, 0.54, 0.2, 0.35], [0.45, 0.48, 0.18, 0], 0, 1);
    } else if (el === 'frost') {
      for (let index = 0; index < 12 * k; index++) {
        this.norm.spawn(
          p.x,
          p.y,
          p.z,
          R(-2.5, 2.5),
          R(0, 2),
          R(-2.5, 2.5),
          R(0.3, 0.55),
          R(0.06, 0.11),
          0.02,
          [0.88, 0.94, 0.97, 0.95],
          [0.7, 0.8, 0.86, 0],
          6,
          1,
        );
      }
      this.add.spawn(p.x, p.y, p.z, 0, 0, 0, 0.18, 0.5, 0.05, [0.85, 0.92, 1, 0.6], [0.6, 0.75, 0.9, 0]);
    }
  }

  // the moment of casting: a short flare in the archer's hand
  castFlash(p, el) {
    const colour = new THREE.Color(
      { fire: 0xffa04a, lightning: 0xb8c8ff, poison: 0xa8b04a, frost: 0xd4e4ec }[el] || 0xffe2a0,
    );
    for (let index = 0; index < 18; index++) {
      const a = (index / 18) * 6.28;
      this.add.spawn(
        p.x,
        p.y,
        p.z,
        Math.cos(a) * 1.4,
        R(-0.3, 0.6),
        Math.sin(a) * 1.4,
        R(0.2, 0.35),
        0.12,
        0.02,
        [colour.r, colour.g, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        0,
        3,
      );
    }
    this.flash.color.copy(colour);
    this.flash.position.copy(p);
    this.flash.intensity = Math.max(this.flash.intensity, 10);
  }

  // while an archer's buff lasts: a slow swirl of its element around them
  buffAura(p, el, dt) {
    // Kindle: the fire sigil turning at their feet (p is the same object every frame)
    if (el === 'fire' && DARK) this.fire.sigil(p, p, dt);
    // Stormcaller: arcs flickering round him
    if (el === 'lightning' && DARK) this.light.aura(p, dt);
    if (Math.random() > dt * 22) return;
    const a = performance.now() / 260 + R(0, 6.28);
    const r = R(0.45, 0.65);
    const x = p.x + Math.cos(a) * r;
    const z = p.z + Math.sin(a) * r;
    const y = R(0.2, 1.7);
    if (el === 'fire') {
      this.add.spawn(
        x,
        y,
        z,
        -Math.sin(a) * 0.6,
        R(0.6, 1.4),
        Math.cos(a) * 0.6,
        R(0.4, 0.7),
        R(0.1, 0.16),
        0.02,
        [1, 0.62, 0.22, 0.9],
        [0.9, 0.2, 0.02, 0],
      );
    } else if (el === 'lightning') {
      this.add.spawn(
        x,
        y,
        z,
        -Math.sin(a) * 2,
        R(-0.5, 0.5),
        Math.cos(a) * 2,
        R(0.12, 0.25),
        0.08,
        0.02,
        [0.9, 0.94, 1, 1],
        [0.5, 0.6, 1, 0],
      );
    } else if (el === 'poison') {
      this.norm.spawn(
        x,
        y,
        z,
        0,
        R(-0.4, -0.1),
        0,
        R(0.5, 0.8),
        R(0.07, 0.1),
        0.03,
        [0.6, 0.64, 0.22, 0.85],
        [0.4, 0.44, 0.12, 0],
        3,
      );
    } else if (el === 'frost') {
      this.norm.spawn(
        x,
        y,
        z,
        -Math.sin(a) * 0.4,
        R(-0.1, 0.2),
        Math.cos(a) * 0.4,
        R(0.6, 1),
        R(0.06, 0.1),
        0.02,
        [0.88, 0.93, 0.96, 0.85],
        [0.8, 0.86, 0.9, 0],
      );
    } else if (el === 'fury') {
      // the warrior's Fury buffs: embers climbing round him
      this.add.spawn(
        x,
        y,
        z,
        -Math.sin(a) * 0.8,
        R(0.8, 1.6),
        Math.cos(a) * 0.8,
        R(0.4, 0.7),
        R(0.08, 0.13),
        0.02,
        [1, 0.5, 0.2, 0.9],
        [0.9, 0.25, 0.05, 0],
      );
    } else if (el === 'quake') {
      // Bedrock Roar: stone-gold grit lifting off the ground round him
      this.norm.spawn(
        x,
        R(0.05, 0.4),
        z,
        -Math.sin(a) * 0.3,
        R(0.5, 1.1),
        Math.cos(a) * 0.3,
        R(0.7, 1.1),
        R(0.05, 0.09),
        0.02,
        [0.78, 0.6, 0.3, 0.9],
        [0.45, 0.36, 0.24, 0],
        -0.4,
      );
    } else if (el === 'bulwark') {
      // his Bulwark buffs: pale steel glints drifting up
      this.add.spawn(
        x,
        y,
        z,
        -Math.sin(a) * 0.4,
        R(0.1, 0.4),
        Math.cos(a) * 0.4,
        R(0.5, 0.9),
        R(0.06, 0.1),
        0.02,
        [0.7, 0.82, 0.95, 0.8],
        [0.5, 0.65, 0.85, 0],
      );
    }
  }

  // spikes of ice bursting from the ground in a ring (Frost Nova, a sprung Frost Trap)
  iceSpikes(pos, radius, n = 14) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc8dce6,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.85,
      flatShading: true,
    });
    for (let index = 0; index < n; index++) {
      const a = (index / n) * 6.28 + R(-0.15, 0.15);
      const r = radius * R(0.55, 1);
      const h = R(0.6, 1.2);
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(R(0.12, 0.2), h, 5), mat.clone());
      mesh.position.set(pos.x + Math.cos(a) * r, 0, pos.z + Math.sin(a) * r);
      mesh.rotation.set(R(-0.3, 0.3), 0, R(-0.3, 0.3));
      this.scene.add(mesh);
      this.transients.push({
        obj: mesh,
        t: 0,
        dur: 1.4,
        onUpdate: k => {
          const up = Math.min(1, k * 8);
          mesh.scale.set(1, up, 1);
          mesh.position.y = (h / 2) * up - (k > 0.7 ? (k - 0.7) * 2 * h : 0);
          mesh.material.opacity = 0.85 * (k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1);
        },
      });
    }
  }

  // a burning rock falling from the sky (Meteor Arrow)
  meteor(at, delay) {
    const from = at.clone().add(new THREE.Vector3(-4, 14, 3));
    const rock = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.45, 0),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff8a3a).multiplyScalar(2) }),
    );
    rock.position.copy(from);
    this.scene.add(rock);
    this.transients.push({
      obj: rock,
      t: 0,
      dur: delay,
      onUpdate: k => {
        rock.position.lerpVectors(from, at, k * k);
        rock.rotation.x += 0.2;
        for (let index = 0; index < 4; index++) {
          this.add.spawn(
            rock.position.x + R(-0.2, 0.2),
            rock.position.y + R(-0.2, 0.2),
            rock.position.z + R(-0.2, 0.2),
            R(-0.4, 0.4),
            R(0, 0.8),
            R(-0.4, 0.4),
            R(0.3, 0.6),
            R(0.4, 0.7),
            0.1,
            [1, 0.6, 0.2, 1],
            [0.6, 0.1, 0, 0],
          );
        }
        this.norm.spawn(
          rock.position.x,
          rock.position.y,
          rock.position.z,
          0,
          0.3,
          0,
          R(1, 1.6),
          0.4,
          1.2,
          [0.15, 0.13, 0.12, 0.5],
          [0.3, 0.3, 0.3, 0],
        );
        this.flash.color.set(0xff8a3a);
        this.flash.position.copy(rock.position);
        this.flash.intensity = 18;
      },
    });
  }

  // a status taking hold: a short burst in the element's colour
  // crescent slash in front of a character
  slash(pos, rot, radius = 2.6, col = 0xffd8a0) {
    const geometry = new THREE.RingGeometry(radius * 0.55, radius, 32, 1, -1.1, 2.2);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(1.6),
        transparent: true,
        opacity: 0.8,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(pos.x, 1.0, pos.z);
    mesh.rotation.y = rot - Math.PI / 2;
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur: 0.3,
      onUpdate: k => {
        mesh.material.opacity = 0.8 * (1 - k);
        mesh.rotation.y = rot - Math.PI / 2 - 0.6 + k * 1.2;
      },
    });
  }

  // expanding ground shockwave
  shock(pos, radius = 4, col = 0xffb060) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(1.5),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.position.set(pos.x, 0.06, pos.z);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur: 0.45,
      onUpdate: k => {
        mesh.scale.setScalar(0.3 + k * radius);
        mesh.material.opacity = 0.9 * (1 - k);
      },
    });
    for (let index = 0; index < 40; index++) {
      const a = Math.random() * 6.28;
      const sp = R(3, 7);
      this.norm.spawn(
        pos.x,
        0.15,
        pos.z,
        Math.cos(a) * sp,
        R(0.5, 2),
        Math.sin(a) * sp,
        R(0.6, 1.1),
        0.4,
        1.4,
        [0.55, 0.5, 0.42, 0.5],
        [0.55, 0.5, 0.42, 0],
        3,
        3,
      );
    }
    this.flash.color.set(col);
    this.flash.position.set(pos.x, 1, pos.z);
    this.flash.intensity = 25;
  }

  // a ring on the ground closing in from radius to the centre (a Vortex gem's pull; events.js)
  inRing(pos, radius = 4, col = 0xa8dcff, dur = 0.4) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 1, 48).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(1.5),
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.position.set(pos.x, 0.06, pos.z);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: k => {
        const e = 1 - (1 - k) ** 2;
        mesh.scale.setScalar(Math.max(0.05, radius * (1 - e) + 0.3));
        mesh.material.opacity = 0.2 + 0.7 * k;
      },
    });
  }

  // a pillar of light (a Beacon gem's: events.js; levelUp's below is the same shape in gold): a soft beam turned to
  // face the camera, bright down its middle, fading to the sides and upwards; w wide, h tall, dur seconds
  pillar(p, col = 0xffd27a, h = 5, w = 1.5, dur = 1.2) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col),
        map: this._grad(),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(p.x, p.y + h / 2, p.z);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: k => {
        const up = Math.min(1, k / 0.15);
        mesh.scale.set(1 - k * 0.4, up, 1);
        mesh.position.y = p.y + (h / 2) * up;
        if (this.camera) mesh.lookAt(this.camera.position.x, mesh.position.y, this.camera.position.z);
        mesh.material.opacity = 0.9 * up * (1 - Math.max(0, (k - 0.35) / 0.65));
      },
    });
  }

  _grad() {
    if (this.lvlGrad) return this.lvlGrad;
    const W = 64;
    const H = 128;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const context = canvas.getContext('2d');
    const im = context.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const u = Math.abs(x / (W - 1) - 0.5) * 2;
        const v = 1 - y / (H - 1);
        const a = Math.pow(Math.max(0, 1 - u), 1.8) * Math.pow(1 - v, 1.3) * (v < 0.04 ? v / 0.04 : 1);
        const i = (y * W + x) * 4;
        im.data[i] = im.data[i + 1] = im.data[i + 2] = 255;
        im.data[i + 3] = Math.round(a * 255);
      }
    }
    context.putImageData(im, 0, 0);
    return (this.lvlGrad = new THREE.CanvasTexture(canvas));
  }

  // a glowing ember lobbed from a to b on an arc h high over dur seconds, embers trailing it (a Cluster gem's bomblets;
  // skill-fx.js)
  lob(from, to, col, dur = 0.25, h = 0.9) {
    const m = this.ember(col, true);
    m.position.copy(from);
    this.scene.add(m);
    const colour = new THREE.Color(col);
    this.transients.push({
      obj: m,
      t: 0,
      dur,
      onUpdate: k => {
        m.position.lerpVectors(from, to, k);
        m.position.y += Math.sin(k * Math.PI) * h;
        m.scale.setScalar(1.2 - 0.3 * k);
        this.add.spawn(
          m.position.x,
          m.position.y,
          m.position.z,
          R(-0.4, 0.4),
          R(-0.2, 0.6),
          R(-0.4, 0.4),
          R(0.2, 0.4),
          0.14,
          0.02,
          [colour.r, colour.g, colour.b, 0.9],
          [colour.r * 0.8, colour.g * 0.3, 0, 0],
        );
      },
    });
  }

  // a boss about to hit an area: a red circle filling in until it lands (t seconds)
  warn(x, z, r, t) {
    // (one ring and one disc shape for every warning, scaled to r; creatures' skills made these far more common)
    const W = (this._warnGeo ||= {
      ring: new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2),
      disc: new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2),
    });
    const ring = new THREE.Mesh(
      W.ring,
      new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    const fill = new THREE.Mesh(
      W.disc,
      new THREE.MeshBasicMaterial({ color: 0xc81a10, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    ring.userData.sharedGeo = fill.userData.sharedGeo = true;
    ring.scale.setScalar(r);
    const group = new THREE.Group();
    group.add(ring, fill);
    group.position.set(x, 0.06, z);
    group.renderOrder = 3;
    this.scene.add(group);
    this.transients.push({
      obj: group,
      t: 0,
      dur: t,
      onUpdate: k => {
        fill.scale.setScalar(Math.max(0.01, k) * r);
        fill.material.opacity = 0.22 + 0.25 * k;
        ring.material.opacity = 0.6 + 0.3 * Math.sin(k * 30);
      },
    });
  }

  // a creature's cone (enemy-skills.js): a red fan from (x, z) towards a, r long, arc each side, filling in over t s.
  // One fan shape per arc, shared (userData.sharedGeo), scaled to r
  warnCone(x, z, a, r, arc, t) {
    const geo = ((this._fans ||= {})[arc] ||= new THREE.CircleGeometry(1, 28, Math.PI / 2 - arc, arc * 2).rotateX(
      -Math.PI / 2,
    ));
    const mk = o => {
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: 0xc81a10, transparent: true, opacity: o, depthWrite: false }),
      );
      mesh.userData.sharedGeo = true;
      return mesh;
    };
    const fill = mk(0.22);
    const edge = mk(0.3);
    const group = new THREE.Group();
    edge.scale.setScalar(r);
    fill.scale.setScalar(0.01);
    group.add(edge, fill);
    group.position.set(x, 0.06, z);
    group.rotation.y = a - Math.PI / 2;
    group.renderOrder = 3;
    this.scene.add(group);
    this.transients.push({
      obj: group,
      t: 0,
      dur: t,
      onUpdate: k => {
        fill.scale.setScalar(Math.max(0.01, k * r));
        fill.material.opacity = 0.22 + 0.25 * k;
        edge.material.opacity = 0.22 + 0.12 * Math.sin(k * 30);
      },
    });
  }

  // lasting ground for dur s (a Rotting Dead's bile): a flat disc of col, one shared disc shape scaled to r, bubbling
  // now and then
  pool(x, z, r, dur, col) {
    const geo = (this._disc ||= new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2));
    const colour = new THREE.Color(col);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false }),
    );
    mesh.userData.sharedGeo = true;
    mesh.position.set(x, 0.05, z);
    mesh.scale.setScalar(r);
    mesh.renderOrder = 2;
    this.scene.add(mesh);
    let acc = 0;
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: (k, dt) => {
        mesh.material.opacity = 0.45 * Math.min(1, k * 8, (1 - k) * 5);
        if ((acc += dt || 0.016) > 0.12) {
          acc = 0;
          const a = Math.random() * 6.28;
          const d = Math.sqrt(Math.random()) * r;
          this.norm.spawn(
            x + Math.cos(a) * d,
            0.1,
            z + Math.sin(a) * d,
            0,
            R(0.3, 0.8),
            0,
            R(0.6, 1),
            R(0.15, 0.3),
            R(0.3, 0.5),
            [colour.r, colour.g, colour.b, 0.7],
            [colour.r * 0.6, colour.g * 0.6, colour.b * 0.4, 0],
            0,
            1,
          );
        }
      },
    });
  }

  // a charge about to come along a line
  warnLine(x1, z1, x2, z2, t) {
    const distance = Math.hypot(x2 - x1, z2 - z1);
    const mesh = new THREE.Mesh(
      (this._lineGeo ||= new THREE.PlaneGeometry(1.6, 1).rotateX(-Math.PI / 2)),
      new THREE.MeshBasicMaterial({ color: 0xff2a1a, transparent: true, opacity: 0.3, depthWrite: false }),
    );
    // (one shape, stretched to the line's length)
    mesh.userData.sharedGeo = true;
    mesh.scale.z = Math.max(0.01, distance);
    mesh.position.set((x1 + x2) / 2, 0.06, (z1 + z2) / 2);
    mesh.rotation.y = Math.atan2(x2 - x1, z2 - z1);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur: t + 0.6,
      onUpdate: k => {
        mesh.material.opacity = 0.18 + 0.2 * Math.abs(Math.sin(k * 14));
      },
    });
  }

  dustBurst(p, r) {
    for (let index = 0; index < 50; index++) {
      const a = Math.random() * 6.28;
      const sp = R(2, 6);
      this.norm.spawn(
        p.x + Math.cos(a) * r * 0.3,
        0.2,
        p.z + Math.sin(a) * r * 0.3,
        Math.cos(a) * sp,
        R(1, 3),
        Math.sin(a) * sp,
        R(0.8, 1.5),
        R(0.4, 0.7),
        R(1.2, 2),
        [0.42, 0.38, 0.32, 0.6],
        [0.35, 0.32, 0.28, 0],
        2,
        2.5,
      );
    }
  }

  aura(pos, col = 0xff5a3a) {
    const colour = new THREE.Color(col);
    for (let index = 0; index < 50; index++) {
      const a = (index / 50) * 6.28;
      this.add.spawn(
        pos.x + Math.cos(a) * 0.5,
        0.2,
        pos.z + Math.sin(a) * 0.5,
        Math.cos(a) * 2.5,
        R(1, 3),
        Math.sin(a) * 2.5,
        R(0.5, 0.9),
        0.3,
        0.05,
        [colour.r, colour.g, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        0,
        2,
      );
    }
    this.shock(pos, 3, col);
  }

  boom(pos, col = 0xff7a2a) {
    const colour = new THREE.Color(col);
    for (let index = 0; index < 70; index++) {
      this.add.spawn(
        pos.x,
        0.5,
        pos.z,
        R(-5, 5),
        R(1, 6),
        R(-5, 5),
        R(0.3, 0.7),
        R(0.4, 0.8),
        0.1,
        [1, 0.8, 0.4, 1],
        [colour.r, colour.g * 0.4, 0, 0],
        4,
        2,
      );
    }
    for (let index = 0; index < 25; index++) {
      this.norm.spawn(
        pos.x,
        0.5,
        pos.z,
        R(-2, 2),
        R(1, 3),
        R(-2, 2),
        R(1, 2),
        0.6,
        2,
        [0.25, 0.22, 0.2, 0.6],
        [0.4, 0.4, 0.4, 0],
        -0.3,
        1,
      );
    }
    this.flash.color.set(col);
    this.flash.position.set(pos.x, 1.5, pos.z);
    this.flash.intensity = 40;
  }

  rain(pos, radius, waves = 3, col = 0xffe2a0, el = null) {
    for (let w = 0; w < waves; w++) {
      setTimeout(() => {
        for (let index = 0; index < 14; index++) {
          const a = Math.random() * 6.28;
          const r = Math.sqrt(Math.random()) * radius;
          const to = new THREE.Vector3(pos.x + Math.cos(a) * r, 0.05, pos.z + Math.sin(a) * r);
          const from = to.clone().add(new THREE.Vector3(R(-1, 1), 9, R(-1, 1)));
          setTimeout(() => this.arrow(from, to, false, col, el), Math.random() * 250);
        }
      }, w * 350);
    }
  }

  // ---- archer path elements (docs/archer-paths.md): kept muted to sit in the dark palette
  // a forked lightning arc from one enemy to the next: a few jagged lines, gone in a blink
  arc(from, to, small = false) {
    // real bolts (lightning.js)
    if (DARK) return this.light.arc(from, to, small);
    if (!small) {
      for (let index = 0; index <= 6; index++) {
        const p = from.clone().lerp(to, index / 6);
        this.add.spawn(p.x, p.y, p.z, 0, 0, 0, 0.16, 0.32, 0.1, [0.75, 0.82, 1, 0.55], [0.5, 0.6, 1, 0]);
      }
    }
    for (let f = 0; f < (small ? 1 : 3); f++) {
      const pts = [from.clone()];
      const n = 7;
      for (let index = 1; index < n; index++) {
        const k = index / n;
        const p = from.clone().lerp(to, k);
        p.x += R(-0.25, 0.25);
        p.y += R(-0.2, 0.3);
        p.z += R(-0.25, 0.25);
        pts.push(p);
      }
      pts.push(to.clone());
      const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({
          color: f ? 0x8aa4ff : 0xe8eeff,
          transparent: true,
          opacity: 1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      this.scene.add(line);
      this.transients.push({ obj: line, t: 0, dur: 0.14 + f * 0.05 });
    }
    if (small) return;
    for (let index = 0; index < 10; index++) {
      this.add.spawn(
        to.x,
        to.y,
        to.z,
        R(-3, 3),
        R(-1, 3),
        R(-3, 3),
        R(0.1, 0.25),
        0.1,
        0.02,
        [0.85, 0.9, 1, 1],
        [0.5, 0.6, 1, 0],
        6,
      );
    }
    this.flash.color.set(0x8aa4ff);
    this.flash.position.copy(to);
    this.flash.intensity = 18;
  }

  // a bolt from the sky (Stormcaller)
  skyBolt(p) {
    if (DARK) return this.light.strike(p);
    const top = new THREE.Vector3(p.x + R(-0.6, 0.6), 9, p.z + R(-0.6, 0.6));
    const to = new THREE.Vector3(p.x, 0.1, p.z);
    this.arc(top, to);
    this.shock(to, 2.2, 0x8aa4ff);
  }

  // Ice Shot's shards flying on behind the target
  shards(from, at, reach = 6, spread = 0.5) {
    // spread: half the cone's angle; π for a full ring
    const dir = at.clone().sub(from).setY(0).normalize();
    for (let index = 0; index < (spread > 1 ? 60 : 30); index++) {
      const a = R(-spread, spread);
      const sp = R(6, 14);
      const vx = dir.x * Math.cos(a) - dir.z * Math.sin(a);
      const vz = dir.x * Math.sin(a) + dir.z * Math.cos(a);
      this.norm.spawn(
        at.x,
        at.y,
        at.z,
        vx * sp,
        R(0, 1.5),
        vz * sp,
        reach / sp,
        R(0.08, 0.14),
        0.03,
        [0.86, 0.92, 0.95, 0.95],
        [0.7, 0.8, 0.86, 0],
        2,
        0.5,
      );
    }
    for (let index = 0; index < 6; index++) {
      this.add.spawn(
        at.x,
        at.y,
        at.z,
        R(-1, 1),
        R(0, 1),
        R(-1, 1),
        R(0.15, 0.3),
        0.2,
        0.02,
        [0.9, 0.95, 1, 0.7],
        [0.6, 0.75, 0.9, 0],
      );
    }
  }

  // a dense trail along a straight line (Incendiary Shot, Phoenix Arrow)
  streak(from, to, col, big = false) {
    const colour = new THREE.Color(col);
    const n = big ? 90 : 40;
    for (let index = 0; index < n; index++) {
      const k = index / n;
      const x = from.x + (to.x - from.x) * k;
      const y = from.y + (to.y - from.y) * k;
      const z = from.z + (to.z - from.z) * k;
      setTimeout(
        () =>
          this.add.spawn(
            x + R(-0.1, 0.1),
            y + R(-0.1, 0.1),
            z + R(-0.1, 0.1),
            R(-0.3, 0.3),
            R(0.3, 1.2),
            R(-0.3, 0.3),
            R(0.3, 0.7),
            big ? R(0.35, 0.6) : R(0.18, 0.3),
            0.04,
            [colour.r, colour.g, colour.b, 0.9],
            [colour.r * 0.8, colour.g * 0.3, colour.b * 0.1, 0],
          ),
        ((k * from.distanceTo(to)) / 36) * 1000,
      );
    }
  }

  // the height an arc leaves a lasting skill at x, z: a Storm Rod's crystal or a Ball Lightning (null: none there)
  zoneTop(x, z) {
    if (this.zones) {
      for (const zone of this.zones.values()) {
        if (zone.k === 'rod' && Math.hypot(zone.x - x, zone.z - z) < 0.6) return 1.45;
        if (zone.k === 'orb' && zone.mesh && Math.hypot(zone.x - x, zone.z - z) < 1) {
          return zone.mesh.position.y;
        }
      }
    }
    return null;
  }

  // lasting ground skills: shown from the server's 'zone' event until 'zoneend' (or their time runs out)
  zoneStart({ zid: id, k, x, z, r, dur, vx = 0, vz = 0, fo = null, sg = 0, kid = 0, rank = 1 }) {
    let mesh = null;
    let halo = null;
    const V = DARK && this.earth.vfx; // (Dark: poison's particle kit, quake-vfx.js)
    // a Miasma gem: the body bursts into the cloud
    if (k === 'gas' && kid && V) {
      V.miasma({ x, z }, r, 'gas');
      V.venom(new THREE.Vector3(x, 0.8, z), new THREE.Vector3(0, 1, 0), 'contagion');
    } else if (k === 'gas' && V) {
      // Gas Arrow landing: the gas rolls out from the spot
      V.miasma({ x, z }, r, 'gas');
      this.flash.color.set(0x8ab040);
      this.flash.position.set(x, 1, z);
      this.flash.intensity = Math.max(this.flash.intensity, 12);
    } else if (k === 'gas' && kid) {
      // the body bursts into the cloud
      const p = { x, y: 0.7, z };
      this.rotBurst(p, 4);
      this.shock({ x, z }, r, 0xa6b04a);
      for (let index = 0; index < 14; index++) {
        this.norm.spawn(
          x,
          0.5,
          z,
          R(-1.5, 1.5),
          R(0.3, 1.2),
          R(-1.5, 1.5),
          R(1.2, 2),
          R(0.6, 0.9),
          R(1.4, 2),
          [0.48, 0.52, 0.2, 0.4],
          [0.4, 0.44, 0.16, 0],
          0,
          1,
        );
      }
    } else if (k === 'gas' && DARK) {
      // Gas Arrow landing: the gas billows out from the spot in a ring of thick puffs, a ring on the ground, a sickly
      // flash, spores thrown up
      this.shock({ x, z }, r, 0xa6b04a);
      for (let index = 0; index < 26; index++) {
        const a = (index / 26) * 6.28 + R(-0.1, 0.1);
        const sp = r / R(0.5, 0.8);
        this.norm.spawn(
          x + Math.cos(a) * 0.3,
          R(0.2, 0.8),
          z + Math.sin(a) * 0.3,
          Math.cos(a) * sp,
          R(0.1, 0.5),
          Math.sin(a) * sp,
          R(1.2, 1.8),
          R(0.7, 1),
          R(1.8, 2.6),
          [0.5, 0.58, 0.2, 0.5],
          [0.4, 0.46, 0.16, 0],
          0,
          2.2,
        );
      }
      for (let index = 0; index < 18; index++) {
        this.add.spawn(
          x,
          0.4,
          z,
          R(-2.5, 2.5),
          R(1, 3.5),
          R(-2.5, 2.5),
          R(0.4, 0.8),
          R(0.06, 0.1),
          0.02,
          [0.7, 0.95, 0.3, 0.9],
          [0.4, 0.7, 0.15, 0],
          3,
        );
      }
      this.flash.color.set(0x8ab040);
      this.flash.position.set(x, 1, z);
      this.flash.intensity = Math.max(this.flash.intensity, 16);
    }
    // burnt ground; the flames come in tickZones
    if (k === 'fire' && DARK) {
      this.fire.scorch({ x, z }, r * 1.05, dur + 1, 1.1);
    } else if (k === 'glacial' && DARK) {
      this.frost.decal({ x, z }, r, dur + 0.6);
      // Frost Trap's frozen ground: rime the trap's size for as long as it lasts (frost.js decal); glints and frost
      // motes in tickZones
      this.frost.flash(new THREE.Vector3(x, 0.5, z), 12);
    } else if (k === 'gas' && DARK) {
      // the ground under the cloud stained green
      mesh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x4a6618, transparent: true, opacity: 0, depthWrite: false }),
      );
      mesh.position.set(x, 0.035, z);
      this.scene.add(mesh);
    } else if (k === 'blizzard' && DARK) {
      mesh = createBlizzard(this.add, { x, z, radius: r, rank, duration: dur });
      (this.scene.userData.noAO ||= []).push(mesh);
      this.scene.add(mesh);
    } else if (k === 'glacial' || k === 'blizzard' || k === 'fire') {
      const col = k === 'fire' ? 0x1a0e08 : 0xb8ccd6;
      mesh = new THREE.Mesh(
        new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false }),
      );
      mesh.position.set(x, 0.035, z);
      this.scene.add(mesh);
    } else if (k === 'rod' && DARK) {
      mesh = this.light.rod(x, z, r);
      this.scene.add(mesh); // Storm Rod: an iron rod, crystal and coils, its reach ringed on the ground (lightning.js)
    } else if (k === 'orb' && DARK) {
      mesh = this.light.orb();
      mesh.position.set(x, 1.1, z);
      this.scene.add(mesh); // Ball Lightning: a ball of plasma (lightning.js)
    } else if (k === 'rod') {
      // the storm rod: an arrow standing in the ground, crackling
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5),
        new THREE.MeshBasicMaterial({ color: 0xc8d4ff }),
      );
      mesh.position.set(x, 0.65, z);
      this.scene.add(mesh);
    } else if (k === 'ballista') {
      mesh = this.ballista(x, z);
      this.scene.add(mesh); // a Ballista gem's turret (shared/gems.js)
    } else if (k === 'trap' && DARK) {
      mesh = this.frost.trap(x, z);
      this.scene.add(mesh);
    } else if (k === 'trap') {
      // a pale iron ring set in the ground, spikes up
      mesh = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.06, 6, 20).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x9fb4be, roughness: 0.4, metalness: 0.6 }),
      );
      mesh.position.set(x, 0.05, z);
      this.scene.add(mesh);
    } else if (k === 'orb') {
      // a slow, crackling ball of lightning
      mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 14, 10),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0x9ab4ff).multiplyScalar(2.2),
          transparent: true,
          opacity: 0.9,
        }),
      );
      mesh.position.set(x, 1.1, z);
      this.scene.add(mesh);
    }
    let cloud = null;
    let showAt = 0;
    if (k === 'blizzard' && DARK) {
      cloud = this.frost.cloud(x, z, r);
      this.scene.add(cloud);
      if (!fo) this.frost.decal({ x, z }, r, dur);
    }
    // the thing is still on its way: the trap tumbling through the air (frost.throwTrap), the orb rising to open the
    // Blizzard (frost.orb) (a Storm Rod: the server announces it once the throw would have arrived, 0.2 s + its
    // distance / 30 after the cast, which is before the hurled rod lands (lightning.throwRod, 0.74 s): it shows when
    // that lands; 0.9 s if no throw was seen)
    if (DARK) {
      if (k === 'blizzard') showAt = 1.2;
      if (k === 'trap') showAt = 0.72;
      if (k === 'rod') showAt = 0.9;
      if (k === 'ballista') showAt = 0.35;
      const delayed = cloud || mesh;
      if (showAt && delayed) delayed.visible = false;
    }
    // a Singularity's halo: a tilted violet ring turning round the ball
    if (sg && DARK) {
      halo = new THREE.Mesh(
        PRING,
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0x7a5cff).multiplyScalar(1.6),
          transparent: true,
          opacity: 0.45,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      halo.userData.sharedGeo = true;
      halo.scale.setScalar(0.9);
      halo.position.set(x, 1.1, z);
      this.scene.add(halo);
    }
    (this.zones ||= new Map()).set(id, {
      k,
      x,
      z,
      r,
      t: 0,
      dur,
      mesh,
      vx,
      vz,
      cloud,
      showAt,
      x0: x,
      z0: z,
      fo,
      sg,
      halo,
      tx: x,
      tz: z,
    });
    if (DARK && (k === 'rod' || k === 'orb')) {
      const zone = this.zones.get(id);
      zone.charge = lightningStyle(rank);
      zone.nextCharge = 0;
    }
    if (V && (k === 'gas' || k === 'swarm')) {
      const zone = this.zones.get(id);
      zone.poison = poisonStyle(rank);
      zone.spores = 0;
      zone.stopQ = k === 'gas' ? V.cloud({ x, z }, r, dur, 0.5) : V.flies(zone, dur);
    }
  }

  // a Ballista gem's turret (shared/gems.js): three iron legs, a wooden stock across the top with a steel bow at its
  // head and a bolt in the groove. One at a time, so its shapes are its own, freed with it. It drops in over a quarter
  // second, swings smoothly onto each target (userData.aim), and at each shot (userData.shot) the stock kicks back and
  // the bolt is gone from the groove for a moment, reloaded with its head glowing in the skill's colour
  ballista(x, z) {
    const group = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.85 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x5c6068, roughness: 0.5, metalness: 0.7 });
    const legGeo = new THREE.CylinderGeometry(0.025, 0.035, 1.05, 6);
    const headGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8);
    const stockGeo = new THREE.BoxGeometry(0.1, 0.08, 0.9);
    const bowGeo = new THREE.TorusGeometry(0.42, 0.022, 6, 14, Math.PI);
    const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.7, 5);
    for (let index = 0; index < 3; index++) {
      const a = (index * Math.PI * 2) / 3 + 0.5;
      const leg = new THREE.Mesh(legGeo, iron);
      leg.position.set(Math.cos(a) * 0.3, 0.5, Math.sin(a) * 0.3);
      leg.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      leg.castShadow = true;
      group.add(leg);
    }
    const head = new THREE.Mesh(headGeo, iron);
    head.position.y = 0.98;
    group.add(head);
    const stock = new THREE.Mesh(stockGeo, wood);
    stock.position.set(0, 1.06, 0.1);
    stock.castShadow = true;
    group.add(stock);
    const bow = new THREE.Mesh(bowGeo, iron);
    bow.position.set(0, 1.06, 0.5);
    bow.rotation.set(Math.PI / 2, 0, 0);
    group.add(bow);
    const bolt = new THREE.Mesh(boltGeo, wood);
    bolt.position.set(0, 1.12, 0.2);
    bolt.rotation.x = Math.PI / 2;
    group.add(bolt);
    // the bolt's head (along the bolt's own axis)
    const glow = shared(new THREE.Mesh(ARROW.glow[0], glowMat(0xffd060)));
    glow.position.set(0, 1.12, 0.56);
    bolt.add(glow);
    glow.position.set(0, 0.36, 0);
    group.position.set(x, 0, z);
    group.rotation.y = Math.random() * Math.PI * 2;
    group.scale.setScalar(0.01);
    let aimTo = group.rotation.y;
    let recoil = 0;
    let reload = 0;
    group.userData.tick = (t, dt) => {
      const up = Math.min(1, Math.max(0, t - 0.35) / 0.25);
      group.scale.setScalar(0.01 + 0.99 * (1 - (1 - up) ** 3));
      let da = aimTo - group.rotation.y;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      group.rotation.y += da * Math.min(1, dt * 9);
      if (recoil > 0) recoil = Math.max(0, recoil - dt * 4);
      stock.position.z = 0.1 - 0.14 * Math.sin(recoil * Math.PI);
      bow.position.z = 0.5 - 0.1 * Math.sin(recoil * Math.PI);
      if (reload > 0) reload -= dt;
      bolt.visible = reload <= 0;
      glow.scale.setScalar(0.8 + 0.25 * Math.sin(t * 8));
    };
    group.userData.aim = a => {
      aimTo = a;
    };
    group.userData.shot = col => {
      recoil = 1;
      reload = 0.32;
      glow.material = glowMat(col);
    };
    group.userData.dispose = () => {
      for (const geo of [legGeo, headGeo, stockGeo, bowGeo, boltGeo]) {
        geo.dispose();
      }
      wood.dispose();
      iron.dispose();
    };
    return group;
  }

  // a moving zone (a Plague Swarm): the server says where it is ('zmove'); tickZones eases it there
  zoneMove(id, x, z) {
    const zone = this.zones?.get(id);
    if (zone) {
      zone.tx = x;
      zone.tz = z;
    }
  }

  // a Minefield gem's mine re-arming after it sprang: its rune dims and its crystals are gone for secs s, then they
  // grow back (tickZones)
  zoneRearm(id, secs) {
    const zone = this.zones?.get(id);
    if (zone && zone.k === 'trap') {
      zone.rearmT = secs;
      zone.mesh?.userData.arm?.(0);
    }
  }

  // a wave of Toxic Rain: fourteen tainted arrows out of the sky over the spot, and as they land a ring of poison over
  // the ground, mist rolling up and drips
  rainWave(pos, radius, col = 0xa6b04a, el = 'poison', rank = 1) {
    const style = DARK && el === 'poison' ? poisonStyle(rank) : null;
    for (let index = 0; index < 14; index++) {
      const angle = Math.random() * Math.PI * 2;
      const reach = Math.sqrt(Math.random()) * radius;
      const to = new THREE.Vector3(pos.x + Math.cos(angle) * reach, 0.05, pos.z + Math.sin(angle) * reach);
      const from = to.clone().add(new THREE.Vector3(R(-1, 1), 9, R(-1, 1)));
      const delay = Math.random() * 0.09;
      const speed = from.distanceTo(to) / (WAVE_LEAD - delay);
      setTimeout(() => this.arrow(from, to, false, col, el, { speed }), delay * 1000);
      if (style && index < 3 + style.tier) {
        setTimeout(() => venomSplash(this, to, style, false), WAVE_LEAD * 1000);
      }
    }
    const at = pos.clone();
    const V = style && this.earth.vfx;
    if (V) {
      setTimeout(() => V.miasma(at, radius, 'rain'), WAVE_LEAD * 1000);
      return;
    }
    setTimeout(() => {
      this.shock(at, radius, 0x8ab040);
      for (let index = 0; index < 16; index++) {
        const a = Math.random() * 6.28;
        const d = Math.sqrt(Math.random()) * radius;
        this.norm.spawn(
          at.x + Math.cos(a) * d,
          0.15,
          at.z + Math.sin(a) * d,
          R(-0.2, 0.2),
          R(0.4, 0.9),
          R(-0.2, 0.2),
          R(1, 1.6),
          R(0.5, 0.8),
          R(1.2, 1.8),
          [0.5, 0.58, 0.2, 0.4],
          [0.4, 0.46, 0.16, 0],
          0,
          1.5,
        );
      }
      for (let index = 0; index < 12; index++) {
        const a = Math.random() * 6.28;
        const d = Math.sqrt(Math.random()) * radius;
        this.add.spawn(
          at.x + Math.cos(a) * d,
          R(0.6, 1.6),
          at.z + Math.sin(a) * d,
          0,
          R(-1.5, -0.6),
          0,
          R(0.4, 0.7),
          R(0.05, 0.09),
          0.02,
          [0.7, 0.95, 0.3, 0.9],
          [0.4, 0.7, 0.15, 0],
          5,
        );
      }
    }, 300);
  }

  // Toxic Rain's cloud: a sickly cloud gathering over the spot while the arrow climbs, hanging there through the waves
  toxicCloud(pos) {
    // (Dark: the kit's dripping cloud)
    const V = DARK && this.earth.vfx;
    if (V) {
      V.cloud(pos, 2.6, 2.4, 7, true);
      return;
    }
    for (let index = 0; index < 18; index++) {
      const a = Math.random() * 6.28;
      const d = R(0, 2.5);
      this.norm.spawn(
        pos.x + Math.cos(a) * d,
        R(6.5, 8.5),
        pos.z + Math.sin(a) * d,
        Math.cos(a) * 0.6,
        R(-0.1, 0.1),
        Math.sin(a) * 0.6,
        R(2.2, 3.2),
        R(1.4, 2.2),
        R(2.6, 3.6),
        [0.26, 0.32, 0.12, 0.55],
        [0.3, 0.36, 0.14, 0],
        0,
        0.8,
      );
    }
    for (let index = 0; index < 10; index++) {
      this.add.spawn(
        pos.x + R(-2, 2),
        R(6, 8),
        pos.z + R(-2, 2),
        0,
        R(-0.3, 0.2),
        0,
        R(0.8, 1.4),
        R(0.08, 0.14),
        0.03,
        [0.6, 0.9, 0.25, 0.7],
        [0.4, 0.7, 0.15, 0],
      );
    }
  }

  // Plague Swarm loosed: the arrow bursts into flies on the target, a puff of sick air with them
  swarmBurst(p) {
    // (Dark)
    const V = DARK && this.earth.vfx;
    if (V) {
      V.venom(p, new THREE.Vector3(0, 1, 0), 'swarm');
      this.flash.color.set(0x8ab040);
      this.flash.position.copy(p);
      this.flash.intensity = Math.max(this.flash.intensity, 10);
      return;
    }
    for (let index = 0; index < 30; index++) {
      this.norm.spawn(
        p.x,
        p.y,
        p.z,
        R(-3, 3),
        R(-1, 2.5),
        R(-3, 3),
        R(0.3, 0.6),
        R(0.05, 0.08),
        0.03,
        [0.1, 0.12, 0.04, 1],
        [0.08, 0.1, 0.03, 0],
        1,
      );
    }
    for (let index = 0; index < 6; index++) {
      this.norm.spawn(
        p.x,
        p.y,
        p.z,
        R(-0.8, 0.8),
        R(0.2, 0.8),
        R(-0.8, 0.8),
        R(0.8, 1.2),
        R(0.4, 0.6),
        R(1, 1.4),
        [0.36, 0.46, 0.14, 0.4],
        [0.3, 0.4, 0.12, 0],
        0,
        1,
      );
    }
    this.rotBurst(p, 3);
    this.flash.color.set(0x8ab040);
    this.flash.position.copy(p);
    this.flash.intensity = Math.max(this.flash.intensity, 12);
  }

  zoneEnd(id) {
    const zone = this.zones?.get(id);
    if (!zone) return;
    // Ball Lightning bursts (the kit's sparks and a camera kick)
    if (zone.k === 'orb' && DARK && zone.mesh) {
      this.light.pop(zone.mesh.position);
      this.earth.vfx?.blast(zone.mesh.position, 3, 'orb', zone.mesh.position.y);
      this.kickNear?.(zone.x, zone.z, 0.4);
    }

    zone.stopQ?.();
    if (zone.k === 'blizzard' && DARK) {
      const excluded = this.scene.userData.noAO;
      const index = excluded.indexOf(zone.mesh);
      if (index >= 0) excluded.splice(index, 1);
    }
    // the flies scatter
    if (zone.k === 'swarm') {
      const y = 1.0;
      for (let index = 0; index < 24; index++) {
        this.norm.spawn(
          zone.x,
          y,
          zone.z,
          R(-3, 3),
          R(0.5, 3),
          R(-3, 3),
          R(0.4, 0.8),
          R(0.05, 0.08),
          0.03,
          [0.1, 0.12, 0.04, 1],
          [0.08, 0.1, 0.03, 0],
          0.5,
        );
      }
    }
    for (const object of [zone.mesh, zone.cloud]) {
      if (!object) continue;
      this.scene.remove(object);
      if (object.userData.dispose) {
        object.userData.dispose();
      } else {
        object.geometry?.dispose();
        object.material?.dispose();
      }
    }
    if (zone.halo) {
      this.scene.remove(zone.halo);
      zone.halo.material.dispose();
    }
    this.zones.delete(id);
  }

  tickZones(dt, zone) {
    if (!this.zones) return;
    for (const [id, Z] of this.zones) {
      Z.t += dt;
      if (Z.t > Z.dur + 0.5) {
        this.zoneEnd(id);
        continue;
      }
      if (Z.vx || Z.vz) {
        Z.x += Z.vx * dt;
        Z.z += Z.vz * dt;
        Z.mesh?.position.set(Z.x, 1.1 + Math.sin(Z.t * 9) * 0.06, Z.z);
      }
      if (Z.fo && this.posOf) {
        const o = this.posOf(Z.fo);
        if (o) {
          const k = 1 - Math.exp(-5 * dt);
          Z.x += (o.x - Z.x) * k;
          Z.z += (o.z - Z.z) * k;
          Z.mesh?.position.set(Z.x, Z.mesh.position.y, Z.z);
          Z.cloud?.position.set(Z.x, 7, Z.z);
          if (DARK && Z.k === 'blizzard' && Z.t >= Z.showAt) {
            // snow whirling tight round the archer, rime flashing under their feet every second
            for (let index = 0; index < 2; index++) {
              const a = Z.t * 4 + Math.random() * 6.28;
              const rr = R(0.55, 0.95);
              this.norm.spawn(
                o.x + Math.cos(a) * rr,
                R(0.1, 1.9),
                o.z + Math.sin(a) * rr,
                -Math.sin(a) * 2.6,
                R(-0.2, 0.4),
                Math.cos(a) * 2.6,
                R(0.35, 0.55),
                R(0.06, 0.11),
                0.03,
                [0.92, 0.95, 0.97, 0.85],
                [0.88, 0.92, 0.95, 0],
              );
            }
            if ((Z.rimeT = (Z.rimeT || 0) + dt) > 1) {
              Z.rimeT = 0;
              this.frost.decal({ x: o.x, z: o.z }, 1.2, 1.6);
            }
          }
        }
      }
      if (Z.k === 'orb' && DARK && Z.mesh) {
        // Ball Lightning: gathering in his hands until the push (the server sends it 0.15 s after the cast; the arms
        // are out 0.45 s in), then sent off to where it really is
        const distance = Math.hypot(Z.vx, Z.vz) || 1;
        const hx = Z.x0 - (Z.vx / distance) * 0.35;
        const hz = Z.z0 - (Z.vz / distance) * 0.35;
        const REL = 0.3;
        const end = Math.min(1, Math.max(0, (Z.dur - Z.t) * 5));
        if (Z.t < REL) {
          Z.mesh.position.set(hx, 1.25, hz);
          Z.mesh.scale.setScalar(0.25 + (0.35 * Z.t) / REL);
        } else {
          const k = Math.min(1, (Z.t - REL) / 0.22);
          Z.mesh.position.set(hx + (Z.x - hx) * k, 1.25 + (Z.mesh.position.y - 1.25) * k, hz + (Z.z - hz) * k);
          Z.mesh.scale.setScalar((0.6 + 0.4 * k) * Math.max(0.05, end));
        }
      }
      if (Z.sg && Z.t > 0.5) {
        // a Singularity gem (looks redone): violet motes streaming in from its reach to the ball all the while,
        // spiralling a little, a streak every 0.3 s, and its halo turning round the ball
        const oy = Z.mesh?.position.y ?? 1.0;
        for (let index = 0; index < 2; index++) {
          const a = Math.random() * 6.28;
          const d = Z.sg * R(0.75, 1.05);
          const sp = d / 0.5;
          const px = Z.x + Math.cos(a) * d;
          const pz = Z.z + Math.sin(a) * d;
          const py = R(0.2, 1.8);
          this.add.spawn(
            px,
            py,
            pz,
            -Math.cos(a) * sp - Math.sin(a) * 1.2,
            (oy - py) / 0.5,
            -Math.sin(a) * sp + Math.cos(a) * 1.2,
            0.5,
            R(0.08, 0.14),
            0.03,
            [0.7, 0.6, 1, 0.9],
            [0.45, 0.3, 0.9, 0],
          );
        }
        if ((Z.sgT = (Z.sgT || 0) + dt) >= 0.3) {
          Z.sgT = 0;
          const a = Math.random() * 6.28;
          const d = Z.sg * (0.7 + Math.random() * 0.3);
          this.streak(
            new THREE.Vector3(Z.x + Math.cos(a) * d, 0.5 + Math.random() * 0.8, Z.z + Math.sin(a) * d),
            new THREE.Vector3(Z.x, oy, Z.z),
            0xb0a0ff,
            false,
          );
        }
        if (Z.halo) {
          Z.halo.position.set(Z.x, oy, Z.z);
          Z.halo.rotation.set(1.1 + 0.3 * Math.sin(Z.t * 2.1), Z.t * 2.4, 0);
          Z.halo.scale.setScalar(0.8 + 0.12 * Math.sin(Z.t * 7));
          Z.halo.material.opacity = 0.45 * Math.min(1, (Z.dur - Z.t) * 3);
        }
      }
      const on = rate => Math.random() < rate * dt * Z.r;
      const pt = () => {
        const a = Math.random() * 6.28;
        const d = Math.sqrt(Math.random()) * Z.r;
        return [Z.x + Math.cos(a) * d, Z.z + Math.sin(a) * d];
      };
      const delayed = Z.cloud || Z.mesh;
      if (Z.showAt && Z.t >= Z.showAt && delayed && !delayed.visible) {
        delayed.visible = true;
        if (Z.k === 'trap') this.frost.decal({ x: Z.x, z: Z.z }, 1.2, 1.5);
        if (Z.k === 'blizzard') {
          this.earth.vfx?.blast({ x: Z.x, z: Z.z }, Z.r, 'blizzard');
          if (!Z.fo) {
            this.kickNear?.(Z.x, Z.z, 0.35);
            this.frost.spikes(Z, Z.r * 0.88, 8, 1, Math.max(1.5, Z.dur - Z.t));
          }
          Z.cloud.userData.flash();
        }
      }
      const fade = Math.max(0, Math.min(1, (Z.t - Z.showAt) * 1.5, (Z.dur - Z.t) * 1.5));
      Z.mesh?.userData.tick?.(Z.t, dt);
      Z.cloud?.userData.tick(Z.t, fade);
      if (Z.poison) toxicZone(this, Z, dt);
      if (Z.charge) chargeZone(this, Z);
      if (Z.mesh?.material?.opacity != null && Z.k !== 'rod') {
        Z.mesh.material.opacity =
          Math.min(1, Z.t * 3, (Z.dur - Z.t) * 2) * (Z.k === 'fire' ? 0.55 : Z.k === 'gas' ? 0.28 : 0.35);
      }
      // flames through it, a wall of flame round the rim
      if (Z.k === 'fire' && DARK) {
        this.fire.ground(Z.x, Z.z, Z.r, dt, Math.max(0, Math.min(1, Z.t * 3, (Z.dur - Z.t) * 1.5)));
      } else if (Z.k === 'fire') {
        if (on(14)) {
          const [x, z] = pt();
          this.add.spawn(
            x,
            0.1,
            z,
            R(-0.1, 0.1),
            R(1, 2),
            R(-0.1, 0.1),
            R(0.35, 0.7),
            R(0.4, 0.7),
            0.08,
            [1, 0.6, 0.2, 0.9],
            [0.9, 0.15, 0.02, 0],
          );
        }
        if (on(2)) {
          const [x, z] = pt();
          this.norm.spawn(
            x,
            0.8,
            z,
            R(-0.2, 0.2),
            R(0.5, 1),
            R(-0.2, 0.2),
            R(1.5, 2.5),
            0.5,
            1.6,
            [0.2, 0.18, 0.16, 0.35],
            [0.3, 0.3, 0.3, 0],
            -0.05,
            0.4,
          );
        }
        if (Math.random() < dt * 8) {
          this.flash.color.set(0xff8a3a);
          this.flash.position.set(Z.x, 1, Z.z);
          this.flash.intensity = Math.max(this.flash.intensity, 10);
        }
      } else if (Z.k === 'gas' && Z.stopQ) {
        if (on(2.5)) {
          // (Dark: the cloud is the kit's, quake-vfx.js; bubbles off the ground and the glow stay)
          const [x, z] = pt();
          this.add.spawn(
            x,
            0.1,
            z,
            0,
            R(0.6, 1.1),
            0,
            R(0.5, 0.9),
            0.05,
            0.14,
            [0.75, 0.95, 0.35, 0.8],
            [0.5, 0.75, 0.2, 0],
            0,
          );
        }
        if (Math.random() < dt * 5) {
          this.flash.color.set(0x7aa030);
          this.flash.position.set(Z.x, 0.9, Z.z);
          this.flash.intensity = Math.max(this.flash.intensity, 6);
        }
      } else if (Z.k === 'gas' && DARK) {
        // the cloud: thick puffs rolling through it, brighter and denser than before, glowing spores drifting in it and
        // bubbles rising off the ground
        if (on(9)) {
          const [x, z] = pt();
          this.norm.spawn(
            x,
            R(0.2, 1.1),
            z,
            R(-0.35, 0.35),
            R(0.05, 0.3),
            R(-0.35, 0.35),
            R(1.6, 2.6),
            R(1, 1.4),
            R(1.9, 2.6),
            [0.5, 0.58, 0.2, 0.5],
            [0.42, 0.48, 0.16, 0],
            0,
            0.6,
          );
        }
        if (on(5)) {
          const [x, z] = pt();
          this.add.spawn(
            x,
            R(0.3, 1.6),
            z,
            R(-0.3, 0.3),
            R(-0.1, 0.2),
            R(-0.3, 0.3),
            R(0.8, 1.4),
            R(0.06, 0.11),
            0.03,
            [0.68, 0.92, 0.28, 0.7],
            [0.4, 0.7, 0.15, 0],
          );
        }
        if (on(2.5)) {
          const [x, z] = pt();
          this.add.spawn(
            x,
            0.1,
            z,
            0,
            R(0.6, 1.1),
            0,
            R(0.5, 0.9),
            0.05,
            0.14,
            [0.75, 0.95, 0.35, 0.8],
            [0.5, 0.75, 0.2, 0],
            0,
          );
        }
        if (Math.random() < dt * 5) {
          this.flash.color.set(0x7aa030);
          this.flash.position.set(Z.x, 0.9, Z.z);
          this.flash.intensity = Math.max(this.flash.intensity, 6);
        }
      } else if (Z.k === 'gas') {
        if (on(4)) {
          const [x, z] = pt();
          this.norm.spawn(
            x,
            R(0.2, 0.9),
            z,
            R(-0.3, 0.3),
            R(0, 0.25),
            R(-0.3, 0.3),
            R(1.4, 2.4),
            R(0.8, 1.2),
            R(1.6, 2.2),
            [0.48, 0.52, 0.2, 0.32],
            [0.4, 0.44, 0.16, 0],
            0,
            0.6,
          );
        }
      } else if (Z.k === 'glacial') {
        if (on(6)) {
          const [x, z] = pt();
          this.norm.spawn(
            x,
            0.1,
            z,
            R(-0.1, 0.1),
            R(0.1, 0.4),
            R(-0.1, 0.1),
            R(1, 1.8),
            0.35,
            0.9,
            [0.84, 0.9, 0.93, 0.4],
            [0.8, 0.86, 0.9, 0],
            0,
            0.5,
          );
        }
        // Frost Trap's frozen ground: ice glinting off it
        if (DARK && on(3)) {
          const [x, z] = pt();
          this.add.spawn(
            x,
            0.08,
            z,
            0,
            R(0.2, 0.5),
            0,
            R(0.3, 0.5),
            R(0.05, 0.09),
            0.02,
            [0.85, 0.94, 1, 0.9],
            [0.6, 0.8, 1, 0],
          );
        }
      } else if (Z.k === 'swarm') {
        // Plague Swarm: a knot of flies, dark specks whirling tight round a heart of sick green haze, glints in it; it
        // eases to wherever the server last said it is (zoneMove)
        const k = 1 - Math.exp(-9 * dt);
        Z.x += (Z.tx - Z.x) * k;
        Z.z += (Z.tz - Z.z) * k;
        const y = 1.0 + 0.15 * Math.sin(Z.t * 5);
        const end = Math.min(1, (Z.dur - Z.t) * 2);
        // (olive, not black: black specks vanish against the ground)
        if (!Z.stopQ) {
          for (let index = 0; index < 6; index++) {
            const a = Math.random() * 6.28;
            const rr = R(0.15, 0.65);
            const sp = R(1.5, 3.5);
            this.norm.spawn(
              Z.x + Math.cos(a) * rr,
              y + R(-0.4, 0.4),
              Z.z + Math.sin(a) * rr,
              -Math.sin(a) * sp + R(-0.8, 0.8),
              R(-0.6, 0.6),
              Math.cos(a) * sp + R(-0.8, 0.8),
              R(0.14, 0.26),
              R(0.07, 0.11),
              0.04,
              [0.2, 0.24, 0.08, end],
              [0.14, 0.18, 0.06, 0],
            );
          }
        }
        if (Math.random() < dt * 14) {
          this.norm.spawn(
            Z.x + R(-0.2, 0.2),
            y + R(-0.2, 0.2),
            Z.z + R(-0.2, 0.2),
            0,
            0.15,
            0,
            0.45,
            0.3,
            0.55,
            [0.34, 0.46, 0.14, 0.16 * end],
            [0.3, 0.4, 0.12, 0],
            0,
            1,
          );
        }
        if (Math.random() < dt * 6) {
          this.add.spawn(
            Z.x + R(-0.4, 0.4),
            y + R(-0.3, 0.4),
            Z.z + R(-0.4, 0.4),
            R(-0.5, 0.5),
            0.3,
            R(-0.5, 0.5),
            0.3,
            0.06,
            0.02,
            [0.7, 0.95, 0.3, 0.9],
            [0.4, 0.7, 0.2, 0],
          );
        }
      } else if (Z.k === 'blizzard' && Z.t >= Z.showAt) {
        if (on(16)) {
          const [x, z] = pt();
          this.norm.spawn(
            x,
            R(3, 5),
            z,
            R(-1.5, -0.5),
            R(-3, -2),
            R(-0.5, 0.5),
            R(1.2, 1.8),
            R(0.05, 0.1),
            0.05,
            [0.9, 0.94, 0.96, 0.85],
            [0.85, 0.9, 0.94, 0],
          );
        }
        // ice arrows out of the cloud, bursting where they land
        if (Math.random() < dt * (DARK ? 4 : 2.5)) {
          const [x, z] = pt();
          this.arrow(
            new THREE.Vector3(x - 1, 7, z),
            new THREE.Vector3(x, 0.05, z),
            false,
            0xd4e4ec,
            DARK ? 'frost' : null,
          );
        }
        // snow whirling round, faster near the eye and drawn in and up: the storm's spiral
        if (DARK && on(14)) {
          const a = Z.t * 2 + Math.random() * 6.28;
          const d = R(0.3, 1) * Z.r;
          const sp = 2.2 + 2.5 * (1 - d / Z.r);
          this.norm.spawn(
            Z.x + Math.cos(a) * d,
            R(0.2, 2.8),
            Z.z + Math.sin(a) * d,
            -Math.sin(a) * sp - Math.cos(a) * 0.8,
            R(0.3, 1.2),
            Math.cos(a) * sp - Math.sin(a) * 0.8,
            R(0.8, 1.4),
            R(0.08, 0.14),
            0.05,
            [0.92, 0.95, 0.97, 0.8],
            [0.88, 0.92, 0.95, 0],
          );
        }
        if (DARK && Z.t >= Z.showAt) {
          // gusts: a streak of pale motes tearing round the edge every third of a second; ice bolts: every half second
          // a heavy ice arrow out of the cloud that bursts into crystals where it strikes; and the cloud lit from
          // inside with each flash of the hail
          if ((Z.gustT = (Z.gustT || 0) + dt) >= 0.33) {
            Z.gustT = 0;
            const a0 = Math.random() * 6.28;
            const d = Z.r * R(0.7, 1);
            const y = R(0.3, 1.6);
            for (let index = 0; index < 12; index++) {
              const a = a0 + index * 0.09;
              this.add.spawn(
                Z.x + Math.cos(a) * d,
                y + R(-0.1, 0.1),
                Z.z + Math.sin(a) * d,
                -Math.sin(a) * 7,
                R(0.2, 0.6),
                Math.cos(a) * 7,
                R(0.25, 0.4),
                R(0.07, 0.11),
                0.02,
                [0.85, 0.93, 1, 0.9],
                [0.7, 0.85, 1, 0],
              );
            }
          }
          if ((Z.boltT = (Z.boltT || 0) + dt) >= 0.5 && Z.t < Z.dur - 0.4) {
            Z.boltT = 0;
            const [x, z] = pt();
            const to = new THREE.Vector3(x, 0.05, z);
            this.arrow(new THREE.Vector3(x + R(-1.5, 1.5), 7, z + R(-1.5, 1.5)), to, true, 0xd4e4ec, 'frost', {
              speed: 30,
            });
            setTimeout(() => {
              if (this.zones?.get(id) === Z) {
                this.frost.burst(to.clone().setY(0.25), 5, 0.6, 0.7);
                this.frost.decal(to, 0.8, 1.4);
              }
            }, (7 / 30) * 1000);
            Z.cloud?.userData.flash?.();
          }
          // snow whirling round
          if ((Z.flT = (Z.flT || 0) + dt) >= 0.5) {
            Z.flT = 0;
            if (Math.random() < 0.5) Z.cloud?.userData.flash?.();
          }
        }
      } else if (Z.k === 'orb' && DARK) {
        this.flash.color.set(0x8aa4ff);
        this.flash.position.copy(Z.mesh.position);
        this.flash.intensity = Math.max(this.flash.intensity, 14);
      } else if (Z.k === 'orb') {
        for (let index = 0; index < 3; index++) {
          this.add.spawn(
            Z.x + R(-0.2, 0.2),
            1.1 + R(-0.2, 0.2),
            Z.z + R(-0.2, 0.2),
            R(-1.5, 1.5),
            R(-1, 1.5),
            R(-1.5, 1.5),
            R(0.1, 0.25),
            0.12,
            0.02,
            [0.85, 0.9, 1, 1],
            [0.5, 0.6, 1, 0],
          );
        }
        this.flash.color.set(0x8aa4ff);
        this.flash.position.set(Z.x, 1.2, Z.z);
        this.flash.intensity = Math.max(this.flash.intensity, 14);
      } else if (Z.k === 'trap') {
        if (Math.random() < dt * 3) {
          this.norm.spawn(
            Z.x + R(-0.4, 0.4),
            0.1,
            Z.z + R(-0.4, 0.4),
            0,
            R(0.1, 0.3),
            0,
            R(0.8, 1.3),
            0.2,
            0.5,
            [0.84, 0.9, 0.93, 0.5],
            [0.8, 0.86, 0.9, 0],
          );
        }
        // a Minefield gem's mine armed again: its crystals burst back out of the ring
        if (Z.rearmT > 0 && (Z.rearmT -= dt) <= 0) {
          Z.rearmT = 0;
          Z.mesh?.userData.arm?.(1);
          if (DARK) {
            this.frost.burst(new THREE.Vector3(Z.x, 0.3, Z.z), 6, 0.6);
            this.frost.decal({ x: Z.x, z: Z.z }, 1.1, 1.4);
          }
        }
        // a Minefield gem's small traps: rime flashing under each every 0.9 s, a glint rising
        if (Z.r < 1 && DARK && Z.t >= Z.showAt && (Z.mineT = (Z.mineT || 0) + dt) > 0.9) {
          Z.mineT = 0;
          this.frost.decal({ x: Z.x, z: Z.z }, 0.9, 0.9);
          this.add.spawn(Z.x, 0.25, Z.z, 0, 0.5, 0, 0.4, 0.3, 0.05, [0.8, 0.92, 1, 0.8], [0.6, 0.8, 1, 0]);
        }
      } else if (Z.k === 'rod' && !DARK && Math.random() < dt * 10) {
        this.add.spawn(
          Z.x + R(-0.1, 0.1),
          R(0.8, 1.3),
          Z.z + R(-0.1, 0.1),
          R(-1, 1),
          R(-0.5, 1),
          R(-1, 1),
          R(0.1, 0.2),
          0.1,
          0.02,
          [0.85, 0.9, 1, 1],
          [0.5, 0.6, 1, 0],
        );
      }
    }
  }

  // a status taking hold: a short burst in the element's colour
  statusBurst(p, k) {
    // (the kit's sparks and charge rising off it)
    if (k === 'mark' && DARK) {
      this.light.markBurst(p, null);
      this.earth.vfx?.rally({ x: p.x, z: p.z }, 'mark');
    } else if (k === 'mark') {
      this.shock(new THREE.Vector3(p.x, 0, p.z), 1.6, 0x8aa4ff);
      for (let index = 0; index < 14; index++) {
        this.add.spawn(
          p.x,
          2.2,
          p.z,
          R(-1, 1),
          R(0, 1),
          R(-1, 1),
          R(0.2, 0.4),
          0.1,
          0.02,
          [0.85, 0.9, 1, 1],
          [0.5, 0.6, 1, 0],
        );
      }
    } else if (k === 'ign') {
      for (let index = 0; index < 16; index++) {
        this.add.spawn(
          p.x + R(-0.2, 0.2),
          p.y + R(-0.3, 0.3),
          p.z + R(-0.2, 0.2),
          R(-0.6, 0.6),
          R(0.8, 2.2),
          R(-0.6, 0.6),
          R(0.3, 0.6),
          R(0.2, 0.35),
          0.04,
          [1, 0.62, 0.22, 0.9],
          [0.9, 0.15, 0.02, 0],
        );
      }
    } else if (k === 'chill') {
      for (let index = 0; index < 14; index++) {
        this.norm.spawn(
          p.x + R(-0.3, 0.3),
          p.y + R(-0.4, 0.4),
          p.z + R(-0.3, 0.3),
          R(-0.4, 0.4),
          R(-0.2, 0.4),
          R(-0.4, 0.4),
          R(0.5, 0.9),
          0.12,
          0.3,
          [0.82, 0.88, 0.9, 0.7],
          [0.75, 0.84, 0.88, 0],
        );
      }
    } else if (k === 'infect') {
      for (let index = 0; index < 22; index++) {
        // Contagion Shot's infection taking: a burst of spores, a sick green flash
        this.norm.spawn(
          p.x,
          p.y,
          p.z,
          R(-1.8, 1.8),
          R(0.3, 2.2),
          R(-1.8, 1.8),
          R(0.5, 0.9),
          R(0.07, 0.12),
          0.04,
          [0.56, 0.64, 0.2, 0.95],
          [0.38, 0.44, 0.12, 0],
          6,
        );
      }
      for (let index = 0; index < 8; index++) {
        this.add.spawn(
          p.x + R(-0.3, 0.3),
          p.y + R(-0.3, 0.4),
          p.z + R(-0.3, 0.3),
          R(-0.4, 0.4),
          R(0.3, 1),
          R(-0.4, 0.4),
          R(0.4, 0.7),
          R(0.08, 0.14),
          0.02,
          [0.7, 0.95, 0.3, 0.9],
          [0.4, 0.7, 0.15, 0],
        );
      }
      this.flash.color.set(0x8ab040);
      this.flash.position.copy(p);
      this.flash.intensity = Math.max(this.flash.intensity, 12);
    } else if (k === 'hunt') {
      // Power Shot marks the party's quarry (shared/sim/party.js): a red-gold ring closing in
      const y = (p.y || 1) + 1.1;
      for (let index = 0; index < 14; index++) {
        const a = (index / 14) * 6.283;
        this.add.spawn(
          p.x + Math.cos(a) * 0.9,
          y,
          p.z + Math.sin(a) * 0.9,
          -Math.cos(a) * 1.4,
          0,
          -Math.sin(a) * 1.4,
          0.45,
          0.12,
          0.03,
          [1, 0.55, 0.2, 1],
          [0.9, 0.2, 0.1, 0],
        );
      }
    } else if (k === 'unchill') {
      // The Bitter Remedy shakes off Chill
      for (let index = 0; index < 12; index++) {
        this.add.spawn(
          p.x + R(-0.3, 0.3),
          p.y + R(-0.3, 0.5),
          p.z + R(-0.3, 0.3),
          R(-0.3, 0.3),
          R(0.6, 1.4),
          R(-0.3, 0.3),
          R(0.4, 0.7),
          R(0.06, 0.12),
          0.02,
          [0.6, 1, 0.55, 0.85],
          [0.3, 0.8, 0.3, 0],
        );
      }
    } else if (k === 'frz') {
      for (let index = 0; index < 26; index++) {
        this.norm.spawn(
          p.x,
          p.y,
          p.z,
          R(-2, 2),
          R(0, 2.5),
          R(-2, 2),
          R(0.4, 0.8),
          R(0.08, 0.16),
          0.02,
          [0.86, 0.92, 0.95, 0.95],
          [0.7, 0.8, 0.86, 0],
          7,
        );
      }
      for (let index = 0; index < 6; index++) {
        this.add.spawn(
          p.x + R(-0.3, 0.3),
          p.y + R(-0.4, 0.6),
          p.z + R(-0.3, 0.3),
          0,
          0,
          0,
          R(0.15, 0.3),
          0.18,
          0.02,
          [0.9, 0.95, 1, 0.8],
          [0.6, 0.75, 0.9, 0],
        );
      }
    }
  }

  // ongoing statuses, called every frame while one is on: embers, dull green drips, frost motes
  statusTick(p, flags, dt, body, skill = 1) {
    // body: [label height, half-width, height] of the creature (BODY in main.js); sk: Shock stacks
    const on = rate => Math.random() < rate * dt;
    // flames licking up it
    if (flags & 1 && DARK) {
      this.fire.body(p, body?.[1] ?? 0.55, body?.[2] ?? 1.8, dt);
    } else if (flags & 1) {
      if (on(26)) {
        this.add.spawn(
          p.x + R(-0.25, 0.25),
          R(0.4, 1.6),
          p.z + R(-0.25, 0.25),
          R(-0.2, 0.2),
          R(0.8, 1.8),
          R(-0.2, 0.2),
          R(0.35, 0.7),
          R(0.18, 0.3),
          0.04,
          [1, 0.6, 0.2, 0.85],
          [0.8, 0.12, 0.02, 0],
        );
      }
      if (on(5)) {
        this.norm.spawn(
          p.x,
          1.7,
          p.z,
          R(-0.1, 0.1),
          R(0.5, 0.9),
          R(-0.1, 0.1),
          R(1, 1.8),
          0.25,
          0.7,
          [0.2, 0.18, 0.16, 0.35],
          [0.3, 0.3, 0.3, 0],
          -0.05,
          0.5,
        );
      }
    }
    if (flags & 2 && on(9)) {
      this.norm.spawn(
        p.x + R(-0.25, 0.25),
        R(0.6, 1.5),
        p.z + R(-0.25, 0.25),
        R(-0.1, 0.1),
        R(-0.4, 0),
        R(-0.1, 0.1),
        R(0.5, 0.9),
        R(0.07, 0.12),
        0.03,
        [0.6, 0.64, 0.22, 0.85],
        [0.42, 0.46, 0.14, 0],
        5,
      );
    }
    // the rune over it, arcs crawling over it (lightning.js)
    if (flags & 16 && DARK) {
      this.light.markTick(p, body, dt);
    } else if (flags & 16 && on(14)) {
      const a = performance.now() / 300 + Math.random() * 0.4;
      this.add.spawn(
        p.x + Math.cos(a) * 0.45,
        2.25,
        p.z + Math.sin(a) * 0.45,
        0,
        0.1,
        0,
        R(0.3, 0.5),
        0.12,
        0.04,
        [0.75, 0.82, 1, 1],
        [0.5, 0.6, 1, 0],
      );
    }
    // the party's quarry: four red-gold motes circling over it
    if (flags & 1024 && on(12)) {
      const a = performance.now() / 260 + ((Math.random() * 4) | 0) * 1.571;
      const y = (body?.[2] ?? 1.8) + 0.45;
      this.add.spawn(
        p.x + Math.cos(a) * 0.5,
        y,
        p.z + Math.sin(a) * 0.5,
        0,
        0,
        0,
        0.35,
        0.1,
        0.03,
        [1, 0.5, 0.18, 1],
        [0.9, 0.2, 0.08, 0],
      );
    }
    // Forked Volley's Shock (lightning.js)
    if (flags & 32 && DARK) this.light.shockTick(p, body, dt, skill);
    // a charged Shock: arcs caging it until its next hit (lightning.js)
    if (flags & 512 && DARK) {
      this.light.chargedTick(p, body, dt);
    } else if (flags & 512 && on(16)) {
      this.add.spawn(
        p.x + R(-0.3, 0.3),
        R(0.3, 1.7),
        p.z + R(-0.3, 0.3),
        R(-0.5, 0.5),
        R(0.2, 1),
        R(-0.5, 0.5),
        R(0.12, 0.25),
        0.08,
        0.02,
        [0.85, 0.92, 1, 1],
        [0.5, 0.6, 1, 0],
        4,
      );
    }
    if (flags & 4 && on(10)) {
      this.norm.spawn(
        p.x + R(-0.35, 0.35),
        R(0.2, 1.7),
        p.z + R(-0.35, 0.35),
        R(-0.1, 0.1),
        R(-0.15, 0.1),
        R(-0.1, 0.1),
        R(0.7, 1.2),
        R(0.05, 0.09),
        0.02,
        [0.84, 0.9, 0.93, 0.8],
        [0.8, 0.86, 0.9, 0],
      );
    }
    // stunned (the warrior's blows): stars round the head
    if (flags & 128 && on(18)) {
      const a = performance.now() / 220 + Math.random() * 0.3;
      const y = (body?.[2] ?? 1.8) + 0.15;
      this.add.spawn(
        p.x + Math.cos(a) * 0.38,
        y,
        p.z + Math.sin(a) * 0.38,
        0,
        0.15,
        0,
        R(0.25, 0.4),
        0.11,
        0.03,
        [1, 0.9, 0.5, 1],
        [1, 0.75, 0.3, 0],
      );
    }
    // armour cracked by a Sunder gem: chips
    if (flags & 256 && on(3)) {
      this.norm.spawn(
        p.x + R(-0.25, 0.25),
        R(0.6, 1.4),
        p.z + R(-0.25, 0.25),
        R(-0.3, 0.3),
        R(0.1, 0.5),
        R(-0.3, 0.3),
        R(0.5, 0.8),
        R(0.04, 0.07),
        0.02,
        [0.6, 0.58, 0.55, 0.9],
        [0.4, 0.38, 0.36, 0],
        6,
      );
    }
    // infected (Contagion Shot): spores drifting off it, a sick glint now and then
    if (flags & 64) {
      if (on(14)) {
        const a = Math.random() * 6.28;
        this.norm.spawn(
          p.x + Math.cos(a) * 0.3,
          R(0.5, 1.6),
          p.z + Math.sin(a) * 0.3,
          Math.cos(a) * R(0.4, 0.9),
          R(0.1, 0.4),
          Math.sin(a) * R(0.4, 0.9),
          R(0.6, 1),
          R(0.06, 0.1),
          0.03,
          [0.52, 0.6, 0.18, 0.85],
          [0.38, 0.44, 0.12, 0],
          1.5,
        );
      }
      if (on(2.5)) {
        this.add.spawn(
          p.x + R(-0.3, 0.3),
          R(0.6, 1.5),
          p.z + R(-0.3, 0.3),
          0,
          R(0.3, 0.6),
          0,
          R(0.3, 0.5),
          R(0.06, 0.1),
          0.02,
          [0.7, 0.95, 0.3, 0.8],
          [0.4, 0.7, 0.15, 0],
        );
      }
    }
  }

  sparkle(pos, col) {
    const colour = new THREE.Color(col);
    for (let index = 0; index < 18; index++) {
      this.add.spawn(
        pos.x,
        0.3,
        pos.z,
        R(-1, 1),
        R(1, 3),
        R(-1, 1),
        R(0.4, 0.8),
        0.15,
        0.03,
        [colour.r, colour.g, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        3,
      );
    }
  }

  blood(p, n = 14) {
    for (let index = 0; index < n; index++) {
      this.norm.spawn(
        p.x,
        p.y,
        p.z,
        R(-1.5, 1.5),
        R(0.5, 2.5),
        R(-1.5, 1.5),
        R(0.4, 0.8),
        R(0.12, 0.2),
        0.05,
        [0.45, 0.02, 0.02, 0.95],
        [0.25, 0.0, 0.0, 0],
        9,
        0.5,
      );
    }
  }

  // ice golems: chips of ice instead of blood, and a burst of shards and frost when one shatters (s: its size)
  iceChips(p, n = 10) {
    for (let index = 0; index < n; index++) {
      this.norm.spawn(
        p.x,
        p.y,
        p.z,
        R(-2, 2),
        R(0.8, 3),
        R(-2, 2),
        R(0.35, 0.7),
        R(0.06, 0.12),
        0.03,
        [0.82, 0.94, 1, 1],
        [0.6, 0.85, 1, 0],
        9,
        0.3,
      );
    }
  }

  shatter(p, s = 1) {
    for (let index = 0; index < 46 * s; index++) {
      const a = Math.random() * 6.28;
      const sp = R(1.5, 5) * Math.sqrt(s);
      this.norm.spawn(
        p.x + R(-0.3, 0.3) * s,
        R(0.3, 1.8) * s,
        p.z + R(-0.3, 0.3) * s,
        Math.cos(a) * sp,
        R(1, 4.5),
        Math.sin(a) * sp,
        R(0.6, 1.2),
        R(0.1, 0.22) * Math.sqrt(s),
        0.04,
        [0.78, 0.92, 1, 1],
        [0.55, 0.8, 1, 0],
        10,
        0.4,
      );
    }
    // glints
    for (let index = 0; index < 16 * s; index++) {
      this.add.spawn(
        p.x + R(-0.5, 0.5) * s,
        R(0.4, 2) * s,
        p.z + R(-0.5, 0.5) * s,
        R(-1.5, 1.5),
        R(0.5, 2),
        R(-1.5, 1.5),
        R(0.3, 0.6),
        R(0.08, 0.16),
        0.02,
        [0.7, 0.9, 1, 1],
        [0.3, 0.6, 1, 0],
        2,
      );
    }
    // frost cloud
    for (let index = 0; index < 10 * s; index++) {
      this.norm.spawn(
        p.x + R(-0.6, 0.6) * s,
        R(0.2, 1) * s,
        p.z + R(-0.6, 0.6) * s,
        R(-0.6, 0.6),
        R(0.1, 0.5),
        R(-0.6, 0.6),
        R(1.2, 2),
        R(0.5, 0.9) * s,
        R(1.4, 2.2) * s,
        [0.88, 0.95, 1, 0.3],
        [0.88, 0.95, 1, 0],
        0,
        0.6,
      );
    }
  }

  sparks(p, n = 8) {
    for (let index = 0; index < n; index++) {
      this.add.spawn(
        p.x,
        p.y,
        p.z,
        R(-3, 3),
        R(0, 3),
        R(-3, 3),
        R(0.15, 0.35),
        0.12,
        0.02,
        [1, 0.9, 0.6, 1],
        [1, 0.4, 0.1, 0],
        8,
      );
    }
  }

  heal(p) {
    for (let index = 0; index < 30; index++) {
      const a = Math.random() * 6.28;
      const r = R(0.2, 0.6);
      this.add.spawn(
        p.x + Math.cos(a) * r,
        p.y + R(0, 0.4),
        p.z + Math.sin(a) * r,
        0,
        R(0.8, 1.8),
        0,
        R(0.6, 1.1),
        0.18,
        0.04,
        [0.4, 1, 0.5, 0.9],
        [0.2, 0.8, 0.3, 0],
      );
    }
  }

  // reaching a level: a pillar of golden light that rises and thins, a glowing ring sweeping out over the ground,
  // embers spiralling up round the hero, and a burst of sparks from the top of the pillar a moment later. Everything
  // here is freed when it ends (transients); no lights of its own beyond the shared flash.
  levelUp(p) {
    // the pillar: a soft beam turned to face the camera, bright down its middle, fading to the sides and upwards
    const pillar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 7),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 0.66, 0.24),
        map: this._grad(),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    pillar.position.set(p.x, p.y + 3.5, p.z);
    this.scene.add(pillar);
    this.transients.push({
      obj: pillar,
      t: 0,
      dur: 1.9,
      onUpdate: k => {
        const up = Math.min(1, k / 0.18);
        pillar.scale.set(1 - k * 0.5, up, 1);
        pillar.position.y = p.y + 3.5 * up;
        if (this.camera) {
          pillar.lookAt(this.camera.position.x, pillar.position.y, this.camera.position.z);
        }
        pillar.material.opacity = 0.95 * up * (1 - Math.max(0, (k - 0.3) / 0.7));
      },
    });
    // the ring sweeping out over the ground
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.0, 72),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(1, 0.62, 0.2),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(p.x, p.y + 0.06, p.z);
    this.scene.add(ring);
    this.transients.push({
      obj: ring,
      t: 0,
      dur: 1.3,
      onUpdate: k => {
        const e = 1 - Math.pow(1 - k, 3);
        ring.scale.setScalar(0.6 + e * 3.4);
        ring.material.opacity = 0.85 * (1 - k) * (1 - k);
      },
    });
    // embers spiralling up round the hero
    for (let index = 0; index < 70; index++) {
      const a = (index / 70) * Math.PI * 6 + R(-0.2, 0.2);
      const r = R(0.45, 0.75);
      const sw = R(1.0, 1.6);
      this.add.spawn(
        p.x + Math.cos(a) * r,
        p.y + R(0, 0.5),
        p.z + Math.sin(a) * r,
        -Math.sin(a) * sw,
        R(2.2, 4.4),
        Math.cos(a) * sw,
        R(0.9, 1.6),
        R(0.16, 0.26),
        0.03,
        [1, 0.88, 0.5, 1],
        [1, 0.42, 0.08, 0],
      );
    }
    // ...and a burst of sparks from the top of the pillar a moment later
    const top = new THREE.Object3D();
    this.scene.add(top);
    let burst = false;
    this.transients.push({
      obj: top,
      t: 0,
      dur: 0.5,
      onUpdate: k => {
        if (burst || k < 0.6) return;
        burst = true;
        for (let index = 0; index < 50; index++) {
          const a = R(0, Math.PI * 2);
          const sp = R(1.5, 3.8);
          this.add.spawn(
            p.x,
            p.y + 3.2,
            p.z,
            Math.cos(a) * sp,
            R(-0.5, 2.5),
            Math.sin(a) * sp,
            R(0.6, 1.2),
            R(0.12, 0.2),
            0.02,
            [1, 0.95, 0.7, 1],
            [1, 0.5, 0.15, 0],
            4,
          );
        }
      },
    });
    this.flash.color.setRGB(1, 0.8, 0.45);
    this.flash.position.set(p.x, p.y + 1.2, p.z);
    this.flash.intensity = 32;
  }

  dust(p) {
    for (let index = 0; index < 2; index++) {
      this.norm.spawn(
        p.x + R(-0.15, 0.15),
        0.05,
        p.z + R(-0.15, 0.15),
        R(-0.3, 0.3),
        R(0.2, 0.5),
        R(-0.3, 0.3),
        R(0.5, 0.9),
        0.15,
        0.5,
        [0.55, 0.5, 0.42, 0.25],
        [0.55, 0.5, 0.42, 0],
        0,
        2,
      );
    }
  }

  portal(p) {
    for (let index = 0; index < 25; index++) {
      this.norm.spawn(
        p.x + R(-0.4, 0.4),
        R(0.1, 1.6),
        p.z + R(-0.4, 0.4),
        R(-0.3, 0.3),
        R(0.1, 0.4),
        R(-0.3, 0.3),
        R(0.5, 1),
        0.3,
        0.9,
        [0.9, 0.85, 0.7, 0.3],
        [0.9, 0.85, 0.7, 0],
        0,
        1,
      );
    }
  }

  // ---- the warrior's skills
  // a melee sweep: a bright arc of steel light with a softer, wider one behind it, swept through `arc` radians about
  // the swing's facing over dur s, sparks thrown off its edge; y its height, tilt leans it (an overhead cut, an upward
  // slash)
  sweep(pos, rot, radius = 2.6, col = 0xffd8a0, o = {}) {
    const { dur = 0.28, y = 1.0, arc = 1.3, sparks = 10, tilt = 0 } = o;
    const colour = new THREE.Color(col);
    const mk = (geo, k, op) => {
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: colour.clone().multiplyScalar(k),
          transparent: true,
          opacity: op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.userData.sharedGeo = true;
      mesh.position.set(pos.x, y, pos.z);
      mesh.scale.setScalar(radius);
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x = tilt;
      this.scene.add(mesh);
      return mesh;
    };
    const core = mk(WARC.core, 1.35, 0.8);
    const glow = mk(WARC.glow, 0.8, 0.16);
    const a0 = rot - Math.PI / 2 - arc / 2;
    this.transients.push({
      obj: core,
      t: 0,
      dur,
      onUpdate: k => {
        const e = 1 - (1 - k) ** 2;
        core.rotation.y = glow.rotation.y = a0 + e * arc;
        core.material.opacity = 0.8 * (1 - k);
        glow.material.opacity = 0.16 * (1 - k);
        glow.scale.setScalar(radius * (1 + 0.2 * k));
      },
    });
    this.transients.push({ obj: glow, t: 0, dur, onUpdate: () => {} });
    for (let index = 0; index < sparks; index++) {
      const a = rot + (Math.random() - 0.5) * (arc + 1.2);
      const r = radius * R(0.6, 1);
      this.add.spawn(
        pos.x + Math.sin(a) * r,
        y + R(-0.2, 0.2),
        pos.z + Math.cos(a) * r,
        Math.sin(a) * R(1.5, 4),
        R(0.3, 2),
        Math.cos(a) * R(1.5, 4),
        R(0.2, 0.4),
        0.09,
        0.02,
        [colour.r * 1.2, colour.g * 1.2, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        5,
        1,
      );
    }
  }

  // the ground cracking under a blow (Ground Slam, Leap Slam's landing): a crack decal that spreads and fades, stone
  // chips and dust flung out, the shockwave ring and a flash
  cracks(pos, radius = 3, col = 0xffb060, dur = 1.6) {
    const mesh = new THREE.Mesh(
      WARC.plane,
      new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, opacity: 0.95, depthWrite: false }),
    );
    mesh.userData.sharedGeo = true;
    mesh.position.set(pos.x, 0.045, pos.z);
    mesh.rotation.y = Math.random() * 6.28;
    mesh.scale.setScalar(radius * 0.2);
    this.scene.add(mesh);
    const L = (this.scene.userData.noAO ||= []);
    L.push(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: k => {
        const grow = Math.min(1, (k * dur) / 0.14);
        mesh.scale.setScalar(radius * 0.5 * (0.3 + 0.7 * (1 - (1 - grow) ** 2)));
        mesh.material.opacity = 0.9 * (1 - Math.max(0, (k - 0.5) / 0.5));
      },
      onEnd: () => {
        const i = L.indexOf(mesh);
        if (i >= 0) L.splice(i, 1);
      },
    });
    this.ring(pos, radius, col, 0.5);
    this.flash.color.set(col);
    this.flash.position.set(pos.x, 1, pos.z);
    this.flash.intensity = 25;
    // low brown dust, thin enough to see the cracks through
    for (let index = 0; index < 18; index++) {
      const a = Math.random() * 6.28;
      const sp = R(1.5, 4);
      this.norm.spawn(
        pos.x + Math.cos(a) * 0.4,
        0.1,
        pos.z + Math.sin(a) * 0.4,
        Math.cos(a) * sp,
        R(0.3, 1.2),
        Math.sin(a) * sp,
        R(0.6, 1.0),
        R(0.3, 0.5),
        R(0.8, 1.3),
        [0.36, 0.3, 0.24, 0.5],
        [0.3, 0.26, 0.2, 0],
        1.5,
        2.5,
      );
    }
    for (let index = 0; index < 22; index++) {
      const a = Math.random() * 6.28;
      const sp = R(2, 5.5);
      this.norm.spawn(
        pos.x + Math.cos(a) * 0.3,
        0.15,
        pos.z + Math.sin(a) * 0.3,
        Math.cos(a) * sp,
        R(2.5, 6),
        Math.sin(a) * sp,
        R(0.5, 0.9),
        R(0.05, 0.1),
        R(0.04, 0.08),
        [0.42, 0.4, 0.37, 1],
        [0.35, 0.33, 0.3, 0.8],
        14,
        0.5,
      );
    }
  }

  // a ring of light racing out over the ground, nothing else (buffs, the slam: shock throws dust too)
  ring(pos, radius = 3, col = 0xffb060, dur = 0.45) {
    const mesh = new THREE.Mesh(
      WARC.ring,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(col).multiplyScalar(1.3),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.userData.sharedGeo = true;
    mesh.position.set(pos.x, 0.06, pos.z);
    this.scene.add(mesh);
    this.transients.push({
      obj: mesh,
      t: 0,
      dur,
      onUpdate: k => {
        mesh.scale.setScalar(0.3 + k * radius);
        mesh.material.opacity = 0.85 * (1 - k);
      },
    });
  }

  // a hard knock (Shield Bash, Heavy Strike and Execute landing): a ring of light facing the camera where the blow
  // lands, sparks, a flash
  knock(p, col = 0xffe0b0, r = 1.0, sparks = 14) {
    if (this.camera) {
      this.pierceRing(p, this.camera.position.clone().sub(p).normalize(), col, r * 0.6, 0.2);
    }
    this.sparks(p, sparks);
    this.flash.color.set(col);
    this.flash.position.copy(p);
    this.flash.intensity = Math.max(this.flash.intensity, 16);
  }

  // a buff taken up (War Cry, Shield Wall, Riposte, Unbreakable, Berserker Rage): a ring racing out over the ground, a
  // shell of light swelling off the body, a pillar in the way's colour, and motes spiralling up round him
  rally(pos, col = 0xe8703a, o = {}) {
    const { r = 3, h = 3.5, motes = 36, shell = true } = o;
    const colour = new THREE.Color(col);
    this.ring(pos, r, col, 0.5);
    this.pillar(pos, col, h, 1.2, 0.9);
    this.flash.color.copy(colour);
    this.flash.position.set(pos.x, 1.2, pos.z);
    this.flash.intensity = Math.max(this.flash.intensity, 18);
    if (shell) {
      const mesh = new THREE.Mesh(
        WARC.shell,
        new THREE.MeshBasicMaterial({
          color: colour.clone().multiplyScalar(1.2),
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.BackSide,
        }),
      );
      mesh.userData.sharedGeo = true;
      mesh.position.set(pos.x, 1.0, pos.z);
      this.scene.add(mesh);
      this.transients.push({
        obj: mesh,
        t: 0,
        dur: 0.5,
        onUpdate: k => {
          const e = 1 - (1 - k) ** 3;
          mesh.scale.set(0.45 + e * 0.75, 0.7 + e * 0.9, 0.45 + e * 0.75);
          mesh.material.opacity = 0.14 * (1 - k);
        },
      });
    }
    for (let index = 0; index < motes; index++) {
      const a = (index / motes) * 6.28;
      const rr = R(0.4, 0.7);
      this.add.spawn(
        pos.x + Math.cos(a) * rr,
        R(0.1, 0.5),
        pos.z + Math.sin(a) * rr,
        -Math.sin(a) * 1.6,
        R(1.5, 3.2),
        Math.cos(a) * 1.6,
        R(0.6, 1.1),
        R(0.08, 0.14),
        0.02,
        [colour.r, colour.g, colour.b, 1],
        [colour.r, colour.g, colour.b, 0],
        -1.5,
        1.2,
      );
    }
  }

  // Whirlwind: three blades of light spinning round the warrior at chest height for dur s, a haze on the ground under
  // him, sparks flung off the rim and dust at his feet; pos is the figure's own position, read every frame, so it rides
  // along with him
  whirl(pos, radius = 3.6, dur = 0.85, col = 0xe8703a) {
    const colour = new THREE.Color(col);
    const group = new THREE.Group();
    this.scene.add(group);
    const mk = (geo, k, op, y, s) => {
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({
          color: colour.clone().multiplyScalar(k),
          transparent: true,
          opacity: op,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      mesh.userData.sharedGeo = true;
      mesh.position.y = y;
      mesh.scale.setScalar(s);
      group.add(mesh);
      return mesh;
    };
    const blades = [0, 2.094, 4.189].map(a => {
      const m = mk(WARC.core, 1.3, 0.85, 1.0, radius);
      m.rotation.y = a;
      return m;
    });
    const haze = mk(WARC.disc, 0.7, 0.07, 0.07, radius * 0.95);
    this.transients.push({
      obj: group,
      t: 0,
      dur,
      onUpdate: k => {
        group.position.set(pos.x, 0, pos.z);
        group.rotation.y = -k * dur * 22;
        const f = Math.min(1, (k * dur) / 0.1) * (1 - Math.max(0, (k - 0.75) / 0.25));
        for (const blade of blades) {
          blade.material.opacity = 0.85 * f;
        }
        haze.material.opacity = 0.07 * f;
        if (Math.random() < 0.7) {
          const a = -group.rotation.y + R(0, 6.28);
          this.add.spawn(
            pos.x + Math.sin(a) * radius,
            1.0 + R(-0.3, 0.3),
            pos.z + Math.cos(a) * radius,
            Math.cos(a) * 3,
            R(0, 1.5),
            -Math.sin(a) * 3,
            R(0.2, 0.4),
            0.08,
            0.02,
            [colour.r * 1.3, colour.g * 1.3, colour.b, 1],
            [colour.r, colour.g, colour.b, 0],
            4,
            1,
          );
        }
        if (Math.random() < 0.5) this.dust(pos);
      },
    });
  }

  // Shield Charge: a streak of steel light along the run and dust kicked up behind him, from where he set off to where
  // he arrives
  chargeRun(from, to, col = 0x8ab0d0, dur = 0.35) {
    this.streak(from.clone().setY(0.9), to.clone().setY(0.9), col, false);
    for (let index = 0; index < 10; index++) {
      const k = (index + 0.5) / 10;
      const x = from.x + (to.x - from.x) * k;
      const z = from.z + (to.z - from.z) * k;
      setTimeout(() => {
        for (let j = 0; j < 5; j++) {
          this.norm.spawn(
            x + R(-0.3, 0.3),
            0.15,
            z + R(-0.3, 0.3),
            R(-1, 1),
            R(0.8, 2),
            R(-1, 1),
            R(0.5, 0.9),
            R(0.3, 0.5),
            R(0.9, 1.4),
            [0.45, 0.4, 0.34, 0.55],
            [0.4, 0.36, 0.3, 0],
            2,
            2.5,
          );
        }
      }, k * dur * 1000);
    }
  }

  update(dt, zone, time) {
    for (const emitter of this.emitters) {
      if (emitter.zone !== zone || !emitter.rate) continue;
      let a = (this.acc.get(emitter) || 0) + dt * emitter.rate;
      while (a >= 1) {
        a -= 1;
        this.emit(emitter);
      }
      this.acc.set(emitter, a);
    }
    this.tickZones(dt, zone);
    this.frost.update(dt);
    this.fire.update(dt, this.camera);
    this.light.update(dt);
    this.earth.update(dt);
    this.add.update(dt);
    this.norm.update(dt);
    this.flash.intensity *= Math.max(0, 1 - dt * 14);
    if (this.markerT < 1) {
      this.markerT = Math.min(1, this.markerT + dt / 0.5);
      const progress = this.markerT;
      this.marker.visible = progress < 1;
      this.marker.material.opacity = 0.75 * (1 - THREE.MathUtils.smoothstep(progress, 0.28, 1));
      this.marker.scale.setScalar(0.86 + 0.28 * (1 - progress) ** 6);
      this.marker.rotation.y = 0.34 * (1 - progress) ** 5;
    }
    for (let index = this.transients.length - 1; index >= 0; index--) {
      const transient = this.transients[index];
      transient.t += dt;
      if (transient.onUpdate) transient.onUpdate(Math.min(1, transient.t / transient.dur));
      else transient.obj.material.opacity = Math.max(0, 1 - transient.t / transient.dur);
      if (transient.t > transient.dur) {
        transient.onEnd?.();
        this.scene.remove(transient.obj);
        free(transient.obj);
        this.transients.splice(index, 1);
      }
    }
    this.targetRing.rotation.y = time * 1.5;
  }

  emit(e) {
    const p = e.pos;
    const scale = e.scale || 1;
    if (e.type === 'fire') {
      const a = Math.random() * 6.28;
      const r = Math.random() * 0.3 * scale;
      const g = e.color === 'green';
      this.add.spawn(
        p.x + Math.cos(a) * r,
        p.y,
        p.z + Math.sin(a) * r,
        R(-0.1, 0.1),
        R(1.0, 2.0) * scale,
        R(-0.1, 0.1),
        R(0.35, 0.8),
        R(0.45, 0.75) * scale,
        0.08,
        g ? [0.35, 1, 0.5, 0.9] : [1, 0.62, 0.22, 0.9],
        g ? [0.05, 0.5, 0.25, 0] : [0.9, 0.15, 0.02, 0],
      );
      if (Math.random() < 0.15) {
        this.add.spawn(
          p.x,
          p.y + 0.2,
          p.z,
          R(-0.4, 0.4),
          R(1.5, 3),
          R(-0.4, 0.4),
          R(0.8, 1.6),
          0.07,
          0.02,
          [1, 0.8, 0.4, 1],
          [1, 0.3, 0, 0],
          -0.2,
        );
      }
    } else if (e.type === 'ember') {
      // col: another colour (a Legendary bow's: bow-look.js); r: how far round
      const r = e.r ?? 0.4;
      const c = e.col;
      this.add.spawn(
        p.x + R(-r, r),
        p.y,
        p.z + R(-r * 0.75, r * 0.75),
        R(-0.3, 0.3),
        R(0.8, 2.0),
        R(-0.3, 0.3),
        R(0.6, 1.4),
        0.08,
        0.02,
        c ? [c[0], c[1], c[2], 1] : [1, 0.7, 0.3, 1],
        c ? [c[0] * 0.8, c[1] * 0.5, c[2] * 0.5, 0] : [1, 0.2, 0, 0],
      );
    } else if (e.type === 'wisps') {
      // drifting will-o'-wisps: soft glowing motes, gold in town
      const c = Math.random() < 0.7 ? [1, 0.8, 0.45, 0.9] : [0.55, 0.85, 1, 0.9];
      this.add.spawn(
        p.x + R(-14, 14),
        R(0.4, 3.5),
        p.z + R(-14, 14),
        R(-0.3, 0.3),
        R(-0.05, 0.25),
        R(-0.3, 0.3),
        R(3, 6),
        R(0.08, 0.16),
        0.02,
        c,
        [c[0], c[1], c[2], 0],
      );
    } else if (e.type === 'motes') {
      // sunlit dust drifting around the camera focus
      // r: how far round (the cave's light shafts: their own width)
      const r = e.r || 12;
      this.add.spawn(
        p.x + R(-r, r),
        R(0.3, 4),
        p.z + R(-r, r),
        R(-0.15, 0.15),
        R(-0.05, 0.1),
        R(-0.15, 0.15),
        R(4, 8),
        0.05,
        0.05,
        [1, 0.92, 0.75, 0.55],
        [1, 0.9, 0.7, 0],
      );
    } else if (e.type === 'snow') {
      // flakes falling and drifting, round the emitter (Frostfang Glacier, its cave mouth)
      const r = e.r || 14;
      this.norm.spawn(
        p.x + R(-r, r),
        R(5, 9),
        p.z + R(-r, r),
        R(-0.9, -0.3),
        R(-1.6, -1.0),
        R(-0.3, 0.3),
        R(4, 6.5),
        R(0.05, 0.11),
        0.05,
        [1, 1, 1, 0.95],
        [0.92, 0.96, 1, 0],
      );
    } else if (e.type === 'gust') {
      // snow blown low along the ground by the wind (Frostfang Glacier)
      const r = e.r || 14;
      this.norm.spawn(
        p.x + R(-r, r),
        R(0.05, 0.6),
        p.z + R(-r, r),
        R(-6.5, -3.5),
        R(0, 0.35),
        R(-1.4, -0.4),
        R(0.7, 1.3),
        R(0.05, 0.09),
        R(0.2, 0.4),
        [0.94, 0.97, 1, 0.5],
        [0.9, 0.95, 1, 0],
      );
    } else if (e.type === 'mist') {
      // cold mist rolling off ice (the Frozen Falls)
      this.norm.spawn(
        p.x + R(-1.5, 1.5),
        p.y,
        p.z + R(-1.5, 1.5),
        R(-0.6, -0.1),
        R(0.05, 0.25),
        R(-0.3, 0.3),
        R(3, 5),
        R(1.0, 1.8),
        R(2.0, 3.0),
        [0.9, 0.96, 1, 0.22],
        [0.9, 0.96, 1, 0],
        0,
        0.4,
      );
    } else if (e.type === 'smoke') {
      this.norm.spawn(
        p.x + R(-0.1, 0.1),
        p.y,
        p.z + R(-0.1, 0.1),
        R(0.1, 0.4),
        R(0.5, 0.9),
        R(-0.2, 0.1),
        R(3, 5.5),
        R(0.4, 0.6),
        R(2.2, 3.2),
        [0.42, 0.4, 0.38, 0.32],
        [0.6, 0.6, 0.6, 0],
        -0.02,
        0.2,
      );
    }
  }
}
