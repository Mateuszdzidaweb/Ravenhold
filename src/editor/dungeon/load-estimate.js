// How heavy the open dungeon is: its counts, the most creatures on one screen, and its size.
import { countCreatures } from './lists.js';

const COST = 0.02; // milliseconds of a frame for each creature on screen
const WORRYING = 30; // creatures on one screen
const TOO_MANY = 45;
const SCREEN = { x: 17, z: 13 }; // metres from the hero to the edges
const STEP = 4; // metres between the spots that are tried

export function describeDungeonLoad(dungeon) {
  const { rooms, packs } = dungeon;
  return [
    `<span>Rooms <b>${rooms.length}</b></span>`,
    `<span>Creatures <b>${countCreatures(dungeon)}</b></span>`,
    `<span>Packs <b>${packs.length}</b></span>`,
    describeBusiest(findBusiest(dungeon)),
    describeSize(dungeon.bounds),
  ].join('');
}

function describeBusiest({ x, z, count }) {
  const help = `Most creatures on one screen (around ${x}, ${z}): about ${(count * COST).toFixed(2)} ms of frame.
    A dungeon frame is 1.3-2.1 ms today (PERFORMANCE.md); the glacier's busiest view has about 24.`;
  let look = '';
  if (count > TOO_MANY) look = 'bad';
  else if (count > WORRYING) look = 'warn';
  return `<span class="${look}" title="${help}">On screen <b>${count}</b></span>`;
}

function describeSize({ minX, maxX, minZ, maxZ }) {
  const help = `The 3D land is built once on the way in, behind the loading screen: about 1-2 s per 10,000 m² of bounds
    (the cave 34,000 m², the glacier 32,000 m²).`;
  const thousands = Math.round(((maxX - minX) * (maxZ - minZ)) / 100) / 10;
  return `<span title="${help}">Size <b>${thousands}k</b> m²</span>`;
}

// The spot with the most creatures round it.
function findBusiest({ bounds, packs }) {
  const creatures = packs.flatMap(({ pts }) => pts);
  let busiest = { count: 0 };
  for (let x = bounds.minX; x < bounds.maxX; x += STEP) {
    for (let z = bounds.minZ; z < bounds.maxZ; z += STEP) {
      const isOnScreen = ([left, top]) => Math.abs(left - x) < SCREEN.x && Math.abs(top - z) < SCREEN.z;
      const count = creatures.filter(isOnScreen).length;
      if (count > busiest.count) busiest = { x, z, count };
    }
  }
  return busiest;
}
