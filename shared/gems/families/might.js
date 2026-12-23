// Might gems: for all the warrior's attacks, any number a skill, so that his second socket has a use too.
import { gem, percent } from '../gem.js';
import { WARRIOR_HITS } from '../skill-kinds.js';

const mightGem = parts => gem({ w: 5, fam: 'might', cls: 'warrior', kinds: WARRIOR_HITS, ...parts });

export const MIGHT_GEMS = {
  savagery: mightGem({
    name: 'Savagery',
    col: '#e0603a',
    glow: 0xb03010,
    grades: { damage: [0.3, 0.4, 0.5] },
    mods: ({ damage }) => ({ dmg: 1 + damage, mana: 1.15 }),
    desc: ({ damage }) => `+${percent(damage)}% damage. Costs 15% more mana.`,
  }),
  bloodthirst: mightGem({
    name: 'Bloodthirst',
    col: '#d8304a',
    glow: 0x901020,
    grades: { heal: [1.5, 2, 2.5] },
    mods: ({ heal }) => ({ leech: heal }),
    desc: ({ heal }) =>
      `Each hit heals ${heal}% of your maximum life (a third of that from bosses and guardians).`,
  }),
  momentum: mightGem({
    name: 'Momentum',
    col: '#f0a040',
    glow: 0xc07010,
    grades: { cooldown: [0.25, 0.3, 0.35], cast: [0.1, 0.13, 0.16] },
    mods: ({ cooldown, cast }) => ({ cd: 1 - cooldown, cast: 1 - cast }),
    desc: ({ cooldown, cast }) =>
      `Cooldown ${percent(cooldown)}% shorter. A skill with no cooldown strikes ${percent(cast)}% faster.`,
  }),
  reverb: mightGem({
    name: 'Reverberation',
    col: '#b8a0e0',
    glow: 0x7050b0,
    not: new Set(['leap', 'charge']),
    notText: 'nor the leap and the charge',
    grades: { chance: [0.3, 0.4, 0.5] },
    mods: ({ chance }) => ({ echo: chance }),
    desc: ({ chance }) =>
      `${percent(chance)}% chance the skill strikes again by itself a moment later, for free.`,
  }),
  cull: mightGem({
    name: 'Cull',
    col: '#a82830',
    glow: 0x701018,
    grades: { life: [0.2, 0.25, 0.3] },
    mods: ({ life }) => ({ cull: life }),
    desc: ({ life }) =>
      `A hit that leaves an enemy under ${percent(life)}% of its life kills it outright (not bosses).`,
  }),
};
