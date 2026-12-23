// What quests give: the items of a reward, what a step hands over, and what lasts for good.
import { BASES, canForge, forgeMats, genItem, genPotion, genStone, seedOf, withSeed } from '../items.js';
import { ACT1, QUESTS } from './all.js';

const UNIQUE = 2;

// An item of a quest's reward. It is rolled from a seed, so that the one the dialogue and the journal show is the very
// one the server hands over.
export function questRewardItem(player, questId, index) {
  const { level, reward } = QUESTS[questId];
  const wanted = reward.items[index];
  if (wanted.potion) return genPotion(wanted.potion, wanted.qty);
  if (wanted.stone) return genStone(wanted.stone, wanted.qty || 1);
  const base = wanted.weapon ? weaponBaseFor(player) : armourBaseFor(player, wanted.slot);
  // never too high for them to wear
  const itemLevel = Math.min(wanted.lvl ?? player.level ?? 1, Math.max(level, player.level ?? 1));
  const seed = seedOf(`${player.name}|${questId}|${index}|${itemLevel}|${base}`);
  return withSeed(seed, () => genItem(itemLevel, { rarity: Math.min(UNIQUE, wanted.rarity | 0), base }));
}

// The sort they fight with, if it is one of their class's.
function weaponBaseFor({ cls, equip }) {
  const worn = equip?.weapon?.base;
  if (BASES[worn]?.cls === cls) return worn;
  return cls === 'archer' ? 'bow' : 'sword1';
}

// Leather for the archer, where the slot has it.
const armourBaseFor = ({ cls }, slot) => (cls === 'archer' && BASES[`a_${slot}`] ? `a_${slot}` : slot);

// What a step hands over as it begins (`give`), or null: { scrap, gstone, items }. The materials are worked out as if
// every forging succeeded, which costs the most.
export function stepGift(player, step) {
  const give = step?.give;
  if (!give) return null;
  const gift = { scrap: 0, gstone: 0, items: give.items || [] };
  const item = findToForge(player);
  for (let count = 0; count < (give.forge || 0); count++) {
    const { scrap, gstone } = forgeMats({ ...item, up: (item.up | 0) + count });
    gift.scrap += scrap;
    gift.gstone += gstone;
  }
  return gift;
}

// The weapon they hold, or else the first piece that can still be forged, or else a Normal item of their level.
function findToForge({ equip, level }) {
  return [equip?.weapon, ...Object.values(equip || {})].find(canForge) || { lvl: level || 1, rarity: 0 };
}

// The materials of a quest's reward, less what its steps handed over.
export function questMats(player, id) {
  const { mats } = QUESTS[id].reward;
  if (!mats) return null;
  const gave = player.qstate?.[id]?.gave;
  return {
    scrap: Math.max(0, (mats.scrap || 0) - (gave?.scrap || 0)),
    gstone: Math.max(0, (mats.gstone || 0) - (gave?.gstone || 0)),
  };
}

// ---------------------------------------------------------------- for good

const QUESTS_WITH_STATS = ACT1.filter(id => QUESTS[id].reward.stats);

// The stats that the quests they have finished add: { msPct: 5 }.
export function lastingStats({ quests }) {
  const total = {};
  for (const id of QUESTS_WITH_STATS) {
    if (!quests?.[id]) continue;
    for (const [stat, amount] of Object.entries(QUESTS[id].reward.stats)) {
      total[stat] = (total[stat] || 0) + amount;
    }
  }
  return total;
}

// `done`: the quests finished, { id: true }.
export const questPassivePts = done =>
  ACT1.reduce((points, id) => points + (done?.[id] ? QUESTS[id].reward.passive || 0 : 0), 0);
