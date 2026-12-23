// The five shards that circle a Rift Stone, and fly off when it breaks.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';

const FULL_TURN = Math.PI * 2;
const COUNT = 5;
const SHAPE = new THREE.OctahedronGeometry(0.17, 0).scale(0.7, 1.7, 0.7);
const GLOW = 0.6;
const FALL = 9; // metres per second, each second
const LOWEST = 0.1; // metres: where a fallen one lies

export function createShards(colour) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x2a282c,
    emissive: colour,
    emissiveIntensity: GLOW,
    roughness: 0.4,
    flatShading: true,
  });
  const shards = Array.from({ length: COUNT }, (_, index) => ({
    mesh: new THREE.Mesh(SHAPE, material),
    angle: (index / COUNT) * FULL_TURN,
    distance: randomBetween(1.65, 2),
    height: randomBetween(0.8, 2.4),
    size: randomBetween(0.8, 1.3),
    phase: randomBetween(0, FULL_TURN), // so that they don't bob together
    velocity: new THREE.Vector3(), // metres per second, once it flies off
  }));
  return {
    meshes: shards.map(({ mesh }) => mesh),
    circle: (dt, state) => shards.forEach(shard => circle(shard, dt, state)),
    flyOff: () => shards.forEach(flyOff),
    // `fading`: 0 to 1
    fall(dt, fading) {
      shards.forEach(shard => fall(shard, dt));
      material.emissiveIntensity = GLOW * (1 - fading);
    },
    dispose: () => material.dispose(),
  };
}

// `speed`: metres per second; `push`: metres further out.
function circle(shard, dt, { time, speed, push }) {
  const { mesh, distance, height, size, phase } = shard;
  shard.angle += (dt * speed) / distance;
  const bob = Math.sin(time * 1.7 + phase) * 0.18;
  const reach = distance + push;
  mesh.position.set(Math.cos(shard.angle) * reach, height + bob, Math.sin(shard.angle) * reach);
  mesh.rotation.set(time * 0.9 + phase, shard.angle * 2, 0.3);
  mesh.scale.setScalar(size);
}

function flyOff({ mesh, velocity }) {
  const angle = Math.atan2(mesh.position.z, mesh.position.x);
  velocity.x = Math.cos(angle) * randomBetween(3, 6);
  velocity.z = Math.sin(angle) * randomBetween(3, 6);
  velocity.y = randomBetween(3, 6);
}

function fall({ mesh, velocity }, dt) {
  velocity.y -= FALL * dt;
  mesh.position.addScaledVector(velocity, dt);
  mesh.position.y = Math.max(LOWEST, mesh.position.y);
  mesh.rotation.x += dt * 6;
}
