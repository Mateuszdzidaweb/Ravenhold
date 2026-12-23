// Everything that adds to a character, summed up: gear, passives, buffs, finished quests, masteries and sets.
import { forged, implicitOf, isJewel, SETS, setCounts, SLOTS } from '../items.js';
import { nodeStats } from '../passive-tree.js';
import { MASTERY } from '../skills/mastery.js';

// `lasting`: what finished quests have given for good (lastingStats, ../quests/rewards.js). Returns the totals by stat
// (text.js), without those that nothing adds to.
export function sumBonuses(player, lasting) {
  const totals = {};
  for (const slot of SLOTS) {
    const item = player.equip?.[slot];
    if (item) addItem(totals, item);
  }
  for (const id of player.passives || []) add(totals, nodeStats(id, player.attrPick?.[id]));
  for (const buff of player.buffs || []) add(totals, buff.stats);
  add(totals, lasting);
  for (const path of player.mastery || []) add(totals, MASTERY[path]?.stats);
  addSets(totals, player.equip);
  return totals;
}

function add(totals, stats) {
  for (const stat in stats) {
    if (typeof stats[stat] === 'number') totals[stat] = (totals[stat] || 0) + stats[stat];
  }
}

// Forging makes a jewel's bonuses stronger.
function addItem(totals, item) {
  add(totals, isJewel(item) && item.up ? forged(item).mods : item.mods);
  add(totals, implicitOf(item));
}

function addSets(totals, equip) {
  for (const [id, worn] of Object.entries(setCounts(equip))) {
    for (const [needed, stats] of Object.entries(SETS[id]?.bonus || {})) {
      if (worn >= +needed) add(totals, stats);
    }
  }
}
