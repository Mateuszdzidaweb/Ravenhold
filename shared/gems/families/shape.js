// Shape gems: how a skill's one arrow is loosed. One a skill. Set aside for now (in-play.js).
// Their part in a fight: shared/sim/combat/arrow-flight.js.
import { gem, percent } from '../gem.js';
import { ONE_ARROW } from '../skill-kinds.js';

export const RAIN = { r: 2.5, delay: 0.5, gap: 0.3, waves: 3 }; // metres and seconds
export const SALVO = { n: 3, gap: 0.15, mana: 1.25 };

const shapeGem = parts => gem({ w: 6, fam: 'shape', kinds: ONE_ARROW, ...parts });

export const SHAPE_GEMS = {
  rain: shapeGem({
    name: 'Rain',
    col: '#6a9ad8',
    glow: 0x3060a8,
    grades: { share: [0.35, 0.4, 0.45] },
    mods: ({ share }) => ({ shape: 'rain', waves: RAIN.waves, share }),
    desc: ({ share }) =>
      `The arrow goes up and comes down as a rain of arrows over ${RAIN.r} m round the target: ` +
      `${RAIN.waves} waves of ${percent(share)}% of the hit.`,
  }),
  salvo: shapeGem({
    name: 'Salvo',
    col: '#c8a868',
    glow: 0x886830,
    grades: { share: [0.45, 0.5, 0.55] },
    mods: ({ share }) => ({ shape: 'salvo', salvo: SALVO.n, share, mana: SALVO.mana }),
    desc: ({ share }) =>
      `Loosed as ${SALVO.n} quick arrows, each ${percent(share)}% of the hit. ` +
      `Costs ${percent(SALVO.mana - 1)}% more mana.`,
  }),
};
