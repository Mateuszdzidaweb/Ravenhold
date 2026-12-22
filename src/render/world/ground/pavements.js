// Pavements (Dark fantasy): paths of stone setts from every door to the nearest street.
import * as THREE from 'three';
import { BUILDINGS, QUAY_X } from '../../../../shared/world.js';
import { isInBuilding, sampleMask } from './ground-area.js';
import { findRoute } from './pavement-routes.js';

// metres
const PATH_WIDTH = 1.6;
const SETTS_TILE = 3.2; // to one repeat of the texture
const TOP = 0.03;
const BOTTOM = -0.02;
const SQUARE = 0.5; // the squares that remember what is paved
const LONGEST_STRAIGHT_PATH = 8;

// The middle of each door and the way out of it, by the side of the house it is on.
const DOOR_PLACES = {
  s: ({ cx, cz, d, door }) => ({ x: cx + door.at, z: cz + d / 2, stepX: 0, stepZ: 1 }),
  n: ({ cx, cz, d, door }) => ({ x: cx - door.at, z: cz - d / 2, stepX: 0, stepZ: -1 }),
  e: ({ cx, cz, w, door }) => ({ x: cx + w / 2, z: cz - door.at, stepX: 1, stepZ: 0 }),
  w: ({ cx, cz, w, door }) => ({ x: cx - w / 2, z: cz + door.at, stepX: -1, stepZ: 0 }),
};

const squareKey = (x, z) => Math.floor(x / SQUARE) + ',' + Math.floor(z / SQUARE);

// Returns `isPaved(x, z)`, for the grass to keep off.
export function addPavements({ materials, world }, { cobbles }) {
  if (!materials.pave) return () => false;
  const paving = { cobbles, positions: [], uvs: [], indices: [], pavedSquares: new Set() };
  for (const building of BUILDINGS) {
    if (building.door) layPath(paving, DOOR_PLACES[building.door.side](building));
  }
  const pavements = new THREE.Mesh(createPavingShape(paving), materials.pave);
  pavements.receiveShadow = true;
  pavements.name = 'pavements';
  world.town.add(pavements);
  return (x, z) => paving.pavedSquares.has(squareKey(x, z));
}

function createPavingShape({ positions, uvs, indices }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function layPath(paving, door) {
  const route = findRoute(door, paving.cobbles);
  if (route) layRoute(paving, route);
  else layStraightPath(paving, door);
}

// Each straight run of the route is one stretch, a little longer than the run so that the turns are filled.
function layRoute(paving, route) {
  const last = route.length - 1;
  let start = 0;
  while (start < last) {
    const [stepX, stepZ] = stepBetween(route[start], route[start + 1]);
    let end = start + 1;
    while (end < last && isSameStep(stepBetween(route[end], route[end + 1]), [stepX, stepZ])) end++;
    const before = start === 0 ? 0 : PATH_WIDTH / 2;
    const after = end === last ? 0.5 : PATH_WIDTH / 2;
    const from = [route[start][0] - stepX * before, route[start][1] - stepZ * before];
    const to = [route[end][0] + stepX * after, route[end][1] + stepZ * after];
    layStretch(paving, from, to);
    start = end;
  }
}

const stepBetween = ([fromX, fromZ], [toX, toZ]) => [Math.sign(toX - fromX), Math.sign(toZ - fromZ)];

const isSameStep = (one, other) => one[0] === other[0] && one[1] === other[1];

// For a door with no route, such as the hall's, hard by the clock tower: straight out, if a street is near.
function layStraightPath(paving, { x, z, stepX, stepZ }) {
  for (let distance = 0.5; distance < LONGEST_STRAIGHT_PATH; distance += 0.5) {
    const aheadX = x + stepX * distance;
    const aheadZ = z + stepZ * distance;
    if (sampleMask(paving.cobbles, aheadX, aheadZ) > 0.5) {
      layStretch(paving, [x, z], [aheadX + stepX * 0.5, aheadZ + stepZ * 0.5]);
      return;
    }
    if (isInBuilding(aheadX, aheadZ, 0.1)) return;
  }
}

// In slabs of about a metre, so that those on a street or in a building can be left out.
function layStretch(paving, [fromX, fromZ], [toX, toZ]) {
  const isAlongX = Math.abs(toX - fromX) > Math.abs(toZ - fromZ);
  const start = isAlongX ? Math.min(fromX, toX) : Math.min(fromZ, toZ);
  const end = isAlongX ? Math.max(fromX, toX) : Math.max(fromZ, toZ);
  const count = Math.max(1, Math.round(end - start));
  const length = (end - start) / count;
  const half = PATH_WIDTH / 2;
  for (let index = 0; index < count; index++) {
    const near = start + index * length;
    const far = start + (index + 1) * length;
    const slab = isAlongX
      ? { minX: near, minZ: fromZ - half, maxX: far, maxZ: fromZ + half }
      : { minX: fromX - half, minZ: near, maxX: fromX + half, maxZ: far };
    if (hasRoomForSlab(paving.cobbles, slab)) addSlab(paving, slab);
  }
}

function hasRoomForSlab(cobbles, { minX, minZ, maxX, maxZ }) {
  const middleX = (minX + maxX) / 2;
  const middleZ = (minZ + maxZ) / 2;
  if (middleX < QUAY_X + 0.3 || isInBuilding(middleX, middleZ)) return false;
  const spots = [
    [middleX, middleZ],
    [minX, minZ],
    [maxX, minZ],
    [minX, maxZ],
    [maxX, maxZ],
  ];
  return spots.every(([x, z]) => sampleMask(cobbles, x, z) <= 0.2);
}

function addSlab(paving, { minX, minZ, maxX, maxZ }) {
  const corners = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];
  // the texture lies in world space, so the setts run on from slab to slab
  const top = corners.map(([x, z]) => [x, TOP, z, x, z]);
  addQuad(paving, top, [0, 2, 1, 0, 3, 2]);
  addSlabEdge(paving, [minX, maxZ], [maxX, maxZ]);
  addSlabEdge(paving, [maxX, minZ], [minX, minZ]);
  addSlabEdge(paving, [maxX, maxZ], [maxX, minZ]);
  addSlabEdge(paving, [minX, minZ], [minX, maxZ]);
  for (let x = minX; x < maxX; x += SQUARE) {
    for (let z = minZ; z < maxZ; z += SQUARE) {
      paving.pavedSquares.add(squareKey(x + 0.01, z + 0.01));
    }
  }
}

function addSlabEdge(paving, [fromX, fromZ], [toX, toZ]) {
  const isAlongX = fromZ === toZ;
  const from = isAlongX ? fromX : fromZ;
  const to = isAlongX ? toX : toZ;
  const height = 0.05;
  const corners = [
    [fromX, BOTTOM, fromZ, from, 0],
    [toX, BOTTOM, toZ, to, 0],
    [toX, TOP, toZ, to, height],
    [fromX, TOP, fromZ, from, height],
  ];
  addQuad(paving, corners, [0, 1, 2, 0, 2, 3]);
}

// Corners are [x, y, z, texture x, texture y], all in metres.
function addQuad({ positions, uvs, indices }, corners, triangles) {
  const first = positions.length / 3;
  for (const [x, y, z, textureX, textureY] of corners) {
    positions.push(x, y, z);
    uvs.push(textureX / SETTS_TILE, textureY / SETTS_TILE);
  }
  indices.push(...triangles.map(corner => first + corner));
}
