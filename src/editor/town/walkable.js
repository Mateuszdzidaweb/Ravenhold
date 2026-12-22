// Where you can walk on the edited town map, and which of it you can reach from where you arrive. It uses the game's
// own grid: the lists in world.js are changed in this page only.
import { applyTownMap, buildGrid, CELL, ZONES } from '../../../shared/world.js';
import { copy } from '../values.js';

const BLOCKED = [200, 50, 50, 255];
const CUT_OFF = [220, 160, 40, 200];

export function createWalkable(editor) {
  const walkable = {
    current: null, // { grid, isReached, picture }, once worked out

    update() {
      applyTownMap(copy(editor.map));
      const grid = buildGrid('town');
      const isReached = findReached(grid);
      walkable.current = { grid, isReached, picture: paint(grid, isReached) };
    },

    // 'open', 'blocked', 'cut off' or 'off the map'
    getState(x, z) {
      const { grid, isReached } = walkable.current;
      const column = Math.floor((x - grid.minX) / CELL);
      const row = Math.floor((z - grid.minZ) / CELL);
      if (column < 0 || row < 0 || column >= grid.cols || row >= grid.rows) return 'off the map';
      const cell = row * grid.cols + column;
      if (grid.blocked[cell]) return 'blocked';
      return isReached[cell] ? 'open' : 'cut off';
    },

    isOpen(x, z) {
      walkable.update();
      return walkable.getState(x, z) === 'open';
    },
  };
  return walkable;
}

// Spreads in the four directions from where you arrive.
function findReached({ cols, rows, minX, minZ, blocked }) {
  const { spawn } = ZONES.town;
  const isReached = new Uint8Array(cols * rows);
  const waiting = [Math.floor((spawn.z - minZ) / CELL) * cols + Math.floor((spawn.x - minX) / CELL)];
  isReached[waiting[0]] = 1;
  const visit = cell => {
    if (isReached[cell] || blocked[cell]) return;
    isReached[cell] = 1;
    waiting.push(cell);
  };
  while (waiting.length) {
    const cell = waiting.pop();
    const column = cell % cols;
    if (column + 1 < cols) visit(cell + 1);
    if (column > 0) visit(cell - 1);
    if (cell + cols < isReached.length) visit(cell + cols);
    if (cell >= cols) visit(cell - cols);
  }
  return isReached;
}

function paint({ cols, rows, blocked }, isReached) {
  const picture = document.createElement('canvas');
  picture.width = cols;
  picture.height = rows;
  const context = picture.getContext('2d');
  const image = context.createImageData(cols, rows);
  for (let cell = 0; cell < blocked.length; cell++) {
    if (blocked[cell]) image.data.set(BLOCKED, cell * 4);
    else if (!isReached[cell]) image.data.set(CUT_OFF, cell * 4);
  }
  context.putImageData(image, 0, 0);
  return picture;
}
