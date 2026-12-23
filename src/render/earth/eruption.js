// The ground bursting under a blow: rocks thrown up, a few short spikes and a flash. One mesh a cast.
import * as THREE from 'three';
import { setFlash } from '../effects/flash.js';
import { randomBetween } from '../random.js';
import { raiseSpikes } from './spikes.js';
import { HOT_STONE, STONE } from './stone.js';

const FULL_TURN = Math.PI * 2;
const LIFETIME = 1.5; // seconds
const SHRINK_START = 0.7; // the part of its time after which a rock shrinks away
const GRAVITY = 18; // metres a second, each second
const SPIN = 7; // radians a second

export const ROCK_SHAPE = new THREE.DodecahedronGeometry(0.5, 0);

// `rocks`: how many. `impact`: which of the particle kit's blows goes with it, if any.
export function erupt(earth, place, { radius, rocks, isHot = false, hasSpikes = true, impact = null }) {
  throwRocks(earth, place, radius, rocks, isHot ? HOT_STONE : STONE);
  if (hasSpikes) raiseSpikes(earth, place, { radius: radius * 0.55, duration: 0.08, rings: 2, lifetime: 0.9 });
  if (impact) earth.vfx.impact(place, radius, impact);
  setFlash(earth.fx, { x: place.x, y: 1, z: place.z }, isHot ? 0xff8a3a : 0xc89a4a, 14);
}

function throwRocks(earth, place, radius, count, material) {
  const mesh = new THREE.InstancedMesh(ROCK_SHAPE, material, count);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  const rocks = Array.from({ length: count }, () => createRock(place, radius));
  const step = (progress, dt) => {
    const shrink = progress > SHRINK_START ? (1 - progress) / (1 - SHRINK_START) : 1;
    for (let index = 0; index < count; index++) {
      const rock = rocks[index];
      if (!rock.hasLanded) flyOn(rock, dt);
      placeRock(mesh, index, rock, shrink);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  earth._run(mesh, LIFETIME, step, [mesh]);
}

function createRock(place, radius) {
  const angle = Math.random() * FULL_TURN;
  const distance = Math.sqrt(Math.random()) * radius * 0.6;
  const speed = randomBetween(1, 3.5);
  const x = Math.cos(angle);
  const z = Math.sin(angle);
  return {
    position: new THREE.Vector3(place.x + x * distance, 0.3, place.z + z * distance),
    velocity: new THREE.Vector3(x * speed, randomBetween(4, 8), z * speed),
    turn: randomBetween(0, 6),
    size: randomBetween(0.15, 0.38),
    hasLanded: false,
  };
}

function flyOn(rock, dt) {
  const { position, velocity } = rock;
  const lyingHeight = rock.size * 0.4;
  velocity.y -= GRAVITY * dt;
  position.addScaledVector(velocity, dt);
  rock.turn += dt * SPIN;
  if (position.y > lyingHeight) return;
  position.y = lyingHeight;
  rock.hasLanded = true;
}

const matrix = new THREE.Matrix4();
const angles = new THREE.Euler();
const rotation = new THREE.Quaternion();
const scale = new THREE.Vector3();

function placeRock(mesh, index, { position, turn, size }, shrink) {
  rotation.setFromEuler(angles.set(turn, turn * 0.7, 0));
  mesh.setMatrixAt(index, matrix.compose(position, rotation, scale.setScalar(size * shrink)));
}
