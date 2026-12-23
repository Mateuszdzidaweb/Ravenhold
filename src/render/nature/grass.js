// The meadow: photographed tufts on cards where there is a picture of them (Dark fantasy), else drawn blades with
// wildflowers.
import { createBladeGrass } from './grass-blades.js';
import { createCardGrass } from './grass-cards.js';

const CARDS_PER_BLADE_CLUMP = 1.7; // a clump of cards covers less

// `count`: clumps of blades. `growthAt(x, z)`: 0 for none, 1 for a meadow. `area`: { minX, maxX, minZ, maxZ }.
// `square`: the size of the squares it is drawn in, in metres; 0 for all of it at once.
export function createGrass({ time, count, growthAt, area, palette, square, tufts }) {
  if (tufts && square) {
    const cards = Math.round(count * CARDS_PER_BLADE_CLUMP);
    return createCardGrass({ time, count: cards, growthAt, area, square, tufts });
  }
  return createBladeGrass({ time, count, growthAt, area, palette, square });
}
