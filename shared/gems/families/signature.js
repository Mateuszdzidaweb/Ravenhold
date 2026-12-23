// Signature gems: each fits one skill or a few, and remakes it. One a skill. The warrior's are in warrior-signature.js.
// Their part in a fight, in shared/sim/combat/: planting.js, slams.js, blasts.js, moves.js, ground-skills.js and
// ground-pulses.js.
import { gem, percent } from '../gem.js';
import { CHAIN, CHARGE } from './strike.js';

// Lengths are in metres and times in seconds. An `r` below 1 is a share of the skill's own radius.
export const TETHER = { rod2: 0.5, gap: 6, reach: 14, w: 0.9 }; // rod2: the second rod's strength; w: the line's width
export const SHOWER = { r: 0.65, ring: 1.5, gap: 0.12 };
export const COMET = { r: 3 };
export const VORTEX = { t: 0.3, at: 1.4 }; // drags over t, to `at` from the archer
export const MIASMA = { kids: 2, depth: 2, r: 0.75, dur: 3, delay: 0.15 }; // kids a cloud, and clouds from clouds
export const CLUSTER = { r: 0.7, ring: 1.5, gap: 0.08 };
export const SINGULARITY = { at: 1.2, t: 0.35 };

// n mines within `seek`, or else on a ring; each springs within `trigger`, and once more after `rearm`.
export const MINEFIELD = { n: 4, seek: 6, ring: 2.3, r: 0.6, trigger: 1.3, rearm: 2 };
export const SNARE = { t: 0.3, at: 0.9 };
export const DOWNPOUR = { x: 2 }; // times as many waves

export const CASCADE_SHARE = 0.6; // of the leap before

// What Cascade does on each of its skills: the leaps of a Chain gem, or the crystal of a Charge gem.
const CASCADE = {
  larrow: {
    name: 'Lightning Arrow',
    mods: ({ leaps }) => ({ chain: leaps, chainShare: CASCADE_SHARE }),
    does: ({ leaps }) =>
      `the bolt leaps on to up to ${leaps} more enemies within ${CHAIN.reach} m, ` +
      `each leap ${percent(CASCADE_SHARE)}% of the one before`,
  },
  iceshot: {
    name: 'Ice Shot',
    mods: ({ chance }) => ({ charge: chance }),
    does: ({ chance }) =>
      `${chance}% of shots grow an ice crystal where they strike, which bursts ${CHARGE.delay} s later: ` +
      `${percent(CHARGE.share)}% of the hit to everything within ${CHARGE.r} m, freezing it ${CHARGE.frz} s`,
  },
};

const capitalise = text => text.charAt(0).toUpperCase() + text.slice(1);

const signatureGem = parts => gem({ w: 3, fam: 'sig', ...parts });

