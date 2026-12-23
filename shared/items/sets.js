// The sets: matching pieces that grant more the more of them you wear.
import { BLACKSTORM, CRIMSON_THORN, GRAVETALON, RUNEBOUND, SHADOWBOW, WANDERER } from '../looks.js';
import { BASES, SLOTS } from './bases.js';
import { RUNEBOUND_LEVEL, THORN_LEVEL } from './legendary-sets.js';
import { rollRandom } from './random.js';

// How often a piece of a set's base, found by the set's class, is that set's: each set has its own chance.
export const SET_CHANCE = 0.3;

const UNIQUE = 2;
const LEGENDARY = 3;

// A set:
//   cls, rarity, minLevel   who it drops for, as what (Unique when left out), and from which item level
//   chance                  instead of SET_CHANCE
//   pieces, base            by slot: each piece's name, and its base when that isn't the slot's own name
//   appearance              by slot: the look of its own
//   bonus, text             by how many are worn: the stats, and how the tooltip says it
export const SETS = {
  runebound: {
    name: 'Runebound',
    cls: 'archer',
    rarity: 3,
    minLevel: RUNEBOUND_LEVEL,
    color: '#82e5f6',
    ...bySlot(RUNEBOUND),
    bonus: { 2: { dex: 5 }, 4: { asPct: 10 }, 5: { crit: 5, critMulti: 20 }, 6: { dmgPct: 10 } },
    text: {
      2: '+5 Dexterity',
      4: '+10% Attack Speed',
      5: '+5% Critical Chance and +20% Critical Multiplier',
      6: '+10% Damage',
    },
  },
  // the warrior's Legendary set: he stands in the thick of it, and whatever hits him bleeds for it
  thorn: {
    name: 'The Crimson Thorn',
    cls: 'warrior',
    rarity: 3,
    minLevel: THORN_LEVEL,
    color: '#ff6a5a',
    ...bySlot(CRIMSON_THORN),
    bonus: {
      2: { str: 5 },
      3: { riposte: 30, thorns: 30 },
      4: { lifePct: 8, armorPct: 10 },
      5: { dmgPct: 10, leechPct: 3 },
      6: { asPct: 8 },
      7: { block: 4 },
    },
    text: {
      2: '+5 Strength',
      3: 'Creatures that hit you take 30% of your weapon damage, and 30% of their own hit',
      4: '+8% maximum Life and +10% Armour',
      5: '+10% Damage, and your hits heal you for 3% of their damage',
      6: '+8% Attack Speed',
      7: '+4% Chance to Block',
    },
  },
  // the warrior's Unique set, on the way to the Crimson Thorn: heavy plate that strikes like a bird of prey
  gravetalon: {
    name: 'The Gravetalon',
    cls: 'warrior',
    minLevel: 10,
    chance: 0.15,
    color: '#d9688a',
    ...bySlot(GRAVETALON),
    appearance: appearanceBySlot(GRAVETALON),
    bonus: {
      2: { armorPct: 8 },
      3: { crit: 4 },
      4: { dmgPct: 8, lifePct: 5 },
      5: { critMulti: 20 },
      6: { asPct: 10 },
    },
    text: {
      2: '+8% Armour',
      3: '+4% Critical Chance',
      4: '+8% Damage and +5% maximum Life',
      5: '+20% Critical Multiplier',
      6: '+10% Attack Speed',
    },
  },
  // a Rare set: a Rare of its base, found by an archer from level 6, is one of its pieces now and then
  wanderer: {
    name: 'The Raven Wanderer',
    cls: 'archer',
    rarity: 1,
    minLevel: 6,
    chance: 0.15,
    color: '#c9a86a',
    ...bySlot(WANDERER),
    appearance: appearanceBySlot(WANDERER),
    bonus: { 2: { dex: 4 }, 3: { msPct: 6 }, 5: { asPct: 6, crit: 3 }, 6: { evadeCh: 5 } },
    text: {
      2: '+4 Dexterity',
      3: '+6% Movement Speed',
      5: '+6% Attack Speed and +3% Critical Chance',
      6: '+5% chance to evade a hit',
    },
  },
  // two Unique sets for archers: one built round Poison, the next round Lightning
  shadowbow: {
    name: 'Shadowbow Sentinel',
    cls: 'archer',
    minLevel: 11,
    chance: 0.1,
    color: '#7edab1',
    ...bySlot(SHADOWBOW),
    appearance: appearanceBySlot(SHADOWBOW),
    bonus: {
      2: { psnDmg: 12 },
      3: { psnPen: 8 },
      4: { psnSkills: 1 },
      5: { crit: 3 },
      6: { psnOnHit: 10 },
    },
    text: {
      2: '+12% Poison Damage',
      3: 'Poison Damage ignores 8% of enemy Poison Resistance',
      4: '+1 to Poison skills',
      5: '+3% Critical Chance',
      6: '10% chance to Poison on Hit',
    },
  },
  blackstorm: {
    name: 'The Blackstorm',
    cls: 'archer',
    minLevel: 12,
    chance: 0.15,
    color: '#a874ff',
    ...bySlot(BLACKSTORM),
    appearance: appearanceBySlot(BLACKSTORM),
    bonus: {
      2: { lightDmg: 15 },
      3: { lightPen: 10 },
      4: { lightSkills: 1, critMulti: 15 },
      5: { lightDmg: 15, crit: 4 },
      6: { shockOnHit: 10 },
    },
    text: {
      2: '+15% Lightning Damage',
      3: 'Lightning Damage ignores 10% of enemy Lightning Resistance',
      4: '+1 to Lightning skills and +15% Critical Multiplier',
      5: '+15% Lightning Damage and +4% Critical Chance',
      6: '10% chance to Shock on Hit',
    },
  },
  hunter: {
    name: "The Huntsman's Garb",
    cls: 'archer',
    color: '#6fd36f',
    pieces: {
      helmet: "Huntsman's Hood",
      body: "Huntsman's Jerkin",
      gloves: "Huntsman's Grips",
      boots: "Huntsman's Treads",
      weapon: "Huntsman's Longbow",
      amulet: "Huntsman's Fang",
    },
    base: { weapon: 'bow', helmet: 'a_helmet', body: 'a_body', gloves: 'a_gloves', boots: 'a_boots' },
    bonus: { 2: { msPct: 10 }, 4: { extraArrows: 1 }, 6: { statusDur: 30 } },
    text: {
      2: '+10% Movement Speed',
      4: 'Forked Volley fires 1 more arrow',
      6: 'Your Ignite, Poison, Chill and Freeze last 30% longer',
    },
  },
  // the second archer set, built round one element, Frost: for the frost path and the glacier. A crossbow, where the
  // Huntsman's is a bow, so both weapons have a set
  rime: {
    name: "The Rimewalker's Vigil",
    cls: 'archer',
    color: '#7fd4f0',
    pieces: {
      helmet: "Rimewalker's Cowl",
      body: "Rimewalker's Mantle",
      gloves: "Rimewalker's Grasp",
      boots: "Rimewalker's Treads",
      weapon: "Rimewalker's Arbalest",
      amulet: "Rimewalker's Shard",
    },
    base: { weapon: 'crossbow', helmet: 'a_helmet', body: 'a_body', gloves: 'a_gloves', boots: 'a_boots' },
    bonus: {
      2: { frostDmg: 15, frostRes: 15 },
      4: { chillEff: 25, frostSkills: 1 },
      6: { frostDmg: 25, frostPen: 15 },
    },
    text: {
      2: '+15% Frost Damage and +15% Frost Resistance',
      4: 'Your Chill slows 25% more, and +1 to Frost skills',
      6: '+25% Frost Damage, and Frost Damage ignores 15% of enemy Frost Resistance',
    },
  },
};

