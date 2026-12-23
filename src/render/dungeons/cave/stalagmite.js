// A stalagmite's shape: a lumpy, slightly bent cone, 1 m high. One for all of them.
import * as THREE from 'three';

export function createStalagmite() {
  const geometry = new THREE.ConeGeometry(1, 1, 9, 6).translate(0, 0.5, 0);
  const { position } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    const lumps = 1 + 0.2 * Math.sin(x * 6 + y * 9) + 0.14 * Math.cos(z * 7 + y * 13);
    const bend = 0.12 * y * y;
    position.setXYZ(index, x * lumps + bend, y, z * lumps);
  }
  geometry.computeVertexNormals();
  return geometry;
}
