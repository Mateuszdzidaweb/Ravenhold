// Tuning gems: stronger, faster, cheaper or wider, on any skill. Set aside for now (in-play.js).
import { gem, percent } from '../gem.js';

export const FRENZY = { dur: 4, max: 5 }; // seconds, and casts it stacks up to
export const ECHO_DELAY = 0.35; // seconds
export const LOW_LIFE = 0.35; // an Executioner's enemy, as a share of its life

const NTH = { 2: '2nd', 3: '3rd', 4: '4th' };

export const TUNING_GEMS = {
  brutality: gem({
    name: 'Brutality',
    col: '#ff5a4a',
    glow: 0xd82a1a,
    w: 12,
    grades: { damage: [0.3, 0.45, 0.6] },
    mods: ({ damage }) => ({ dmg: 1 + damage, mana: 1.15 }),
    desc: ({ damage }) => `+${percent(damage)}% damage. Costs 15% more mana.`,
  }),
  haste: gem({
    name: 'Haste',
    col: '#ffd04a',
    glow: 0xd8a010,
    w: 11,
    grades: { cooldown: [0.3, 0.4, 0.5], cast: [0.12, 0.16, 0.2] },
    mods: ({ cooldown, cast }) => ({ cd: 1 - cooldown, cast: 1 - cast }),
    desc: ({ cooldown, cast }) =>
      `Cooldown ${percent(cooldown)}% shorter. A skill with no cooldown is cast ${percent(cast)}% faster.`,
  }),
  thrift: gem({
    name: 'Thrift',
    col: '#4ad8c8',
    glow: 0x18a898,
    w: 11,
    grades: { saved: [0.4, 0.55, 0.7] },
    mods: ({ saved }) => ({ mana: 1 - saved, dmg: 0.9 }),
    desc: ({ saved }) => `Costs ${percent(saved)}% less mana. Deals 10% less damage.`,
  }),
  reach: gem({
    name: 'Reach',
    col: '#ffa040',
    glow: 0xd87010,
    w: 10,
    grades: { area: [0.35, 0.5, 0.7] },
    mods: ({ area }) => ({ area: 1 + area }),
    desc: ({ area }) =>
      `Area and reach +${percent(area)}%: blast and zone radius, shard reach, a line's length.`,
  }),
  lingering: gem({
    name: 'Lingering',
    col: '#8ed048',
    glow: 0x48a818,
    w: 9,
    grades: { status: [0.5, 0.75, 1], zone: [0.3, 0.45, 0.6] },
    mods: ({ status, zone }) => ({ status: 1 + status, zoneDur: 1 + zone }),
    desc: ({ status, zone }) =>
      `Its burns, poisons, chills, freezes, Shocks and marks last ${percent(status)}% longer; ` +
      `its zones and buffs ${percent(zone)}% longer.`,
  }),
  executioner: gem({
    name: 'Executioner',
    col: '#c82a3a',
    glow: 0x90101a,
    w: 9,
    grades: { damage: [0.4, 0.6, 0.8] },
    mods: ({ damage }) => ({ low: damage }),
    desc: ({ damage }) => `+${percent(damage)}% damage to enemies below ${percent(LOW_LIFE)}% life.`,
  }),
  ambush: gem({
    name: 'Ambush',
    col: '#a8c8ff',
    glow: 0x5080e0,
    w: 9,
    grades: { damage: [0.35, 0.5, 0.7] },
    mods: ({ damage }) => ({ full: damage }),
    desc: ({ damage }) => `+${percent(damage)}% damage to enemies at full life.`,
  }),
  siphon: gem({
    name: 'Siphon',
    col: '#ff6a9a',
    glow: 0xd0205a,
    w: 7,
    grades: { heal: [1.5, 2, 3] },
    mods: ({ heal }) => ({ leech: heal }),
    desc: ({ heal }) =>
      `Each hit heals ${heal}% of your maximum life (a third of that from bosses and guardians).`,
  }),
  overcharge: gem({
    name: 'Overcharge',
    col: '#5ad2ff',
    glow: 0x1890d8,
    w: 7,
    grades: { nth: [4, 3, 2] },
    mods: ({ nth }) => ({ nth }),
    desc: ({ nth }) => `Every ${NTH[nth]} cast deals double damage.`,
  }),
  echo: gem({
    name: 'Echo',
    col: '#c8a8ff',
    glow: 0x8a60e0,
    w: 6,
    grades: { chance: [0.25, 0.37, 0.5] },
    mods: ({ chance }) => ({ echo: chance }),
    desc: ({ chance }) =>
      `${percent(chance)}% chance the skill casts again by itself a moment later, for free.`,
  }),
  frenzy: gem({
    name: 'Frenzy',
    col: '#ff7a2a',
    glow: 0xd84a08,
    w: 8,
    grades: { speed: [4, 5, 6] },
    mods: ({ speed }) => ({ frenzy: speed }),
    desc: ({ speed }) =>
      `Each cast gives +${speed}% attack speed for ${FRENZY.dur} s, stacking up to ${FRENZY.max} times.`,
  }),
};
