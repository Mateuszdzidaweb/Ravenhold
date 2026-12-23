// How far each spot in and round a dungeon is from the ground you can walk on.
import { inPoly, insideShape } from '../../../../shared/dshape.js';
import { getCrevasse } from './places.js';

const MARGIN = 26; // metres of land round the dungeon
const CELL = 0.5; // metres
const DIAGONAL = CELL * Math.SQRT2;
const UNKNOWN = 1e9;

// The cells next to one that a sweep from the first corner has already been to, and one from the last corner.
const BEFORE = [
  { right: -1, down: 0, step: CELL },
  { right: 0, down: -1, step: CELL },
  { right: -1, down: -1, step: DIAGONAL },
  { right: 1, down: -1, step: DIAGONAL },
];
const AFTER = BEFORE.map(({ right, down, step }) => ({ right: -right, down: -down, step }));

// Returns the land's extent in metres, and `measure(x, z)`: the distance there, and which way it grows.
export function measurePathDistances(dungeon) {
  const grid = createGrid(dungeon);
  const { columns, rows, minX, minZ, distances } = grid;
  sweep(grid);
  const measure = (x, z) => {
    const column = clamp(Math.round((x - minX) / CELL), 1, columns - 2);
    const row = clamp(Math.round((z - minZ) / CELL), 1, rows - 2);
    const cell = row * columns + column;
    return {
      distance: distances[cell],
      growthX: distances[cell + 1] - distances[cell - 1],
      growthZ: distances[cell + columns] - distances[cell - columns],
    };
  };
  return { minX, minZ, width: (columns - 1) * CELL, depth: (rows - 1) * CELL, measure };
}

function createGrid(dungeon) {
  const { bounds } = dungeon;
  const minX = bounds.minX - MARGIN;
  const minZ = bounds.minZ - MARGIN;
  const columns = Math.ceil((bounds.maxX - bounds.minX + 2 * MARGIN) / CELL) + 1;
  const rows = Math.ceil((bounds.maxZ - bounds.minZ + 2 * MARGIN) / CELL) + 1;
  const distances = new Float32Array(columns * rows);
  const isPath = createPathTest(dungeon);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const isOnPath = isPath(minX + column * CELL, minZ + row * CELL);
      distances[row * columns + column] = isOnPath ? 0 : UNKNOWN;
    }
  }
  return { minX, minZ, columns, rows, distances };
}

// Open water counts as ground: the land is flat there.
function createPathTest(dungeon) {
  const { rooms, tunnels, polys = [] } = dungeon;
  const crevasse = getCrevasse(dungeon);
  return (x, z) => {
    if (!insideShape(rooms, tunnels, x, z) && !polys.some(({ pts }) => inPoly(pts, x, z))) return false;
    return !crevasse || !inPoly(crevasse.pts, x, z);
  };
}

// A distance transform: two sweeps, each cell taking the shortest way through its neighbours.
function sweep(grid) {
  const { columns, rows } = grid;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      shorten(grid, column, row, BEFORE);
    }
  }
  for (let row = rows - 1; row >= 0; row--) {
    for (let column = columns - 1; column >= 0; column--) {
      shorten(grid, column, row, AFTER);
    }
  }
}

function shorten({ columns, rows, distances }, column, row, neighbours) {
  const cell = row * columns + column;
  let shortest = distances[cell];
  if (shortest === 0) return;
  for (const { right, down, step } of neighbours) {
    const nextColumn = column + right;
    const nextRow = row + down;
    const isInGrid = nextColumn >= 0 && nextColumn < columns && nextRow >= 0 && nextRow < rows;
    if (isInGrid) shortest = Math.min(shortest, distances[nextRow * columns + nextColumn] + step);
  }
  distances[cell] = shortest;
}

function clamp(value, least, most) {
  return Math.max(least, Math.min(most, value));
}
