// Along the roads: the ford and the bridge over the beck, milestones, wayside shrines and the gibbet. The signposts
// are in signpost.js.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { createAssembly, createPlacement } from './assembly.js';
import { ROUGH_STONE, ROUND_TOP, SHAFT } from './shapes.js';

const FULL_TURN = Math.PI * 2;
const HALF_TURN = Math.PI;
const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];

const CANDLE = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
const FLAME = new THREE.ConeGeometry(0.018, 0.06, 5);
const CHAIN = new THREE.CylinderGeometry(0.02, 0.02, 1, 4);
const CAGE_RING = new THREE.TorusGeometry(0.34, 0.02, 4, 16);
const CAGE_BAR = new THREE.CylinderGeometry(0.015, 0.015, 1, 4);
const SKULL = new THREE.SphereGeometry(0.1, 8, 6);

// [x, y, z, height] in the shrine's niche and at its foot
const SHRINE_CANDLES = [
  [-0.1, 1.24, 0.25, 0.12],
  [0.08, 1.24, 0.27, 0.08],
  [0.25, 0.02, 0.45, 0.14],
  [-0.2, 0.02, 0.5, 0.1],
  [0.02, 0.02, 0.58, 0.07],
];

// Flat stepping stones across the beck, pebbles round them.
export function addFord({ batch, materials, randomBetween }, { x, z, w: width, d: depth }) {
  const { stone, stoneTile } = materials;
  const tip = () => randomBetween(-0.05, 0.05);
  for (let index = 0; index < 6; index++) {
    const along = -depth / 2 + 0.35 + (index * (depth - 0.7)) / 5;
    const step = boxGeo(randomBetween(0.55, 0.75), 0.2, randomBetween(0.45, 0.6), stoneTile);
    const stepX = x + randomBetween(-0.25, 0.25);
    batch.add(stone, step, stepX, 0.04, z + along, tip(), randomBetween(0, HALF_TURN), tip());
  }
  for (let index = 0; index < 16; index++) {
    const pebbleX = x + randomBetween(-width / 2, width / 2);
    const pebbleZ = z + randomBetween(-depth / 2, depth / 2);
    const turns = [randomBetween(0, 3), randomBetween(0, 3), 0];
    const size = [randomBetween(0.06, 0.14), 0.05, randomBetween(0.06, 0.14)];
    batch.add(stone, ROUGH_STONE, pebbleX, 0.02, pebbleZ, ...turns, ...size);
  }
}

// Low, of stone: a deck of slabs, a parapet of blocks on either side and a big stone at each end of those.
export function addBridge(tools, { x, z, w: length, d: depth }) {
  const { batch, materials, randomBetween } = tools;
  const { stone, stoneTile } = materials;
  const breadth = depth - 0.5;
  batch.add(stone, boxGeo(length, 0.34, breadth, stoneTile), x, -0.05, z);
  for (let along = -length / 2 + 0.3; along < length / 2 - 0.2; along += 0.6) {
    const slabZ = z + randomBetween(-0.02, 0.02);
    const turns = [0, randomBetween(-0.02, 0.02), randomBetween(-0.01, 0.01)];
    batch.add(stone, boxGeo(0.58, 0.05, breadth - 0.1, stoneTile), x + along, 0.13, slabZ, ...turns);
  }
  for (const side of BOTH_SIDES) {
    addParapet(tools, { x, z: z + side * (breadth / 2 + 0.05), length });
    for (const end of BOTH_SIDES) {
      const endX = x + end * (length / 2 - 0.1);
      const endZ = z + side * (breadth / 2 + 0.1);
      batch.add(stone, boxGeo(0.6, 1.05, 0.6, stoneTile), endX, 0.5, endZ, 0, randomBetween(-0.08, 0.08), 0);
    }
  }
}

function addParapet({ batch, materials, randomBetween }, { x, z, length }) {
  const { stone, stoneTile } = materials;
  let y = 0.12;
  for (let course = 0; y < 0.75; course++) {
    let along = -length / 2 + (course % 2) * 0.3;
    while (along < length / 2 - 0.1) {
      const block = Math.min(randomBetween(0.5, 0.8), length / 2 - along);
      if (block > 0.15) {
        const shape = boxGeo(block - 0.03, 0.28, 0.36, stoneTile);
        batch.add(stone, shape, x + along + block / 2, y + 0.14, z, 0, randomBetween(-0.02, 0.02), 0);
      }
      along += block;
    }
    y += 0.3;
  }
}

