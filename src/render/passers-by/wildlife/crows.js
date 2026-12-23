// Flocks of crows on the battlefield, in the graveyard, at the gibbet and in the burned hamlet, pecking about on the
// ground. Come near and they take off, circle overhead for a while, then settle again. One instanced mesh for them all.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { turnTowards } from '../turning.js';
import { createCrowMaterial, createCrowShape } from './crow-look.js';

// `spread`: how far from the flock's middle they peck, in metres.
const FLOCKS = [
  { x: 118, z: 10.5, count: 8, spread: 7 },
  { x: 139, z: -87, count: 6, spread: 5 },
  { x: 79, z: -52, count: 4, spread: 3 },
  { x: 83, z: 36, count: 6, spread: 5 },
];

const TAKE_OFF_WITHIN = 9; // metres
const LAND_BEYOND = 11;
const IN_THE_AIR = 0.05; // metres up: its wings beat
const SIZE = 1.6; // about 0.45 m from beak to tail

export function createCrows({ group, time }) {
  const crows = FLOCKS.flatMap(flock => Array.from({ length: flock.count }, () => createCrow(flock)));
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(crows.length * 2), 2); // beat's start, beating or not
  crows.forEach((crow, index) => flap.setXY(index, crow.phase, 0));
  const shape = createCrowShape().setAttribute('aFlap', flap);
  const mesh = new THREE.InstancedMesh(shape, createCrowMaterial(time), crows.length);
  mesh.frustumCulled = false;
  group.add(mesh);

  return {
    update(dt, isInView, hero) {
      mesh.visible = false;
      crows.forEach((crow, index) => {
        move(crow, dt, hero);
        flap.setY(index, crow.y > IN_THE_AIR ? 1 : 0);
        const isShown = isInView(crow.x, crow.z, crow.y);
        mesh.visible ||= isShown;
        mesh.setMatrixAt(index, placeCrow(crow, time.value, isShown));
      });
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        flap.needsUpdate = true;
      }
    },
  };
}

function createCrow(flock) {
  const angle = randomBetween(0, Math.PI * 2);
  const distance = randomBetween(0, flock.spread);
  return {
    flock,
    x: flock.x + Math.cos(angle) * distance,
    y: 0,
    z: flock.z + Math.sin(angle) * distance,
    rotation: randomBetween(0, Math.PI * 2),
    climb: 0, // metres a second
    isFlying: false,
    timeLeft: randomBetween(0.5, 3), // seconds until its next hop, or until it may land
    phase: randomBetween(0, 6.28), // so they don't all move together
    circle: {
      angle: randomBetween(0, Math.PI * 2),
      radius: randomBetween(3, 6),
      height: randomBetween(5, 9),
      speed: randomBetween(0.5, 0.8) * (Math.random() < 0.5 ? 1 : -1), // radians a second
    },
  };
}

function move(crow, dt, hero) {
  const isDisturbed = Math.hypot(crow.x - hero.x, crow.z - hero.z) < TAKE_OFF_WITHIN;
  if (!crow.isFlying && isDisturbed) takeOff(crow);
  if (crow.isFlying) fly(crow, dt, hero);
  else peck(crow, dt);
}

function takeOff(crow) {
  crow.isFlying = true;
  crow.timeLeft = randomBetween(8, 14);
  crow.climb = randomBetween(3, 4.5);
  crow.circle.angle = Math.atan2(crow.z - crow.flock.z, crow.x - crow.flock.x);
}

// Up, then round and round above the flock's ground; down again once you've gone.
function fly(crow, dt, hero) {
  const { flock, circle } = crow;
  const isHeroNear = Math.hypot(flock.x - hero.x, flock.z - hero.z) < LAND_BEYOND;
  const isLanding = crow.timeLeft <= 0 && !isHeroNear;
  circle.angle += circle.speed * dt;
  const dx = flock.x + Math.cos(circle.angle) * circle.radius - crow.x;
  const dz = flock.z + Math.sin(circle.angle) * circle.radius - crow.z;
  const wantedClimb = ((isLanding ? 0 : circle.height) - crow.y) * 1.5;
  crow.climb += (wantedClimb - crow.climb) * Math.min(1, dt * 2);
  crow.y = Math.max(0, crow.y + crow.climb * dt);
  crow.rotation = turnTowards(crow.rotation, Math.atan2(dx, dz), dt * 5);
  crow.x += dx * Math.min(1, dt * 1.6);
  crow.z += dz * Math.min(1, dt * 1.6);
  crow.timeLeft -= dt;
  if (isLanding && crow.y < IN_THE_AIR) {
    crow.isFlying = false;
    crow.y = 0;
    crow.timeLeft = randomBetween(1, 3);
  }
}

// Now and then a hop to peck somewhere else.
function peck(crow, dt) {
  crow.timeLeft -= dt;
  if (crow.timeLeft > 0) return;
  crow.timeLeft = randomBetween(0.6, 3);
  const angle = randomBetween(0, Math.PI * 2);
  const distance = randomBetween(0.2, 0.8);
  const x = crow.x + Math.cos(angle) * distance;
  const z = crow.z + Math.sin(angle) * distance;
  if (Math.hypot(x - crow.flock.x, z - crow.flock.z) >= crow.flock.spread) return;
  crow.x = x;
  crow.z = z;
  crow.rotation = Math.atan2(Math.cos(angle), Math.sin(angle));
}

const holder = new THREE.Object3D(); // scratch

// Leaning into its circle in the air; bobbing and pecking on the ground. Off screen it is shrunk to nothing.
function placeCrow({ x, y, z, rotation, isFlying, phase, circle }, seconds, isShown) {
  const bob = isFlying ? 0 : Math.max(0, Math.sin(seconds * 9 + phase)) * 0.015;
  const nod = isFlying ? 0 : Math.max(0, Math.sin(seconds * 1.3 + phase * 2)) * 0.5;
  const lean = isFlying ? -circle.speed * 0.35 : 0;
  holder.position.set(x, y + bob, z);
  holder.rotation.set(nod, rotation, lean);
  holder.scale.setScalar(isShown ? SIZE : 0);
  holder.updateMatrix();
  return holder.matrix;
}
