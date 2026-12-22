// Picking up what lies on the ground: gold, crafting materials, quest items, and items for the bag.
import { MATS, STONES, beltCap, itemName } from '../items.js';
import { stepOf } from '../quests.js';

export function takeLoot(sim, player, loot) {
  if (loot.gold) takeGold(sim, player, loot);
  else if (loot.mat) takeMaterial(sim, player, loot);
  else if (loot.qi) takeQuestItem(sim, player, loot);
  else takeItem(sim, player, loot);
}

export function takeGold(sim, player, loot) {
  player.gold += loot.gold;
  sim.loot.delete(loot.id);
  sim.events.push({ e: 'gold', id: player.id, amt: loot.gold });
  player.dirty = true;
}

function takeMaterial(sim, player, { id, mat, n: count }) {
  player.mats[mat] = (player.mats[mat] || 0) + count;
  sim.loot.delete(id);
  const rarity = mat === 'gstone' ? 2 : 0;
  sim.events.push({ e: 'picked', id: player.id, n: `${MATS[mat].name} ×${count}`, r: rarity });
  player.dirty = true;
  sim.qEvent(player, 'tut', { k: 'pickup' });
}

// Only for the player it dropped for, or anyone in their copy of the dungeon, and only while the quest still wants it.
function takeQuestItem(sim, player, loot) {
  if (loot.owner !== player.id && !(loot.dg && loot.dg === player.dg)) {
    sim.events.push({ e: 'deny', id: player.id, msg: 'That is not yours' });
    return;
  }
  sim.loot.delete(loot.id);
  if (loot.rune) {
    sim.takeRune(player);
    return;
  }
  const step = player.qstate[loot.q] && stepOf(player, loot.q);
  if (step?.type !== 'loot' || step.item !== loot.qi) return;
  sim.events.push({ e: 'qitem', id: player.id, q: loot.q, item: loot.qi });
  sim.qAdvance(player, loot.q, 1);
}

function takeItem(sim, player, { id, item }) {
  const countBefore = item.qty;
  const added = sim.addToInv(player, item); // true, 'part' of a stack, or not at all
  if (added === true) {
    sim.loot.delete(id);
    const name = isStacked(item) ? `${item.name} ×${countBefore}` : itemName(item);
    tellPicked(sim, player, item, name, item.rarity);
    sim.qEvent(player, 'tut', { k: 'pickup' });
  } else if (added === 'part') {
    const name = isStacked(item)
      ? `${item.name} ×${countBefore - item.qty} (your bag is full)`
      : `${itemName(item)} (your belt is full)`;
    tellPicked(sim, player, item, name, 0);
  } else {
    sim.events.push({ e: 'deny', id: player.id, msg: getFullMessage(player, item) });
  }
}

const isStacked = ({ slot }) => slot === 'stone' || slot === 'book';

function tellPicked(sim, player, item, name, rarity) {
  const colour = isStacked(item) ? { c: STONES[item.base]?.col } : {};
  sim.events.push({ e: 'picked', id: player.id, n: name, r: rarity, ...colour });
}

function getFullMessage(player, { slot, base }) {
  if (slot !== 'potion') return 'Inventory full';
  return `Your belt holds ${beltCap(player.equip, base)} ${base === 'hp_potion' ? 'healing' : 'mana'} potions`;
}
