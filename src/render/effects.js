// The game's effects: skills, hits, statuses, warnings and what lies on the ground. The parts they stand on are in
// src/render/effects/.
import * as THREE from 'three';
import { THEME } from '../theme.js';
import { Earth } from './earth.js';
import { createGlowBall } from './effects/arrow-parts.js';
import { shootArrow } from './effects/arrows.js';
import { addPool } from './effects/bile-pool.js';
import { swirlBuffAura } from './effects/buff-auras.js';
import { addElementImpact, castFlash } from './effects/element-hits.js';
import { Emitters } from './effects/emitters.js';
import { dropMeteor, gatherToxicCloud, rainArrows, rainWave } from './effects/from-the-sky.js';
import { addPierceRing, addRotBurst } from './effects/gem-hits.js';
import { ClickMark, createHoverRing, createTargetRing, turnTargetRing } from './effects/ground-marks.js';
import { GroundSkills } from './effects/ground-skills.js';
import { warnCircle, warnCone, warnLine } from './effects/ground-warnings.js';
import { fireMagicMissile, fireMusket } from './effects/gunfire.js';
import { addIceChips, addIceSpikes, addIceSplinters, shatterIce } from './effects/ice.js';
import { addArc, strikeFromSky } from './effects/lightning-arcs.js';
import { ParticlePool, setParticlePerspective } from './effects/particles.js';
import { keepShaders } from './effects/shader-keepers.js';
import { burstStatus } from './effects/status-bursts.js';
import { drawStatuses } from './effects/status-ticks.js';
import { addStreak, lobEmber } from './effects/streaks.js';
import { updateTransients } from './effects/transients.js';
import { Fire } from './fire.js';
import { Frost } from './frost.js';
import { Lightning } from './lightning.js';

const DARK = THEME.id === 'dark';
const FLASH_FADE = 14; // the part of the flash's light lost, a second

const R = (a, b) => a + Math.random() * (b - a);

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

export class Effects {
  constructor(scene, T) {
    this.scene = scene;
    this.uScale = { value: 40 }; // pixels to a metre
    this.add = new ParticlePool(3000, THREE.AdditiveBlending, T.soft, this.uScale);
    this.norm = new ParticlePool(2500, THREE.NormalBlending, T.soft, this.uScale);
    scene.add(this.add.points, this.norm.points);
    (scene.userData.noAO ||= []).push(this.add.points, this.norm.points);
    this.emitters = new Emitters(this.add, this.norm);
    this.flash = new THREE.PointLight(0xffc070, 0, 10, 1.6);
    scene.add(this.flash);
    this.transients = [];
    keepShaders(scene);
    this.frost = new Frost(this); // the Frost path's ice (frost.js)
    this.fire = new Fire(this); // the Fire path's flames (fire.js); this.camera is set by world-effects.js
    this.light = new Lightning(this); // the Lightning path's bolts, rod, orb and rune (lightning.js, Dark fantasy)
    // the warrior's Earthbreaker way: cracks, spikes, eruptions, the maul (earth.js, Dark fantasy)
    this.earth = new Earth(this);
    this.groundSkills = new GroundSkills(this);
    this.clickMark = new ClickMark(scene);
    this.targetRing = createTargetRing(scene);
    this.hoverRing = createHoverRing(scene);
  }

  setScale(pixelsPerMetre, hasPerspective = false) {
    this.uScale.value = pixelsPerMetre;
    setParticlePerspective(hasPerspective);
  }

  setEmitters(list) {
    this.emitters.list = list;
  }

  clickAt(x, z, color = 0xffd478) {
    this.clickMark.show(x, z, color);
  }

  // ---- shots, and how they land

  muzzle(from, to) {
    fireMusket(this, from, to);
  }

  bolt(from, to, color = 0x9a7aff) {
    fireMagicMissile(this, from, to, color);
  }

  // `look`: see arrows.js. Returns the arrow's mesh.
  arrow(from, to, isHeavy = false, color = 0xffe2a0, element = null, look = null) {
    return shootArrow(this, { from, to, isHeavy, color, element, look });
  }

  impact(place, element, isHeavy = false, direction = null) {
    addElementImpact(this, place, { element, isHeavy, direction });
  }

  castFlash(place, element) {
    castFlash(this, place, element);
  }

  pierceRing(place, direction, color, radius, duration) {
    addPierceRing(this, place, { direction, color, radius, duration });
  }

  rotBurst(place, stacks) {
    addRotBurst(this, place, stacks);
  }

  // a small glowing ball to put in the scene
  ember(color, isBig) {
    return createGlowBall(color, isBig);
  }

  lob(from, to, color, duration, height) {
    lobEmber(this, from, to, { color, duration, height });
  }

  streak(from, to, color, isBig) {
    addStreak(this, from, to, { color, isBig });
  }

  arc(from, to, isSmall) {
    addArc(this, from, to, isSmall);
  }

  skyBolt(place) {
    strikeFromSky(this, place);
  }

  rain(place, radius, waves, color = 0xffe2a0, element = null) {
    rainArrows(this, place, { radius, waves, color, element });
  }

  rainWave(place, radius, color = 0xa6b04a, element = 'poison', rank = 1) {
    rainWave(this, place, { radius, color, element, rank });
  }

  toxicCloud(place) {
    gatherToxicCloud(this, place);
  }

  meteor(place, delay) {
    dropMeteor(this, place, delay);
  }

  iceSpikes(place, radius, count) {
    addIceSpikes(this, place, radius, count);
  }

  shards(from, at, reach, spread) {
    addIceSplinters(this, from, at, { reach, spread });
  }

  iceChips(place, chips) {
    addIceChips(this, place, chips);
  }

  shatter(place, size) {
    shatterIce(this, place, size);
  }

  // ---- warnings and what creatures leave on the ground

  warn(x, z, radius, duration) {
    warnCircle(this, { x, z, radius, duration });
  }

  warnCone(x, z, angle, radius, arc, duration) {
    warnCone(this, { x, z, angle, radius, arc, duration });
  }

  warnLine(fromX, fromZ, toX, toZ, duration) {
    warnLine(this, { x: fromX, z: fromZ }, { x: toX, z: toZ }, duration);
  }

  pool(x, z, radius, duration, color) {
    addPool(this, { x, z, radius, duration, color });
  }

  // ---- what a body wears

  buffAura(place, element, dt) {
    swirlBuffAura(this, place, element, dt);
  }

  statusBurst(place, status) {
    burstStatus(this, place, status);
  }

  statusTick(place, flags, dt, body, shockStacks) {
    drawStatuses(this, place, flags, { dt, body, shockStacks });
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
    this.emitters.update(dt, zone);
    this.groundSkills.update(dt);
    this.frost.update(dt);
    this.fire.update(dt, this.camera);
    this.light.update(dt);
    this.earth.update(dt);
    this.add.update(dt);
    this.norm.update(dt);
    this.flash.intensity *= Math.max(0, 1 - dt * FLASH_FADE);
    this.clickMark.update(dt);
    updateTransients(this.scene, this.transients, dt);
    turnTargetRing(this.targetRing, time);
  }
}
