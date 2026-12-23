// The ground of a dungeon that you can walk to from its start, on a grid like the game's (buildGrid in
// shared/world.js): a cell is open if a walker fits there.
import { insideDungeon } from '../../../shared/dshape.js';
import { AGENT_RADIUS, CELL } from '../../../shared/world.js';
import { findCell, findReached, paintCells } from '../grid.js';

const CUT_OFF = [230, 150, 40, 220];

export function findReach(dungeon) {
  const { key, bounds, start } = dungeon;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / CELL);
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
  const blocked = findBlocked(dungeon, cols, rows);
  const getCell = (x, z) => findCell({ ...bounds, cols, rows }, x, z);
  const startCell = getCell(start.x, start.z);
  const isStartOpen = blocked[startCell] === 0;
  const isReached = findReached({ cols, rows, blocked }, isStartOpen ? [startCell] : []);
  const isCutOff = cell => !blocked[cell] && !isReached[cell];
  return {
    key,
    bounds,
    picture: paintCells(cols, rows, cell => isCutOff(cell) && CUT_OFF),
    isReached: (x, z) => isReached[getCell(x, z)] === 1,
    hasCutOff: () => blocked.some((_, cell) => isCutOff(cell)),
  };
}

function findBlocked(dungeon, cols, rows) {
  const { minX, minZ } = dungeon.bounds;
  const blocked = new Uint8Array(cols * rows);
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < cols; column++) {
      const x = minX + (column + 0.5) * CELL;
      const z = minZ + (row + 0.5) * CELL;
      blocked[row * cols + column] = insideDungeon(dungeon, x, z, AGENT_RADIUS) ? 0 : 1;
    }
  }
  return blocked;
}
