// Speed, critical hits and staying out of reach.
export const DEXTERITY = {
  key: 'dex',
  name: 'Dexterity',
  col: '#5fbf4a',
  attr: 'dex',
  ang: 30,
  small: [{ asPct: 0.8 }, { crit: 0.6 }, { life: 5 }],
  notables: [
    { name: 'Quickdraw', bowAs: 8, dex: 6 },
    { name: 'Deadeye', crit: 4, critMulti: 22 },
    { name: 'Light Step', msPct: 6, stamina: 22 },
    { name: 'Tumbler', rollCostPct: -30, stRegen: 3 },
    { name: 'Weak Spot', critMulti: 33 },
  ],
  playstyles: [
    { name: 'Evasion', desc: "10% chance to evade an enemy's hit completely.", evadeCh: 10 },
    {
      name: 'Twin Shot',
      desc: 'Each attack has an 18% chance to loose a second arrow at another enemy nearby (or the same one). In melee: to strike twice.',
      twinCh: 18,
    },
    {
      name: 'Second Wind',
      desc: 'A roll that takes you out of an enemy skill aimed at you gives back 35 Stamina.',
      secondWind: 35,
    },
  ],
  keystones: [
    {
      name: 'Blur',
      desc: 'Faster than anything on the field, at the cost of a thinner skin.',
      asPct: 16,
      msPct: 12,
      lifePct: -12,
    },
    {
      name: 'Deadly Momentum',
      desc: 'Never stop moving: you attack 25% faster if you moved in the last second, and 10% slower if you stood still.',
      momentum: 1,
    },
  ],
};
