// The classes, and what each of their attributes is worth.

// Life and mana: at level 1, and more for each level. attr: each attribute at level 1, and more for each level.
// apsMul: the warrior's weapons swing slower than their base.
export const CLASSES = {
  warrior: {
    name: 'Warrior',
    apsMul: 0.8,
    life: 105,
    lifeLvl: 12.5,
    mana: 60,
    manaLvl: 5,
    armor: 6,
    attr: { str: [15, 1.5], dex: [8, 0.5], int: [5, 0.3] },
    desc: 'Two-handed swords and hammers, or a sword and shield. Close-quarters brawler.',
  },
  archer: {
    name: 'Archer',
    life: 82,
    lifeLvl: 9.5,
    mana: 80,
    manaLvl: 7,
    armor: 3,
    attr: { str: [8, 0.5], dex: [10, 0.6], int: [10, 1] },
    desc: 'Bows and crossbows. Strikes from range, kites and evades.',
  },
};

// What one point gives.
export const ATTR = {
  str: {
    name: 'Strength',
    life: 1,
    armorPct: 0.4,
    meleeDmg: 0.2,
    desc: '+1 maximum Life; +0.4% Armour; +0.2% damage with melee weapons',
  },
  dex: {
    name: 'Dexterity',
    rangedDmg: 0.5,
    asPct: 0.04,
    crit: 0.02,
    desc: '+0.5% damage with bows and crossbows; +0.04% Attack Speed and +0.02% Critical Chance',
  },
  int: {
    name: 'Intelligence',
    elDmg: 0.25,
    mana: 1,
    manaRegen: 0.02,
    desc: '+0.25% Fire, Lightning, Poison and Frost damage; +1 maximum Mana and +0.02 Mana per second',
  },
};
