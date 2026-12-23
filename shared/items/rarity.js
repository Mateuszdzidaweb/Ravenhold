// The four rarities, and how often each is found.
import { pickWeighted } from './random.js';

// `affixes`: how many it rolls, at least and at most. `baseMul`, `affMul`: how much bigger its base stats and its
// bonuses are. Items keep the numbers they dropped with: a change here is for gear found from then on.
export const RARITY = [
  { id: 0, name: 'Normal', color: '#d8d4cc', affixes: [1, 1], baseMul: 0.85, affMul: 0.8, value: 1 },
  { id: 1, name: 'Rare', color: '#f2d24a', affixes: [2, 3], baseMul: 1.1, affMul: 1.15, value: 3 },
  { id: 2, name: 'Unique', color: '#e08a3a', affixes: [3, 4], baseMul: 1.25, affMul: 1.45, value: 8 },
  { id: 3, name: 'Legendary', color: '#ff5a3a', affixes: [4, 5], baseMul: 1.4, affMul: 1.7, value: 20 },
];

// Out of 100 found: 1 in 500 is Legendary.
export const RARITY_WEIGHTS = [78, 18, 3.8, 0.2];

// `magicFind`: % more of everything above Normal.
export function rollRarity(magicFind) {
  const more = 1 + magicFind / 100;
  return pickWeighted([0, 1, 2, 3], rarity => RARITY_WEIGHTS[rarity] * (rarity ? more : 1));
}
