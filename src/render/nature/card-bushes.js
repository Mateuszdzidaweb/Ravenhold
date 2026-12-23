// Dark fantasy's bushes: a dome of nine cards, all showing one of six photographed clusters of leaves.
import * as THREE from 'three';
import { createCardPlants } from './card-plants.js';
import { standAt } from './instances.js';

const TAU = Math.PI * 2;
const COLUMNS = 3;
const ROWS = 2;
const SIZE = 1.15; // metres, for a bush of size 1
const UPRIGHT = 3;
const LEANING = 5;
const LEAN = 0.85; // radians
const LENGTH = 0.85; // of a leaning card

const WHOLE_CELL = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];

// `places`: [x, z, scale] each. `random`: a sequence.
export function createCardBushes({ time, texture, places, random }) {
  return createCardPlants({
    time,
    plants: places.map(place => createBush(place, random)),
    cards: createDome(),
    picture: { texture, columns: COLUMNS, rows: ROWS, cardStep: 0 },
    movement: { sway: 0.035, push: 0.12 },
    castsShadow: true,
  });
}

function createBush([x, z, scale], random) {
  const width = SIZE * scale;
  const turn = random() * TAU;
  const size = [width * (0.85 + random() * 0.3), width * (0.75 + random() * 0.3), width * (0.85 + random() * 0.3)];
  const cell = Math.floor(random() * COLUMNS * ROWS);
  const brightness = 0.8 + random() * 0.28;
  const color = new THREE.Color().setHSL(0.1, 0.12, brightness * 0.5).multiplyScalar(2);
  return { x, z, matrix: standAt(x, z, turn, size), color, cell };
}

// Three upright, five leaning out, and one across the top for the high camera.
function createDome() {
  const cards = [];
  for (let index = 0; index < UPRIGHT; index++) {
    cards.push(createUprightCard((index * Math.PI) / UPRIGHT));
  }
  for (let index = 0; index < LEANING; index++) {
    cards.push(createLeaningCard((index * TAU) / LEANING + 0.4));
  }
  cards.push(createCard([-0.42, 0.62, 0.36], [0.42, 0.62, 0.36], [-0.42, 0.74, -0.36], [0.42, 0.74, -0.36]));
  return cards;
}

function createUprightCard(angle) {
  const x = Math.cos(angle) * 0.5;
  const z = Math.sin(angle) * 0.5;
  return createCard([-x, -0.04, -z], [x, -0.04, z], [-x, 0.96, -z], [x, 0.96, z]);
}

function createLeaningCard(angle) {
  const alongX = Math.cos(angle) * 0.43;
  const alongZ = Math.sin(angle) * 0.43;
  const pointAt = (out, height, side) => [
    -Math.sin(angle) * out + side * alongX,
    height,
    Math.cos(angle) * out + side * alongZ,
  ];
  const topOut = 0.06 + Math.sin(LEAN) * LENGTH;
  const topHeight = Math.cos(LEAN) * LENGTH;
  return createCard(
    pointAt(0.06, -0.02, -1),
    pointAt(0.06, -0.02, 1),
    pointAt(topOut, topHeight, -1),
    pointAt(topOut, topHeight, 1),
  );
}

function createCard(bottomLeft, bottomRight, topLeft, topRight) {
  return { points: [bottomLeft, bottomRight, topLeft, topRight], uvs: WHOLE_CELL };
}
