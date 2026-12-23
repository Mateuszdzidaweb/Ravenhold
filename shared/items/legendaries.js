// The Legendaries: each is one hand-made item, the same every time it drops.
import { SET_LEGENDARIES } from './legendary-sets.js';

// The Ouroboros: every `mana` spent on skills wakes the serpent for `dur` seconds, in which skills cost nothing and
// Life and Mana per Hit count `perHit` times (the 'ouro' buff).
export const OURO = { mana: 150, dur: 4, perHit: 2 };

// A Legendary:
//   base, bases    what it is; `bases`: for both classes, [the warrior's plate, the archer's leather]
//   desc           its power, which the Sim looks up by the item's id here (`p.S.leg[id]`)
//   fixed          the bonuses it always has: their range at item level 1. Two random ones come on top.
//   boss           drops from that boss only
//   minLevel, set  the lowest item level it drops at; the set it is a piece of
export const LEGENDARIES = {
  emberheart: {
    name: 'Emberheart',
    base: 'bow',
    desc: 'Every 4th arrow explodes in fire: 60% of its damage to enemies within 2.5 m, setting them alight.',
    fixed: { fireDmg: [20, 30], ignDur: [20, 30] },
  },
  sorrowmaker: {
    name: 'Sorrowmaker',
    base: 'crossbow',
    desc: 'Critical hits call lightning down on the target: 60% of the hit to every enemy within 2.5 m.',
    fixed: { lightDmg: [20, 30], crit: [3, 5] },
  },
  widow: {
    name: "Widow's Kiss",
    base: 'gloves',
    bases: ['gloves', 'a_gloves'],
    desc: 'Enemies you poison take 15% more damage from every source while the poison lasts.',
    fixed: { psnDmg: [15, 25], psnCap: [1, 1] },
  },
  blacktide: {
    name: 'The Black Tide',
    base: 'amulet',
    desc: 'Killing a chilled enemy shatters it: everything within 3.5 m is frozen for 1.2 s and takes frost damage.',
    fixed: { frostDmg: [15, 25], chillEff: [15, 25] },
  },
  pilgrim: {
    name: 'The Grey Pilgrim',
    base: 'boots',
    bases: ['boots', 'a_boots'],
    desc: 'After you roll, your next hit within 2.5 s deals 50% more damage.',
    fixed: { msPct: [10, 16], stRegen: [3, 5] },
  },
  nightfall: {
    name: 'Nightfall',
    base: 'body',
    bases: ['body', 'a_body'],
    desc: 'When a hit drops you below 30% life, you take 50% less damage for 3 s. Once every 20 s.',
    fixed: { life: [20, 30], armor: [10, 16] },
  },
  wolfsbane: {
    name: 'Wolfsbane',
    base: 'helmet',
    bases: ['helmet', 'a_helmet'],
    desc: 'You deal 40% more damage to wolves and bears.',
    fixed: { crit: [2, 4], life: [12, 20] },
  },
  oathbreaker: {
    name: 'Oathbreaker',
    base: 'sword2',
    desc: 'Every 3rd attack also cleaves every enemy around you for 50% of its damage.',
    fixed: { dmgPct: [20, 30], lifeOnHit: [3, 5] },
  },
  hangman: {
    name: "Hangman's Mercy",
    base: 'hammer',
    desc: 'Your hits execute ordinary (not elite) enemies left below 15% life.',
    fixed: { dmgPct: [15, 25], critMulti: [20, 35] },
  },
  // Frostfang Glacier's bosses: each drops its own, and only it (`boss`: never rolled at random elsewhere)
  prism: {
    name: "The Matron's Prism",
    base: 'amulet',
    boss: 'crystal_matron',
    desc: 'Critical hits restore 2% of your life.',
    fixed: { crit: [3, 5], life: [12, 20] },
  },
  wardenstride: {
    name: 'Wardenstride',
    base: 'a_boots',
    bases: ['boots', 'a_boots'],
    boss: 'bridge_warden',
    desc: 'Nothing can knock you back, and Chill slows you half as much.',
    fixed: { armor: [10, 16], msPct: [6, 10] },
  },
  heraldveil: {
    name: "The Herald's Veil",
    base: 'a_helmet',
    bases: ['helmet', 'a_helmet'],
    boss: 'pale_herald',
    desc: 'Whatever strikes you is chilled for 2 s.',
    fixed: { life: [12, 20], armor: [8, 14] },
  },
  glacierbreaker: {
    name: 'Glacierbreaker',
    base: 'bow',
    boss: 'frost_colossus',
    desc: 'Your hits on chilled enemies have a 20% chance to freeze them for 1 s.',
    fixed: { frostDmg: [20, 30], crit: [3, 5] },
  },
  // the belt's: for both classes, the potion slot made interesting
  remedy: {
    name: 'The Bitter Remedy',
    base: 'belt',
    desc: 'Your potions work 40% faster, and drinking one shakes off Chill and keeps it off you for 4 s.',
    fixed: { hpPots: [1, 2], life: [12, 20] },
  },
  ouroboros: {
    name: 'The Ouroboros',
    base: 'ring',
    desc: `Every ${OURO.mana} mana you spend on skills wakes the serpent: for ${OURO.dur} s your skills cost no mana, and your Life and Mana per Hit are doubled.`,
    fixed: { lifeOnHit: [2, 4], manaOnHit: [2, 3] },
  },
  saintsruin: {
    name: "Saint's Ruin",
    base: 'shield',
    desc: 'Blocking a hit sends out a holy shock: your weapon damage to every enemy within 3 m. At most once a second.',
    fixed: { block: [5, 9], armor: [10, 16] },
  },
  ...SET_LEGENDARIES,
};

export const LEGEND = Object.values(LEGENDARIES).map(legendary => legendary.name);
