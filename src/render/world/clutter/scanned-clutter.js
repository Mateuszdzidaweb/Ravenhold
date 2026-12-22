// Dark fantasy's scanned clutter (Poly Haven, CC0): baskets by the market stalls and a shield at the forge; at each
// campfire a bucket, a barrel and a chopping stump; by each tent a stack of crates. Only for the eye.
import { DECOR, PROPS } from '../../../../shared/world.js';
import { MODELS, propInstance } from '../../models.js';
import { createRandom } from '../../random.js';
import { addScan, tonedMaterial } from '../scans.js';
import { randomBetween } from '../world-random.js';

const FULL_TURN = Math.PI * 2;
const QUARTER_TURN = Math.PI / 2;
const STUMP_SCALE = 0.85;
const HATCHET_SCALE = 2.3;
const CRATE_SCALE = 1.35;

const townProps = type => PROPS.filter(prop => prop.zone === 'town' && prop.type === type);

export function addMarketClutter({ batch }) {
  if (!MODELS.ph.wicker_basket_01) return;
  const { randomBetween: between } = createRandom(4243);
  townProps('stall').forEach(({ x, z, w: width, d: depth }, index) => {
    // out in front of the counter: under the edge of the roof they were hidden
    const front = z + depth / 2 + 0.45;
    const second = index === 2 ? { model: 'ceramic_pot', scale: 0.8 } : { model: 'wicker_basket_02', scale: 1.4 };
    addScan(batch, 'wicker_basket_01', x - width / 2 + 0.45, 0, front, between(0, FULL_TURN), 1.3);
    addScan(batch, second.model, x - width / 2 - 0.1, 0, front - 0.15, between(0, FULL_TURN), second.scale);
  });
  for (const { x, z } of townProps('anvil')) {
    addScan(batch, 'kite_shield', x + 2.75, 0, z - 0.05, -0.2, 0.75, -0.28); // against the forge, facing the street
  }
}

// The dens, logs, clawed trees, berry bushes, ... in the map's list of decoration.
export function addDecorModels({ world }) {
  for (const { type, x, z, rot: turn, s: scale } of DECOR) {
    const model = propInstance(type, x, z, turn ?? randomBetween(0, FULL_TURN), scale || 1);
    if (model) world.town.add(model);
  }
}

// `distance` metres out from a thing at x, z, `angle` round from the way it is turned.
function placeBeside({ x, z }, turn, distance, angle) {
  return [x + Math.cos(turn + angle) * distance, z - Math.sin(turn + angle) * distance];
}

// Returns a Map: tent -> the side its crates are on (1 or -1), for the weapon racks to keep off.
export function addCampClutter({ batch }) {
  const crateSides = new Map();
  if (!MODELS.ph.wooden_crate_02) return crateSides;
  const { randomBetween: between } = createRandom(7717);
  const camps = [...DECOR, ...PROPS.filter(prop => prop.zone === 'town')];
  for (const campfire of camps.filter(prop => prop.type === 'campfire')) {
    addFiresideClutter(batch, campfire, between);
  }
  for (const tent of camps.filter(prop => prop.type === 'tent')) {
    const side = between(0, 1) < 0.5 ? 1 : -1;
    crateSides.set(tent, side);
    addTentClutter(batch, tent, side, between);
  }
  return crateSides;
}

function addFiresideClutter(batch, campfire, between) {
  const turn = between(0, FULL_TURN);
  const [bucketX, bucketZ] = placeBeside(campfire, turn, 1.7, 0);
  addScan(batch, 'wooden_bucket_01', bucketX, 0, bucketZ, between(0, FULL_TURN), 1.25);
  const [barrelX, barrelZ] = placeBeside(campfire, turn, 2.3, 1.3);
  addScan(batch, 'wine_barrel_01', barrelX, 0, barrelZ, between(0, FULL_TURN), 1.15);
  const [stumpX, stumpZ] = placeBeside(campfire, turn, 2.6, -1.5);
  addChoppingStump(batch, stumpX, stumpZ, between);
}

// The hatchet's blade is down, bitten into the top.
function addChoppingStump(batch, x, z, between) {
  const { tree_stump_01: stump, hatchet } = MODELS.ph;
  if (!stump) return;
  for (const part of stump) {
    const turn = between(0, FULL_TURN);
    batch.add(tonedMaterial(part.mat), part.geo, x, -0.05, z, 0, turn, 0, STUMP_SCALE, STUMP_SCALE, STUMP_SCALE);
  }
  const top = stump[0].size.y * STUMP_SCALE;
  const hatchetHeight = (hatchet?.[0].size.y ?? 0) * HATCHET_SCALE;
  const y = top - 0.12 + hatchetHeight * 0.9;
  addScan(batch, 'hatchet', x + 0.08, y, z, between(0, FULL_TURN), HATCHET_SCALE, Math.PI - 0.45);
}

function addTentClutter(batch, tent, side, between) {
  const tentTurn = tent.rot ?? 0;
  const [x, z] = placeBeside(tent, tentTurn, 2.4, side * QUARTER_TURN);
  const turn = tentTurn + between(-0.3, 0.3);
  addScan(batch, 'wooden_crate_02', x, 0, z, turn, CRATE_SCALE);
  const top = MODELS.ph.wooden_crate_02[0].size.y * CRATE_SCALE;
  const upperX = x + between(-0.1, 0.1);
  const upperZ = z + between(-0.1, 0.1);
  addScan(batch, 'wooden_crate_01', upperX, top, upperZ, turn + between(-0.4, 0.4), CRATE_SCALE);
  if (between(0, 1) >= 0.6) return;
  const [lanternX, lanternZ] = placeBeside({ x, z }, turn, 0.95, QUARTER_TURN);
  addScan(batch, 'wooden_lantern_01', lanternX, 0, lanternZ, between(0, FULL_TURN), 2.1);
}
