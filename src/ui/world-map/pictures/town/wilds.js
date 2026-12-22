// Everything that stands outside the walls on the town's picture: what the 3D build put there (MAP_MARKS) and the
// map's own props and decoration, painted from the back to the front.
import { DECOR, PROPS, QUAY_X } from '../../../../../shared/world.js';
import { MAP_MARKS } from '../../../../render/world/map-marks.js';
import {
  stampBush,
  stampConifer,
  stampDeadTree,
  stampLeafyTree,
  stampLog,
  stampRock,
  stampStump,
} from './plant-stamps.js';
import {
  stampBoat,
  stampBones,
  stampBridge,
  stampDen,
  stampFence,
  stampFire,
  stampFord,
  stampGoods,
  stampJetty,
  stampPillar,
  stampScarecrow,
  stampTent,
} from './prop-stamps.js';
import { stampRuin } from './ruin-stamps.js';

const TOWN_EDGE = 36; // metres from the middle of the town
const CONIFERS = ['pine', 'cypress'];
const BIG_GOODS = 1.3; // a cart, a stack of logs
const SMALL_GOODS = 0.6; // a barrel, a crate

const clamp = (value, smallest, biggest) => Math.max(smallest, Math.min(biggest, value));

// Each gets put(stamp, place, ...the stamp's own options) and the prop.
const PROP_STAMPS = {
  ph: putScan,
  rock: (put, prop) => put(stampRock, prop, clamp((prop.r || 1) * 0.9, 0.6, 1.8)),
  bigtree: putBigTree,
  tent: (put, prop) => put(stampTent, prop),
  campfire: (put, prop) => put(stampFire, prop),
  cart: (put, prop) => put(stampGoods, prop, BIG_GOODS),
  logpile: (put, prop) => put(stampGoods, prop, BIG_GOODS),
  barrel: putSmallGoods,
  crate: putSmallGoods,
  hay: putSmallGoods,
  sawhorse: putSmallGoods,
  trough: putSmallGoods,
  wayshrine: (put, prop) => put(stampPillar, prop, 0.6, '#b8b0a0'),
  milestone: putPost,
  sign: putPost,
  lamp: putPost,
  gibbet: (put, prop) => put(stampDeadTree, prop, 1.1),
  ruin: (put, prop) => put(stampRuin, prop, prop),
  well: (put, prop) => put(stampRuin, prop, { ...prop, kind: 'well' }),
  fence: (put, prop) => put(stampFence, prop, prop),
  scarecrow: (put, prop) => put(stampScarecrow, prop),
  boat: (put, prop) => put(stampBoat, prop, prop),
  jetty: (put, prop) => put(stampJetty, asGround(prop), prop),
  ford: (put, prop) => put(stampFord, asGround(prop), prop),
  bridge: (put, prop) => put(stampBridge, asGround(prop), prop),
};

const DECOR_STAMPS = {
  claw_tree: (put, prop) => put(stampDeadTree, prop, 1.2),
  fallen_log: (put, prop) => put(stampLog, prop, prop.rot || 0),
  tent: (put, prop) => put(stampTent, prop),
  campfire: (put, prop) => put(stampFire, prop),
  wolf_den: (put, prop) => put(stampDen, prop),
  berry_bush: (put, prop) => put(stampBush, prop, 1, true),
  deer_carcass: (put, prop) => put(stampBones, prop),
  skeleton_remains: (put, prop) => put(stampBones, prop),
  wagon: (put, prop) => put(stampGoods, prop, BIG_GOODS),
  cart: (put, prop) => put(stampGoods, prop, BIG_GOODS),
};

// What lies flat is painted before what stands on it.
const asGround = prop => ({ ...prop, depth: prop.z - 50 });

function putSmallGoods(put, prop) {
  put(stampGoods, prop, SMALL_GOODS);
}

function putPost(put, prop) {
  put(stampPillar, prop, 0.35, '#8a7a60');
}

function putBigTree(put, prop) {
  if (prop.kind === 'oak') put(stampLeafyTree, prop, 2.2);
  else put(stampDeadTree, prop, 1.5);
}

// A scanned model: only the big stones, stumps, trunks and statues are on the map.
function putScan(put, prop) {
  const model = prop.m || '';
  if (/boulder|rock_face|rock_moss/.test(model)) put(stampRock, prop, clamp((prop.r || 0.8) * 0.9, 0.5, 1.8));
  else if (/stump/.test(model)) put(stampStump, prop);
  else if (/trunk|branches/.test(model)) put(stampLog, prop, prop.rot || 0);
  else if (/statue/.test(model)) put(stampPillar, prop, 0.5, '#9a968a');
}

export function paintWilds(painter) {
  const stamps = [];
  const put = (stamp, { x, z, depth = z }, ...options) => {
    stamps.push({ depth, paint: () => stamp(painter, ...painter.toMap(x, z), ...options) });
  };
  const isWild = createIsWild(painter.bounds);
  putPlants(put, isWild);
  putStones(put, isWild, painter.randomBetween);
  for (const prop of PROPS) {
    if (prop.zone === 'town' && isWild(prop.x, prop.z)) PROP_STAMPS[prop.type]?.(put, prop);
  }
  // the harbour's rocks
  for (const [x, z, radius] of MAP_MARKS.coast) {
    put(stampRock, { x, z }, clamp(radius * 0.7, 0.8, 1.8));
  }
  for (const prop of DECOR) {
    if (isWild(prop.x, prop.z)) (DECOR_STAMPS[prop.type] ?? putSmallGoods)(put, prop);
  }
  stamps.sort((first, second) => first.depth - second.depth);
  for (const { paint } of stamps) {
    paint();
  }
}

// Outside the walls and on the map. The town's own trees are painted with the town.
function createIsWild({ minX, maxX, minZ, maxZ }) {
  return (x, z) => {
    const isInTown = x > QUAY_X - 1 && x < TOWN_EDGE && Math.abs(z) < TOWN_EDGE;
    return !isInTown && x > minX - 1 && x < maxX + 1 && z > minZ - 1 && z < maxZ + 1;
  };
}

function putPlants(put, isWild) {
  for (const [x, z, species, scale] of MAP_MARKS.trees) {
    if (!isWild(x, z)) continue;
    const size = clamp(scale * 0.85, 0.75, 1.5);
    if (CONIFERS.includes(species)) put(stampConifer, { x, z }, size);
    else put(stampLeafyTree, { x, z }, size, species === 'birch' ? 'olive' : 'plain');
  }
  for (const [x, z, scale] of MAP_MARKS.groves) {
    if (isWild(x, z)) put(stampLeafyTree, { x, z }, 1.9 * scale, 'ancient');
  }
  for (const [x, z, scale] of MAP_MARKS.bushes) {
    if (isWild(x, z)) put(stampBush, { x, z }, scale);
  }
}

function putStones(put, isWild, randomBetween) {
  for (const [x, z, kind, scale] of MAP_MARKS.stones) {
    if (!isWild(x, z)) continue;
    if (kind === 'stump') put(stampStump, { x, z });
    else if (kind === 'trunk') put(stampLog, { x, z }, randomBetween(0, 3.14));
    else put(stampRock, { x, z }, kind === 'boulder' ? 1.2 : clamp(scale, 0.45, 1));
  }
}
