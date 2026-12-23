// The ridges' land: the height function sampled on a grid, in chunks. The normals come from the function itself, so no
// seam shows between two chunks.
import * as THREE from 'three';
import { ridgeHeight } from './ridge-height.js';

const STEP = 1.25; // metres between two points of the grid
const DEPTH = 40; // metres out from the map's edge
const CHUNK = 16; // steps along the edge
const INTO_SEA = 72; // metres west of x = 0, for the headlands
const SLOPE_STEP = 0.4; // metres, to measure the slope over
const TILE = 3.2; // metres to one repeat of the meadow
const IS_HIDDEN_BELOW = -0.1; // metres: under the town's ground

// Each: { startX, startZ, stepZ, firstColumn, lastColumn, firstRow, lastRow }.
export function listChunks({ minZ, maxZ, maxX }) {
  const west = maxX - STEP * Math.ceil((maxX + INTO_SEA) / STEP); // so the strips' points meet at the seams
  const east = maxX + DEPTH;
  return [
    ...cutStrip({ minX: west, maxX: east, minZ: minZ - DEPTH, maxZ: minZ, isAlongX: true }),
    ...cutStrip({ minX: west, maxX: east, minZ: maxZ, maxZ: maxZ + DEPTH, isAlongX: true }),
    ...cutStrip({ minX: maxX, maxX: east, minZ, maxZ, isAlongX: false }),
  ];
}

function cutStrip({ minX, maxX, minZ, maxZ, isAlongX }) {
  const columns = Math.round((maxX - minX) / STEP);
  const rows = Math.round((maxZ - minZ) / STEP);
  const whole = {
    startX: minX,
    startZ: minZ,
    stepZ: (maxZ - minZ) / rows,
    firstColumn: 0,
    lastColumn: columns,
    firstRow: 0,
    lastRow: rows,
  };
  const length = isAlongX ? columns : rows;
  const chunks = [];
  for (let first = 0; first < length; first += CHUNK) {
    const last = Math.min(length, first + CHUNK);
    const part = isAlongX ? { firstColumn: first, lastColumn: last } : { firstRow: first, lastRow: last };
    chunks.push({ ...whole, ...part });
  }
  return chunks;
}

export const getChunkX = ({ startX }, column) => startX + column * STEP;
export const getChunkZ = ({ startZ, stepZ }, row) => startZ + row * stepZ;

// Null if nothing of it rises out of the ground.
export function createLandShape(bounds, chunk) {
  const { firstColumn, lastColumn, firstRow, lastRow } = chunk;
  const positions = [];
  const normals = [];
  const uvs = [];
  for (let row = firstRow; row <= lastRow; row++) {
    for (let column = firstColumn; column <= lastColumn; column++) {
      const x = getChunkX(chunk, column);
      const z = getChunkZ(chunk, row);
      positions.push(x, ridgeHeight(bounds, x, z), z);
      normals.push(...getNormal(bounds, x, z));
      uvs.push(x / TILE, -z / TILE);
    }
  }
  const indices = joinPoints(positions, lastRow - firstRow, lastColumn - firstColumn + 1);
  if (!indices.length) return null;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

function getNormal(bounds, x, z) {
  const slopeX = ridgeHeight(bounds, x + SLOPE_STEP, z) - ridgeHeight(bounds, x - SLOPE_STEP, z);
  const slopeZ = ridgeHeight(bounds, x, z + SLOPE_STEP) - ridgeHeight(bounds, x, z - SLOPE_STEP);
  const run = 2 * SLOPE_STEP;
  return new THREE.Vector3(-slopeX / run, 1, -slopeZ / run).normalize();
}

// Two triangles to a square, without the squares that lie under the ground.
function joinPoints(positions, rows, rowLength) {
  const isHidden = point => positions[point * 3 + 1] < IS_HIDDEN_BELOW;
  const indices = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < rowLength - 1; column++) {
      const corner = row * rowLength + column;
      const below = corner + rowLength;
      if ([corner, corner + 1, below, below + 1].every(isHidden)) continue;
      indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }
  return indices;
}
