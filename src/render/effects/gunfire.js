// The shots of the themes without bows: Classic's musket and High fantasy's magic missile.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { moveFlash, setFlash } from './flash.js';
import { toParticleColor } from './particles.js';

const MISSILE_SPEED = 26; // metres a second
const SHORTEST_FLIGHT = 0.12; // seconds

export function fireMusket(fx, from, to) {
  const direction = to.clone().sub(from).normalize();
  for (let count = 0; count < 10; count++) addMuzzleFlame(fx, from, direction);
  for (let count = 0; count < 16; count++) addPowderSmoke(fx, from, direction);
  setFlash(fx, from, 0xffc070, 30);
  addTracer(fx, from, to);
  fx.sparks(to, 10);
}

function addMuzzleFlame(fx, { x, y, z }, direction) {
  const speed = randomBetween(2, 7);
  fx.add.spawn(
    x,
    y,
    z,
    direction.x * speed + randomBetween(-1, 1),
    direction.y * speed + randomBetween(-0.5, 1),
    direction.z * speed + randomBetween(-1, 1),
    randomBetween(0.06, 0.14),
    randomBetween(0.4, 0.7),
    0.1,
    [1, 0.85, 0.5, 1],
    [1, 0.4, 0.1, 0],
  );
}

function addPowderSmoke(fx, { x, y, z }, direction) {
  const speed = randomBetween(0.5, 2.5);
  fx.norm.spawn(
    x,
    y,
    z,
    direction.x * speed + randomBetween(-0.3, 0.3),
    direction.y * speed + randomBetween(0.2, 0.8),
    direction.z * speed + randomBetween(-0.3, 0.3),
    randomBetween(1.2, 2.4),
    randomBetween(0.3, 0.5),
    randomBetween(1.4, 2.2),
    [0.85, 0.85, 0.82, 0.55],
    [0.7, 0.7, 0.7, 0],
    -0.15,
    1.5,
  );
}

function addTracer(fx, from, to) {
  const material = new THREE.LineBasicMaterial({
    color: 0xffe0a0,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
  });
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([from, to]), material);
  fx.scene.add(line);
  fx.transients.push({ obj: line, t: 0, dur: 0.12 });
}

export function fireMagicMissile(fx, from, to, hex) {
  const color = new THREE.Color(hex);
  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 8),
    new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(3), transparent: true }),
  );
  orb.position.copy(from);
  fx.scene.add(orb);
  setFlash(fx, from, hex, 20);
  fx.transients.push({
    obj: orb,
    t: 0,
    dur: Math.max(SHORTEST_FLIGHT, from.distanceTo(to) / MISSILE_SPEED),
    onUpdate: progress => {
      orb.position.lerpVectors(from, to, progress);
      orb.position.y += Math.sin(progress * Math.PI) * 0.4;
      for (let count = 0; count < 3; count++) addMissileSparkle(fx, orb.position, color);
      moveFlash(fx, orb.position, 14);
    },
    onEnd: () => {
      for (let count = 0; count < 40; count++) addMissileBurst(fx, to, color);
      moveFlash(fx, to, 35);
    },
  });
}

function addMissileSparkle(fx, { x, y, z }, color) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-0.5, 0.5),
    randomBetween(-0.2, 0.5),
    randomBetween(-0.5, 0.5),
    randomBetween(0.25, 0.5),
    0.3,
    0.02,
    toParticleColor(color, 1),
    toParticleColor(color, 0),
  );
}

function addMissileBurst(fx, { x, y, z }, color) {
  fx.add.spawn(
    x,
    y,
    z,
    randomBetween(-4, 4),
    randomBetween(-1, 4),
    randomBetween(-4, 4),
    randomBetween(0.3, 0.6),
    0.25,
    0.03,
    [1, 1, 1, 1],
    toParticleColor(color, 0),
    2,
    2,
  );
}
