// Drinking a potion. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { POTION_TIME, potionAmount, potionTier } from '../../items.js';
import { deny } from './deny.js';

const COOLDOWN = 0.8; // seconds
const REMEDY_SPEED = 1.4; // The Bitter Remedy, a unique item
const REMEDY_WARMTH = 4; // seconds without Chill after it

export class PotionsPart {
  // The biggest bottle first. It restores over POTION_TIME seconds; another drunk meanwhile adds to it.
  drink(player, base) {
    if (player.potCd > 0 || player.hp <= 0) return;
    const index = findBiggest(player, base);
    if (index < 0) {
      deny(this, player, base === 'hp_potion' ? 'No healing potions' : 'No mana potions');
      return;
    }
    const potion = player.inv[index];
    useUp(this, player, index);
    player.potCd = COOLDOWN;
    player.dirty = true;
    this.qEvent(player, 'potion');
    const amount = startRestoring(player, base, potion);
    if (player.S.leg?.remedy) shakeOffChill(this, player);
    this.events.push({ e: base === 'hp_potion' ? 'heal' : 'mana', id: player.id, amt: amount });
  }
}

function findBiggest({ inv }, base) {
  let biggest = -1;
  for (const [index, item] of inv.entries()) {
    if (item?.base !== base) continue;
    if (biggest < 0 || potionTier(item) > potionTier(inv[biggest])) biggest = index;
  }
  return biggest;
}

// Thrifty (passive tree): sometimes it isn't used up.
function useUp(sim, player, index) {
  const { potionKeep } = player.S;
  if (potionKeep > 0 && Math.random() * 100 < potionKeep) {
    sim.events.push({ e: 'potkeep', id: player.id });
    return;
  }
  const potion = player.inv[index];
  potion.qty--;
  if (potion.qty <= 0) player.inv[index] = null;
}

// With Blood Magic (passive tree) mana potions restore life too.
function startRestoring(player, base, potion) {
  const isLife = base === 'hp_potion' || player.S.bloodMagic;
  const flow = isLife ? 'hotHp' : 'hotMp';
  const amount = potionAmount(potion, isLife ? player.maxHp : player.maxMp);
  const seconds = POTION_TIME / (player.S.leg?.remedy ? REMEDY_SPEED : 1);
  player[flow] ||= { left: 0, rate: 0 };
  player[flow].left += amount;
  player[flow].rate = Math.max(player[flow].rate, player[flow].left / seconds);
  return amount;
}

function shakeOffChill(sim, player) {
  if (player.fx?.chill) {
    player.fx.chill = null;
    sim.events.push({ e: 'fx', id: player.id, k: 'unchill' });
  }
  player.chillProof = sim.time + REMEDY_WARMTH;
}
