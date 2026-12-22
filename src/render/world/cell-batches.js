// Batches for things spread over the whole map: one for each square of ground, so that the squares off the screen
// aren't drawn.
import { Batch } from '../builder.js';

const CELL = 30; // metres

export function createCellBatches() {
  const cells = new Map();
  return {
    at(x, z) {
      const key = Math.floor(x / CELL) + ':' + Math.floor(z / CELL);
      if (!cells.has(key)) cells.set(key, new Batch());
      return cells.get(key);
    },
    addTo(group) {
      for (const batch of cells.values()) {
        group.add(batch.build());
      }
    },
  };
}