export const SIGNATURE_GEMS = {
  tether: signatureGem({
    name: 'Tether',
    col: '#9ac0ff',
    glow: 0x5080e0,
    skills: { rod: 'Storm Rod' },
    grades: { share: [0.2, 0.3, 0.4] },
    mods: ({ share }) => ({ tether: share }),
    desc: ({ share }) =>
      `Each cast plants two Storm Rods, ${TETHER.gap} m apart (the second at ${percent(TETHER.rod2)}% strength), ` +
      'and a line of lightning crackles between them: on every strike, ' +
      `${percent(share)}% of it to everything the line crosses.`,
  }),
  mantle: signatureGem({
    name: 'Mantle',
    col: '#b8d8ec',
    glow: 0x6090b0,
    skills: { blizzard: 'Blizzard' },
    grades: { seconds: [2.4, 2.0, 1.6], power: [1.4, 1.5, 1.6] },
    mods: ({ seconds, power }) => ({ mantle: seconds, dmg: power }),
    desc: ({ seconds, power }) =>
      'The Blizzard rages round you and moves with you. ' +
      `Enemies in it freeze after ${seconds} s instead of 3, and it hits ${percent(power - 1)}% harder.`,
  }),
  shower: signatureGem({
    name: 'Shower',
    col: '#ff8a40',
    glow: 0xd05010,
    skills: { meteor: 'Meteor Arrow' },
    grades: { meteors: [3, 4, 5], share: [0.9, 0.85, 0.8] },
    mods: ({ meteors, share }) => ({ shower: meteors, showerShare: share }),
    desc: ({ meteors, share }) =>
      `The Meteor Arrow comes down as ${meteors} smaller meteors round the spot, one after another, ` +
      `${percent(share)}% of the hit each. The ground burns under the first.`,
  }),
  comet: signatureGem({
    name: 'Comet',
    col: '#ffb060',
    glow: 0xd07020,
    skills: { vault: 'Flame Vault' },
    grades: { power: [0.8, 1, 1.2] },
    mods: ({ power }) => ({ comet: power }),
    desc: ({ power }) =>
      `You land in a burst of fire: ${percent(power)}% weapon damage to everything within ${COMET.r} m, ` +
      'setting it alight.',
  }),
  vortex: signatureGem({
    name: 'Vortex',
    col: '#7ab8e0',
    glow: 0x3078b0,
    skills: { nova: 'Frost Nova' },
    grades: { metres: [7, 8, 9] },
    mods: ({ metres }) => ({ vortex: metres }),
    desc: ({ metres }) =>
      `The nova first drags every enemy within ${metres} m to you (not bosses), then bursts on all of them.`,
  }),
  miasma: signatureGem({
    name: 'Miasma',
    col: '#a8c850',
    glow: 0x60901a,
    skills: { gas: 'Gas Arrow' },
    grades: { share: [0.6, 0.8, 1], power: [1.25, 1.3, 1.35] },
    mods: ({ share, power }) => ({ miasma: share, dmg: power }),
    desc: ({ share, power }) =>
      `The cloud poisons ${percent(power - 1)}% harder, ` +
      'and an enemy that dies in it bursts into a new, smaller cloud where it stood: ' +
      `${percent(share)}% of the poison for ${MIASMA.dur} s. ` +
      `Up to ${MIASMA.kids} from each cloud, and from those again.`,
  }),
  cascade: signatureGem({
    name: 'Cascade',
    col: '#a8d0ff',
    glow: 0x5090e0,
    skills: Object.fromEntries(Object.entries(CASCADE).map(([id, { name }]) => [id, name])),
    grades: { leaps: [2, 3, 4], chance: [20, 30, 40] },
    mods: (numbers, skillId) => CASCADE[skillId]?.mods(numbers) || {},
    desc: numbers =>
      Object.values(CASCADE)
        .map(({ name, does }) => `${name}: ${does(numbers)}.`)
        .join(' '),
    descFor: (numbers, skill, skillId) =>
      CASCADE[skillId] ? `${capitalise(CASCADE[skillId].does(numbers))}.` : 'No effect on this skill.',
  }),
  cluster: signatureGem({
    name: 'Cluster',
    col: '#ff9a50',
    glow: 0xd05010,
    skills: { explode: 'Explosive Arrow' },
    grades: { bomblets: [3, 4, 5], share: [0.8, 0.75, 0.7] },
    mods: ({ bomblets, share }) => ({ cluster: bomblets, clusterShare: share }),
    desc: ({ bomblets, share }) =>
      `The arrow bursts into ${bomblets} bomblets, one on the spot and the rest ${CLUSTER.ring} m round it, ` +
      `each a blast ${percent(CLUSTER.r)}% the size for ${percent(share)}% of the hit.`,
  }),
  singularity: signatureGem({
    name: 'Singularity',
    col: '#c0b0ff',
    glow: 0x7050e0,
    skills: { orb: 'Ball Lightning' },
    grades: { metres: [3.5, 4, 4.5] },
    mods: ({ metres }) => ({ singularity: metres }),
    desc: ({ metres }) =>
      `The ball drags every enemy within ${metres} m along with it (not bosses), ` +
      'held bunched round it while it drifts.',
  }),
  minefield: signatureGem({
    name: 'Minefield',
    col: '#b0d0e8',
    glow: 0x5080a0,
    skills: { trap: 'Frost Trap' },
    grades: { share: [0.3, 0.37, 0.45] },
    mods: ({ share }) => ({ minefield: MINEFIELD.n, mineShare: share }),
    desc: ({ share }) =>
      `Each cast lays ${MINEFIELD.n} smaller mines by the enemies nearest the spot (the rest in a ring round it), ` +
      `each ${percent(MINEFIELD.r)}% the size and springing on its own, for ${percent(share)}% of the hit; ` +
      `a sprung mine re-arms itself once, ${MINEFIELD.rearm} s later. ${MINEFIELD.n} mines at a time.`,
  }),
  snare: signatureGem({
    name: 'Snare',
    col: '#9ad8e8',
    glow: 0x3898b8,
    skills: { trap: 'Frost Trap' },
    grades: { metres: [5, 6, 7], power: [1.25, 1.3, 1.35] },
    mods: ({ metres, power }) => ({ snare: metres, dmg: power }),
    desc: ({ metres, power }) =>
      `When the trap springs, it first drags every enemy within ${metres} m onto it (not bosses), ` +
      `so the whole pack is caught in the blast and frozen. The blast hits ${percent(power - 1)}% harder.`,
  }),
  downpour: signatureGem({
    name: 'Downpour',
    col: '#7ab86a',
    glow: 0x3a7a30,
    skills: { rain: 'Toxic Rain' },
    grades: { share: [0.7, 0.8, 0.9] },
    mods: ({ share }) => ({ downpour: share }),
    desc: ({ share }) =>
      `Twice the rain: 6 waves instead of 3, each ${percent(share)}% of a wave, ` +
      'and they follow the enemy nearest the spot as it moves.',
  }),
  // for both classes' buffs
  beacon: signatureGem({
    name: 'Beacon',
    col: '#ffe08a',
    glow: 0xd0a020,
    skills: {
      kindle: 'Kindle',
      leech: 'Leeching Venom',
      ward: 'Frost Ward',
      storm: 'Stormcaller',
      wall: 'Shield Wall',
      warcry: 'War Cry',
      unbreakable: 'Unbreakable',
      berserk: 'Berserker Rage',
    },
    grades: { metres: [8, 10, 12] },
    mods: ({ metres }) => ({ beacon: metres }),
    desc: ({ metres }) => `The buff also covers every ally within ${metres} m, as long and as strong.`,
  }),
};
