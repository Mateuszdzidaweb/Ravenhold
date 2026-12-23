// What mastering a path gives.
export const MASTERY_PICKS = 2; // of the same path

// imbue: what every hit may do, as in a skill (all.js); chances in percent. stats: always on (stats/bonuses.js).
// chilledDmg: % more damage to chilled enemies.
export const MASTERY = {
  fire: { name: 'Ember Arrows', imbue: { ign: 20 }, desc: 'Every hit has a 20% chance to set the enemy alight.' },
  lightning: {
    name: 'Static Arrows',
    imbue: { chain: 20 },
    desc: 'Every hit has a 20% chance to arc on to a nearby enemy.',
  },
  poison: {
    name: 'Venom Arrows',
    imbue: { psn: 1, psnChance: 30 },
    desc: 'Every hit has a 30% chance to add a stack of poison.',
  },
  bulwark: {
    name: 'Iron Constitution',
    stats: { lifePct: 10, armorPct: 15, dmgPct: 20 },
    desc: 'Always: 10% more life, 15% more armour and 20% more damage.',
  },
  fury: {
    name: 'Battle Fury',
    stats: { dmgPct: 10, asPct: 8, leechPct: 3 },
    desc: 'Always: 10% more damage, 8% faster attacks, and your hits heal you for 3% of their damage.',
  },
  quake: {
    name: 'Stoneblood',
    stats: { armorPct: 15, quakeArea: 15 },
    desc: 'Always: 15% more armour, and your Earthbreaker slams reach 15% further.',
  },
  frost: {
    name: 'Frost Arrows',
    imbue: { chill: 25, frz: 10 },
    chilledDmg: 15,
    desc: 'Every hit has a 25% chance to chill; chilled enemies may freeze. Your hits on chilled enemies deal 15% more damage.',
  },
};
