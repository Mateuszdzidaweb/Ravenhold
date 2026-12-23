// Ice splinters thrown out all round from where something broke: they tumble, land and melt.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { MIST_END } from './cold-light.js';
import { createIceMaterial, SPLINTER } from './ice.js';

const LIFE = 1.8; // seconds
const GRAVITY = 14; // metres a second, each second
const DRAG = 1.2; // the part of its speed lost, a second
const GROUND = 0.03; // metres
const MELTING = 0.6; // the part of its life after which it melts
const OPACITY = 0.92;
const FADE = 0.25; // the last part of its life in which it fades
const PUFFS = 14;
const PUFF = [0.86, 0.92, 0.95, 0.55];

// Used again for every splinter drawn.
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const size = new THREE.Vector3();

// `groups`: [{ count, reach }], `reach` being about how far they fly, in metres. All are drawn together.
export function throwSplinters(frost, center, groups) {
  const splinters = groups.flatMap(({ count, reach }) =>
    Array.from({ length: count }, () => createSplinter(center, reach)),
  );
  const material = createIceMaterial(OPACITY);
  const mesh = new THREE.InstancedMesh(SPLINTER, material, splinters.length);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const step = (progress, dt) => {
    const melted = Math.max(0, (progress - MELTING) / (1 - MELTING));
    for (let index = 0; index < splinters.length; index++) {
      const splinter = splinters[index];
      if (!splinter.hasLanded) moveSplinter(splinter, dt);
      rotation.setFromEuler(splinter.turn);
      matrix.compose(splinter.place, rotation, size.setScalar(splinter.size * (1 - melted)));
      mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = OPACITY * Math.min(1, (1 - progress) / FADE);
  };
  frost._run(mesh, LIFE, step, [material, mesh]);
  puffFrost(frost.fx, center);
}

function createSplinter(center, reach) {
  const angle = randomBetween(-Math.PI, Math.PI);
  const speed = randomBetween(0.5, 1) * reach * 1.6;
  return {
    place: center.clone(),
    velocity: new THREE.Vector3(Math.cos(angle) * speed, randomBetween(1, 3.5), Math.sin(angle) * speed),
    turn: new THREE.Euler(randomBetween(0, 6), randomBetween(0, 6), randomBetween(0, 6)),
    spin: new THREE.Vector3(randomBetween(-14, 14), randomBetween(-14, 14), randomBetween(-14, 14)),
    size: randomBetween(0.14, 0.3),
    hasLanded: false,
  };
}

function moveSplinter(splinter, dt) {
  const { place, velocity, turn, spin } = splinter;
  velocity.y -= GRAVITY * dt;
  velocity.multiplyScalar(1 - dt * DRAG);
  place.addScaledVector(velocity, dt);
  turn.set(turn.x + spin.x * dt, turn.y + spin.y * dt, turn.z + spin.z * dt);
  if (place.y > GROUND) return;
  place.y = GROUND;
  splinter.hasLanded = true;
  turn.set(Math.PI / 2, turn.y, 0); // lying flat
}

function puffFrost(fx, { x, y, z }) {
  for (let count = 0; count < PUFFS; count++) {
    fx.norm.spawn(
      x,
      y,
      z,
      randomBetween(-1.2, 1.2),
      randomBetween(0, 1.2),
      randomBetween(-1.2, 1.2),
      randomBetween(0.5, 0.9),
      randomBetween(0.2, 0.35),
      0.6,
      PUFF,
      MIST_END,
      0,
      2,
    );
  }
}
