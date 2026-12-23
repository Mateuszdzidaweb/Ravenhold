// An arrow or a crossbow bolt in flight: its shaft and head, what trails behind it, and what happens where it lands.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { createIceArrowhead } from '../frost/arrowhead.js';
import { randomBetween } from '../random.js';
import { skipSoftShadowsUntilRemoved } from '../scene.js';
import { ARROW_PARTS, createGlowBall, glowMaterial, hazeMaterial } from './arrow-parts.js';
import { addElementImpact, addElementTrail, castFlash } from './element-hits.js';
import { toParticleColor } from './particles.js';
import { markShared } from './transients.js';

const IS_DARK = THEME.id === 'dark';
const SPEED = 32; // metres a second
const SHORTEST_FLIGHT = 0.08; // seconds
const LENGTH = 0.7; // metres
const HEAVY_LENGTH = 0.9; // metres
const SPIN = 0.6; // radians a frame
const TAIL_LENGTH = 0.9; // metres, less on a short flight
const TAIL_BOLT = { w: 0.045, life: 0.05, br: 0, rough: 0.09 }; // see `bolt` in lightning.js

const lookPoint = new THREE.Vector3();
const tailEnd = new THREE.Vector3();
const heading = new THREE.Vector3();

// `shot`:
//   from, to         where it is loosed and where it lands
//   isHeavy          a bigger one
//   color, element   'fire', 'frost', 'lightning', 'poison' or none
//   look             any of these, or nothing:
//     tail           a streak of lightning behind it (Forked Volley)
//     ghost          a phantom: all of it glows, with a wake (a Multiply gem's second arrow)
//     wake           the wake alone
//     lance          a long tail of light behind the head (a Pierce gem)
//     via            it flies a curve by way of this point (a Return gem), and with `spin` it tumbles
//     speed          metres a second
//     catchFx        it ends in a hand: a flare and no impact
//     venomTrail     draws its own trail; told how far along it is, 0 to 1
//     current        told the same every frame, whatever else trails it
// Returns the arrow's mesh.
export function shootArrow(fx, shot) {
  const arrow = new Arrow(fx, shot);
  fx.scene.add(arrow.mesh);
  fx.transients.push({
    obj: arrow.mesh,
    t: 0,
    dur: arrow.duration,
    onUpdate: progress => arrow.fly(progress),
    onEnd: () => arrow.land(),
  });
  return arrow.mesh;
}

class Arrow {
  constructor(fx, { from, to, isHeavy, color, element, look }) {
    this.fx = fx;
    this.from = from;
    this.to = to;
    this.isHeavy = isHeavy;
    this.color = color;
    this.tint = new THREE.Color(color);
    this.element = element;
    this.look = look || {};
    this.isBurning = element === 'fire' && IS_DARK && !this.look.ghost; // a head of real flame (fire.js)
    this.distance = from.distanceTo(to);
    this.duration = Math.max(SHORTEST_FLIGHT, this.distance / (this.look.speed || SPEED));
    this.spin = 0; // radians
    this.tail = this.look.tail && IS_DARK ? this.createTail() : null;
    this.addTrail = this.pickTrail();
    this.mesh = this.build();
    this.mesh.position.copy(from);
    this.mesh.lookAt(to);
  }

  build() {
    const { color, element, look, isHeavy } = this;
    const isIcy = element === 'frost' && IS_DARK;
    const glowing = look.ghost || isIcy ? glowMaterial(color) : null;
    const head = (isHeavy ? HEAVY_LENGTH : LENGTH) / 2; // metres from the middle
    const shape = isHeavy ? ARROW_PARTS.heavyShaft : ARROW_PARTS.shaft;
    const shaft = markShared(new THREE.Mesh(shape, glowing || ARROW_PARTS.shaftMaterial));
    const tip = markShared(new THREE.Mesh(ARROW_PARTS.tip, glowing || ARROW_PARTS.tipMaterial));
    addPart(shaft, tip, head);
    if (isIcy) skipSoftShadowsUntilRemoved(this.fx.scene, shaft);
    if (isIcy && !look.ghost) {
      addPart(shaft, createIceArrowhead(isHeavy), head + 0.05);
      tip.visible = false;
    }
    if (element || look.ghost) addPart(shaft, createGlowBall(color, isHeavy || look.ghost), head + 0.03);
    if (look.lance) addLance(shaft, color, head);
    return shaft;
  }

