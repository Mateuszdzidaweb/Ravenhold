// A bare dead tree (High fantasy): a trunk with branches that fork twice.
import * as THREE from 'three';
import { Batch } from '../../builder.js';
import { randomBetween } from '../world-random.js';

const UP = new THREE.Vector3(0, 1, 0);
const NO_SCALE = new THREE.Vector3(1, 1, 1);

export function createDeadTree(bark, x, z, scale = 1) {
  const tree = new Batch();
  const height = 3.6 * scale;
  const trunk = new THREE.CylinderGeometry(0.1 * scale, 0.32 * scale, height, 7);
  tree.add(bark, trunk, x, height / 2, z, randomBetween(-0.08, 0.08), 0, randomBetween(-0.08, 0.08));
  for (let index = 0; index < 4; index++) {
    const foot = new THREE.Vector3(x, height * randomBetween(0.6, 0.95), z);
    const heading = randomBetween(0, 6.28);
    const lean = randomBetween(0.6, 1.1);
    addBranch({ tree, bark, scale }, { foot, length: 1.5 * scale, heading, lean, forks: 2 });
  }
  return tree;
}

// `heading` is the way it points seen from above, `lean` its angle from upright, `forks` how often it still divides.
function addBranch(wood, { foot, length, heading, lean, forks }) {
  const { tree, bark, scale } = wood;
  const along = new THREE.Vector3(
    Math.cos(heading) * Math.sin(lean) * length,
    Math.cos(lean) * length,
    Math.sin(heading) * Math.sin(lean) * length,
  );
  const shape = new THREE.CylinderGeometry(0.02 * scale * (forks + 1), 0.05 * scale * (forks + 1), length, 5);
  shape.translate(0, length / 2, 0);
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, along.clone().normalize());
  tree.addMatrix(bark, shape, new THREE.Matrix4().compose(foot, turn, NO_SCALE));
  if (forks === 0) return;
  for (let index = 0; index < 2; index++) {
    addBranch(wood, {
      foot: foot.clone().add(along),
      length: length * 0.65,
      heading: heading + randomBetween(-1, 1),
      lean: lean + randomBetween(-0.3, 0.4),
      forks: forks - 1,
    });
  }
}