export function addMilestone({ batch, materials, randomBetween }, { x, z }) {
  const { stone, stoneTile } = materials;
  batch.add(stone, boxGeo(0.42, 0.55, 0.26, stoneTile), x, 0.27, z, 0, 0, randomBetween(-0.06, 0.06));
  batch.add(stone, ROUND_TOP, x, 0.55, z, QUARTER_TURN, 0, 0, 0.21, 1.4, 0.21);
}

// A stone post with a little roofed niche. Its candles only glow: they are no lights.
export function addWayshrine({ batch, materials }, { x, z, rot: turn = 0 }) {
  const { stone, stoneTile, darkOpening, plankDark, plankTile, wax, candleFlame } = materials;
  const addPart = createAssembly(batch, createPlacement({ at: [x, 0, z], turn: [0, turn, 0] }));
  addPart(stone, boxGeo(0.42, 1.15, 0.38, stoneTile), { at: [0, 0.57, 0] });
  addPart(stone, boxGeo(0.62, 0.62, 0.5, stoneTile), { at: [0, 1.45, 0] });
  addPart(darkOpening, boxGeo(0.42, 0.42, 0.06, 1), { at: [0, 1.45, 0.23] });
  for (const side of BOTH_SIDES) {
    addPart(plankDark, boxGeo(0.5, 0.05, 0.7, plankTile), { at: [side * 0.2, 1.88, 0], turn: [0, 0, -side * 0.6] });
  }
  for (const [candleX, y, candleZ, height] of SHRINE_CANDLES) {
    addPart(wax, CANDLE, { at: [candleX, y + height / 2, candleZ], size: [1, height, 1] });
    addPart(candleFlame, FLAME, { at: [candleX, y + height + 0.03, candleZ] });
  }
}

// A post with an arm and a brace, and an iron cage hanging from it with bones inside.
export function addGibbet(tools, { x, z, rot: turn = 0 }) {
  const { batch, materials } = tools;
  const { plankDark, plankTile, iron } = materials;
  const whole = createPlacement({ at: [x, 0, z], turn: [0, turn, 0] });
  const addPart = createAssembly(batch, whole);
  addPart(plankDark, boxGeo(0.22, 3.6, 0.22, plankTile), { at: [0, 1.8, 0] });
  addPart(plankDark, boxGeo(1.7, 0.18, 0.18, plankTile), { at: [0.7, 3.4, 0] });
  addPart(plankDark, boxGeo(0.12, 1.1, 0.12, plankTile), { at: [0.38, 3.0, 0], turn: [0, 0, -0.75] });
  addPart(iron, CHAIN, { at: [1.35, 2.95, 0], size: [1, 0.9, 1] });
  addCage(tools, createAssembly(batch, whole.multiply(createPlacement({ at: [1.35, 1.75, 0] }))));
}

function addCage({ materials, randomBetween }, addPart) {
  const { iron, bone } = materials;
  for (const y of [0, 0.95]) {
    addPart(iron, CAGE_RING, { at: [0, y, 0], turn: [QUARTER_TURN, 0, 0] });
  }
  for (let index = 0; index < 8; index++) {
    const angle = (index / 8) * FULL_TURN;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    addPart(iron, CAGE_BAR, { at: [x * 0.34, 0.5, z * 0.34] });
    // and in to the chain
    addPart(iron, CAGE_BAR, { at: [x * 0.17, 1.15, z * 0.17], turn: [z * 0.9, 0, -x * 0.9], size: [1, 0.42, 1] });
  }
  addPart(bone, SKULL, { at: [0.05, 0.12, 0.02] });
  for (let index = 0; index < 4; index++) {
    addPart(bone, SHAFT, {
      at: [randomBetween(-0.15, 0.15), 0.06, randomBetween(-0.15, 0.15)],
      turn: [QUARTER_TURN, randomBetween(0, 3), 0],
      size: [1.2, randomBetween(0.2, 0.35), 1.2],
    });
  }
}
