// The warrior's signature gems: one for each of his skills, and Rally for his buffs. They drop for warriors only.
import { gem, percent } from '../gem.js';

export const SUNDER = { dur: 4 }; // seconds
export const CONCUSSION = { r: 2 }; // metres
export const AFTERSHOCK = { delay: 0.7 }; // seconds
export const CHARGE_W = 1.3; // metres either side of a charge that Trample hits

const EXECUTE_LIFE = 0.35; // Execute's own limit (skills.js), which Headsman raises

const warriorGem = parts => gem({ w: 3, fam: 'sig', cls: 'warrior', ...parts });
const plural = count => (count > 1 ? 's' : '');

export const WARRIOR_SIGNATURE_GEMS = {
  sunder: warriorGem({
    name: 'Sunder',
    col: '#d8c0a0',
    glow: 0x907050,
    skills: { heavy: 'Heavy Strike' },
    grades: { armour: [0.5, 0.6, 0.7], power: [1.2, 1.25, 1.3] },
    mods: ({ armour, power }) => ({ sunder: armour, dmg: power }),
    desc: ({ armour, power }) =>
      `It hits ${percent(power - 1)}% harder and cracks the enemy's armour: ` +
      `${percent(armour)}% less armour for ${SUNDER.dur} s.`,
  }),
  concussion: warriorGem({
    name: 'Concussion',
    col: '#e8e0c0',
    glow: 0xa09060,
    skills: { bash: 'Shield Bash' },
    grades: { longer: [0.5, 0.75, 1], power: [1.4, 1.5, 1.6] },
    mods: ({ longer, power }) => ({ concussion: longer, dmg: power }),
    desc: ({ longer, power }) =>
      `The bash hits ${percent(power - 1)}% harder and its stun lasts ${percent(longer)}% longer, ` +
      `and every enemy within ${CONCUSSION.r} m of the target is stunned for half as long.`,
  }),
  aftershock: warriorGem({
    name: 'Aftershock',
    col: '#c8a070',
    glow: 0x806030,
    skills: { slam: 'Ground Slam' },
    grades: { share: [0.4, 0.5, 0.6] },
    mods: ({ share }) => ({ aftershock: share }),
    desc: ({ share }) =>
      `A second tremor ${AFTERSHOCK.delay} s after the slam, over the same ground, ` +
      `for ${percent(share)}% of the hit.`,
  }),
  rally: warriorGem({
    name: 'Rally',
    col: '#f0d890',
    glow: 0xb09040,
    skills: {
      wall: 'Shield Wall',
      warcry: 'War Cry',
      riposte: 'Riposte',
      unbreakable: 'Unbreakable',
      berserk: 'Berserker Rage',
      roar: 'Bedrock Roar',
    },
    grades: { length: [1.4, 1.55, 1.7] },
    mods: ({ length }) => ({ zoneDur: length }),
    desc: ({ length }) => `The buff lasts ${percent(length - 1)}% longer.`,
  }),
  widearc: warriorGem({
    name: 'Wide Arc',
    col: '#f0c8a0',
    glow: 0xa07040,
    skills: { cleave: 'Cleave' },
    grades: { area: [1.2, 1.27, 1.35] },
    mods: ({ area }) => ({ widearc: 1, area }),
    desc: ({ area }) => `The sweep goes all the way round you, ${percent(area - 1)}% wider.`,
  }),
  shockwave: warriorGem({
    name: 'Shockwave',
    col: '#d0b890',
    glow: 0x806040,
    skills: { leap: 'Leap Slam' },
    grades: { seconds: [0.5, 0.7, 0.9], power: [1.35, 1.45, 1.55] },
    mods: ({ seconds, power }) => ({ shockwave: seconds, dmg: power }),
    desc: ({ seconds, power }) =>
      `The landing hits ${percent(power - 1)}% harder and staggers every enemy it hits for ${seconds} s.`,
  }),
  cyclone: warriorGem({
    name: 'Cyclone',
    col: '#e0d0b0',
    glow: 0x908060,
    skills: { whirl: 'Whirlwind' },
    grades: { spins: [1, 2, 3] },
    mods: ({ spins }) => ({ cyclone: spins, mana: 1.3 }),
    desc: ({ spins }) => `${spins} more spin${plural(spins)} at the same damage; it costs 30% more mana.`,
  }),
  headsman: warriorGem({
    name: 'Headsman',
    col: '#c04040',
    glow: 0x801010,
    skills: { execute: 'Execute' },
    grades: { life: [0.1, 0.15, 0.2], mana: [10, 15, 20], power: [1.25, 1.3, 1.35] },
    mods: ({ life, mana, power }) => ({ headsman: life, headsmanMp: mana, dmg: power }),
    desc: ({ life, mana, power }) =>
      `Execute hits ${percent(power - 1)}% harder, its killing blow lands on enemies under ` +
      `${percent(EXECUTE_LIFE + life)}% life, and a kill with it restores ${mana} mana.`,
  }),
  trample: warriorGem({
    name: 'Trample',
    col: '#c8b8a0',
    glow: 0x806850,
    skills: { charge: 'Shield Charge' },
    grades: { seconds: [0.5, 0.75, 1] },
    mods: ({ seconds }) => ({ trample: 1, trampleStun: seconds }),
    desc: ({ seconds }) => `Every enemy you run through takes the full hit and is stunned for ${seconds} s.`,
  }),
  counter: warriorGem({
    name: 'Counter',
    col: '#b8c8d8',
    glow: 0x607890,
    skills: { riposte: 'Riposte' },
    grades: { seconds: [1, 1.2, 1.4] },
    mods: ({ seconds }) => ({ counter: seconds }),
    desc: ({ seconds }) => `Your riposte also stuns the attacker for ${seconds} s.`,
  }),

  // ---------------------------------------------------------------- the Earthbreaker's

  longfault: warriorGem({
    name: 'Long Fault',
    col: '#d8b070',
    glow: 0x907040,
    skills: { fault: 'Fault Line' },
    grades: { longer: [0.4, 0.5, 0.6], power: [1.25, 1.3, 1.35] },
    mods: ({ longer, power }) => ({ faultLen: longer, dmg: power }),
    desc: ({ longer, power }) =>
      `The crack runs ${percent(longer)}% further and hits ${percent(power - 1)}% harder.`,
  }),
  deeptremor: warriorGem({
    name: 'Deep Tremor',
    col: '#c09060',
    glow: 0x805028,
    skills: { tremor: 'Tremor' },
    grades: { harder: [0.6, 0.75, 0.9] },
    mods: ({ harder }) => ({ deepTremor: harder }),
    desc: ({ harder }) => `The eruption hits ${percent(harder)}% harder.`,
  }),
  magma: warriorGem({
    name: 'Magma',
    col: '#ff8a3a',
    glow: 0xd04a10,
    skills: { rift: 'Molten Rift' },
    grades: { seconds: [2, 3, 4] },
    mods: ({ seconds }) => ({ magma: seconds }),
    desc: ({ seconds }) => `The ground stays molten ${seconds} s longer.`,
  }),
  impale: warriorGem({
    name: 'Impale',
    col: '#b8a888',
    glow: 0x706048,
    skills: { spires: 'Spire Wave' },
    grades: { seconds: [0.3, 0.5, 0.7], power: [1.35, 1.45, 1.55] },
    mods: ({ seconds, power }) => ({ impale: seconds, dmg: power }),
    desc: ({ seconds, power }) =>
      `The spikes hit ${percent(power - 1)}% harder and stun ${seconds} s longer.`,
  }),
  cataclysm: warriorGem({
    name: 'Cataclysm',
    col: '#e0c070',
    glow: 0xa08030,
    skills: { titan: "Titan's Fall" },
    grades: { shocks: [1, 2, 3] },
    mods: ({ shocks }) => ({ cataclysm: shocks }),
    desc: ({ shocks }) => `${shocks} more aftershock${plural(shocks)} after the maul falls.`,
  }),
};