function bySlot(pieces) {
  const entries = Object.entries(pieces);
  return {
    pieces: Object.fromEntries(entries.map(([base, { name }]) => [BASES[base].slot, name])),
    base: Object.fromEntries(entries.map(([base]) => [BASES[base].slot, base])),
  };
}

function appearanceBySlot(pieces) {
  return Object.fromEntries(Object.entries(pieces).map(([base, { appearance }]) => [BASES[base].slot, appearance]));
}

// The set that a found item belongs to, as [id, set], or null. With two sets on its base, 30% is one, 30% the other and
// 40% neither. Legendary sets drop as Legendaries instead.
export function rollSet(found) {
  const fits = Object.entries(SETS).filter(([, set]) => fitsSet(set, found));
  if (!fits.length) return null;
  let left = rollRandom();
  for (const fit of fits) {
    const chance = fit[1].chance ?? SET_CHANCE;
    if (left < chance) return fit;
    left -= chance;
  }
  return null;
}

function fitsSet(set, { base, cls, rarity, level }) {
  if (rarity >= LEGENDARY || (set.rarity ?? UNIQUE) !== rarity) return false;
  if (set.cls !== cls || level < (set.minLevel ?? 1)) return false;
  return Object.keys(set.pieces).some(slot => (set.base?.[slot] || slot) === base);
}

// How many pieces of each set someone wears: { hunter: 4 }.
export function setCounts(equip) {
  const counts = {};
  for (const slot of SLOTS) {
    const set = equip?.[slot]?.set;
    if (set) counts[set] = (counts[set] || 0) + 1;
  }
  return counts;
}
