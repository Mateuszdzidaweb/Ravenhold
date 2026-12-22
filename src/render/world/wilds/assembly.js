// Things built of parts that are placed, turned and tipped together: a signpost's arms, a spear and its point.
import * as THREE from 'three';

// Where something is, how it is turned (radians round x, y and z) and how much it is stretched.
export function createPlacement({ at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1] }) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...at),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)),
    new THREE.Vector3(...size),
  );
}

// Returns addPart(material, shape, placement), whose placements are measured from the whole's own.
export function createAssembly(batch, whole) {
  return (material, shape, placement = {}) => {
    const matrix = whole.clone().multiply(createPlacement(placement));
    batch.add(material, shape.clone().applyMatrix4(matrix));
  };
}
