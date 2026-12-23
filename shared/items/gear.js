// Making a new piece of gear.
import { addNameBonus, rollAffixes } from './affix-rolls.js';
import { BASES, plainName } from './bases.js';
import { armourAt, damageAt, valueAt } from './growth.js';
import { LEGENDARIES } from './legendaries.js';
import { canHaveNameBonus, rollRareName, UNIQUE_BONUS, UNIQUE_OF } from './names.js';
import { pick, rollRandom } from './random.js';
import { RARITY, rollRarity } from './rarity.js';
import { rollSet } from './sets.js';
import { newUid } from './uid.js';

const RARE = 1;
const UNIQUE = 2;
const LEGENDARY = 3;
const OWN_CLASS_CHANCE = 0.6; // that a found item is sure to be one its finder can wear

// Everything that is left out is rolled. `cls`: the class of whoever finds it; `mf`: their magic find; `leg`: the id of
// a Legendary.
export function genItem(itemLevel, { rarity: wantedRarity, mf = 0, cls, base: wantedBase, leg } = {}) {
  const level = Math.max(1, Math.round(itemLevel));
  let base = wantedBase || rollBase(cls);
  let rarity = wantedRarity ?? rollRarity(mf);
  let legendaryId = null;
  if (canDrop(LEGENDARIES[leg], level)) {
    rarity = LEGENDARY;
    legendaryId = leg;
    base = baseFor(LEGENDARIES[leg], cls === 'warrior' ? cls : 'archer');
  } else if (rarity === LEGENDARY) {
    legendaryId = rollLegendary({ base: wantedBase, cls, level });
    if (legendaryId && !wantedBase) base = baseFor(LEGENDARIES[legendaryId], cls);
  }
  const set = rollSet({ base, cls, rarity, level });
  return createGear({ base, rarity, level, cls, legendaryId, set });
}

function rollBase(cls) {
  const bases = Object.keys(BASES);
  const isOwn = cls && rollRandom() < OWN_CLASS_CHANCE;
  return pick(isOwn ? bases.filter(base => !BASES[base].cls || BASES[base].cls === cls) : bases);
}

const canDrop = (legendary, level) => !!legendary && level >= (legendary.minLevel ?? 1);

// One of those of the base asked for, or, when that is free, one the class can wear. Null when there is none.
function rollLegendary({ base, cls, level }) {
  const fits = Object.keys(LEGENDARIES).filter(id => {
    const legendary = LEGENDARIES[id];
    if (legendary.boss || !canDrop(legendary, level)) return false;
    if (base) return (legendary.bases || [legendary.base]).includes(base);
    const ownClass = BASES[legendary.base].cls;
    return legendary.bases || !ownClass || !cls || ownClass === cls;
  });
  return fits.length ? pick(fits) : null;
}

function baseFor({ base, bases }, cls) {
  if (!bases) return base;
  const [plate, leather] = bases;
  if (cls === 'warrior') return plate;
  return cls === 'archer' ? leather : pick(bases);
}

function createGear({ base, rarity, level, cls, legendaryId, set }) {
  const kind = BASES[base];
  const legendary = LEGENDARIES[legendaryId];
  const stats = createBaseStats(kind, level, RARITY[rarity]);
  const rolled = rollAffixes({ base, rarity, level, cls: kind.cls || cls, legendary });
  const { name, ...identity } = legendary
    ? describeLegendary(legendaryId)
    : nameGear({ base, rarity, level, set, rolled });
  for (const [key, value] of Object.entries(rolled.mods)) {
    stats[key] = (stats[key] || 0) + value;
  }
  return {
    uid: newUid(),
    base,
    slot: kind.slot,
    cls: kind.cls || 'any',
    name,
    rarity,
    lvl: level,
    stats,
    mods: rolled.mods,
    rng: rolled.rng,
    value: valueAt(level, RARITY[rarity]),
    ...identity,
  };
}

function createBaseStats({ dmg, aps, range, armor, block }, level, rarity) {
  return {
    ...(dmg && { ...damageAt(dmg, level, rarity), aps, range }),
    ...(armor && { armor: armourAt(armor, level, rarity) }),
    ...(block && { block }),
  };
}

function describeLegendary(id) {
  const { name, bases, set, appearance } = LEGENDARIES[id];
  return {
    name,
    leg: id,
    ...(bases && { cls: 'any' }),
    ...(set && { set }),
    ...(appearance && { appearance }),
  };
}

// The name, and what comes with it: a set's piece is one of that set, and a Unique's name has a bonus.
function nameGear({ base, rarity, level, set: found, rolled }) {
  const name = rarity === RARE ? rollRareName() : plainName(base, level);
  if (found) {
    const [id, { cls, pieces, appearance }] = found;
    const { slot } = BASES[base];
    return { name: pieces[slot], set: id, cls, ...(appearance?.[slot] && { appearance: appearance[slot] }) };
  }
  if (rarity === UNIQUE) {
    const ending = pick(UNIQUE_OF);
    const bonus = UNIQUE_BONUS[ending];
    if (canHaveNameBonus(base, bonus)) addNameBonus(rolled, bonus, level);
    return { name: `${name} ${ending}` };
  }
  // a base that no Legendary is made of
  return { name: rarity === LEGENDARY ? `${name} of Legend` : name };
}
