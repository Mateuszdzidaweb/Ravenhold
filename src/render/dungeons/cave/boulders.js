// The cave's boulders: copies of the lumpy rock, each a little tilted and of its own shade.
import * as THREE from 'three';
import { randomBetween } from '../../random.js';
import { splitIntoChunks } from '../copies.js';
import { LUMPY_ROCK } from '../lumpy-rock.js';

const MOST_TILT = 0.2; // radians

// Each place: { x, y, z, sx, sy, sz, ry }, and `wet`, 0 to 1, for a material that shows it (rock-material.js).
export function createBoulders(places, material) {
  const hasWet = places.some(({ wet }) => wet !== undefined);
  const mesh = new THREE.InstancedMesh(hasWet ? createWetShape(places) : LUMPY_ROCK, material, places.length);
  const boulder = new THREE.Object3D();
  const colour = new THREE.Color();
  places.forEach(({ x, y, z, sx, sy, sz, ry }, index) => {
    boulder.position.set(x, y, z);
    boulder.rotation.set(randomBetween(-MOST_TILT, MOST_TILT), ry, randomBetween(-MOST_TILT, MOST_TILT));
    boulder.scale.set(sx, sy, sz);
    boulder.updateMatrix();
    mesh.setMatrixAt(index, boulder.matrix);
    mesh.setColorAt(index, colour.setHSL(0.08, randomBetween(0.05, 0.14), randomBetween(0.55, 1)));
  });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// In chunks, so the ones off screen aren't drawn.
export function addBouldersInChunks(group, places, material) {
  for (const inChunk of splitIntoChunks(places)) {
    const mesh = createBoulders(inChunk, material);
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
}

function createWetShape(places) {
  const wetness = Float32Array.from(places, ({ wet = 0 }) => wet);
  return LUMPY_ROCK.clone().setAttribute('aWet', new THREE.InstancedBufferAttribute(wetness, 1));
}
