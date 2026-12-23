// The parts of a dungeon on the map: which one is at a spot, where each is, and moving them.
//
// A part is { list, item }, and { point } for one corner of an area or chasm, or one creature of a pack. The start, the
// way out and the boss are in no list: theirs is 'markers', with `marker` saying which. Neither are the stretches of a
// gate: 'gateWalls', with the `gate` they belong to.
import { inPoly } from '../../../shared/dshape.js';
import { roundPlace } from '../values.js';
import { MARKERS, OBJECTIVES } from './lists.js';

// How near a click must be, in metres, or in pixels when zoomed out.
const SPOT_REACH = { metres: 0.9, pixels: 7 };
const CREATURE_REACH = { metres: 0.6, pixels: 6 };
const GATE_MARGIN = 0.3; // metres

const PLACES = [
  ['x', 'z'],
  ['x1', 'z1'],
  ['x2', 'z2'],
];

export const isSamePart = (first, second) => first.item === second.item && first.point === second.point;

export const getMarker = (dungeon, marker) => ({ list: 'markers', item: dungeon[marker], marker });

export const getGateWalls = ({ gates = [] }) =>
  gates.flatMap(gate => gate.segs.map(item => ({ list: 'gateWalls', item, gate })));

export function findPartAt(dungeon, layers, x, z, scale) {
  const parts = [
    layers.things && Object.keys(MARKERS).map(marker => getMarker(dungeon, marker)),
    layers.things && listParts(dungeon, 'chests'),
    layers.objectives && OBJECTIVES.flatMap(list => listParts(dungeon, list)),
  ];
  const reach = Math.max(SPOT_REACH.metres, SPOT_REACH.pixels / scale);
  const isNear = ({ item }) => Math.hypot(item.x - x, item.z - z) <= reach;
  const spot = parts.flatMap(some => some || []).find(isNear);
  if (spot) return spot;
  const creature = layers.packs && findCreatureAt(dungeon, x, z, scale);
  if (creature) return creature;
  const wall = layers.objectives && getGateWalls(dungeon).find(part => isInGateWall(part, x, z));
  if (wall) return wall;
  return layers.shapes ? findShapeAt(dungeon, x, z) : null;
}

const listParts = (dungeon, list) => (dungeon[list] || []).map(item => ({ list, item }));

function findCreatureAt({ packs }, x, z, scale) {
  const reach = Math.max(CREATURE_REACH.metres, CREATURE_REACH.pixels / scale);
  for (const item of packs) {
    const point = item.pts.findLastIndex(([left, top]) => Math.hypot(left - x, top - z) <= reach);
    if (point >= 0) return { list: 'packs', item, point };
  }
  return null;
}

const isInGateWall = ({ item, gate }, x, z) => getDistance(item, x, z) <= gate.w / 2 + GATE_MARGIN;

const isInCircle = (circle, x, z) => Math.hypot(circle.x - x, circle.z - z) <= circle.r;
const isInLine = (line, x, z) => getDistance(line, x, z) <= line.w / 2;

// The topmost first.
const SHAPE_TESTS = {
  rooms: isInCircle,
  bridges: isInLine,
  tunnels: isInLine,
  holes: (hole, x, z) => (hole.pts ? inPoly(hole.pts, x, z) : isInCircle(hole, x, z)),
  polys: (area, x, z) => inPoly(area.pts, x, z),
};

function findShapeAt(dungeon, x, z) {
  for (const [list, isIn] of Object.entries(SHAPE_TESTS)) {
    const item = dungeon[list]?.findLast(shape => isIn(shape, x, z));
    if (item) return { list, item };
  }
  return null;
}

// From a spot to the nearest point of a line.
function getDistance({ x1, z1, x2, z2 }, x, z) {
  const [dx, dz] = [x2 - x1, z2 - z1];
  const along = ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz || 1);
  const nearest = Math.max(0, Math.min(1, along));
  return Math.hypot(x - x1 - dx * nearest, z - z1 - dz * nearest);
}

// Moves a part by (dx, dz) from where `before`, a copy of its item, was. A guardian's pillars go with it.
export function moveFrom(before, { item, point }, dx, dz) {
  const move = ([x, z]) => [roundPlace(x + dx), roundPlace(z + dz)];
  if (point != null) {
    item.pts[point] = move(before.pts[point]);
    return;
  }
  for (const [x, z] of PLACES) {
    if (x in before) [item[x], item[z]] = move([before[x], before[z]]);
  }
  if (before.pts) item.pts = before.pts.map(move);
  if (before.pillars) item.pillars = before.pillars.map(pillar => toPlace(move([pillar.x, pillar.z])));
}

const toPlace = ([x, z]) => ({ x, z });

export function getPlace({ item, point = 0 }) {
  if ('x' in item) return toPlace([item.x, item.z]);
  if ('x1' in item) return toPlace([(item.x1 + item.x2) / 2, (item.z1 + item.z2) / 2]);
  return toPlace(item.pts[point]);
}
