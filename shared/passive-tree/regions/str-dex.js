// Melee damage, and what a kill sets off.
export const STR_DEX = {
  key: 'strdex',
  name: 'Str / Dex',
  col: '#e08a35',
  attr: 'str',
  ang: 90,
  small: [{ dmgPct: 1.5 }, { asPct: 0.8 }, { life: 5 }],
  notables: [
    { name: 'Battle Rhythm', meleeAs: 9 },
    { name: 'Cleaving Edge', meleeCritMulti: 22, dmgPct: 3 },
    { name: 'Pounce', leapDmg: 30 },
    { name: 'Brutality', dmgPct: 10, flatDmg: 1.5 },
    { name: 'Warpath', dmgPct: 8, asPct: 4 },
  ],
  playstyles: [
    { name: 'Bloodthirst', desc: 'Every enemy you kill gives back 3% of your maximum Life.', killHeal: 3 },
    {
      name: 'Shrapnel',
      desc: '20% chance that an enemy you kill bursts apart, dealing a quarter of its maximum Life to the enemies around it (3 m).',
      burstCh: 20,
    },
  ],
  keystones: [
    {
      name: "Berserker's Oath",
      desc: 'Fight with abandon: far more damage and faster attacks, but your armour counts for much less.',
      dmgPct: 15,
      asPct: 7,
      armorPct: -40,
    },
  ],
};
