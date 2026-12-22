// The shapes of what grows in the fields.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const TUFT_COLUMNS = 5; // in the meadow's picture of tufts; the dry ones are its lower half
const CARD_CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

export const WHEAT_TUFTS = [createTuft(0, 1.0, 0.95), createTuft(1, 0.95, 0.95)];
export const STRAW_TUFT = createTuft(3, 0.4, 0.45);
export const CABBAGE = new THREE.IcosahedronGeometry(0.13, 0);
export const CABBAGE_LEAVES = createCabbageLeaves();
export const SOIL_RIDGE = createSoilRidge();

// Two crossed cards with one of the picture's tufts on them, lit from above like the meadow's.
function createTuft(column, height, width) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let card = 0; card < 2; card++) {
    const angle = (card * Math.PI) / 2 + 0.4;
    const first = positions.length / 3;
    for (const [u, v] of CARD_CORNERS) {
      const across = (u - 0.5) * width;
      positions.push(across * Math.cos(angle), v * height, across * Math.sin(angle));
      uvs.push((column + u) / TUFT_COLUMNS, v * 0.498);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const normals = positions.map((_, index) => (index % 3 === 1 ? 1 : 0));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

// Five leaves cupped round the head.
function createCabbageLeaves() {
  const leaves = [];
  for (let index = 0; index < 5; index++) {
    const leaf = new THREE.CircleGeometry(0.15, 5);
    leaf.scale(1, 1.3, 1);
    leaf.translate(0, 0.13, 0);
    leaf.rotateX(-1.05);
    leaf.rotateY((index / 5) * Math.PI * 2);
    leaf.deleteAttribute('uv');
    leaves.push(leaf);
  }
  const geometry = mergeGeometries(leaves);
  geometry.computeVertexNormals();
  return geometry;
}

// Half a cylinder, 1 m long, for the vegetables to stand on.
function createSoilRidge() {
  const geometry = new THREE.CylinderGeometry(0.3, 0.3, 1, 7, 1, false, -Math.PI / 2, Math.PI);
  const uv = geometry.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, uv.getX(index) * 0.4, uv.getY(index) * 6);
  }
  return geometry;
}
