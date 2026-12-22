// What a player walks to and does on arrival: light a brazier, open a chest, pick something up. An errand is dropped if
// it has become impossible. `isMoving`: they are still on the way, by a path they already have.
import { CHEST_RULES } from '../chests.js';
import { DUNGEONS } from '../dungeon.js';
import { dist } from './maths.js';
import { takeGold, takeLoot } from './picking-up.js';

// Metres.
const BRAZIER_REACH = 2.2;
const LOOT_REACH = 1.3;
const GOLD_REACH = 1.6;

// Gold is picked up by walking over it.
export function gatherGold(sim, player) {
  if (player.hp <= 0) return;
  for (const loot of sim.loot.values()) {
    if (!loot.gold || loot.zone !== player.zone || (loot.own && loot.own !== player.id)) continue;
    if (dist(player, loot) >= GOLD_REACH) continue;
    takeGold(sim, player, loot);
    if (player.pickup === loot.id) player.pickup = null;
  }
}

export function goToBrazier(sim, player, isMoving) {
  if (player.brz == null) return;
  const dungeon = player.dg && sim.dungeons.get(player.dg);
  const brazier = dungeon?.ob && DUNGEONS[dungeon.key].braziers[player.brz];
  if (!brazier || dungeon.ob.br[player.brz] || player.zone !== dungeon.zone) {
    player.brz = null;
  } else if (dist(player, brazier) <= BRAZIER_REACH) {
    sim.lightBrazier(dungeon, player.brz);
    player.brz = null;
    player.path = [];
  } else if (!isMoving) {
    sim.pathTo(player, brazier.x, brazier.z);
  }
}

export function goToChest(sim, player, isMoving) {
  if (!player.chest) return;
  const chest = sim.chests.get(player.chest);
  if (!chest || chest.open || chest.zone !== player.zone) {
    player.chest = null;
  } else if (dist(player, chest) <= CHEST_RULES.reach) {
    player.chest = null;
    player.path = [];
    sim.openChest(player, chest);
  } else if (!isMoving) {
    sim.pathTo(player, chest.x, chest.z);
  }
}

export function goToLoot(sim, player, isMoving) {
  if (!player.pickup) return;
  const loot = sim.loot.get(player.pickup);
  const isTheirs = !loot?.own || loot.own === player.id;
  if (!loot || loot.zone !== player.zone || !isTheirs) {
    player.pickup = null;
  } else if (dist(player, loot) < LOOT_REACH) {
    player.pickup = null;
    // They stop where they reach it, so that the client can show them bending for it.
    player.path = [];
    takeLoot(sim, player, loot);
  } else if (!isMoving) {
    sim.pathTo(player, loot.x, loot.z);
  }
}
