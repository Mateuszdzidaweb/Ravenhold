// What the crafting stones do to an item (the Sim uses them up: sim/items/stones.js).
import { addNameBonus, addRandomAffix, pickAffix, rollAffixes } from './affix-rolls.js';
import { affixesToAdd, affixRoom, classOf, fixedAffixes, lastingNameBonus, randomAffixes } from './affix-room.js';
import { AFFIXES } from './affixes.js';
import { BASES, plainName } from './bases.js';
import { armourAt, damageAt, valueAt } from './growth.js';
import { isStack } from './kinds.js';
import { LEGENDARIES } from './legendaries.js';
import { canHaveNameBonus, rollRareName, UNIQUE_BONUS, UNIQUE_OF } from './names.js';
import { affixRange } from './quality.js';
import { pick, rollRandom, wholeBetween } from './random.js';
import { RARITY } from './rarity.js';
import { STONES } from './stones.js';

const RARE = 1;
const UNIQUE = 2;

export const canStone = item => !!item && !isStack(item) && !item.qi && !!BASES[item.base];

const FITS = {
  graft: item => affixRoom(item) > 0,
  hollow: item => randomAffixes(item).length > 0,
  seal: item => randomAffixes(item).length > 0,
  crown: item => canBeRaised(item),
};

// Whether a stone can work on an item: the bag lights those up while a stone is dragged.
export const stoneFits = (kind, item) => canStone(item) && (FITS[kind]?.(item) ?? true);

const canBeRaised = item => (item.rarity | 0) < UNIQUE && !item.leg && !item.set;

// Wyrdstone, and Sealstone with `sealed`, the affix to keep: the random ones rolled anew.
export function rerollAffixes(item, holder, sealed = null) {
  prepare(item);
  const nameBonus = lastingNameBonus(item);
  const kept = {};
  for (const [key, value] of Object.entries(item.mods)) {
    if (fixedAffixes(item)[key] || key === sealed) {
      kept[key] = { value, bounds: item.rng?.[key] || affixRange(item, key) };
    } else if (key in item.stats) {
      addToStat(item, key, -value);
    }
  }
  const level = item.lvl || 1;
  const rolled = rollAffixes({
    base: item.base,
    rarity: item.rarity | 0,
    level,
    cls: classOf(item, holder),
    legendary: LEGENDARIES[item.leg],
    kept,
  });
  if (nameBonus && nameBonus !== sealed) addNameBonus(rolled, nameBonus, level);
  for (const [key, value] of Object.entries(rolled.mods)) {
    if (!kept[key]) addToStat(item, key, value);
  }
  return Object.assign(item, rolled);
}

// Graftstone: one more random affix. Returns its key, or null when there is no room or none left.
export function addAffix(item, holder) {
  const options = affixRoom(item) > 0 ? affixesToAdd(item, holder) : [];
  if (!options.length) return null;
  prepare(item);
  const key = pickAffix(options);
  addToStat(item, key, addRandomAffix(item, key, item.lvl || 1, item.rarity | 0));
  return key;
}

// Hollowstone: one random affix off. Returns its key, or null when there is none.
export function removeAffix(item) {
  const options = randomAffixes(item);
  if (!options.length) return null;
  prepare(item);
  const key = pick(options);
  if (key in item.stats) addToStat(item, key, -item.mods[key]);
  delete item.mods[key];
  if (item.rng) delete item.rng[key];
  return key;
}

// Crownstone: Normal to Rare, or Rare to Unique now and then. The base stats grow, the name changes and new affixes
// fill it up. Returns the new rarity, 0 when the stone crumbled, or null when it can't work on this item.
export function raiseRarity(item, holder) {
  if (!canBeRaised(item)) return null;
  const from = item.rarity | 0;
  if (from === RARE && rollRandom() >= STONES.crown.chance) return 0;
  const level = item.lvl || 1;
  const rarity = RARITY[from + 1];
  prepare(item);
  item.rarity = rarity.id;
  growBaseStats(item, level, rarity);
  if (rarity.id === RARE) item.name = rollRareName();
  else nameUnique(item, level);
  const wanted = wholeBetween(...rarity.affixes);
  let isAdding = true;
  while (isAdding && randomAffixes(item).length < wanted) {
    isAdding = !!addAffix(item, holder);
  }
  item.value = valueAt(level, rarity);
  return rarity.id;
}

function growBaseStats({ base, stats, mods }, level, rarity) {
  const { dmg, armor } = BASES[base];
  if (dmg) Object.assign(stats, damageAt(dmg, level, rarity));
  if (armor) stats.armor = armourAt(armor, level, rarity) + (mods.armor || 0);
}

function nameUnique(item, level) {
  const ending = pick(UNIQUE_OF);
  const bonus = UNIQUE_BONUS[ending];
  item.name = `${plainName(item.base, level)} ${ending}`;
  if (canHaveNameBonus(item.base, bonus)) addToStat(item, bonus, addNameBonus(item, bonus, level));
}

// Items from old saves may lack these.
function prepare(item) {
  item.stats ||= {};
  item.mods ||= {};
}

const BASE_STATS = new Set(['dmgMin', 'dmgMax', 'aps', 'range', 'armor', 'block']);

// An affix's stat goes when nothing is left of it; a base stat stays.
function addToStat({ stats }, key, change) {
  const sum = (stats[key] || 0) + change;
  const value = AFFIXES[key]?.dec ? Math.round(sum * 10) / 10 : sum;
  if (Math.abs(value) < 1e-9 && !BASE_STATS.has(key)) delete stats[key];
  else stats[key] = value;
}
