// Where you can walk on the edited town map, and which of it you can reach from where you arrive. It uses the game's
// own grid: the lists in world.js are changed in this page only.
import { applyTownMap, buildGrid, CELL, ZONES } from '../../../shared/world.js';
import { findCell, findReached, paintCells } from '../grid.js';
import { copy } from '../values.js';

const BLOCKED = [200, 50, 50, 255];
const CUT_OFF = [220, 160, 40, 200];

export function createWalkable(editor) {
  const walkable = {
    current: null, // { grid, isReached, picture }, once worked out

    update() {
      applyTownMap(copy(editor.map));
      const grid = buildGrid('town');
      const { spawn } = ZONES.town;
      const isReached = findReached(grid, [findCell(grid, spawn.x, spawn.z)]);
      const getColour = cell => {
        if (grid.blocked[cell]) return BLOCKED;
        return isReached[cell] ? null : CUT_OFF;
      };
      walkable.current = { grid, isReached, picture: paintCells(grid.cols, grid.rows, getColour) };
    },

    // 'open', 'blocked', 'cut off' or 'off the map'
    getState(x, z) {
      const { grid, isReached } = walkable.current;
      const cell = findCell(grid, x, z);
      if (cell < 0) return 'off the map';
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
