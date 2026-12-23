// The pieces of the two Legendary sets: the Runebound (archer) and the Crimson Thorn (warrior). Each has a power and
// bonuses of its own; what wearing several gives is in sets.js.
import { CRIMSON_THORN, RUNEBOUND } from '../looks.js';

export const RUNEBOUND_LEVEL = 15;
export const THORN_LEVEL = 15;

// The numbers of the pieces' powers, by what each does (the Sim reads them): seconds, metres, % or points.
export const RUNES = {
  mana: 3,
  manaCooldown: 2,
  guardLife: 75,
  guardPercent: 5,
  basicHits: 4,
  basicPercent: 12,
  rollRefund: 3,
  lowLife: 50,
  stamina: 8,
  staminaCooldown: 10,
  distance: 8,
  skillPercent: 4,
};

export const THORN = {
  heal: 2,
  healCooldown: 2,
  guardLife: 50,
  guardPercent: 8,
  woundedLife: 35,
  woundedPercent: 15,
  blockStamina: 3,
};

const runePowers = {
  a_helmet: `Direct critical hits restore ${RUNES.mana} Mana. Once every ${RUNES.manaCooldown} s.`,
  a_body: `Above ${RUNES.guardLife}% Life, take ${RUNES.guardPercent}% less damage from direct hits.`,
  a_gloves: `Every ${RUNES.basicHits}th basic hit deals ${RUNES.basicPercent}% more damage.`,
  a_boots: `Each successful roll refunds ${RUNES.rollRefund} Stamina.`,
  a_legs: `When a hit leaves you below ${RUNES.lowLife}% Life, recover ${RUNES.stamina} Stamina. Once every ${RUNES.staminaCooldown} s.`,
  bow: `Direct skill hits deal ${RUNES.skillPercent}% more damage to targets at least ${RUNES.distance} m away.`,
};

const runeboundAffixes = {
  a_helmet: { crit: [2, 4], mana: [8, 14] },
  a_body: { armor: [8, 14], life: [12, 20] },
  a_gloves: { asPct: [4, 7], dex: [2, 4] },
  a_boots: { msPct: [4, 7], stamina: [6, 10] },
  a_legs: { armor: [6, 10], evadeCh: [3, 5] },
  bow: { dmgPct: [8, 14], critMulti: [8, 15] },
};

const thornPowers = {
  helmet: `Direct critical hits restore ${THORN.heal}% of your Life. Once every ${THORN.healCooldown} s.`,
  body: `Below ${THORN.guardLife}% Life, take ${THORN.guardPercent}% less damage from direct hits.`,
  gloves: runePowers.a_gloves,
  boots: runePowers.a_boots,
  legs: runePowers.a_legs,
  sword1: `Direct hits deal ${THORN.woundedPercent}% more damage to enemies below ${THORN.woundedLife}% Life.`,
  shield: `Blocking a hit restores ${THORN.blockStamina} Stamina.`,
};

const thornAffixes = {
  helmet: { life: [12, 20], crit: [2, 4] },
  body: { armor: [10, 16], life: [14, 22] },
  gloves: { asPct: [4, 7], str: [2, 4] },
  boots: { msPct: [4, 7], stamina: [6, 10] },
  legs: { armor: [8, 14], regen: [0.5, 1.5] },
  sword1: { dmgPct: [12, 18], crit: [3, 5] },
  shield: { block: [4, 7], armor: [8, 14] },
};

// The pieces as Legendaries, by their look.
export const SET_LEGENDARIES = {
  ...describePieces(RUNEBOUND, { set: 'runebound', minLevel: RUNEBOUND_LEVEL }, runePowers, runeboundAffixes),
  ...describePieces(CRIMSON_THORN, { set: 'thorn', minLevel: THORN_LEVEL }, thornPowers, thornAffixes),
};

function describePieces(pieces, { set, minLevel }, powers, affixes) {
  const described = {};
  for (const [base, { name, appearance }] of Object.entries(pieces)) {
    described[appearance] = { base, name, appearance, set, minLevel, desc: powers[base], fixed: affixes[base] };
  }
  return described;
}
