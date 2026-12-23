// Rarer loot, gold and luck. It has no road of its own: its nodes lie out between the other regions.
export const FORTUNE = {
  key: 'fortune',
  name: 'Fortune',
  col: '#d8b44a',
  attr: 'int',
  small: [{ mf: 2, gf: 3 }],
  notables: [
    { name: 'Treasure Hunter', mf: 14, gf: 22 },
    { name: 'Thrifty Pockets', hpPots: 1, gf: 8 },
    { name: 'Golden Touch', gf: 38 },
  ],
  playstyles: [
    { name: 'Lucky Strike', desc: '6% chance that a hit deals double damage.', luckyHit: 6 },
    { name: 'Thrifty', desc: '25% chance that a potion you drink is not used up.', potionKeep: 25 },
  ],
  keystones: [
    {
      name: "Fate's Favour",
      desc: 'The world turns your way: rarer loot, more gold, and the odd lucky strike.',
      mf: 35,
      gf: 45,
      crit: 3,
    },
  ],
};
