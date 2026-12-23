// A zone as plain shapes: the town's roads, walls and houses, a dungeon's chambers and tunnels, or a room and what
// stands in it.
import { roadPath } from '../../../shared/roads.js';
import { BUILDINGS, DIRT_PATHS, PIER, PROPS, QUAY_X, STREETS, WALLS, ZONES } from '../../../shared/world.js';
import { getDungeon } from '../../game/places/where.js';
import { IS_ROUND, PIXELS_PER_METRE } from './shapes.js';

const HALF_WALL = 0.7; // metres

const OPAQUE = {
  ground: '#7a8a52',
  sea: '#3a6a80',
  pier: '#8a6a42',
  path: '#a08a5a',
  street: '#b8ad96',
  wall: '#5a5048',
  house: '#6a3a2a',
  outline: '#2a1a10',
  dungeon: '#5e5446',
  room: '#8a6a42',
  furniture: '#4a2a14',
};
const SEE_THROUGH = {
  ground: 'rgba(20,18,14,0.25)',
  sea: 'rgba(40,80,110,0.35)',
  pier: 'rgba(200,190,170,0.35)',
  path: 'rgba(180,160,120,0.18)',
  street: 'rgba(220,210,190,0.22)',
  wall: 'rgba(235,230,215,0.75)',
  house: 'rgba(230,225,210,0.32)',
  outline: 'rgba(245,240,225,0.85)',
  dungeon: 'rgba(200,180,150,0.22)',
  room: 'rgba(200,170,120,0.25)',
  furniture: 'rgba(230,225,210,0.4)',
};
const COLOURS = IS_ROUND ? OPAQUE : SEE_THROUGH;

export function paintPlainMap(zone) {
  const { minX, maxX, minZ, maxZ } = ZONES[zone].bounds;
  const canvas = document.createElement('canvas');
  canvas.width = (maxX - minX) * PIXELS_PER_METRE;
  canvas.height = (maxZ - minZ) * PIXELS_PER_METRE;
  const context = canvas.getContext('2d');
  context.translate(-minX * PIXELS_PER_METRE, -minZ * PIXELS_PER_METRE);
  const dungeon = getDungeon(zone);
  if (zone === 'town') paintTown(context, ZONES.town.bounds);
  else if (dungeon) paintDungeon(context, dungeon);
  else paintRoom(context, zone);
  return canvas;
}

function traceArea(context, { minX, maxX, minZ, maxZ }) {
  context.beginPath();
  context.rect(
    minX * PIXELS_PER_METRE,
    minZ * PIXELS_PER_METRE,
    (maxX - minX) * PIXELS_PER_METRE,
    (maxZ - minZ) * PIXELS_PER_METRE,
  );
}

function fillArea(context, area, colour) {
  traceArea(context, area);
  context.fillStyle = colour;
  context.fill();
}

function outlineArea(context, area, width) {
  traceArea(context, area);
  context.strokeStyle = COLOURS.outline;
  context.lineWidth = width;
  context.stroke();
}

const getAreaAround = (x, z, width, depth) => ({
  minX: x - width / 2,
  maxX: x + width / 2,
  minZ: z - depth / 2,
  maxZ: z + depth / 2,
});

function paintTown(context, bounds) {
  fillArea(context, bounds, COLOURS.ground);
  fillArea(context, { ...bounds, maxX: QUAY_X }, COLOURS.sea);
  fillArea(context, PIER, COLOURS.pier);
  for (const path of DIRT_PATHS) fillRoad(context, path, COLOURS.path);
  for (const street of STREETS) fillRoad(context, street, COLOURS.street);
  for (const { x1, x2, z1, z2 } of WALLS) {
    const area = {
      minX: Math.min(x1, x2) - HALF_WALL,
      maxX: Math.max(x1, x2) + HALF_WALL,
      minZ: Math.min(z1, z2) - HALF_WALL,
      maxZ: Math.max(z1, z2) + HALF_WALL,
    };
    fillArea(context, area, COLOURS.wall);
  }
  for (const { cx, cz, w: width, d: depth } of BUILDINGS) {
    const area = getAreaAround(cx, cz, width, depth);
    fillArea(context, area, COLOURS.house);
    outlineArea(context, area, 2);
  }
}

function fillRoad(context, road, colour) {
  context.beginPath();
  roadPath(context, road, (x, z) => [x * PIXELS_PER_METRE, z * PIXELS_PER_METRE], PIXELS_PER_METRE);
  context.fillStyle = colour;
  context.fill();
}

function paintDungeon(context, { rooms, tunnels }) {
  context.fillStyle = COLOURS.dungeon;
  context.strokeStyle = COLOURS.dungeon;
  context.lineCap = 'round';
  for (const { x, z, r: radius } of rooms) {
    context.beginPath();
    context.arc(x * PIXELS_PER_METRE, z * PIXELS_PER_METRE, radius * PIXELS_PER_METRE, 0, Math.PI * 2);
    context.fill();
  }
  for (const { x1, z1, x2, z2, w: width } of tunnels) {
    context.lineWidth = width * PIXELS_PER_METRE;
    context.beginPath();
    context.moveTo(x1 * PIXELS_PER_METRE, z1 * PIXELS_PER_METRE);
    context.lineTo(x2 * PIXELS_PER_METRE, z2 * PIXELS_PER_METRE);
    context.stroke();
  }
}

function paintRoom(context, zone) {
  const { room } = ZONES[zone];
  fillArea(context, room, COLOURS.room);
  outlineArea(context, room, 3);
  for (const { zone: itsZone, shape, x, z, w: width, d: depth } of PROPS) {
    const isRectangle = shape === 'r';
    if (itsZone === zone && isRectangle) fillArea(context, getAreaAround(x, z, width, depth), COLOURS.furniture);
  }
}
