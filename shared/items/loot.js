// What a creature drops: gold, gear, potions, crafting stones, and now and then a skill gem or a socket.
import { gemDrops } from '../gems.js';
import { genItem } from './gear.js';
import { greyMf, greyMul } from './grey-loot.js';
import { isGear } from './kinds.js';
import { genPotion } from './potions.js';
import { between, wholeBetween } from './random.js';
import { STONE_DROP, stoneDrops } from './stones.js';

// The chances of an ordinary creature and of an elite. `items`: of a first and a second one. `gear`: that an item which
// isn't a potion is a piece of gear. `extraPotion`: of a potion by a roll of its own.
const ORDINARY = { gold: 0.35, goldSize: 1, items: [0.12], gear: 0.7, magicFind: 0, stone: STONE_DROP.creature };
const ELITE = { gold: 1, goldSize: 3, items: [1, 0.25], gear: 0.85, magicFind: 40, stone: STONE_DROP.elite };
const GOLD_DROP = 0.6;
const POTION_SHARE = 0.15; // of the items
const POTION_DROP = 2.5; // times as many potions as that share alone gives
const HEALING_SHARE = 0.6; // of the potions

// From `from` kills in a row without gear, each more adds `step` to the chance of a piece: one always comes within 20.
export const DRY = { from: 10, step: 0.1 };

// How far from the player's level an item is, and how often: most are within 2.
const LEVEL_OFFSETS = [
  [-5, 5],
  [-4, 7],
  [-3, 9],
  [-2, 11],
  [-1, 12],
  [0, 13],
  [1, 9],
  [2, 6],
  [3, 2],
  [4, 1.2],
  [5, 0.8],
];
const OFFSET_WEIGHTS = LEVEL_OFFSETS.reduce((sum, [, weight]) => sum + weight, 0);

export function dropLevel(playerLevel) {
  let left = Math.random() * OFFSET_WEIGHTS;
  for (const [offset, weight] of LEVEL_OFFSETS) {
    left -= weight;
    if (left < 0) return Math.max(1, playerLevel + offset);
  }
  return Math.max(1, playerLevel);
}

// `level`: the creature's. About whoever killed it: `plvl` their level, `cls`, `mf` and `gf` their magic and gold find,
// `dry` their kills since the last piece of gear (sim/combat/kills.js counts them).
export function rollLoot(level, { elite = false, mf = 0, gf = 0, cls, plvl = 0, dry = 0 } = {}) {
  const chances = elite ? ELITE : ORDINARY;
  const share = greyMul(plvl, level);
  const isGrey = share < 1;
  const rollGear = magicFind => ({ item: genItem(rollItemLevel(level, plvl, isGrey), { mf: magicFind, cls }) });

  const drops = [];
  if (Math.random() < chances.gold) drops.push({ gold: rollGold(level, chances, (1 + gf / 100) * share) });
  for (const chance of chances.items) {
    if (Math.random() >= chance * share) continue;
    if (Math.random() < POTION_SHARE) drops.push(rollPotion());
    else if (Math.random() < chances.gear) drops.push(rollGear(greyMf(mf + chances.magicFind, share)));
  }
  const canEndStreak = !elite && !isGrey && dry >= DRY.from && !drops.some(drop => isGear(drop.item));
  if (canEndStreak && Math.random() < (dry - DRY.from + 1) * DRY.step) drops.push(rollGear(mf));
  if (Math.random() < extraPotionChance(elite, share)) drops.push(rollPotion());
  if (Math.random() < chances.stone * share) drops.push(...stoneDrops(1));
  if (!isGrey || Math.random() < share) drops.push(...gemDrops(elite ? 'elite' : 'creature', level, cls));
  return drops;
}

// Round the player's level; grey loot stays at the creature's.
function rollItemLevel(creatureLevel, playerLevel, isGrey) {
  if (isGrey) return Math.max(1, creatureLevel + wholeBetween(-1, 1));
  return playerLevel ? dropLevel(playerLevel) : Math.max(1, creatureLevel + wholeBetween(-3, 3));
}

function rollGold(level, { goldSize }, more) {
  return Math.max(1, Math.round(between(3, 8) * GOLD_DROP * level * goldSize * more));
}

const rollPotion = () => ({ item: genPotion(Math.random() < HEALING_SHARE ? 'hp_potion' : 'mp_potion', 1) });

// On top of those among the items, so that more potions don't mean less gear.
function extraPotionChance(isElite, share) {
  const { items } = isElite ? ELITE : ORDINARY;
  const usual = items.reduce((sum, chance) => sum + chance, 0) * POTION_SHARE;
  return usual * (POTION_DROP - 1) * share * (isElite ? 1 : share);
}
