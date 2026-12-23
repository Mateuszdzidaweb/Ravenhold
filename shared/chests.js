// Treasure chests. Two kinds: a wooden chest by wolf packs in the wilds, and an iron-bound chest in bandit camps and
// the chambers of the Hollow Deep. A chest can't be opened while a monster stands within GUARD m of it: clear its camp
// first. Opening spills gold, potions and sometimes gear on the ground for anyone to pick up.
// Balance, at chest level L (the opener's level in the wilds, the copy's level in the cave), compared with a kill:
//   a normal monster      ~2.5 L gold on average, an item 12% of the time
//   an elite              ~16.5 L gold, one item (magic find +40), 25% a second
//   wooden chest          5-10 L gold (~3 kills' worth), 1-2 potions, an item 60% of the time (mf +40, never Legendary)
// iron-bound chest 12-20 L gold (about one elite), 1-3 potions, one item that is at least Rare (mf +60), 30% a second
// the Hollow King 45-70 L gold, a Unique or Legendary and three more items (mf +150), so a chest never beats him
// Item levels are L-1 to L+1, so a chest never hands out gear above what the area drops anyway. The player's own magic
// find and gold find count, as they do for kills. In the wilds a chest reappears 8-12 minutes after it's opened, at a
// different camp; in the cave, a few chambers (different each run) hold one, and they don't come back.
import { gemDrops } from './gems.js';
import { genItem, genPotion, greyMf } from './items.js';

export const CHEST = {
  wood: {
    name: 'Wooden Chest',
    gold: [5, 10],
    potions: [1, 2],
    itemChance: 0.6,
    mf: 40,
    maxRarity: 2,
    minRarity: 0,
    second: 0,
  },
  iron: {
    name: 'Iron-bound Chest',
    gold: [12, 20],
    potions: [1, 3],
    itemChance: 1,
    mf: 60,
    maxRarity: 3,
    minRarity: 1,
    second: 0.3,
  },
};

export const CHEST_RULES = {
  wild: 16, // chests standing in the wilds at once
  cave: 4, // chests in each run of the Hollow Deep
  respawn: [480, 720], // seconds before an opened wild chest reappears somewhere else
  apart: 14, // m between two chests
  guard: 6, // m: a live monster this close keeps the chest shut
  reach: 1.7, // m: how close you have to be to open it
  linger: 25, // s an opened chest stays (open and empty) before it goes
};

const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));

// grey: GREY's multiplier for a chest in an area 5+ levels below you (items/grey-loot.js)
export function chestLoot(kind, L, { mf = 0, gf = 0, cls, grey = 1 } = {}) {
  const C = CHEST[kind];
  const out = [];
  const cmf = greyMf(mf + C.mf, grey);
  out.push({ gold: Math.max(1, Math.round(R(C.gold[0], C.gold[1]) * L * (1 + gf / 100) * grey)) });
  const n = RI(C.potions[0], C.potions[1]);
  const hp = Math.max(1, Math.round(n * 0.6));
  const mpN = n - hp;
  out.push({ item: genPotion('hp_potion', hp) });
  if (mpN > 0) out.push({ item: genPotion('mp_potion', mpN) });
  const item = () => {
    let item = genItem(Math.max(1, L + RI(-1, 1)), { mf: cmf, cls: Math.random() < 0.75 ? cls : undefined });
    for (let k = 0; k < 6 && (item.rarity > C.maxRarity || item.rarity < C.minRarity); k++) {
      item = genItem(Math.max(1, L + RI(-1, 1)), {
        mf: cmf,
        cls: Math.random() < 0.75 ? cls : undefined,
        rarity: Math.min(C.maxRarity, Math.max(C.minRarity, item.rarity)),
      });
    }
    return item;
  };
  if (Math.random() < C.itemChance * grey) out.push({ item: item() });
  if (Math.random() < C.second * grey) out.push({ item: item() });
  // now and then a skill gem or a gem socket (shared/gems.js)
  if (grey >= 1 || Math.random() < grey) out.push(...gemDrops(kind, L, cls));
  return out;
}