  // From the arrow back to where its streak ends.
  createTail() {
    const length = Math.min(TAIL_LENGTH, this.distance * 0.6);
    return this.to.clone().sub(this.from).normalize().multiplyScalar(-length);
  }

  // What it leaves behind, frame by frame.
  pickTrail() {
    const { fx, look, element, isHeavy } = this;
    if (look.ghost) return () => this.addWake({ shortest: 0.3, longest: 0.5, size: 0.22 });
    if (look.wake) return () => this.addWake({ shortest: 0.45, longest: 0.7, size: 0.2 });
    if (this.isBurning) return () => fx.fire.arrowTick(this.mesh.position, isHeavy);
    if (look.venomTrail) return look.venomTrail;
    if (element === 'lightning' && IS_DARK) return () => fx.light.arrowTick(this.mesh.position, isHeavy);
    if (element) return () => addElementTrail(fx, this.mesh.position, element, isHeavy);
    return () => this.addGlint();
  }

  fly(progress) {
    const { mesh, look } = this;
    if (look.via) this.followCurve(progress);
    else this.followLine(progress);
    look.current?.(progress);
    if (this.tail) this.fx.light.bolt(tailEnd.copy(mesh.position).add(this.tail), mesh.position, TAIL_BOLT);
    this.addTrail(progress);
  }

  // Straight, but for a slight rise.
  followLine(progress) {
    this.mesh.position.lerpVectors(this.from, this.to, progress);
    this.mesh.position.y += Math.sin(progress * Math.PI) * this.distance * 0.03;
  }

  // Nose along the curve.
  followCurve(progress) {
    const { mesh, from, to } = this;
    const { via, spin } = this.look;
    const rest = 1 - progress;
    for (const axis of ['x', 'y', 'z']) {
      mesh.position[axis] =
        rest * rest * from[axis] + 2 * rest * progress * via[axis] + progress * progress * to[axis];
      lookPoint[axis] = rest * (via[axis] - from[axis]) + progress * (to[axis] - via[axis]);
    }
    mesh.lookAt(lookPoint.add(mesh.position));
    if (!spin) return;
    this.spin += SPIN;
    mesh.rotateX(this.spin);
  }

  // Lingers along the way it came.
  addWake({ shortest, longest, size }) {
    const { x, y, z } = this.mesh.position;
    for (let count = 0; count < 3; count++) {
      this.fx.add.spawn(
        x + randomBetween(-0.06, 0.06),
        y + randomBetween(-0.06, 0.06),
        z + randomBetween(-0.06, 0.06),
        randomBetween(-0.2, 0.2),
        randomBetween(-0.05, 0.3),
        randomBetween(-0.2, 0.2),
        randomBetween(shortest, longest),
        size,
        0.02,
        toParticleColor(this.tint, 0.6),
        toParticleColor(this.tint, 0),
      );
    }
  }

  // A plain arrow's: every frame behind a heavy one, half as often behind a light one.
  addGlint() {
    if (!this.isHeavy && Math.random() >= 0.5) return;
    const { x, y, z } = this.mesh.position;
    const size = this.isHeavy ? 0.25 : 0.12;
    const start = toParticleColor(this.tint, 0.8);
    this.fx.add.spawn(x, y, z, 0, 0, 0, 0.25, size, 0.02, start, toParticleColor(this.tint, 0));
  }

  land() {
    const { fx, from, to, element, isHeavy, look } = this;
    heading.copy(to).sub(from).setY(0).normalize();
    if (look.catchFx) {
      castFlash(fx, to, element);
      fx.sparks(to, 6);
    } else if (this.isBurning) {
      fx.fire.hit(to, isHeavy);
      fx.earth.vfx.elementHit(to, heading, 'fire', isHeavy);
    } else if (element) {
      addElementImpact(fx, to, { element, isHeavy, direction: look.ghost ? null : heading });
    } else {
      fx.sparks(to, isHeavy ? 12 : 5);
    }
  }
}

function addPart(shaft, part, z) {
  part.position.z = z;
  shaft.add(part);
}

function addLance(shaft, color, head) {
  addPart(shaft, markShared(new THREE.Mesh(ARROW_PARTS.lance, glowMaterial(color))), head - 0.62);
  addPart(shaft, markShared(new THREE.Mesh(ARROW_PARTS.lanceHaze, hazeMaterial(color))), head - 0.5);
}
