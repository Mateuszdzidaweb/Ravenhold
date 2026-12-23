// Gems that do a different thing on different skills. Set aside for now, with the tuning gems (in-play.js).
import { gem, percent } from '../gem.js';
import { clampGrade } from '../grades.js';

export const TEMPO = { window: 2, max: 5 }; // seconds between casts in a row, and how many count

const POTENCY_CHANCE = [15, 22, 30]; // in percent: lightning arcs on, frost freezes a chilled enemy
const POTENCY_HEAT = [0.5, 0.75, 1];

// What a Potency gem adds to each hit, by the skill's element (the statuses of shared/sim/combat/on-hit.js).
export const POTENCY = {
  lightning: grade => ({ shock: 1, chain: POTENCY_CHANCE[clampGrade(grade) - 1] }),
  frost: grade => ({ frzChilled: POTENCY_CHANCE[clampGrade(grade) - 1] }),
  fire: grade => ({ hotter: POTENCY_HEAT[clampGrade(grade) - 1] }),
  poison: () => ({ psn: 1 }),
};

const POTENCY_IN_WORDS = {
  lightning: ({ chance }) =>
    `Every hit Shocks (one stack more), and arcs on to another enemy ${chance}% of the time.`,
  frost: ({ chance }) => `A hit freezes a chilled enemy ${chance}% of the time.`,
  fire: ({ heat }) => `Its burns are ${percent(heat)}% hotter.`,
  poison: () => 'Every hit leaves one more stack of poison.',
};

export const ADAPTIVE_GEMS = {
  potency: gem({
    name: 'Potency',
    col: '#ff9a6a',
    glow: 0xd05020,
    w: 7,
    needEl: true,
    grades: { grade: [1, 2, 3], chance: POTENCY_CHANCE, heat: POTENCY_HEAT },
    mods: ({ grade }) => ({ potency: grade }),
    desc: ({ chance, heat }) =>
      `The skill's own status, stronger: lightning skills Shock harder and arc on ${chance}% of the time; ` +
      `frost skills freeze a chilled enemy ${chance}% of the time; fire skills burn ${percent(heat)}% hotter; ` +
      'poison skills leave one more stack.',
    descFor: (numbers, skill) =>
      POTENCY_IN_WORDS[skill.el]?.(numbers) || 'No effect on a skill without an element.',
  }),
  tempo: gem({
    name: 'Tempo',
    col: '#e8c870',
    glow: 0xa08020,
    w: 7,
    grades: { seconds: [0.5, 0.75, 1], ramp: [0.04, 0.06, 0.08] },
    mods: ({ seconds, ramp }) => ({ tempoCd: seconds, tempoRamp: ramp }),
    desc: ({ seconds, ramp }) =>
      `On a skill with a cooldown: every other skill you cast shortens it by ${seconds} s. ` +
      `On one without: each cast in a row (within ${TEMPO.window} s) deals ${percent(ramp)}% more, ` +
      `up to ${TEMPO.max} times.`,
    descFor: ({ seconds, ramp }, skill) =>
      skill.cd
        ? `Every other skill you cast shortens its cooldown by ${seconds} s.`
        : `Each cast in a row (within ${TEMPO.window} s) deals ${percent(ramp)}% more, up to ${TEMPO.max} times ` +
          `(+${percent(ramp * (TEMPO.max - 1))}%).`,
  }),
};
