// Where a zone can be walked: a grid of small squares, each open or blocked. The server moves everyone by it.
import { FARM_PROPS, HOME_PROPS, MARKET_PROPS, STASH } from './furniture.js';
import { BUILDINGS, PROPS } from './town-map.js';
import { PIER, QUAY_X, TOWERS, WALLS, WALL_THICK } from './walls-and-harbour.js';
import { inWater } from './water.js';
import { PORTALS, ZONES } from './zones.js';

export const CELL = 0.5; // metres
// Everything that blocks the way is this much larger in the grid, so that nobody's shoulders go into it.
export const AGENT_RADIUS = 0.35;

// How far from the shore you can wade, in metres.
const WADE = 0.5;
const STREAM_WADE = 0.35;

const FURNITURE = { home: HOME_PROPS, farm: FARM_PROPS, market: MARKET_PROPS };

// { zoneId, cols, rows, minX, minZ, blocked: 1 for each blocked square, row after row }
export function buildGrid(zoneId) {
  const zone = ZONES[zoneId];
  const grid = createGrid(zoneId, zone.bounds);
  if (zoneId === 'town') blockTown(grid, zone.bounds);
  else if (zone.cave) blockWhere(grid, zone.bounds, (x, z) => !zone.inside(x, z, AGENT_RADIUS));
  else blockRoomWalls(grid, zone);
  blockFurniture(grid);
  const props = PROPS.filter(prop => prop.zone === zoneId);
  for (const prop of props) {
    if (!prop.pass) blockProp(grid, prop);
  }
  // last, as they lead over or into something that blocks
  for (const prop of props) {
    if (prop.walk) fill(grid, getBox(prop), 0);
  }
  openDoors(grid);
  return grid;
}

function createGrid(zoneId, { minX, maxX, minZ, maxZ }) {
  const cols = Math.ceil((maxX - minX) / CELL);
  const rows = Math.ceil((maxZ - minZ) / CELL);
  return { zoneId, cols, rows, minX, minZ, blocked: new Uint8Array(cols * rows) };
}

// ---------------------------------------------------------------- squares
const getBox = ({ x, z, w, d }) => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

function getSquares({ cols, rows, minX, minZ }, box) {
  return {
    firstCol: Math.max(0, Math.floor((box.minX - minX) / CELL)),
    lastCol: Math.min(cols - 1, Math.floor((box.maxX - minX) / CELL)),
    firstRow: Math.max(0, Math.floor((box.minZ - minZ) / CELL)),
    lastRow: Math.min(rows - 1, Math.floor((box.maxZ - minZ) / CELL)),
  };
}

// Every square the box touches: 1 blocks them, 0 opens them.
function fill(grid, box, value) {
  const { firstCol, lastCol, firstRow, lastRow } = getSquares(grid, box);
  if (lastCol < firstCol) return; // off the grid
  for (let row = firstRow; row <= lastRow; row++) {
    grid.blocked.fill(value, row * grid.cols + firstCol, row * grid.cols + lastCol + 1);
  }
}

// The squares of the box whose middle is somewhere that `isBlocked(x, z)`.
function blockWhere(grid, box, isBlocked) {
  const { firstCol, lastCol, firstRow, lastRow } = getSquares(grid, box);
  for (let row = firstRow; row <= lastRow; row++) {
    const z = grid.minZ + (row + 0.5) * CELL;
    for (let col = firstCol; col <= lastCol; col++) {
      if (isBlocked(grid.minX + (col + 0.5) * CELL, z)) grid.blocked[row * grid.cols + col] = 1;
    }
  }
}

function blockBox(grid, { minX, maxX, minZ, maxZ }) {
  const room = AGENT_RADIUS;
  fill(grid, { minX: minX - room, maxX: maxX + room, minZ: minZ - room, maxZ: maxZ + room }, 1);
}

function blockCircle(grid, { x, z, r }) {
  const radius = r + AGENT_RADIUS;
  const box = { minX: x - radius, maxX: x + radius, minZ: z - radius, maxZ: z + radius };
  blockWhere(grid, box, (atX, atZ) => (atX - x) ** 2 + (atZ - z) ** 2 <= radius * radius);
}

// ---------------------------------------------------------------- what blocks the way
function blockTown(grid, bounds) {
  for (const { cx, cz, w, d } of BUILDINGS) {
    blockBox(grid, getBox({ x: cx, z: cz, w, d }));
  }
  const half = WALL_THICK / 2;
  for (const { x1, z1, x2, z2 } of WALLS) {
    blockBox(grid, {
      minX: Math.min(x1, x2) - half,
      maxX: Math.max(x1, x2) + half,
      minZ: Math.min(z1, z2) - half,
      maxZ: Math.max(z1, z2) + half,
    });
  }
  for (const tower of TOWERS) {
    blockCircle(grid, tower);
  }
  blockSea(grid, bounds);
}

// All of it but the pier. You can walk right up to the quay's edge, so blockBox's extra room is taken off again.
function blockSea(grid, { minX, minZ, maxZ }) {
  const edge = 0.01; // so that the square on the edge itself stays open
  const maxX = QUAY_X - AGENT_RADIUS - edge;
  blockBox(grid, { minX, maxX, minZ, maxZ: PIER.minZ - AGENT_RADIUS * 2 - edge });
  blockBox(grid, { minX, maxX, minZ: PIER.maxZ + AGENT_RADIUS * 2 + edge, maxZ });
  blockBox(grid, { minX, maxX: PIER.minX - AGENT_RADIUS * 2, minZ: PIER.minZ, maxZ: PIER.maxZ });
}

function blockRoomWalls(grid, { bounds, room }) {
  blockBox(grid, { ...bounds, maxX: room.minX });
  blockBox(grid, { ...bounds, minX: room.maxX });
  blockBox(grid, { ...bounds, maxZ: room.minZ });
  blockBox(grid, { ...bounds, minZ: room.maxZ });
}

function blockFurniture(grid) {
  if (grid.zoneId === STASH.zone) blockBox(grid, getBox(STASH));
  for (const [, x, z, w, d] of FURNITURE[grid.zoneId] ?? []) {
    blockBox(grid, getBox({ x, z, w, d }));
  }
}

function blockProp(grid, prop) {
  if (prop.type === 'water') blockWater(grid, prop);
  else if (prop.shape === 'c') blockCircle(grid, prop);
  else blockBox(grid, getBox(prop));
}

function blockWater(grid, water) {
  const margin = AGENT_RADIUS - (water.pts ? STREAM_WADE : WADE);
  // twice its size, as the shore can be outside its ellipse
  const box = getBox({ ...water, w: water.w * 2, d: water.d * 2 });
  blockWhere(grid, box, (x, z) => inWater(water, x, z, margin));
}

// A door's square and the ones round it stay open, so that it can be reached.
function openDoors(grid) {
  for (const { zone, x, z } of PORTALS) {
    if (zone !== grid.zoneId) continue;
    const col = Math.floor((x - grid.minX) / CELL);
    const row = Math.floor((z - grid.minZ) / CELL);
    for (let nearRow = Math.max(0, row - 1); nearRow <= Math.min(grid.rows - 1, row + 1); nearRow++) {
      for (let nearCol = Math.max(0, col - 1); nearCol <= Math.min(grid.cols - 1, col + 1); nearCol++) {
        grid.blocked[nearRow * grid.cols + nearCol] = 0;
      }
    }
  }
}
