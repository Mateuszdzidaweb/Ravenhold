// The rock that every boulder in the dungeons is a copy of: a ball about a metre in radius, dented a little.
import * as THREE from 'three';

export const LUMPY_ROCK = createLumpyRock();

function createLumpyRock() {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const { position } = geometry.attributes;
  const point = new THREE.Vector3();
  for (let index = 0; index < position.count; index++) {
    const { x, y, z } = point.fromBufferAttribute(position, index);
    point.multiplyScalar(1 + Math.sin(x * 3.1 + z * 2.3) * 0.12 + Math.cos(y * 4.2 + x * 1.7) * 0.1);
    position.setXYZ(index, point.x, point.y, point.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}
