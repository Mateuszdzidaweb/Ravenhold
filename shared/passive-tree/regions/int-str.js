// Resistances, quakes and skills for less mana.
export const INT_STR = {
  key: 'intstr',
  name: 'Int / Str',
  col: '#a35ad0',
  attr: 'str',
  ang: 210,
  small: [
    { life: 4, mana: 4 },
    { fireRes: 1.9, frostRes: 1.9 },
  ],
  notables: [
    { name: 'Warding', fireRes: 12, frostRes: 12 },
    { name: 'Vigour', life: 22, mana: 22 },
    { name: 'Seismic Force', quakeArea: 12, dmgPct: 6 },
    { name: 'Bedrock', armor: 22, quakeArea: 8 },
    { name: 'Iron Will', lifePct: 4, manaRegen: 1.2 },
  ],
  playstyles: [
    { name: 'Thorns', desc: 'Enemies that hit you take 15% of the damage back.', thorns: 15 },
    { name: 'Spellweaver', desc: 'Your skills cost 20% less mana.', manaCostPct: -20 },
  ],
  keystones: [
    {
      name: 'Blood Magic',
      desc: 'Your skills cost Life instead of Mana, and 40% less, and you regain 1% of your Life every second. You have no Mana: mana potions heal Life instead, and Mana Regeneration does nothing.',
      bloodMagic: 1,
      manaCostPct: -40,
      regenPct: 1,
    },
  ],
};
