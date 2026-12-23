// Burning rocks thrown out of a crater: they tumble, trailing flame, land, and shrink away.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { createBurningRockMaterial, ROCK } from './burning-rock.js';

const LIFE = 1.6; // seconds
const GRAVITY = 16; // metres a second, each second
const SPIN = 8; // radians a second
const GLOW = 1.1;
const SHRINKING = 0.25; // the last part of its life in which a rock shrinks

// Used again for every rock drawn.
const matrix = new THREE.Matrix4();
const rotation = new THREE.Quaternion();
const turn = new THREE.Euler();
const size = new THREE.Vector3();

export function throwDebris(fire, center, count) {
  const rocks = Array.from({ length: count }, () => createRock(center));
  const material = createBurningRockMaterial(0xff4a08, GLOW);
  const mesh = new THREE.InstancedMesh(ROCK, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const step = (progress, dt) => {
    const left = Math.min(1, (1 - progress) / SHRINKING);
    for (let index = 0; index < count; index++) {
      const rock = rocks[index];
      if (!rock.hasLanded) moveRock(fire, rock, dt);
      rotation.setFromEuler(turn.set(rock.turn, rock.turn * 0.7, 0));
      matrix.compose(rock.place, rotation, size.setScalar(rock.size * left));
      mesh.setMatrixAt(index, matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.emissiveIntensity = GLOW * (1 - progress);
  };
  fire._run(mesh, LIFE, step, [material, mesh]);
}

function createRock({ x, z }) {
  const angle = Math.random() * Math.PI * 2;
  const speed = randomBetween(2, 6);
  return {
    place: new THREE.Vector3(x, 0.5, z),
    velocity: new THREE.Vector3(Math.cos(angle) * speed, randomBetween(3, 7), Math.sin(angle) * speed),
    turn: randomBetween(0, 6), // radians
    size: randomBetween(0.12, 0.3),
    hasLanded: false,
  };
}

function moveRock(fire, rock, dt) {
  const { place, velocity } = rock;
  const ground = rock.size * 0.4;
  velocity.y -= GRAVITY * dt;
  place.addScaledVector(velocity, dt);
  rock.turn += dt * SPIN;
  if (place.y <= ground) {
    place.y = ground;
    rock.hasLanded = true;
  } else if (Math.random() < 0.3) {
    fire.flame(place.x, place.y - 0.1, place.z, 0.2, 0.3, 0.2, 0, 0.3, 0, 0.4);
  }
}
