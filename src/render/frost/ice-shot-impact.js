// Ice Shot striking: crystals burst out of the target, and splinters fly to the edges of what it hits, a cone behind
// the target and a circle round it.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { burstIntoCrystals } from './crystal-burst.js';
import { createIceMaterial, SPLINTER } from './ice.js';
import { spreadRime } from './rime.js';

const TAU = Math.PI * 2;
const LIFE = 1.8; // seconds
const FAN = 21; // splinters
const RING = 16; // splinters
const OPACITY = 0.92;
const GROUND = 0.03; // metres

// `radius`: of the circle. `reach` and `cone`: how far the cone goes, in metres, and half its angle, in radians.
// `aim`: the way the arrow flew.
export function breakIceShot(frost, target, { aim, radius, reach, cone }) {
  burstIntoCrystals(frost, target, { count: 9, size: 0.9, life: 0.9 });
  spreadRime(frost, target, radius, 2.5);
  const splinters = [...createFan({ aim, radius, reach, cone }), ...createRing(radius)];
  const material = createIceMaterial(OPACITY);
  const mesh = new THREE.InstancedMesh(SPLINTER, material, splinters.length);
  mesh.frustumCulled = false;
  const pose = new THREE.Object3D();
  const step = progress => {
    const left = 1 - THREE.MathUtils.smoothstep(progress, 0.6, 1);
    for (let index = 0; index < splinters.length; index++) {
      const splinter = splinters[index];
      poseSplinter(pose, target, splinter, progress);
      pose.scale.setScalar(splinter.size * left);
      pose.updateMatrix();
      mesh.setMatrixAt(index, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = OPACITY * left;
  };
  frost._run(mesh, LIFE, step, [material, mesh]);
}

// Every fifth goes all the way, so that the cone's end shows.
function createFan({ aim, radius, reach, cone }) {
  return Array.from({ length: FAN }, (_, index) => {
    const angle = aim + cone * ((2 * index) / (FAN - 1) - 1);
    return createSplinter(angle, index % 5 === 0 ? reach : randomBetween(radius, reach));
  });
}

function createRing(radius) {
  return Array.from({ length: RING }, (_, index) =>
    createSplinter((TAU * index) / RING, index % 2 === 0 ? radius : randomBetween(0.4, 0.95) * radius),
  );
}

function createSplinter(angle, distance) {
  return {
    angle,
    offset: new THREE.Vector3(Math.sin(angle) * distance, 0, Math.cos(angle) * distance),
    flight: randomBetween(0.15, 0.26), // the part of its life it flies
    lift: randomBetween(1.3, 2.8),
    spin: randomBetween(-6, 6),
    size: randomBetween(0.14, 0.26),
  };
}

function poseSplinter(pose, target, { angle, offset, flight, lift, spin }, progress) {
  const travelled = Math.min(1, progress / flight);
  pose.position.copy(target).addScaledVector(offset, travelled);
  pose.position.y = THREE.MathUtils.lerp(target.y, GROUND, travelled) + lift * travelled * (1 - travelled);
  pose.rotation.set(Math.PI / 2 + (1 - travelled) * spin, angle, 0);
}
