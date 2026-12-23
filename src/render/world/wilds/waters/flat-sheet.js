// A flat sheet lying on the ground, put together from strips and rings of points: one mesh for the water of all the
// waters, and one for their mud.
import * as THREE from 'three';

export function createFlatSheet(y) {
  const positions = [];
  const colours = []; // with the opacity
  const uvs = [];
  const indices = [];

  return {
    countPoints: () => positions.length / 3,
    // `tile`: the metres to one repeat of the pictures on it.
    addPoint(x, z, { r, g, b }, opacity, tile = 1) {
      positions.push(x, y, z);
      uvs.push(x / tile, -z / tile);
      colours.push(r, g, b, opacity);
    },
    addTriangle: (...corners) => indices.push(...corners),
    // Joins rows of `width` points, from the point `first` on, into a strip.
    joinRows(first, rowCount, width) {
      for (let row = 0; row < rowCount - 1; row++) {
        for (let column = 0; column < width - 1; column++) {
          const corner = first + row * width + column;
          const below = corner + width;
          indices.push(corner, corner + 1, below, corner + 1, below + 1, below);
        }
      }
    },
    createGeometry() {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setAttribute('normal', new THREE.BufferAttribute(createUpNormals(positions.length), 3));
      geometry.setIndex(indices);
      return geometry;
    },
  };
}

function createUpNormals(length) {
  const normals = new Float32Array(length);
  for (let index = 1; index < length; index += 3) {
    normals[index] = 1;
  }
  return normals;
}
