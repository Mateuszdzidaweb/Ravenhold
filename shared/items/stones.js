// The crafting stones: items in the bag that stack; dragged onto gear, they change its affixes (stone-effects.js).
// Found in Rift Stones, on guardians and bosses, and now and then on creatures.
import { pickWeighted } from './random.js';
import { newUid } from './uid.js';

export const STONE_STACK = 250;

// `w`: how often a stone found is this kind. `chance`: that a Crownstone makes a Rare item Unique.
export const STONES = {
  wyrd: {
    name: 'Wyrdstone',
    col: '#b48cff',
    glow: 0x7a4cff,
    w: 50,
    desc: "Rolls an item's affixes anew, as if it had just dropped.",
  },
  graft: {
    name: 'Graftstone',
    col: '#8fd47a',
    glow: 0x38a838,
    w: 20,
    desc: 'Adds one random affix to an item with room for it (Normal 1, Rare 3, Unique 4, Legendary 2 besides its own).',
  },
  hollow: { name: 'Hollowstone', col: '#a8b8cc', glow: 0x5a7090, w: 20, desc: 'Takes one random affix off an item.' },
  crown: {
    name: 'Crownstone',
    col: '#ff9a4a',
    glow: 0xd8601a,
    w: 6,
    chance: 0.25,
    desc: 'Makes a Normal item Rare. On a Rare: a 1 in 4 chance to make it Unique, or the stone crumbles.',
  },
  seal: {
    name: 'Sealstone',
    col: '#5ad2c8',
    glow: 0x1a9a90,
    w: 4,
    desc: 'Keeps the one affix you choose and rolls all the others anew.',
  },
};

// On a creature: the chance of one. For the rest: how many, at least and at most.
export const STONE_DROP = { creature: 0.015, elite: 0.07, stone: [2, 3], mini: [1, 2], boss: [3, 4] };

export const genStone = (kind, qty = 1) => ({
  uid: newUid(),
  base: kind,
  slot: 'stone',
  cls: 'any',
  name: STONES[kind].name,
  rarity: 0,
  lvl: 1,
  qty: Math.max(1, Math.min(qty | 0, STONE_STACK)),
  stats: {},
  mods: {},
  value: 0,
});

const pickStone = () => pickWeighted(Object.keys(STONES), kind => STONES[kind].w);

// Stones of random kinds, as drops: one stack for each kind.
export function stoneDrops(count) {
  const counts = {};
  for (let index = 0; index < count; index++) {
    const kind = pickStone();
    counts[kind] = (counts[kind] || 0) + 1;
  }
  return Object.entries(counts).map(([kind, qty]) => ({ item: genStone(kind, qty) }));
}
