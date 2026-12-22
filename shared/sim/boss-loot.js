// What bosses, guardians and Rift Stones leave behind. Their items are near the player's level (dropLevel). Part of the
// Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { gemDrops } from '../gems.js';
import {
  LEGENDARIES,
  STONE_DROP,
  dropLevel,
  genItem,
  genPotion,
  greyMf,
  greyMul,
  stoneDrops,
} from '../items.js';
import { rnd } from './maths.js';

// RARITY in items.js
const RARE = 1;
const UNIQUE = 2;
const LEGENDARY = 3;

// How likely each is. `gold`: least and most for each level; `scrap`: least and most pieces; `goldenStones`: how many
// on average; `magicFind`: on top of the player's own; `ownClass`: how often an item is for the player's class.
const STONE = {
  gold: [14, 22],
  unique: 0.1,
  sureOwnClass: 0.75,
  magicFind: 60,
  ownClass: 0.6,
  manaPotion: 0.5,
  scrap: [4, 8],
  goldenStones: 0.15,
};
const GUARDIAN = {
  gold: [22, 34],
  ownLegendary: 0.1,
  legendary: 0.15,
  magicFind: 100,
  ownClass: 0.7,
  potion: 0.5,
  scrap: [8, 12],
  goldenStones: 0.3,
};
const BOSS = {
  gold: [45, 70],
  ownLegendary: 0.15,
  legendary: 0.3,
  items: 3,
  magicFind: 150,
  ownClass: 0.7,
  scrap: [15, 25],
  goldenStones: 1.5,
};
const SCRAP_LEVELS = 30; // twice the scrap at this level

export class BossLootPart {
  // The next stone of the wilds is due from when this one broke (combat/kills.js).
  stoneLoot(player, { level }) {
    const drops = [{ gold: rollGold(player, STONE.gold, level) }];
    drops.push({
      item: genItem(dropLevel(player.level), {
        rarity: chance(STONE.unique) ? UNIQUE : RARE,
        cls: rollClass(player, STONE.sureOwnClass),
      }),
    });
    drops.push({
      item: genItem(dropLevel(player.level), {
        mf: player.S.mf + STONE.magicFind,
        cls: rollClass(player, STONE.ownClass),
      }),
    });
    drops.push({ item: genPotion('hp_potion', 2) });
    if (chance(STONE.manaPotion)) drops.push({ item: genPotion('mp_potion', 1) });
    drops.push(...this.matDrops(level, STONE.scrap, STONE.goldenStones));
    drops.push(...rollCraftingStones(STONE_DROP.stone));
    drops.push(...gemDrops('stone', player.level, player.cls));
    return drops;
  }

  // One far below the player (greyMul: its share of the usual loot) leaves less of everything, at its own level.
  miniLoot(player, guardian) {
    const { level, kind } = guardian;
    const share = greyMul(player.level, level);
    const isFull = share >= 1;
    const rollLevel = () => (isFull ? dropLevel(player.level) : Math.max(1, level + Math.round(rnd(-1, 1))));
    const isLucky = () => isFull || chance(share);
    const drops = [{ gold: rollGold(player, GUARDIAN.gold, level, share) }];
    const ownLegendary = rollOwnLegendary(kind, GUARDIAN.ownLegendary * share);
    drops.push({
      item: genItem(rollLevel(), {
        ...(ownLegendary ? { leg: ownLegendary } : { rarity: rollGuardianRarity(isFull, share) }),
        cls: player.cls,
      }),
    });
    if (isLucky()) {
      const magicFind = greyMf(player.S.mf + GUARDIAN.magicFind, share);
      drops.push({ item: genItem(rollLevel(), { mf: magicFind, cls: rollClass(player, GUARDIAN.ownClass) }) });
    }
    if (chance(GUARDIAN.potion)) drops.push({ item: genPotion('hp_potion', 1) });
    if (isLucky()) {
      drops.push(...this.matDrops(level, GUARDIAN.scrap, GUARDIAN.goldenStones));
      drops.push(...rollCraftingStones(STONE_DROP.mini));
      drops.push(...gemDrops('mini', player.level, player.cls));
    }
    return drops;
  }

  bossLoot(player, { level, kind }) {
    const drops = [{ gold: rollGold(player, BOSS.gold, level) }];
    const ownLegendary = rollOwnLegendary(kind, BOSS.ownLegendary);
    drops.push({
      item: genItem(dropLevel(player.level), {
        ...(ownLegendary ? { leg: ownLegendary } : { rarity: chance(BOSS.legendary) ? LEGENDARY : UNIQUE }),
        cls: player.cls,
      }),
    });
    for (let count = 0; count < BOSS.items; count++) {
      drops.push({
        item: genItem(dropLevel(player.level), {
          mf: player.S.mf + BOSS.magicFind,
          cls: rollClass(player, BOSS.ownClass),
        }),
      });
    }
    drops.push({ item: genPotion('hp_potion', 2) });
    drops.push(...this.matDrops(level, BOSS.scrap, BOSS.goldenStones));
    drops.push(...rollCraftingStones(STONE_DROP.boss));
    drops.push(...gemDrops('boss', player.level, player.cls));
    return drops;
  }

  // Iron Scrap, more at higher levels, and Golden Stones: 1.5 is one, and another half the time.
  matDrops(level, [least, most], goldenStones) {
    const drops = [];
    const scrap = Math.round(rnd(least, most) * (1 + level / SCRAP_LEVELS));
    if (scrap > 0) drops.push({ mat: 'scrap', n: scrap });
    const golden = Math.floor(goldenStones) + (chance(goldenStones % 1) ? 1 : 0);
    if (golden > 0) drops.push({ mat: 'gstone', n: golden });
    return drops;
  }
}

const chance = share => Math.random() < share;

const rollGold = (player, [least, most], level, share = 1) =>
  Math.round(rnd(least, most) * level * (1 + player.S.gf / 100) * share);

// Otherwise it is for either class.
const rollClass = (player, ownClass) => (chance(ownClass) ? player.cls : undefined);

// Some have a Legendary that drops from nobody else (`boss` in LEGENDARIES).
function rollOwnLegendary(kind, likelihood) {
  const own = Object.keys(LEGENDARIES).find(id => LEGENDARIES[id].boss === kind);
  return own && chance(likelihood) ? own : null;
}

function rollGuardianRarity(isFull, share) {
  if (isFull) return chance(GUARDIAN.legendary) ? LEGENDARY : UNIQUE;
  return chance(share) ? UNIQUE : RARE;
}

// `least` to `most` of them, of random kinds.
const rollCraftingStones = ([least, most]) => stoneDrops(least + Math.floor(Math.random() * (most - least + 1)));
