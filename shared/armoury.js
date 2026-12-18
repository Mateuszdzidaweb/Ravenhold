// The town's empty armoury (the quest `armoury` in shared/quests.js): which gear counts for it, how much of each type
// is wanted, and what armed creatures carry for it. The server (shared/sim/armoury.js) and the hand-in window
// (src/ui/armoury.js) share these rules.
import { BASES, genItem, isGear, slotBase, upOf } from './items.js';

export const WANTED_PER_TYPE = 10;

// `type` is the base of an item, the same one for a warrior's and an archer's kind of armour (slotBase in items.js).
export const ARMS = [
  { type: 'sword1', group: 'weapons', name: 'One-handed swords' },
  { type: 'sword2', group: 'weapons', name: 'Two-handed swords' },
  { type: 'hammer', group: 'weapons', name: 'Hammers' },
  { type: 'bow', group: 'weapons', name: 'Bows' },
  { type: 'crossbow', group: 'weapons', name: 'Crossbows' },
  { type: 'helmet', group: 'armour', name: 'Helmets' },
  { type: 'body', group: 'armour', name: 'Body armour' },
  { type: 'gloves', group: 'armour', name: 'Gloves' },
  { type: 'boots', group: 'armour', name: 'Boots' },
  { type: 'shield', group: 'armour', name: 'Shields' },
];
export const ARMS_GOAL = ARMS.length * WANTED_PER_TYPE;

// A class rarely finds the other class's weapons, so while the quest is under way these creatures also carry pieces of
// the types still missing. Without it, ten hammers alone would take an archer about 3,000 kills; with it, all hundred
// pieces take about 1,000, as many as Act 1 has.
const ARMED = new Set([
  'bandit', 'captain', 'goblin', 'goblin_chief', 'cultist', 'pale_cultist',
  'skeleton', 'skeleton_warden', 'skeleton_archer', 'skeleton_knight',
]);
const CARRIED_CHANCE = 0.2;

const BEST_RARITY_TAKEN = 1; // Normal and Rare: nobody should lose a Unique to a careless click
const TYPES = new Set(ARMS.map(arms => arms.type));

export function isArmouryOpen(player) {
  return player.qstate?.armoury?.s === 0;
}

// How many of each type have been handed over: { sword1: 3, ... }.
export function armsHanded(player) {
  return player.qstate?.armoury?.arms || {};
}

// The type an item counts as, or null when the armoury does not take it.
export function armsTypeOf(item) {
  if (!isGear(item) || item.rarity > BEST_RARITY_TAKEN || item.set || upOf(item) > 0) return null;
  const type = slotBase(item.base);
  return TYPES.has(type) ? type : null;
}

export function isWantedForArmoury(player, item) {
  if (!isArmouryOpen(player)) return false;
  const type = armsTypeOf(item);
  return type !== null && missing(armsHanded(player), type) > 0;
}

// The pieces in the bag the armoury would take now, or only those named in `uids`: never more than are still missing.
export function armsToHand(player, uids = null) {
  if (!isArmouryOpen(player)) return [];
  const handed = { ...armsHanded(player) };
  const taken = [];
  for (const item of player.inv || []) {
    const type = armsTypeOf(item);
    if (!type || (uids && !uids.includes(item.uid)) || missing(handed, type) === 0) continue;
    handed[type] = (handed[type] || 0) + 1;
    taken.push(item);
  }
  return taken;
}

// How many pieces of one group ('weapons' or 'armour') have been handed over.
export function groupHanded(player, group) {
  const handed = armsHanded(player);
  return ARMS.filter(arms => arms.group === group).reduce((sum, arms) => sum + (handed[arms.type] || 0), 0);
}

// A piece an armed creature carries for the armoury, or null. What is already in the bag counts as found.
export function carriedArms(player, creature) {
  if (!isArmouryOpen(player) || !ARMED.has(creature.kind) || Math.random() >= CARRIED_CHANCE) return null;
  const found = { ...armsHanded(player) };
  for (const item of armsToHand(player)) {
    const type = armsTypeOf(item);
    found[type] = (found[type] || 0) + 1;
  }
  const needed = ARMS.filter(arms => missing(found, arms.type) > 0);
  if (needed.length === 0) return null;
  const { type } = needed[Math.floor(Math.random() * needed.length)];
  return genItem(creature.level, { base: baseFor(type, player.cls), rarity: 0 });
}

// The saved counts, with anything that is not a usable number left out.
export function restoreArms(saved) {
  const arms = {};
  for (const { type } of ARMS) {
    const count = Math.floor(Number(saved?.[type]));
    if (count > 0) arms[type] = Math.min(count, WANTED_PER_TYPE);
  }
  return arms;
}

export function countArms(arms) {
  return Object.values(arms).reduce((sum, count) => sum + count, 0);
}

function missing(handed, type) {
  return WANTED_PER_TYPE - (handed[type] || 0);
}

// Armour comes in the player's own kind, so a piece carried for the armoury can also be worn.
function baseFor(type, cls) {
  const leather = `a_${type}`;
  return cls === 'archer' && BASES[leather] ? leather : type;
}
