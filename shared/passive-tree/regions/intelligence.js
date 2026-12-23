// Elements, mana and quicker skills.
export const INTELLIGENCE = {
  key: 'int',
  name: 'Intelligence',
  col: '#4f86e8',
  attr: 'int',
  ang: -90,
  small: [
    { mana: 5, manaRegen: 0.1 },
    { fireDmg: 1.2, lightDmg: 1.2, psnDmg: 1.2, frostDmg: 1.2 },
  ],
  notables: [
    { name: 'Kindling', fireDmg: 15, ignDur: 30 },
    { name: 'Static Field', lightDmg: 15, chains: 1 },
    { name: 'Creeping Rot', psnDmg: 15, psnCap: 1 },
    { name: 'Hoarfrost', frostDmg: 15, chillEff: 22 },
    { name: 'Clear Mind', cdr: 9 },
    { name: 'Wellspring', mana: 30, manaRegen: 1.5 },
  ],
  playstyles: [{ name: 'Quickened Mind', desc: 'Your skills recharge 15% faster.', cdr: 15 }],
  keystones: [
    {
      name: 'Archmage',
      desc: 'Mind over matter: much stronger elements and a deep well of mana, but a thinner skin.',
      int: 20,
      fireDmg: 25,
      lightDmg: 25,
      psnDmg: 25,
      frostDmg: 25,
      mana: 50,
      lifePct: -8,
    },
    {
      name: 'Elemental Conduit',
      desc: 'Your burns, poisons and chills are 80% stronger and shocks last 80% longer, but your hits can never be critical (crit chance stops counting).',
      statusEff: 80,
      noCrit: 1,
    },
  ],
};
