// Many plants of one shape, drawn together.
import * as THREE from 'three';

const UP = new THREE.Vector3(0, 1, 0);

// Where one stands: on the ground, turned round itself. `size`: how much it is stretched each way, [x, y, z].
export function standAt(x, z, turn, size) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(UP, turn),
    new THREE.Vector3(...size),
  );
}

// `plants`: { matrix, color } each.
export function createInstances(geometry, material, plants) {
  const mesh = new THREE.InstancedMesh(geometry, material, plants.length);
  plants.forEach(({ matrix, color }, index) => {
    mesh.setMatrixAt(index, matrix);
    mesh.setColorAt(index, color);
  });
  mesh.receiveShadow = true;
  return mesh;
}

// One mesh for each square of ground `size` metres wide, so that those off the screen are skipped.
// `create(plants)`: makes the mesh for the plants of one square. `sway`: how far wind and walkers move them, in metres.
export function createInSquares(plants, { size, sway }, create) {
  const group = new THREE.Group();
  for (const inSquare of groupBySquare(plants, size)) {
    const mesh = create(inSquare);
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius += sway;
    group.add(mesh);
  }
  return group;
}

function groupBySquare(plants, size) {
  const squares = new Map();
  for (const plant of plants) {
    const key = `${Math.floor(plant.x / size)},${Math.floor(plant.z / size)}`;
    if (!squares.has(key)) squares.set(key, []);
    squares.get(key).push(plant);
  }
  return squares.values();
}
