// The graveyard: headstones, the mausoleum and the ruined watchtower over it.
import { THEME } from '../../../../theme.js';
import { boxGeo, gableGeo } from '../../../builder.js';
import { MODELS, propInstance } from '../../../models.js';
import { createAssembly, createPlacement } from '../assembly.js';
import { DRUM, ROUND_TOP } from '../shapes.js';

const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];
const TOMB_RISE = 0.95; // metres from the mausoleum's eaves to its ridge

// Every other one is the skull gravestone where its model is loaded (Meshy community, CC0; tools/blender_prep.py).
export function addGrave(tools, grave) {
  const isSkullStone = THEME.id === 'dark' && MODELS.props.gravestone_skull && (grave.seed || 0) % 2 === 0;
  if (isSkullStone) addSkullStone(tools, grave);
  else addHeadstone(tools, grave);
}

function addSkullStone({ world, randomBetween }, { x, z, h: height, rot: turn = 0 }) {
  const stone = propInstance('gravestone_skull', x, z, turn, (height / 1.25) * 1.15);
  stone.rotation.x = randomBetween(-0.12, 0.12);
  world.town.add(stone);
}

// A slab with a rounded top, leaning back or forward a little.
function addHeadstone({ batch, materials, randomBetween }, { x, z, w: width, h: height, rot: turn = 0 }) {
  const { stone, stoneTile } = materials;
  const lean = randomBetween(-0.18, 0.18);
  const slabHeight = height - width / 2;
  const standing = createPlacement({ at: [x, -0.06, z], turn: [0, turn, 0] });
  const addPart = createAssembly(batch, standing.multiply(createPlacement({ turn: [lean, 0, 0] })));
  addPart(stone, boxGeo(width, slabHeight, 0.18, stoneTile), { at: [0, slabHeight / 2, 0] });
  addPart(stone, ROUND_TOP, {
    at: [0, slabHeight, 0],
    turn: [QUARTER_TURN, 0, 0],
    size: [width / 2, 1, width / 2],
  });
}

// The Meshy community's "Overgrown Watchtower" (CC0).
export function addWatchtower({ world }, { x, z, rot: turn = 0, s: scale = 1 }) {
  const tower = propInstance('watchtower_ruin', x, z, turn, scale);
  if (tower) world.town.add(tower);
}

// The mausoleum: a stone house on a plinth, its door sealed with iron bars between two columns.
export function addTomb(tools, tomb) {
  const { batch, materials } = tools;
  const { stone, stoneTile } = materials;
  const { x, z, w: width, d: depth } = tomb;
  const wallHeight = tomb.h - 1.1;
  batch.add(stone, boxGeo(width + 0.7, 0.32, depth + 0.9, stoneTile), x, 0.16, z + 0.1);
  batch.add(stone, boxGeo(width, wallHeight, depth, stoneTile), x, 0.32 + wallHeight / 2, z);
  batch.add(stone, boxGeo(width + 0.3, 0.2, depth + 0.4, stoneTile), x, 0.42 + wallHeight, z);
  addTombRoof(tools, tomb, wallHeight);
  addTombFront(tools, tomb, wallHeight);
}

function addTombRoof({ batch, materials }, { x, z, w: width, d: depth }, wallHeight) {
  const { stone, stoneTile } = materials;
  const eaves = 0.52 + wallHeight;
  const slope = Math.atan2(TOMB_RISE, width / 2);
  for (const side of BOTH_SIDES) {
    const slab = boxGeo(width / 2 + 0.45, 0.2, depth + 0.6, stoneTile);
    batch.add(stone, slab, x + (side * width) / 4, eaves + TOMB_RISE / 2, z, 0, 0, -side * slope);
  }
  const gable = gableGeo(width + 0.1, TOMB_RISE, stoneTile);
  batch.add(stone, gable, x, eaves, z + (depth / 2 + 0.2), 0, 0, 0);
  batch.add(stone, gable, x, eaves, z + (-depth / 2 - 0.2), 0, Math.PI, 0);
}

function addTombFront({ batch, materials }, { x, z, w: width, d: depth }, wallHeight) {
  const { stone, stoneTile, darkOpening, iron } = materials;
  const front = z + depth / 2;
  for (const side of BOTH_SIDES) {
    const columnX = x + side * (width / 2 - 0.25);
    batch.add(stone, DRUM, columnX, 0.32 + wallHeight / 2, front + 0.22, 0, 0, 0, 0.6, wallHeight, 0.6);
  }
  batch.add(darkOpening, boxGeo(1.15, 2.0, 0.12, 1), x, 1.32, front + 0.02);
  for (const side of BOTH_SIDES) {
    batch.add(iron, boxGeo(1.4, 0.07, 0.05, 1), x, 1.3, front + 0.11, 0, 0, side * 0.95);
  }
  for (let step = 0; step < 2; step++) {
    const shape = boxGeo(1.8 - step * 0.3, 0.16, 0.45, stoneTile);
    batch.add(stone, shape, x, 0.08 + step * 0.16, front + 0.75 - step * 0.3);
  }
}
