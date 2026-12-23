// Arrow gems: for the skills that shoot arrows at enemies. Any number a skill.
// Their part in a fight, in shared/sim/combat/: arrows.js, arrow-flight.js, strikes.js (Fuse), planting.js (Ballista).
import { gem, percent } from '../gem.js';
import { ARROW_CAN_RETURN, NOT_PIERCING_YET, SHOOTS_ARROWS } from '../skill-kinds.js';

export const PIERCE_W = 0.9; // metres: how wide a piercing arrow's path is

// The fuses on an enemy, at most `max`, go off `delay` seconds after the last one, over `r` metres.
export const FUSE = { delay: 1, max: 5, r: 2 };

// It stands for `dur` seconds and shoots every `gap` at the nearest enemy within `range` metres; a skill with a
// cooldown is shot `cdShots` times over its cooldown. The skill costs `mana` times as much.
export const BALLISTA = { cdShots: 3, dur: 6, gap: 0.6, range: 12, mana: 1.5 };

const arrowGem = parts => gem({ fam: 'arrow', kinds: SHOOTS_ARROWS, ...parts });

export const ARROW_GEMS = {
  multiply: arrowGem({
    name: 'Multiply',
    col: '#b48cff',
    glow: 0x7a4cff,
    w: 7,
    grades: { share: [0.6, 0.8, 1] },
    mods: ({ share }) => ({ proj: 1, twin: share }),
    desc: ({ share }) =>
      'One more arrow: a skill that shoots one shoots two, one that shoots two shoots three. ' +
      `The extra arrow deals ${percent(share)}% of the hit.`,
    descFor: ({ share }, { name, arrows, kind }) => {
      const hit = `${percent(share)}% of the hit.`;
      if (arrows) return `${name} looses ${arrows + 1} arrows instead of ${arrows}, the extra one for ${hit}`;
      return `A second arrow follows the first${kind === 'pierce' ? ' along the same line' : ''}, for ${hit}`;
    },
  }),
  pierce: arrowGem({
    name: 'Pierce',
    col: '#e0d8c0',
    glow: 0xa09070,
    w: 7,
    kinds: NOT_PIERCING_YET,
    grades: { metres: [4, 6, 8], share: [0.5, 0.6, 0.7] },
    mods: ({ metres, share }) => ({ shape: 'pierce', len: metres, pierceRest: share }),
    desc: ({ metres, share }) =>
      `Its arrows fly on through their target and ${metres} m past it, ` +
      `hitting everything else in their path for ${percent(share)}% of the hit.`,
    descFor: ({ metres, share }, { arrows }) =>
      `${arrows ? 'Each arrow flies' : 'The arrow flies'} on through its target and ${metres} m past it, ` +
      `hitting everything else in its path for ${percent(share)}% of the hit.`,
  }),
  return: arrowGem({
    name: 'Return',
    col: '#d8e8c0',
    glow: 0x90a860,
    w: 6,
    kinds: ARROW_CAN_RETURN,
    grades: { share: [0.5, 0.65, 0.8] },
    mods: ({ share }) => ({ ret: share }),
    desc: ({ share }) =>
      'Its arrow flies back to you after its flight, striking its target again and everything in its way ' +
      `for ${percent(share)}% of the hit. A piercing arrow turns at the end of its line.`,
    descFor: ({ share }, { kind }) => {
      const hit = `${percent(share)}% of the hit`;
      if (kind === 'pierce') {
        return (
          'The arrow turns at the end of its line and flies back to you, ' +
          `striking everything on it again for ${hit}.`
        );
      }
      return (
        'The arrow flies back to you from its target, striking it again and everything in its way ' +
        `for ${hit}${kind === 'cone' ? ' (the shards stay where they burst)' : ''}.`
      );
    },
  }),
  fuse: arrowGem({
    name: 'Fuse',
    col: '#ffd070',
    glow: 0xd09020,
    w: 6,
    grades: { share: [0.3, 0.35, 0.4] },
    mods: ({ share }) => ({ fuse: share }),
    desc: ({ share }) =>
      `Each hit plants a fuse on the enemy worth ${percent(share)}% of the hit, up to ${FUSE.max}. ` +
      `They all go off together ${FUSE.delay} s after the last one, in the skill's element, ` +
      `on everything within ${FUSE.r} m; at once if it dies.`,
  }),
  ballista: arrowGem({
    name: 'Ballista',
    col: '#c8a878',
    glow: 0x806040,
    w: 5,
    grades: { share: [0.65, 0.75, 0.85] },
    mods: ({ share }) => ({ ballista: share, mana: BALLISTA.mana }),
    desc: ({ share }) =>
      'Casting it plants a ballista at your feet instead, which fires the skill at the nearest enemy ' +
      `within ${BALLISTA.range} m every ${BALLISTA.gap} s for ${BALLISTA.dur} s ` +
      `(a skill with a cooldown: ${BALLISTA.cdShots} times over its cooldown), ` +
      `each shot ${percent(share)}% of the hit, while you do as you please. ` +
      `One ballista at a time. Costs ${percent(BALLISTA.mana - 1)}% more mana.`,
  }),
};
