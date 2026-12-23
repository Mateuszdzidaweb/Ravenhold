// Strike gems: something more on the skill's own hits. Any number a skill. Set aside for now (in-play.js), but Cascade
// (signature.js) uses the same leaps and crystals. Their part in a fight: shared/sim/combat/strikes.js.
import { gem, percent } from '../gem.js';
import { ARROW_AND_AREA } from '../skill-kinds.js';

// `reach` and `r` in metres, `delay` and `frz` (how long ice freezes) in seconds, `share` of the hit.
export const CHAIN = { reach: 5, share: 0.85 };
export const CHARGE = { r: 3.4, delay: 0.8, share: 0.8, frz: 1.5 };

// The status a charge leaves, by the skill's element. Frost freezes instead (CHARGE.frz).
export const CHARGE_IMB = { fire: { ign: 100 }, lightning: { shock: 2 }, poison: { psn: 2 } };

const CHARGE_IN_WORDS = {
  frost: { name: 'an ice crystal', status: `, freezing it ${CHARGE.frz} s` },
  fire: { name: 'a fire charge', status: ', igniting it' },
  lightning: { name: 'a lightning charge', status: ', Shocking it twice' },
  poison: { name: 'a spore pod', status: ', two stacks of poison' },
};

const CHARGE_BURST = `${percent(CHARGE.share)}% of the hit to everything within ${CHARGE.r} m`;

const strikeGem = parts => gem({ w: 6, fam: 'strike', kinds: ARROW_AND_AREA, ...parts });

export const STRIKE_GEMS = {
  chain: strikeGem({
    name: 'Chain',
    col: '#8ab4ff',
    glow: 0x4a70e0,
    grades: { leaps: [2, 3, 4] },
    mods: ({ leaps }) => ({ chain: leaps, chainShare: CHAIN.share }),
    desc: ({ leaps }) =>
      `The first hit of a cast leaps to up to ${leaps} more enemies within ${CHAIN.reach} m, ` +
      `each leap ${percent(CHAIN.share)}% of the one before.`,
  }),
  charge: strikeGem({
    name: 'Charge',
    col: '#bfe8ff',
    glow: 0x60b0e0,
    grades: { chance: [20, 30, 40] },
    mods: ({ chance }) => ({ charge: chance }),
    desc: ({ chance }) =>
      `${chance}% of hits plant a charge on the enemy that bursts a moment later in the skill's element: ` +
      `${CHARGE_BURST}, and its status (ice freezes ${CHARGE.frz} s, fire ignites, lightning Shocks, ` +
      'poison poisons). One a cast.',
    descFor: ({ chance }, skill) => {
      const { name, status } = CHARGE_IN_WORDS[skill.el] || { name: 'a charge', status: '' };
      return (
        `${chance}% of hits plant ${name} on the enemy that bursts a moment later: ` +
        `${CHARGE_BURST}${status}. One a cast.`
      );
    },
  }),
  blast: strikeGem({
    name: 'Blast',
    col: '#f06a30',
    glow: 0xc04010,
    grades: { share: [0.4, 0.5, 0.6], radius: [2, 2.5, 3] },
    mods: ({ share, radius }) => ({ blast: share, blastR: radius }),
    desc: ({ share, radius }) =>
      `Every hit bursts: ${percent(share)}% of the hit to everything within ${radius} m, in the skill's element.`,
  }),
};
