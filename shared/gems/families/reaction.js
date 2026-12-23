// Reaction gems: one for each element, on every skill of that element that hits enemies. They play on the statuses the
// skills leave, so that one skill sets a status up and another cashes it in.
// Their part in a fight: on-hit.js and on-death.js in shared/sim/combat/.
import { gem, percent } from '../gem.js';
import { HITS_ENEMIES } from '../skill-kinds.js';

// Metres and seconds. WILDFIRE.dur, OVERLOAD.at and ROT.cap are the statuses' own (TALENT in skills.js), and
// check:gems keeps them equal.
export const SHATTER = { r: 3 };
export const WILDFIRE = { dur: 4 };
export const OVERLOAD = { r: 3, at: 5, imb: { shock: 1 } }; // imb: the status each hit leaves
export const ROT = { cap: 6 };

const reactionGem = parts => gem({ w: 4, fam: 'react', kinds: HITS_ENEMIES, ...parts });

export const REACTION_GEMS = {
  shatter: reactionGem({
    name: 'Shatter',
    col: '#d0f0ff',
    glow: 0x70b8e0,
    el: 'frost',
    grades: { damage: [0.45, 0.55, 0.65] },
    mods: ({ damage }) => ({ shatter: damage }),
    desc: ({ damage }) =>
      `Its hits on a chilled or frozen enemy deal ${percent(damage)}% more. ` +
      `A frozen enemy it kills bursts into shards that chill everything within ${SHATTER.r} m.`,
  }),
  wildfire: reactionGem({
    name: 'Wildfire',
    col: '#ffa030',
    glow: 0xe06010,
    el: 'fire',
    grades: { metres: [3, 3.5, 4], power: [1.2, 1.25, 1.3] },
    mods: ({ metres, power }) => ({ wildfire: metres, dmg: power }),
    desc: ({ metres, power }) =>
      `It hits ${percent(power - 1)}% harder, and an enemy that dies while burning from it passes its burn, ` +
      `as hot and for a full ${WILDFIRE.dur} s, to every enemy within ${metres} m.`,
  }),
  overload: reactionGem({
    name: 'Overload',
    col: '#eae4ff',
    glow: 0x9080ff,
    el: 'lightning',
    grades: { share: [1.2, 1.5, 1.8] },
    mods: ({ share }) => ({ overload: share }),
    desc: ({ share }) =>
      `Its hits Shock (one stack). At ${OVERLOAD.at} stacks the enemy discharges: ` +
      `${percent(share)}% of the hit to everything within ${OVERLOAD.r} m, and the stacks are spent.`,
  }),
  rot: reactionGem({
    name: 'Rot',
    col: '#c8d060',
    glow: 0x7a8a18,
    el: 'poison',
    not: new Set(['gas']),
    notText: 'nor Gas Arrow, which only poisons',
    grades: { damage: [0.08, 0.1, 0.12] },
    mods: ({ damage }) => ({ rot: damage }),
    desc: ({ damage }) =>
      `Its hits deal ${percent(damage)}% more for every stack of poison on the enemy ` +
      `(+${percent(damage * ROT.cap)}% at the cap of ${ROT.cap}).`,
  }),
};
