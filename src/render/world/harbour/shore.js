// The shore north and south of the quay's wall (Dark fantasy): a strip of coastal mud and stones (Poly Haven's Coast
// Sand Rocks 02, CC0; tools/coast_textures.py) from the edge of the grass down under the water, darker as it gets wet.
import * as THREE from 'three';
import { QUAY_X } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { createSequence } from '../../random.js';

// metres
const START = 59; // from the middle of the town, where the quay's wall ends
const END = 132;
const ROW_STEP = 1.5;
const ROWS = Math.round((END - START) / ROW_STEP);
const TILE = 10; // to one repeat of the texture
const WIDENING = 10; // the shore grows from nothing at the wall's end over this distance

// Across the shore, from the grass to just under the water: `x` metres from the quay's line (less than 0 is out to
// sea), how much of the mud covers the grass, and how light it is.
const COLUMNS = [
  { x: 4, y: 0.03, cover: 0, light: 1 },
  { x: 2.2, y: 0.03, cover: 0.85, light: 1 },
  { x: 0.8, y: 0.03, cover: 1, light: 0.95 },
  { x: 0, y: 0.025, cover: 1, light: 0.85 },
  { x: -1.5, y: -0.3, cover: 1, light: 0.7 },
  { x: -3.2, y: -0.82, cover: 1, light: 0.58 },
];

export function addShore({ textures, world }) {
  if (THEME.id !== 'dark' || !textures.coastP) return;
  const shore = new THREE.Mesh(createShoreShape(), createShoreMaterial(textures.coastP));
  shore.receiveShadow = true;
  shore.name = 'harbourShore';
  world.town.add(shore);
}

function createShoreShape() {
  const random = createSequence(3301);
  const strip = { positions: [], uvs: [], colours: [], indices: [] };
  for (const side of [-1, 1]) {
    const firstCorner = strip.positions.length / 3;
    addCorners(strip, side, random);
    addTriangles(strip, side, firstCorner);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(strip.positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(strip.uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(strip.colours, 4));
  geometry.setIndex(strip.indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addCorners({ positions, uvs, colours }, side, random) {
  const phase = random() * 6;
  for (let row = 0; row <= ROWS; row++) {
    const z = side * (START + row * ROW_STEP);
    const widening = Math.min(1, (row * ROW_STEP) / WIDENING);
    const wave = 1.2 + 1.1 * Math.sin(z * 0.11 + phase) + 0.6 * Math.sin(z * 0.37 + phase * 2);
    const reach = Math.max(0, (wave + (random() - 0.5) * 0.5) * widening); // out to sea
    COLUMNS.forEach((column, index) => {
      const raggedness = index === 0 ? (random() - 0.5) * 1.6 : 0;
      const x = QUAY_X + (column.x > 0 ? column.x + raggedness : column.x - reach);
      positions.push(x, column.y, z);
      uvs.push(x / TILE, z / TILE);
      colours.push(column.light, column.light, column.light * 0.98, column.cover);
    });
  }
}

// Facing up at both ends: the rows run north at one, south at the other.
function addTriangles({ indices }, side, firstCorner) {
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS.length - 1; column++) {
      const corner = firstCorner + row * COLUMNS.length + column;
      const nextRow = corner + COLUMNS.length;
      if (side > 0) indices.push(corner, corner + 1, nextRow, corner + 1, nextRow + 1, nextRow);
      else indices.push(corner, nextRow, corner + 1, corner + 1, nextRow, nextRow + 1);
    }
  }
}

// Solid, its inland edge cut out: see-through, it cost 0.8 ms a frame where it filled the view. The scan's pale stones
// reach further into the grass than its mud, for a ragged edge (0.062 is the scan's average brightness).
const RAGGED_EDGE = `#include <color_fragment>
diffuseColor.a = vColor.a
  + (dot(sampledDiffuseColor.rgb, vec3(0.3, 0.59, 0.11)) / 0.062 - 1.0) * 0.6 - 0.25;`;

function createShoreMaterial(coast) {
  const material = new THREE.MeshStandardMaterial({
    map: coast.map,
    normalMap: coast.normal,
    vertexColors: true,
    alphaTest: 0.5,
    roughness: 0.9,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', RAGGED_EDGE);
  };
  material.customProgramCacheKey = () => 'harbourShore';
  return material;
}
