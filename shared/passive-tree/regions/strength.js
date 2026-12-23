// Life, armour and standing firm.
export const STRENGTH = {
  key: 'str',
  name: 'Strength',
  col: '#d8473a',
  attr: 'str',
  ang: 150,
  small: [{ life: 6 }, { armor: 5 }],
  notables: [
    { name: 'Iron Hide', life: 38, armor: 18 },
    { name: 'Shield Wall Drill', block: 6, shieldArmorPct: 15 },
    { name: 'Concussive Blows', stunOnHit: 15 },
    { name: 'Unyielding', lifePct: 8, regen: 1.5 },
    { name: 'Thick Skin', lifePct: 6, armorPct: 9 },
  ],
  playstyles: [
    {
      name: 'Last Stand',
      desc: 'When your Life falls below 30%, you recover a quarter of it at once. Once every 45 seconds.',
      lastStand: 1,
    },
    { name: 'Steadfast', desc: 'Stuns and freezes from creatures last 50% shorter.', ccReduce: 50 },
  ],
  keystones: [
    {
      name: 'Unbreakable',
      desc: 'A wall of a body: far more life and armour, but you move a little slower.',
      lifePct: 18,
      armorPct: 30,
      msPct: -8,
    },
    {
      name: 'Immovable',
      desc: "Nothing moves you: you can't be stunned, frozen or knocked back, but you can't roll.",
      ccImmune: 1,
      noRoll: 1,
    },
  ],
};
