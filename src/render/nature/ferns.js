// Ferns: a rosette of seven fronds, each arching over in two lengths and showing another photograph.
import * as THREE from 'three';
import { createCardPlants } from './card-plants.js';
import { standAt } from './instances.js';

const TAU = Math.PI * 2;
const PHOTOS = 5;
const FRONDS = 7;
const LENGTH = 0.5; // metres, of half a frond
const HALF_WIDTH = 0.12; // metres
const ARCH = 0.45; // radians the upper half leans further out

const FROND_UVS = [
  [0, 0],
  [1, 0],
  [0, 0.5],
  [1, 0.5],
  [0, 1],
  [1, 1],
];

// `places`: [x, z, scale] each. `random`: a sequence.
export function createFerns({ time, texture, places, random }) {
  return createCardPlants({
    time,
    plants: places.map(place => createFern(place, random)),
    cards: Array.from({ length: FRONDS }, (_, index) => createFrond(index)),
    picture: { texture, columns: PHOTOS, rows: 1, cardStep: 1 },
    movement: { sway: 0.08, push: 0.22 },
    castsShadow: false,
  });
}

function createFern([x, z, scale], random) {
  const turn = random() * TAU;
  const size = [scale, scale * (0.85 + random() * 0.3), scale];
  const cell = Math.floor(random() * PHOTOS);
  const brightness = 0.7 + random() * 0.25;
  const color = new THREE.Color(brightness, brightness, brightness * 0.92);
  return { x, z, matrix: standAt(x, z, turn, size), color, cell };
}

function createFrond(index) {
  const angle = (index * TAU) / FRONDS + (index % 2) * 0.2;
  const lean = 0.7 + (index % 3) * 0.15; // radians
  const middleOut = Math.sin(lean) * LENGTH;
  const middleHeight = Math.cos(lean) * LENGTH;
  const tipOut = middleOut + Math.sin(lean + ARCH) * LENGTH;
  const tipHeight = middleHeight + Math.cos(lean + ARCH) * LENGTH;
  const points = [
    ...createRow(angle, 0, 0, HALF_WIDTH),
    ...createRow(angle, middleOut, middleHeight, HALF_WIDTH),
    ...createRow(angle, tipOut, tipHeight, HALF_WIDTH * 0.7),
  ];
  return { points, uvs: FROND_UVS };
}

// The two edges of the frond, `out` metres from the middle of the fern.
function createRow(angle, out, height, halfWidth) {
  const x = Math.cos(angle);
  const z = Math.sin(angle);
  return [
    [x * out + z * halfWidth, height, z * out - x * halfWidth],
    [x * out - z * halfWidth, height, z * out + x * halfWidth],
  ];
}
