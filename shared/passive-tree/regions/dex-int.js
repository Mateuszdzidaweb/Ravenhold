// Arrows that pierce, fork and poison, and critical hits.
export const DEX_INT = {
  key: 'dexint',
  name: 'Dex / Int',
  col: '#2fb5a8',
  attr: 'dex',
  ang: -30,
  small: [{ lightDmg: 1.9, psnDmg: 1.9 }, { asPct: 0.6 }, { life: 4, mana: 2.5 }],
  notables: [
    { name: 'Splinter Arrows', pierceCh: 15 },
    { name: 'Forked Path', chains: 1, lightDmg: 6 },
    { name: 'Venom Tips', psnOnHit: 15 },
    { name: 'Static Touch', shockOnHit: 12 },
    { name: 'Killer Instinct', critMulti: 22, crit: 2.2 },
  ],
  playstyles: [
    {
      name: 'Piercing Shots',
      desc: 'Your arrows have a 30% chance to pass through their target and hit the next enemy behind it, for 70% damage. In melee: to hit a second enemy beside it.',
      pierceCh: 30,
    },
    {
      name: 'Ricochet',
      desc: 'When your arrow kills an enemy, it has a 35% chance to fly on to the nearest enemy within 7 m.',
      ricoCh: 35,
    },
  ],
  keystones: [
    {
      name: "Assassin's Mark",
      desc: 'Everything rides on the critical hit: far more of them, and far harder, but ordinary hits are weaker.',
      crit: 12,
      critMulti: 60,
      dmgPct: -10,
    },
  ],
};
