// Many copies of one shape, drawn in one go.
import * as THREE from 'three';

const CHUNK_SIZE = 40; // metres

// Each place: { x, y, z }, its turn { rx, ry, rz } in radians, and its size: `s`, or { sx, sy, sz }. What is left out
// is 0, or 1 for the size.
export function createCopies(shape, material, places, castsShadow = true) {
  const mesh = new THREE.InstancedMesh(shape, material, places.length);
  const copy = new THREE.Object3D();
  places.forEach(({ x, y = 0, z, rx = 0, ry = 0, rz = 0, s: size = 1, sx = size, sy = size, sz = size }, index) => {
    copy.position.set(x, y, z);
    copy.rotation.set(rx, ry, rz);
    copy.scale.set(sx, sy, sz);
    copy.updateMatrix();
    mesh.setMatrixAt(index, copy.matrix);
  });
  mesh.castShadow = castsShadow;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

// Lists of the places that lie near each other. A mesh for each, and the ones off screen aren't drawn.
export function splitIntoChunks(places) {
  const chunks = new Map();
  for (const place of places) {
    const key = `${Math.floor(place.x / CHUNK_SIZE)}:${Math.floor(place.z / CHUNK_SIZE)}`;
    if (!chunks.has(key)) chunks.set(key, []);
    chunks.get(key).push(place);
  }
  return [...chunks.values()];
}
