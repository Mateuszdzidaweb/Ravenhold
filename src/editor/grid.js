// Grids of cells: the one at a spot, those that can be walked to, and a picture of them.
import { CELL } from '../../shared/world.js';

// -1 is off the map.
export function findCell({ minX, minZ, cols, rows }, x, z) {
  const column = Math.floor((x - minX) / CELL);
  const row = Math.floor((z - minZ) / CELL);
  const isInside = column >= 0 && row >= 0 && column < cols && row < rows;
  return isInside ? row * cols + column : -1;
}

// Spreads in the four directions from the `starts`. `blocked` has a 1 for each cell you can't stand on.
export function findReached({ cols, rows, blocked }, starts) {
  const isReached = new Uint8Array(cols * rows);
  const waiting = [...starts];
  for (const cell of starts) {
    isReached[cell] = 1;
  }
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

// One pixel a cell. `getColour(cell)`: [red, green, blue, alpha], or nothing to leave it clear.
export function paintCells(cols, rows, getColour) {
  const picture = document.createElement('canvas');
  picture.width = cols;
  picture.height = rows;
  const context = picture.getContext('2d');
  const image = context.createImageData(cols, rows);
  for (let cell = 0; cell < cols * rows; cell++) {
    const colour = getColour(cell);
    if (colour) image.data.set(colour, cell * 4);
  }
  context.putImageData(image, 0, 0);
  return picture;
}
