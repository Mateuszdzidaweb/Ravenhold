import { ACTIVE } from './skills.js'; // (gemFits: a skill's class)

// Skill gems and gem sockets.
// Gem Socket I / II bag items (slot 'socket', stackable): used on a skill in the Skills window, I opens its first
// socket,
//                      II its second (MAX_SOCKETS). Sockets belong to the skill and stay when it is reset.
//   gems               bag items (slot 'gem', one a cell) in three grades (g 1-3, GRADES: I, II, III; the area's level
// decides, gemGrade), socketed into a skill's open socket; each kind once per skill; taken out freely.
//   gemMods(list)      a skill's socketed gems folded into one modifier object the Sim reads (p.G[s]) and the client's
//                      tooltips use. Where each is applied: shared/sim/combat.js (fire, damage, imbue, spawnZone).
// Drops: GEM_DROP and gemDrops (shared/items.js rollLoot, shared/chests.js, shared/sim/dungeons.js). Transform gems. A
// gem is general: read through the skill it sits in, it does different things on different skills (Charge bursts in the
// skill's element, Potency strengthens the skill's own status, Tempo ramps a skill without a cooldown and shortens one
// with), and some only work on certain skills (kinds, needEl; gemFits: the picker greys the rest). Families: 'shape'
// (one per skill) changes how a shot is loosed: Pierce, Rain, Salvo; 'strike' adds something to the skill's own hits
// (any number, each only from direct hits: Sim.strikeGems): Chain, Charge, Blast. Lightning Arrow's leaps and Ice
// Shot's crystal are the Chain and Charge gems now. (Four element gems that turned a skill into
// fire, frost, lightning or poison were tried and dropped: gems shouldn't be split by element; saves
// still holding them get a Potency gem, GEM_RENAMES.) Signature gems: six more, each fitting one skill (skills: id ->
// name; gemFits, gemWhere) and doing what no general rule could: Tether (Storm Rod: a pair of rods, lightning between),
// Mantle (Blizzard), Shower (Meteor Arrow), Comet (Flame Vault), Vortex (Frost Nova), Miasma (Gas Arrow); fam 'sig',
// one per skill. Their hooks: combat.js spawnZone, tether, vortex, miasma and the groundAoe and vault branches of fire;
// sim.js tickEnemy (the pull) and the leap's landing. They drop less often than the rest (w).
// Set aside: only the signature gems are in play for now; the stat, shape and strike gems wait (GEM_FAMS_LIVE below).
// Arrow gems: Multiply and Pierce, reworked from the general gems into a family of their own ('arrow', any number a
// skill, in play). Multiply looses one more arrow on any skill that shoots arrows at enemies (ARROWS; the extra one for
// a share of the hit: proj, twin); Pierce makes every arrow of such a skill fly on through its target and len m past
// it, hitting everything in its path (ARROWS_NP: not the skills that pierce already; shape 'pierce'). Their hooks:
// fire's single, cone, multishot and barrage branches, shapedShot and pierceLine in shared/sim/combat.js. Cascade: a
// signature gem for two skills that does a different thing on each (CASCADE below, by skill id; mods(g, s) and
// descFor(g, A, s) are given the skill, gemMods(list, s) passes it): Lightning Arrow's old leaps (the set-aside Chain
// gem's numbers: G.chain, Sim.strikeGems) and Ice Shot's old bursting crystal (the Charge gem's: G.charge). Its
// description lists each skill's line. More skills: an entry in CASCADE and in its skills. Reaction gems: four gems,
// one for each element, that fit every skill of that element which hits enemies (fam 'react', el, kinds HITS: not the
// buffs; Rot not Gas Arrow, which only poisons: `not`) and play on the statuses the skills leave, so one skill sets a
// status up and another cashes it in. Shatter (frost): the skill's hits on a chilled or frozen enemy deal more, and a
// frozen enemy it kills bursts into shards that chill everything round it (SHATTER.r); Wildfire (fire): an enemy that
// dies while burning from the skill passes its burn on to everything round it; Overload (lightning): the skill's hits
// Shock, and at OVERLOAD.at stacks the enemy discharges on everything round it, the stacks spent; Rot (poison): the
// skill's hits deal more for every stack of poison on the enemy. Their hooks: Sim.damage (the two multipliers;
// reactKill on a kill), Sim.procs (Overload), and Sim.ignite, which remembers the skill that lit a burn (so Wildfire
// fires whatever kills the burning enemy, the burn too). The gap fillers: four more signature gems for the skills no
// gem fitted: Cluster (Explosive Arrow bursts into bomblets round the spot: fire's groundAoe branch, like Shower),
// Singularity (Ball Lightning drags every enemy near it along: tickZones, the Vortex pull), Minefield (Frost Trap lays
// three smaller traps round the spot, each springing on its own: fire's zone branch, spawnZone keeps three) and Beacon
// (a buff also covers every ally within reach: fire's buff branch; it fits all four buffs, skills). Their numbers:
// CLUSTER, SINGULARITY, MINEFIELD below. Return, Fuse and Ballista: three more arrow gems (fam 'arrow', any number a
// skill). Return (RETURNS: skills that shoot one arrow, and the piercing shots): the arrow flies back to where it was
// loosed after its flight, striking its target again and everything in its way for a share of the hit
// (Sim.returnFlight; a piercing arrow turns at the end of its line). Fuse (ARROWS): each direct hit plants a fuse on
// the enemy, a share of the hit; they go off together FUSE.delay s after the last, in the skill's element, on
// everything within FUSE.r m, or at once if it dies (Sim. strikeGems plants, tickStatus and onDeathFx burst:
// fuseBurst). Ballista (ARROWS): the cast plants a ballista at the archer's feet instead, a zone ('ballista', spawnZone
// keeps one) that fires the skill from its own spot at the nearest enemy every BALLISTA.gap s for BALLISTA.dur s, each
// shot a share of the hit (zonePulse → fire with o.from and o.mult; the 'bshot' event). Snare and Downpour: two more
// signature gems. Snare (Frost Trap): the sprung trap first drags every enemy within reach onto it (combat.js snare,
// the Vortex pull), then blasts. Downpour (Toxic Rain): twice the waves for a share each, following the enemy nearest
// the spot (combat.js fire's groundAoe branch; sim.js recentres each wave). Minefield lays four mines now that each
// spring twice (MINEFIELD.rearm; combat.js zonePulse). Plague Swarm (the Poison path's new level-20 skill, kind
// 'swarm') counts among HITS, so Rot fits it.
export const MAX_SOCKETS = 2;
export const SOCKET_STACK = 50;
export const GRADES = ['I', 'II', 'III'];
export const GEM_VALUE = [120, 400, 1200];
// Only grade I for now: every gem that is made in play, dropped (gemGrade), sold in Mira's test stock (devStock) or
// given by Idony (tradeGems), is grade I. The grades' numbers and texts stay (genGem still makes any grade for the
// checks and the bot; a gem of grade II or III already held keeps working), and the guide shows only grade I. To bring
// the grades back: GRADE_CAP = 3.
export const GRADE_CAP = 1;
export const liveGrades = () => [1, 2, 3].slice(0, GRADE_CAP);
const by = (a, b, c) => g => [a, b, c][Math.max(1, Math.min(3, g | 0)) - 1];
const pct = v => Math.round(v * 100);
// the kinds a shape gem / a strike or element gem works on
const SHOT = new Set(['single', 'cone']);
const ARROW = new Set(['single', 'fork', 'cone', 'pierce', 'multishot', 'barrage', 'selfAoe', 'groundAoe']);
// the skills that shoot arrows at enemies (an arrow gem) / those that don't pierce already (Pierce)
const ARROWS = new Set(['single', 'cone', 'pierce', 'multishot', 'barrage']);
const ARROWS_NP = new Set(['single', 'cone', 'multishot', 'barrage']);

const HITS = new Set([
  'single',
  'fork',
  'cone',
  'pierce',
  'multishot',
  'barrage',
  'selfAoe',
  'groundAoe',
  'zone',
  'orb',
  'vault',
  'swarm',
]); // every kind of skill that hits enemies (a reaction gem): all but the buffs

// every kind of warrior skill that hits enemies (a might gem)
const WARRIOR_HITS = new Set(['single', 'selfAoe', 'leap', 'charge', 'fissure', 'groundAoe']);
// the skills whose arrow can fly back (a Return gem): one arrow at an enemy, and the piercing shots
const RETURNS = new Set(['single', 'cone', 'pierce']);
export const CHAIN = { reach: 5, share: 0.85 };
export const CHARGE = { r: 3.4, delay: 0.8, share: 0.8, frz: 1.5 };
export const RAIN = { r: 2.5, delay: 0.5, gap: 0.3, waves: 3 };
export const SALVO = { n: 3, gap: 0.15, mana: 1.25 };
export const PIERCE_W = 0.9;
export const TEMPO = { window: 2, max: 5 };
// the signature gems' numbers: Tether plants its second rod gap m back towards the archer, the line between rods up to
// reach m apart, w m wide; Shower's meteors r of the radius, on a ring m ring round the spot, gap s apart; Comet's
// burst r m; Vortex drags over t s to at m from the archer; Miasma's clouds r of the parent's radius, dur s, delay s
// after the death, at most kids from each cloud and depth clouds deep
export const TETHER = { rod2: 0.5, gap: 6, reach: 14, w: 0.9 };
export const SHOWER = { r: 0.65, ring: 1.5, gap: 0.12 };
export const COMET = { r: 3 };
export const VORTEX = { t: 0.3, at: 1.4 };
export const MIASMA = { kids: 2, depth: 2, r: 0.75, dur: 3, delay: 0.15 };
// the reaction gems' numbers: Shatter's shards chill within r m; a Wildfire burn passed on lasts dur s (a full burn:
// TALENT.ignite.dur); Overload discharges at `at` Shock stacks (TALENT.shock.max) on everything within r m, its hits
// Shocking by imb; Rot's bonus caps with the poison stacks (TALENT.poison.cap). check:gems keeps them equal to the
// talents'.
export const SHATTER = { r: 3 };
export const WILDFIRE = { dur: 4 };
export const OVERLOAD = { r: 3, at: 5, imb: { shock: 1 } };
export const ROT = { cap: 6 };
// the gap fillers' numbers: Cluster's bomblets r of the radius, the rest on a ring m round the spot, gap s apart;
// Singularity bunches the dragged at m round the ball, each slide over t s (sim.js tickEnemy, the Vortex pull); a
// Minefield's n traps on a ring m round the spot, r of the trap's size, springing within trigger m
// (a Minefield since four mines, each re-arming once rearm s after it springs; three that sprang once before)
export const CLUSTER = { r: 0.7, ring: 1.5, gap: 0.08 };
export const SINGULARITY = { at: 1.2, t: 0.35 };
export const MINEFIELD = { n: 4, seek: 6, ring: 2.3, r: 0.6, trigger: 1.3, rearm: 2 };
// Snare drags every enemy within the gem's reach to at m from the sprung trap over t s (combat.js snare); a Downpour's
// rain falls x times as many waves and follows the enemy nearest the spot
export const SNARE = { t: 0.3, at: 0.9 };
export const DOWNPOUR = { x: 2 };
// Fuse: the fuses go off delay s after the last was planted, at most max on one enemy, on everything within r m;
// Ballista: the turret lives dur s, fires every gap s at the nearest enemy within range m, the skill costs mana times
// as much
// (Cluster's bomblets at 0.6 and 50/45/40% lost to the bare arrow with the bot, a smaller hit lights a cooler burn)
export const FUSE = { delay: 1, max: 5, r: 2 };
export const BALLISTA = { cdShots: 3, dur: 6, gap: 0.6, range: 12, mana: 1.5 };

// (FAM_MANY: a skill may hold more than one of these)
export const FAM_NAME = {
  shape: 'Shape gem',
  strike: 'Strike gem',
  arrow: 'Arrow gem',
  sig: 'Signature gem',
  react: 'Reaction gem',
  might: 'Might gem',
};

export const FAM_MANY = new Set(['strike', 'arrow', 'might']);
// a Charge's burst, by the skill's element: frost freezes (CHARGE.frz), the rest a status (Sim.imbue tables)
export const CHARGE_IMB = { fire: { ign: 100 }, lightning: { shock: 2 }, poison: { psn: 2 } };

// a Potency gem, by the skill's element (an extra Sim.imbue table at grade g): lightning Shocks and arcs on; frost
// freezes a chilled enemy; fire burns hotter (hotter: the burn's damage up by that share); poison leaves one more stack
export const POTENCY = {
  lightning: g => ({ shock: 1, chain: by(15, 22, 30)(g) }),
  frost: g => ({ frzChilled: by(15, 22, 30)(g) }),
  fire: g => ({ hotter: by(0.5, 0.75, 1)(g) }),
  poison: () => ({ psn: 1 }),
};

const EL_NAME = { fire: 'fire', lightning: 'lightning', frost: 'frost', poison: 'poison' };
// a Cascade gem, by the skill it sits in: mods, the modifier keys the Sim reads (the Chain and Charge gems' keys);
// desc, the effect at grade g (lowercase, no stop: the gem's texts assemble it)
// (the gem balance: the leaps at 85% made Lightning Arrow 2-2.7x as strong on a pack; 60% each now)
export const CASCADE_SHARE = 0.6;
const CASCADE_SKILLS = { larrow: 'Lightning Arrow', iceshot: 'Ice Shot' };

export const CASCADE = {
  larrow: {
    mods: g => ({ chain: by(2, 3, 4)(g), chainShare: CASCADE_SHARE }),
    desc: g =>
      `the bolt leaps on to up to ${by(2, 3, 4)(g)} more enemies within ${CHAIN.reach} m, each leap ${pct(
        CASCADE_SHARE,
      )}% of the one before`,
  },
  iceshot: {
    mods: g => ({ charge: by(20, 30, 40)(g) }),
    desc: g =>
      `${by(20, 30, 40)(g)}% of shots grow an ice crystal where they strike, which bursts ${
        CHARGE.delay
      } s later: ${pct(CHARGE.share)}% of the hit to everything within ${CHARGE.r} m, freezing it ${CHARGE.frz} s`,
  },
};

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

// mods: the keys of a modifier object (NO_GEMS has the neutral values); desc: the effect at a grade, for tooltips
export const GEMS = {
  brutality: {
    name: 'Brutality',
    col: '#ff5a4a',
    glow: 0xd82a1a,
    w: 12,
    mod: by(0.3, 0.45, 0.6),
    mods: g => ({ dmg: 1 + by(0.3, 0.45, 0.6)(g), mana: 1.15 }),
    desc: g => `+${pct(by(0.3, 0.45, 0.6)(g))}% damage. Costs 15% more mana.`,
  },
  haste: {
    name: 'Haste',
    col: '#ffd04a',
    glow: 0xd8a010,
    w: 11,
    mods: g => ({ cd: 1 - by(0.3, 0.4, 0.5)(g), cast: 1 - by(0.12, 0.16, 0.2)(g) }),
    desc: g =>
      `Cooldown ${pct(by(0.3, 0.4, 0.5)(g))}% shorter. A skill with no cooldown is cast ${pct(
        by(0.12, 0.16, 0.2)(g),
      )}% faster.`,
  },
  thrift: {
    name: 'Thrift',
    col: '#4ad8c8',
    glow: 0x18a898,
    w: 11,
    mods: g => ({ mana: 1 - by(0.4, 0.55, 0.7)(g), dmg: 0.9 }),
    desc: g => `Costs ${pct(by(0.4, 0.55, 0.7)(g))}% less mana. Deals 10% less damage.`,
  },
  reach: {
    name: 'Reach',
    col: '#ffa040',
    glow: 0xd87010,
    w: 10,
    mods: g => ({ area: 1 + by(0.35, 0.5, 0.7)(g) }),
    desc: g => `Area and reach +${pct(by(0.35, 0.5, 0.7)(g))}%: blast and zone radius, shard reach, a line's length.`,
  },
  lingering: {
    name: 'Lingering',
    col: '#8ed048',
    glow: 0x48a818,
    w: 9,
    mods: g => ({ status: 1 + by(0.5, 0.75, 1)(g), zoneDur: 1 + by(0.3, 0.45, 0.6)(g) }),
    desc: g =>
      `Its burns, poisons, chills, freezes, Shocks and marks last ${pct(
        by(0.5, 0.75, 1)(g),
      )}% longer; its zones and buffs ${pct(by(0.3, 0.45, 0.6)(g))}% longer.`,
  },
  executioner: {
    name: 'Executioner',
    col: '#c82a3a',
    glow: 0x90101a,
    w: 9,
    mods: g => ({ low: by(0.4, 0.6, 0.8)(g) }),
    desc: g => `+${pct(by(0.4, 0.6, 0.8)(g))}% damage to enemies below 35% life.`,
  },
  ambush: {
    name: 'Ambush',
    col: '#a8c8ff',
    glow: 0x5080e0,
    w: 9,
    mods: g => ({ full: by(0.35, 0.5, 0.7)(g) }),
    desc: g => `+${pct(by(0.35, 0.5, 0.7)(g))}% damage to enemies at full life.`,
  },
  siphon: {
    name: 'Siphon',
    col: '#ff6a9a',
    glow: 0xd0205a,
    w: 7,
    mods: g => ({ leech: by(1.5, 2, 3)(g) }),
    desc: g => `Each hit heals ${by(1.5, 2, 3)(g)}% of your maximum life (a third of that from bosses and guardians).`,
  },
  overcharge: {
    name: 'Overcharge',
    col: '#5ad2ff',
    glow: 0x1890d8,
    w: 7,
    mods: g => ({ nth: by(4, 3, 2)(g) }),
    desc: g => `Every ${['', '', '2nd', '3rd', '4th'][by(4, 3, 2)(g)]} cast deals double damage.`,
  },
  echo: {
    name: 'Echo',
    col: '#c8a8ff',
    glow: 0x8a60e0,
    w: 6,
    mods: g => ({ echo: by(0.25, 0.37, 0.5)(g) }),
    desc: g => `${pct(by(0.25, 0.37, 0.5)(g))}% chance the skill casts again by itself a moment later, for free.`,
  },
  frenzy: {
    name: 'Frenzy',
    col: '#ff7a2a',
    glow: 0xd84a08,
    w: 8,
    mods: g => ({ frenzy: by(4, 5, 6)(g) }),
    desc: g => `Each cast gives +${by(4, 5, 6)(g)}% attack speed for 4 s, stacking up to 5 times.`,
  },
  // ---- shape gems: how the shot is loosed (one per skill; skills that fire one arrow at an enemy)
  rain: {
    name: 'Rain',
    col: '#6a9ad8',
    glow: 0x3060a8,
    w: 6,
    fam: 'shape',
    kinds: SHOT,
    // (55% at III until the bot showed it beat Salvo on one enemy)
    mods: g => ({ shape: 'rain', waves: RAIN.waves, share: by(0.35, 0.4, 0.45)(g) }),
    desc: g =>
      `The arrow goes up and comes down as a rain of arrows over ${RAIN.r} m round the target: ${
        RAIN.waves
      } waves of ${pct(by(0.35, 0.4, 0.45)(g))}% of the hit.`,
  },
  salvo: {
    name: 'Salvo',
    col: '#c8a868',
    glow: 0x886830,
    w: 6,
    fam: 'shape',
    kinds: SHOT,
    mods: g => ({ shape: 'salvo', salvo: SALVO.n, share: by(0.45, 0.5, 0.55)(g), mana: SALVO.mana }),
    desc: g =>
      `Loosed as ${SALVO.n} quick arrows, each ${pct(by(0.45, 0.5, 0.55)(g))}% of the hit. Costs ${pct(
        SALVO.mana - 1,
      )}% more mana.`,
  },
  // ---- strike gems: more on the skill's own hits (any number; arrow and area skills)
  chain: {
    name: 'Chain',
    col: '#8ab4ff',
    glow: 0x4a70e0,
    w: 6,
    fam: 'strike',
    kinds: ARROW,
    mods: g => ({ chain: by(2, 3, 4)(g), chainShare: CHAIN.share }),
    desc: g =>
      `The first hit of a cast leaps to up to ${by(2, 3, 4)(g)} more enemies within ${CHAIN.reach} m, each leap ${pct(
        CHAIN.share,
      )}% of the one before.`,
  },
  charge: {
    name: 'Charge',
    col: '#bfe8ff',
    glow: 0x60b0e0,
    w: 6,
    fam: 'strike',
    kinds: ARROW,
    mods: g => ({ charge: by(20, 30, 40)(g) }),
    desc: g =>
      `${by(
        20,
        30,
        40,
      )(g)}% of hits plant a charge on the enemy that bursts a moment later in the skill's element: ${pct(
        CHARGE.share,
      )}% of the hit to everything within ${CHARGE.r} m, and its status (ice freezes ${
        CHARGE.frz
      } s, fire ignites, lightning Shocks, poison poisons). One a cast.`,
    descFor: (g, A) =>
      `${by(20, 30, 40)(g)}% of hits plant ${
        A.el === 'frost'
          ? 'an ice crystal'
          : A.el === 'fire'
          ? 'a fire charge'
          : A.el === 'lightning'
          ? 'a lightning charge'
          : A.el === 'poison'
          ? 'a spore pod'
          : 'a charge'
      } on the enemy that bursts a moment later: ${pct(CHARGE.share)}% of the hit to everything within ${CHARGE.r} m${
        A.el === 'frost'
          ? `, freezing it ${CHARGE.frz} s`
          : A.el === 'fire'
          ? ', igniting it'
          : A.el === 'lightning'
          ? ', Shocking it twice'
          : A.el === 'poison'
          ? ', two stacks of poison'
          : ''
      }. One a cast.`,
  },
  blast: {
    name: 'Blast',
    col: '#f06a30',
    glow: 0xc04010,
    w: 6,
    fam: 'strike',
    kinds: ARROW,
    mods: g => ({ blast: by(0.4, 0.5, 0.6)(g), blastR: by(2, 2.5, 3)(g) }),
    desc: g =>
      `Every hit bursts: ${pct(by(0.4, 0.5, 0.6)(g))}% of the hit to everything within ${by(
        2,
        2.5,
        3,
      )(g)} m, in the skill's element.`,
  },
  // ---- general gems that read the skill they sit in
  potency: {
    name: 'Potency',
    col: '#ff9a6a',
    glow: 0xd05020,
    w: 7,
    needEl: true,
    mods: g => ({ potency: g }),
    desc: g =>
      `The skill's own status, stronger: lightning skills Shock harder and arc on ${by(
        15,
        22,
        30,
      )(g)}% of the time; frost skills freeze a chilled enemy ${by(15, 22, 30)(g)}% of the time; fire skills burn ${pct(
        by(0.5, 0.75, 1)(g),
      )}% hotter; poison skills leave one more stack.`,
    descFor: (g, A) => {
      if (A.el === 'lightning') {
        return `Every hit Shocks (one stack more), and arcs on to another enemy ${by(15, 22, 30)(g)}% of the time.`;
      }
      if (A.el === 'frost') return `A hit freezes a chilled enemy ${by(15, 22, 30)(g)}% of the time.`;
      if (A.el === 'fire') return `Its burns are ${pct(by(0.5, 0.75, 1)(g))}% hotter.`;
      return A.el === 'poison'
        ? 'Every hit leaves one more stack of poison.'
        : 'No effect on a skill without an element.';
    },
  },
  tempo: {
    name: 'Tempo',
    col: '#e8c870',
    glow: 0xa08020,
    w: 7,
    mods: g => ({ tempoCd: by(0.5, 0.75, 1)(g), tempoRamp: by(0.04, 0.06, 0.08)(g) }),
    desc: g =>
      `On a skill with a cooldown: every other skill you cast shortens it by ${by(
        0.5,
        0.75,
        1,
      )(g)} s. On one without: each cast in a row (within ${TEMPO.window} s) deals ${pct(
        by(0.04, 0.06, 0.08)(g),
      )}% more, up to ${TEMPO.max} times.`,
    descFor: (g, A) =>
      A.cd
        ? `Every other skill you cast shortens its cooldown by ${by(0.5, 0.75, 1)(g)} s.`
        : `Each cast in a row (within ${TEMPO.window} s) deals ${pct(by(0.04, 0.06, 0.08)(g))}% more, up to ${
            TEMPO.max
          } times (+${pct(by(0.04, 0.06, 0.08)(g) * (TEMPO.max - 1))}%).`,
  },
  // ---- arrow gems: for skills that shoot arrows at enemies (any number a skill; in play)
  multiply: {
    name: 'Multiply',
    col: '#b48cff',
    glow: 0x7a4cff,
    w: 7,
    fam: 'arrow',
    kinds: ARROWS,
    mods: g => ({ proj: 1, twin: by(0.6, 0.8, 1)(g) }),
    desc: g =>
      `One more arrow: a skill that shoots one shoots two, one that shoots two shoots three. The extra arrow deals ${pct(
        by(0.6, 0.8, 1)(g),
      )}% of the hit.`,
    descFor: (g, A) =>
      A.arrows
        ? `${A.name} looses ${A.arrows + 1} arrows instead of ${A.arrows}, the extra one for ${pct(
            by(0.6, 0.8, 1)(g),
          )}% of the hit.`
        : `A second arrow follows the first${A.kind === 'pierce' ? ' along the same line' : ''}, for ${pct(
            by(0.6, 0.8, 1)(g),
          )}% of the hit.`,
  },
  pierce: {
    name: 'Pierce',
    col: '#e0d8c0',
    glow: 0xa09070,
    w: 7,
    fam: 'arrow',
    kinds: ARROWS_NP,
    mods: g => ({ shape: 'pierce', len: by(4, 6, 8)(g), pierceRest: by(0.5, 0.6, 0.7)(g) }),
    desc: g =>
      `Its arrows fly on through their target and ${by(
        4,
        6,
        8,
      )(g)} m past it, hitting everything else in their path for ${pct(by(0.5, 0.6, 0.7)(g))}% of the hit.`,
    descFor: (g, A) =>
      `${A.arrows ? 'Each arrow flies' : 'The arrow flies'} on through its target and ${by(
        4,
        6,
        8,
      )(g)} m past it, hitting everything else in its path for ${pct(by(0.5, 0.6, 0.7)(g))}% of the hit.`,
  },
  // ---- Return, Fuse, Ballista: three more arrow gems
  return: {
    name: 'Return',
    col: '#d8e8c0',
    glow: 0x90a860,
    w: 6,
    fam: 'arrow',
    kinds: RETURNS,
    mods: g => ({ ret: by(0.5, 0.65, 0.8)(g) }),
    desc: g =>
      `Its arrow flies back to you after its flight, striking its target again and everything in its way for ${pct(
        by(0.5, 0.65, 0.8)(g),
      )}% of the hit. A piercing arrow turns at the end of its line.`,
    descFor: (g, A) =>
      A.kind === 'pierce'
        ? `The arrow turns at the end of its line and flies back to you, striking everything on it again for ${pct(
            by(0.5, 0.65, 0.8)(g),
          )}% of the hit.`
        : `The arrow flies back to you from its target, striking it again and everything in its way for ${pct(
            by(0.5, 0.65, 0.8)(g),
          )}% of the hit${A.kind === 'cone' ? ' (the shards stay where they burst)' : ''}.`,
  },
  fuse: {
    name: 'Fuse',
    col: '#ffd070',
    glow: 0xd09020,
    w: 6,
    fam: 'arrow',
    kinds: ARROWS,
    mods: g => ({ fuse: by(0.3, 0.35, 0.4)(g) }),
    desc: g =>
      `Each hit plants a fuse on the enemy worth ${pct(by(0.3, 0.35, 0.4)(g))}% of the hit, up to ${
        FUSE.max
      }. They all go off together ${FUSE.delay} s after the last one, in the skill's element, on everything within ${
        FUSE.r
      } m; at once if it dies.`,
  },
  ballista: {
    name: 'Ballista',
    col: '#c8a878',
    glow: 0x806040,
    w: 5,
    fam: 'arrow',
    kinds: ARROWS,
    mods: g => ({ ballista: by(0.65, 0.75, 0.85)(g), mana: BALLISTA.mana }),
    desc: g =>
      `Casting it plants a ballista at your feet instead, which fires the skill at the nearest enemy within ${
        BALLISTA.range
      } m every ${BALLISTA.gap} s for ${BALLISTA.dur} s (a skill with a cooldown: ${
        BALLISTA.cdShots
      } times over its cooldown), each shot ${pct(
        by(0.65, 0.75, 0.85)(g),
      )}% of the hit, while you do as you please. One ballista at a time. Costs ${pct(BALLISTA.mana - 1)}% more mana.`,
  },
  // ---- signature gems: each fits one skill (skills) and remakes it; one per skill (fam 'sig')
  tether: {
    name: 'Tether',
    col: '#9ac0ff',
    glow: 0x5080e0,
    w: 3,
    fam: 'sig',
    skills: { rod: 'Storm Rod' },
    mods: g => ({ tether: by(0.2, 0.3, 0.4)(g) }),
    desc: g =>
      `Each cast plants two Storm Rods, ${TETHER.gap} m apart (the second at ${pct(
        TETHER.rod2,
      )}% strength), and a line of lightning crackles between them: on every strike, ${pct(
        by(0.2, 0.3, 0.4)(g),
      )}% of it to everything the line crosses.`,
  },
  mantle: {
    name: 'Mantle',
    col: '#b8d8ec',
    glow: 0x6090b0,
    w: 3,
    fam: 'sig',
    skills: { blizzard: 'Blizzard' },
    mods: g => ({ mantle: by(2.4, 2.0, 1.6)(g), dmg: by(1.4, 1.5, 1.6)(g) }),
    desc: g =>
      `The Blizzard rages round you and moves with you. Enemies in it freeze after ${by(
        2.4,
        2.0,
        1.6,
      )(g)} s instead of 3, and it hits ${pct(by(1.4, 1.5, 1.6)(g) - 1)}% harder.`,
  },
  shower: {
    name: 'Shower',
    col: '#ff8a40',
    glow: 0xd05010,
    w: 3,
    fam: 'sig',
    skills: { meteor: 'Meteor Arrow' },
    mods: g => ({ shower: by(3, 4, 5)(g), showerShare: by(0.9, 0.85, 0.8)(g) }),
    desc: g =>
      `The Meteor Arrow comes down as ${by(3, 4, 5)(g)} smaller meteors round the spot, one after another, ${pct(
        by(0.9, 0.85, 0.8)(g),
      )}% of the hit each. The ground burns under the first.`,
  },
  comet: {
    name: 'Comet',
    col: '#ffb060',
    glow: 0xd07020,
    w: 3,
    fam: 'sig',
    skills: { vault: 'Flame Vault' },
    mods: g => ({ comet: by(0.8, 1, 1.2)(g) }),
    desc: g =>
      `You land in a burst of fire: ${pct(by(0.8, 1, 1.2)(g))}% weapon damage to everything within ${
        COMET.r
      } m, setting it alight.`,
  },
  vortex: {
    name: 'Vortex',
    col: '#7ab8e0',
    glow: 0x3078b0,
    w: 3,
    fam: 'sig',
    skills: { nova: 'Frost Nova' },
    mods: g => ({ vortex: by(7, 8, 9)(g) }),
    desc: g =>
      `The nova first drags every enemy within ${by(7, 8, 9)(g)} m to you (not bosses), then bursts on all of them.`,
  },
  miasma: {
    name: 'Miasma',
    col: '#a8c850',
    glow: 0x60901a,
    w: 3,
    fam: 'sig',
    skills: { gas: 'Gas Arrow' },
    mods: g => ({ miasma: by(0.6, 0.8, 1)(g), dmg: by(1.25, 1.3, 1.35)(g) }),
    desc: g =>
      `The cloud poisons ${pct(
        by(1.25, 1.3, 1.35)(g) - 1,
      )}% harder, and an enemy that dies in it bursts into a new, smaller cloud where it stood: ${pct(
        by(0.6, 0.8, 1)(g),
      )}% of the poison for ${MIASMA.dur} s. Up to ${MIASMA.kids} from each cloud, and from those again.`,
  },
  // ---- Cascade: one signature gem for two skills, a different thing on each (CASCADE; mods and descFor read the
  // skill)
  cascade: {
    name: 'Cascade',
    col: '#a8d0ff',
    glow: 0x5090e0,
    w: 3,
    fam: 'sig',
    skills: CASCADE_SKILLS,
    mods: (g, s) => CASCADE[s]?.mods(g) || {},
    desc: g =>
      Object.entries(CASCADE)
        .map(([s, C]) => `${CASCADE_SKILLS[s]}: ${C.desc(g)}.`)
        .join(' '),
    descFor: (g, A, s) => (CASCADE[s] ? `${cap(CASCADE[s].desc(g))}.` : 'No effect on this skill.'),
  },
  // ---- the gap fillers: signature gems for the skills no gem fitted; Beacon fits the four buffs
  cluster: {
    name: 'Cluster',
    col: '#ff9a50',
    glow: 0xd05010,
    w: 3,
    fam: 'sig',
    skills: { explode: 'Explosive Arrow' },
    mods: g => ({ cluster: by(3, 4, 5)(g), clusterShare: by(0.8, 0.75, 0.7)(g) }),
    desc: g =>
      `The arrow bursts into ${by(3, 4, 5)(g)} bomblets, one on the spot and the rest ${
        CLUSTER.ring
      } m round it, each a blast ${pct(CLUSTER.r)}% the size for ${pct(by(0.8, 0.75, 0.7)(g))}% of the hit.`,
  },
  singularity: {
    name: 'Singularity',
    col: '#c0b0ff',
    glow: 0x7050e0,
    w: 3,
    fam: 'sig',
    skills: { orb: 'Ball Lightning' },
    mods: g => ({ singularity: by(3.5, 4, 4.5)(g) }),
    desc: g =>
      `The ball drags every enemy within ${by(
        3.5,
        4,
        4.5,
      )(g)} m along with it (not bosses), held bunched round it while it drifts.`,
  },
  minefield: {
    name: 'Minefield',
    col: '#b0d0e8',
    glow: 0x5080a0,
    w: 3,
    fam: 'sig',
    skills: { trap: 'Frost Trap' },
    mods: g => ({ minefield: MINEFIELD.n, mineShare: by(0.3, 0.37, 0.45)(g) }),
    desc: g =>
      `Each cast lays ${
        MINEFIELD.n
      } smaller mines by the enemies nearest the spot (the rest in a ring round it), each ${pct(
        MINEFIELD.r,
      )}% the size and springing on its own, for ${pct(
        by(0.3, 0.37, 0.45)(g),
      )}% of the hit; a sprung mine re-arms itself once, ${MINEFIELD.rearm} s later. ${MINEFIELD.n} mines at a time.`,
  }, // (four mines that spring twice)
  // ---- Snare and Downpour: a second gem for Frost Trap, which adds an effect, and a gem for Toxic Rain
  snare: {
    name: 'Snare',
    col: '#9ad8e8',
    glow: 0x3898b8,
    w: 3,
    fam: 'sig',
    skills: { trap: 'Frost Trap' },
    mods: g => ({ snare: by(5, 6, 7)(g), dmg: by(1.25, 1.3, 1.35)(g) }),
    desc: g =>
      `When the trap springs, it first drags every enemy within ${by(
        5,
        6,
        7,
      )(g)} m onto it (not bosses), so the whole pack is caught in the blast and frozen. The blast hits ${pct(
        by(1.25, 1.3, 1.35)(g) - 1,
      )}% harder.`,
  },
  downpour: {
    name: 'Downpour',
    col: '#7ab86a',
    glow: 0x3a7a30,
    w: 3,
    fam: 'sig',
    skills: { rain: 'Toxic Rain' },
    mods: g => ({ downpour: by(0.7, 0.8, 0.9)(g) }),
    desc: g =>
      `Twice the rain: 6 waves instead of 3, each ${pct(
        by(0.7, 0.8, 0.9)(g),
      )}% of a wave, and they follow the enemy nearest the spot as it moves.`,
  },
  beacon: {
    name: 'Beacon',
    col: '#ffe08a',
    glow: 0xd0a020,
    w: 3,
    fam: 'sig',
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
    mods: g => ({ beacon: by(8, 10, 12)(g) }),
    desc: g => `The buff also covers every ally within ${by(8, 10, 12)(g)} m, as long and as strong.`,
  },
  // ---- the warrior's signature gems (cls: they drop for warriors only, pickGem): one for each of his skills, Rally
  // for his buffs
  sunder: {
    name: 'Sunder',
    col: '#d8c0a0',
    glow: 0x907050,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { heavy: 'Heavy Strike' },
    mods: g => ({ sunder: by(0.5, 0.6, 0.7)(g), dmg: by(1.2, 1.25, 1.3)(g) }),
    desc: g =>
      `It hits ${pct(by(1.2, 1.25, 1.3)(g) - 1)}% harder and cracks the enemy's armour: ${pct(
        by(0.5, 0.6, 0.7)(g),
      )}% less armour for ${SUNDER.dur} s.`,
  },
  concussion: {
    name: 'Concussion',
    col: '#e8e0c0',
    glow: 0xa09060,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { bash: 'Shield Bash' },
    mods: g => ({ concussion: by(0.5, 0.75, 1)(g), dmg: by(1.4, 1.5, 1.6)(g) }),
    desc: g =>
      `The bash hits ${pct(by(1.4, 1.5, 1.6)(g) - 1)}% harder and its stun lasts ${pct(
        by(0.5, 0.75, 1)(g),
      )}% longer, and every enemy within ${CONCUSSION.r} m of the target is stunned for half as long.`,
  },
  aftershock: {
    name: 'Aftershock',
    col: '#c8a070',
    glow: 0x806030,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { slam: 'Ground Slam' },
    mods: g => ({ aftershock: by(0.4, 0.5, 0.6)(g) }),
    desc: g =>
      `A second tremor ${AFTERSHOCK.delay} s after the slam, over the same ground, for ${pct(
        by(0.4, 0.5, 0.6)(g),
      )}% of the hit.`,
  },
  rally: {
    name: 'Rally',
    col: '#f0d890',
    glow: 0xb09040,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: {
      wall: 'Shield Wall',
      warcry: 'War Cry',
      riposte: 'Riposte',
      unbreakable: 'Unbreakable',
      berserk: 'Berserker Rage',
      roar: 'Bedrock Roar',
    },
    mods: g => ({ zoneDur: by(1.4, 1.55, 1.7)(g) }),
    desc: g => `The buff lasts ${pct(by(1.4, 1.55, 1.7)(g) - 1)}% longer.`,
  },
  widearc: {
    name: 'Wide Arc',
    col: '#f0c8a0',
    glow: 0xa07040,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { cleave: 'Cleave' },
    mods: g => ({ widearc: 1, area: by(1.2, 1.27, 1.35)(g) }),
    desc: g => `The sweep goes all the way round you, ${pct(by(1.2, 1.27, 1.35)(g) - 1)}% wider.`,
  },
  shockwave: {
    name: 'Shockwave',
    col: '#d0b890',
    glow: 0x806040,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { leap: 'Leap Slam' },
    mods: g => ({ shockwave: by(0.5, 0.7, 0.9)(g), dmg: by(1.35, 1.45, 1.55)(g) }),
    desc: g =>
      `The landing hits ${pct(by(1.35, 1.45, 1.55)(g) - 1)}% harder and staggers every enemy it hits for ${by(
        0.5,
        0.7,
        0.9,
      )(g)} s.`,
  },
  cyclone: {
    name: 'Cyclone',
    col: '#e0d0b0',
    glow: 0x908060,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { whirl: 'Whirlwind' },
    mods: g => ({ cyclone: by(1, 2, 3)(g), mana: 1.3 }),
    desc: g =>
      `${by(1, 2, 3)(g)} more spin${by(1, 2, 3)(g) > 1 ? 's' : ''} at the same damage; it costs 30% more mana.`,
  },
  headsman: {
    name: 'Headsman',
    col: '#c04040',
    glow: 0x801010,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { execute: 'Execute' },
    mods: g => ({ headsman: by(0.1, 0.15, 0.2)(g), headsmanMp: by(10, 15, 20)(g), dmg: by(1.25, 1.3, 1.35)(g) }),
    desc: g =>
      `Execute hits ${pct(by(1.25, 1.3, 1.35)(g) - 1)}% harder, its killing blow lands on enemies under ${pct(
        0.35 + by(0.1, 0.15, 0.2)(g),
      )}% life, and a kill with it restores ${by(10, 15, 20)(g)} mana.`,
  },
  trample: {
    name: 'Trample',
    col: '#c8b8a0',
    glow: 0x806850,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { charge: 'Shield Charge' },
    mods: g => ({ trample: 1, trampleStun: by(0.5, 0.75, 1)(g) }),
    desc: g => `Every enemy you run through takes the full hit and is stunned for ${by(0.5, 0.75, 1)(g)} s.`,
  },
  counter: {
    name: 'Counter',
    col: '#b8c8d8',
    glow: 0x607890,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { riposte: 'Riposte' },
    mods: g => ({ counter: by(1, 1.2, 1.4)(g) }),
    desc: g => `Your riposte also stuns the attacker for ${by(1, 1.2, 1.4)(g)} s.`,
  },
  // ---- Earthbreaker's (docs/warrior-paths.md §7): one for each of its skills; Rally also fits Bedrock Roar
  longfault: {
    name: 'Long Fault',
    col: '#d8b070',
    glow: 0x907040,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { fault: 'Fault Line' },
    mods: g => ({ faultLen: by(0.4, 0.5, 0.6)(g), dmg: by(1.25, 1.3, 1.35)(g) }),
    desc: g =>
      `The crack runs ${pct(by(0.4, 0.5, 0.6)(g))}% further and hits ${pct(by(1.25, 1.3, 1.35)(g) - 1)}% harder.`,
  },
  deeptremor: {
    name: 'Deep Tremor',
    col: '#c09060',
    glow: 0x805028,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { tremor: 'Tremor' },
    mods: g => ({ deepTremor: by(0.6, 0.75, 0.9)(g) }),
    desc: g => `The eruption hits ${pct(by(0.6, 0.75, 0.9)(g))}% harder.`,
  },
  magma: {
    name: 'Magma',
    col: '#ff8a3a',
    glow: 0xd04a10,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { rift: 'Molten Rift' },
    mods: g => ({ magma: by(2, 3, 4)(g) }),
    desc: g => `The ground stays molten ${by(2, 3, 4)(g)} s longer.`,
  },
  impale: {
    name: 'Impale',
    col: '#b8a888',
    glow: 0x706048,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { spires: 'Spire Wave' },
    mods: g => ({ impale: by(0.3, 0.5, 0.7)(g), dmg: by(1.35, 1.45, 1.55)(g) }),
    desc: g => `The spikes hit ${pct(by(1.35, 1.45, 1.55)(g) - 1)}% harder and stun ${by(0.3, 0.5, 0.7)(g)} s longer.`,
  },
  cataclysm: {
    name: 'Cataclysm',
    col: '#e0c070',
    glow: 0xa08030,
    w: 3,
    fam: 'sig',
    cls: 'warrior',
    skills: { titan: "Titan's Fall" },
    mods: g => ({ cataclysm: by(1, 2, 3)(g) }),
    desc: g => `${by(1, 2, 3)(g)} more aftershock${by(1, 2, 3)(g) > 1 ? 's' : ''} after the maul falls.`,
  },
  // ---- the warrior's might gems ("give the warrior a second gem family" after the gem balance found
  // his second socket useless, every attack of his fitting one signature gem only): general gems for all his attacks
  // (fam 'might', any number a skill, WARRIOR_HITS), on the hooks of the set-aside stat gems (Brutality's dmg, Siphon's
  // leech, Haste's cd and cast, Echo) and Cull's own (Sim.damage)
  savagery: {
    name: 'Savagery',
    col: '#e0603a',
    glow: 0xb03010,
    w: 5,
    fam: 'might',
    cls: 'warrior',
    kinds: WARRIOR_HITS,
    mods: g => ({ dmg: 1 + by(0.3, 0.4, 0.5)(g), mana: 1.15 }),
    desc: g => `+${pct(by(0.3, 0.4, 0.5)(g))}% damage. Costs 15% more mana.`,
  },
  bloodthirst: {
    name: 'Bloodthirst',
    col: '#d8304a',
    glow: 0x901020,
    w: 5,
    fam: 'might',
    cls: 'warrior',
    kinds: WARRIOR_HITS,
    mods: g => ({ leech: by(1.5, 2, 2.5)(g) }),
    desc: g =>
      `Each hit heals ${by(1.5, 2, 2.5)(g)}% of your maximum life (a third of that from bosses and guardians).`,
  },
  momentum: {
    name: 'Momentum',
    col: '#f0a040',
    glow: 0xc07010,
    w: 5,
    fam: 'might',
    cls: 'warrior',
    kinds: WARRIOR_HITS,
    mods: g => ({ cd: 1 - by(0.25, 0.3, 0.35)(g), cast: 1 - by(0.1, 0.13, 0.16)(g) }),
    desc: g =>
      `Cooldown ${pct(by(0.25, 0.3, 0.35)(g))}% shorter. A skill with no cooldown strikes ${pct(
        by(0.1, 0.13, 0.16)(g),
      )}% faster.`,
  },
  reverb: {
    name: 'Reverberation',
    col: '#b8a0e0',
    glow: 0x7050b0,
    w: 5,
    fam: 'might',
    cls: 'warrior',
    kinds: WARRIOR_HITS,
    not: new Set(['leap', 'charge']),
    notText: 'nor the leap and the charge',
    mods: g => ({ echo: by(0.3, 0.4, 0.5)(g) }),
    desc: g => `${pct(by(0.3, 0.4, 0.5)(g))}% chance the skill strikes again by itself a moment later, for free.`,
  },
  cull: {
    name: 'Cull',
    col: '#a82830',
    glow: 0x701018,
    w: 5,
    fam: 'might',
    cls: 'warrior',
    kinds: WARRIOR_HITS,
    mods: g => ({ cull: by(0.2, 0.25, 0.3)(g) }),
    desc: g =>
      `A hit that leaves an enemy under ${pct(by(0.2, 0.25, 0.3)(g))}% of its life kills it outright (not bosses).`,
  },
  // ---- reaction gems: one for each element, for every skill of that element that hits enemies (el, HITS); each plays
  // on the statuses the skills leave
  shatter: {
    name: 'Shatter',
    col: '#d0f0ff',
    glow: 0x70b8e0,
    w: 4,
    fam: 'react',
    el: 'frost',
    kinds: HITS,
    mods: g => ({ shatter: by(0.45, 0.55, 0.65)(g) }),
    desc: g =>
      `Its hits on a chilled or frozen enemy deal ${pct(
        by(0.45, 0.55, 0.65)(g),
      )}% more. A frozen enemy it kills bursts into shards that chill everything within ${SHATTER.r} m.`,
  },
  wildfire: {
    name: 'Wildfire',
    col: '#ffa030',
    glow: 0xe06010,
    w: 4,
    fam: 'react',
    el: 'fire',
    kinds: HITS,
    mods: g => ({ wildfire: by(3, 3.5, 4)(g), dmg: by(1.2, 1.25, 1.3)(g) }),
    desc: g =>
      `It hits ${pct(
        by(1.2, 1.25, 1.3)(g) - 1,
      )}% harder, and an enemy that dies while burning from it passes its burn, as hot and for a full ${
        WILDFIRE.dur
      } s, to every enemy within ${by(3, 3.5, 4)(g)} m.`,
  },
  overload: {
    name: 'Overload',
    col: '#eae4ff',
    glow: 0x9080ff,
    w: 4,
    fam: 'react',
    el: 'lightning',
    kinds: HITS,
    mods: g => ({ overload: by(1.2, 1.5, 1.8)(g) }),
    desc: g =>
      `Its hits Shock (one stack). At ${OVERLOAD.at} stacks the enemy discharges: ${pct(
        by(1.2, 1.5, 1.8)(g),
      )}% of the hit to everything within ${OVERLOAD.r} m, and the stacks are spent.`,
  },
  rot: {
    name: 'Rot',
    col: '#c8d060',
    glow: 0x7a8a18,
    w: 4,
    fam: 'react',
    el: 'poison',
    kinds: HITS,
    not: new Set(['gas']),
    notText: 'nor Gas Arrow, which only poisons',
    mods: g => ({ rot: by(0.08, 0.1, 0.12)(g) }),
    desc: g =>
      `Its hits deal ${pct(by(0.08, 0.1, 0.12)(g))}% more for every stack of poison on the enemy (+${pct(
        by(0.08, 0.1, 0.12)(g) * ROT.cap,
      )}% at the cap of ${ROT.cap}).`,
  },
};

export const FRENZY = { dur: 4, max: 5 };
export const ECHO_DELAY = 0.35;
export const LOW_LIFE = 0.35;
// the warrior's gems: a Sunder's seconds; a Concussion's spread; an Aftershock's delay; how far either side of a
// charge's run it hits
export const SUNDER = { dur: 4 };
export const CONCUSSION = { r: 2 };
export const AFTERSHOCK = { delay: 0.7 };
export const CHARGE_W = 1.3;

export const NO_GEMS = Object.freeze({
  dmg: 1,
  mana: 1,
  cd: 1,
  cast: 1,
  area: 1,
  proj: 0,
  twin: 0,
  status: 1,
  zoneDur: 1,
  low: 0,
  full: 0,
  leech: 0,
  nth: 0,
  echo: 0,
  frenzy: 0,
  sunder: 0,
  concussion: 0,
  aftershock: 0,
  widearc: 0,
  shockwave: 0,
  cyclone: 0,
  headsman: 0,
  headsmanMp: 0,
  trample: 0,
  trampleStun: 0,
  counter: 0,
  faultLen: 0,
  deepTremor: 0,
  magma: 0,
  impale: 0,
  cataclysm: 0,
  shape: null,
  len: 0,
  pierceRest: 0,
  cull: 0,
  waves: 0,
  share: 0,
  salvo: 0,
  chain: 0,
  chainShare: 0,
  charge: 0,
  blast: 0,
  blastR: 0,
  potency: 0,
  tempoCd: 0,
  tempoRamp: 0,
  tether: 0,
  mantle: 0,
  shower: 0,
  showerShare: 0,
  comet: 0,
  vortex: 0,
  miasma: 0,
  shatter: 0,
  wildfire: 0,
  overload: 0,
  rot: 0,
  cluster: 0,
  clusterShare: 0,
  singularity: 0,
  minefield: 0,
  mineShare: 0,
  beacon: 0,
  ret: 0,
  fuse: 0,
  ballista: 0,
  snare: 0,
  downpour: 0,
}); // (the transform gems' keys)

// Which gem families are in the game: the stat gems (no fam; 'stat' here), the shape and the strike gems are set aside
// until asked for; the signature and the arrow gems are in play. A gem of a family not in GEM_FAMS_LIVE doesn't drop
// (pickGem), isn't in Mira's test stock (devStock), can't be set into a skill (gemOp; the picker: "Set aside for now")
// and the guide leaves it out. One already in a bag or a socket stays where it is, so a save loses nothing, but does
// nothing (gemMods skips it; its tooltip and its socket say so; it comes out of the socket as usual). The checks and
// the balance bot switch every family on. To bring them back: add the families here.
// (react: the reaction gems, in play)
export const GEM_FAMS = ['stat', 'shape', 'strike', 'arrow', 'sig', 'react', 'might'];
export const GEM_FAMS_LIVE = new Set(['sig', 'arrow', 'react', 'might']);

export const gemLive = id => {
  const D = GEMS[id];
  return !!D && GEM_FAMS_LIVE.has(D.fam || 'stat');
};

export const liveGems = () => Object.keys(GEMS).filter(gemLive);
// a skill's socketed gems (an array with nulls) folded into one modifier object: multipliers multiply, a shape's keys
// are set (one shape per skill: gemOp refuses a second), the rest add. s: the skill they sit in, for a gem that reads
// it (Cascade)
const MUL = new Set(['dmg', 'mana', 'cd', 'cast', 'area', 'status', 'zoneDur']);
const SET = new Set(['shape', 'len', 'pierceRest', 'waves', 'share', 'salvo', 'chainShare', 'blastR']);

export function gemMods(list, s) {
  if (!list?.some(Boolean)) return NO_GEMS;
  const G = { ...NO_GEMS };
  // (a set-aside gem does nothing)
  for (const item of list) {
    const D = item && GEMS[gemId(item)];
    if (!D || !gemLive(gemId(item))) continue;
    const M = D.mods(item.g || 1, s);
    for (const [key, value] of Object.entries(M)) {
      if (MUL.has(key)) {
        G[key] *= value;
      } else if (SET.has(key)) {
        G[key] = value;
      } else if (key === 'nth') G[key] = G[key] ? Math.min(G[key], value) : value;
      else G[key] += value;
    }
  }
  return G;
}

// does a gem do anything on a skill of that kind (a stat gem: always); a gem's family (null for a stat gem) a gem tied
// to kinds of skill (the arrow and reaction gems) is for the class whose skills those are: an archer's Multiply does
// nothing on a warrior's sword (ACTIVE read at call time, so the import cycle is safe)
// (el: the skill's element, a Potency gem needs one, a reaction gem its own; s: the skill, a signature gem fits one, a
// reaction gem skips those in `not`)
export const gemFits = (id, kind, el, s) => {
  const D = GEMS[id];
  return (
    !!D &&
    (!D.kinds || (D.kinds.has(kind) && (!s || !ACTIVE[s] || ACTIVE[s].cls === (D.cls || 'archer')))) &&
    !(D.needEl && !el) &&
    (!D.el || D.el === el) &&
    !(D.not && D.not.has(s)) &&
    (!D.skills || !!D.skills[s])
  );
};

export const gemFam = item => GEMS[gemId(item)]?.fam || null;
const listOf = names =>
  names.length > 2 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names.join(' and ');

export const gemWhere = id => {
  const D = GEMS[id];
  const kinds = D?.kinds;
  if (D?.skills) return listOf(Object.values(D.skills)) + ' only';
  if (D?.el) {
    return `${D.el} skills that hit enemies (not the buffs${D.notText ? ', ' + D.notText : ''})`;
  }
  if (kinds === WARRIOR_HITS) {
    return `the warrior's attacks (not his buffs${D.notText ? ', ' + D.notText : ''})`;
  }
  if (kinds === ARROWS) return 'skills that shoot arrows at enemies';
  if (kinds === RETURNS) return 'skills that shoot one arrow at an enemy, and the piercing shots';
  if (kinds === ARROWS_NP) {
    return 'skills that shoot arrows at enemies (not ones that pierce already)';
  }
  if (kinds === SHOT) return 'skills that fire one arrow at an enemy';
  if (kinds === ARROW) return 'arrow and area skills (not zones, buffs or the orb)';
  return D?.needEl ? 'skills with an element (fire, lightning, poison or frost)' : 'any skill';
};

// what a gem does on this skill, for its tooltip (a general gem reads the skill; the rest say the same everywhere)
// (s: the skill's id, for a gem that reads it)
export const gemDescFor = (item, A, s) => {
  const D = GEMS[gemId(item)];
  if (D) return D.descFor && A ? D.descFor(item.g || 1, A, s) : D.desc(item.g || 1);
  return '';
};

// gems that no longer exist, in old saves and stashes: swapped for what replaced them (Sim.restore, cleanStash)
export const GEM_RENAMES = {
  ember: 'potency',
  rime: 'potency',
  spark: 'potency',
  blight: 'potency',
  crystal: 'charge',
};

export const migrateGem = item => {
  const id = item?.slot === 'gem' && item.base?.startsWith('gem_') ? item.base.slice(4) : null;
  const to = id && GEM_RENAMES[id];
  return to ? { ...genGem(to, item.g || 1), uid: item.uid } : item;
};

export const gemId = item => (item?.slot === 'gem' && item.base?.startsWith('gem_') ? item.base.slice(4) : null);
export const isGem = item => !!gemId(item) && !!GEMS[gemId(item)];
export const isSocketItem = item => item?.slot === 'socket' && (item.base === 'socket1' || item.base === 'socket2');

export const gemDesc = item => {
  const D = GEMS[gemId(item)];
  return D ? D.desc(item.g || 1) : '';
};

export const gemGradeName = item => GRADES[Math.max(1, Math.min(3, item?.g | 0)) - 1];
let uidN = 0;
const uid = () => 'g' + Date.now().toString(36) + (uidN++).toString(36);

export const genGem = (id, g = 1) => {
  const D = GEMS[id];
  if (!D) return null;
  g = Math.max(1, Math.min(3, g | 0));
  return {
    uid: uid(),
    base: 'gem_' + id,
    slot: 'gem',
    cls: 'any',
    name: `${D.name} Gem`,
    rarity: g,
    lvl: 1,
    g,
    qty: 1,
    stats: {},
    mods: {},
    value: GEM_VALUE[g - 1],
  };
};

export const SOCKETS = {
  socket1: {
    name: 'Gem Socket I',
    col: '#c8ccd4',
    glow: 0x8090a0,
    desc: "Opens a skill's first gem socket. Use it in the Skills window.",
  },
  socket2: {
    name: 'Gem Socket II',
    col: '#d8b060',
    glow: 0xa07820,
    desc: "Opens a skill's second gem socket (it needs the first). Use it in the Skills window.",
  },
};

export const genSocket = (n, qty = 1) => ({
  uid: uid(),
  base: 'socket' + n,
  slot: 'socket',
  cls: 'any',
  name: SOCKETS['socket' + n].name,
  rarity: 0,
  lvl: 1,
  qty: Math.max(1, Math.min(qty | 0, SOCKET_STACK)),
  stats: {},
  mods: {},
  value: 0,
});

// which class a gem is for: its own cls, else the archer's for one tied to arrow skills, elements or his skills; null:
// anyone's
export const gemCls = D => D.cls || (D.skills || D.el || D.kinds ? 'archer' : null);
export const gemsFor = cls => liveGems().filter(k => !cls || !gemCls(GEMS[k]) || gemCls(GEMS[k]) === cls);

// (the gems in play, by weight)
export const pickGem = (cls = null) => {
  const ids = gemsFor(cls);
  let r = Math.random() * ids.reduce((a, k) => a + GEMS[k].w, 0);
  for (const k of ids) {
    if ((r -= GEMS[k].w) <= 0) return k;
  }
  return ids[0] || 'brutality';
};

// a dropped gem's grade: by the level it drops at, a step up (boost) from guardians and bosses
export function gemGrade(ilvl, boost = 0) {
  const r = Math.random();
  let g;
  if (ilvl < 12) {
    g = 1;
  } else if (ilvl < 25) {
    if (r < 0.35) {
      g = 2;
    } else {
      g = 1;
    }
  } else if (r < 0.25) {
    g = 3;
  } else if (r < 0.7) {
    g = 2;
  } else {
    g = 1;
  }
  return Math.min(GRADE_CAP, g + boost); // (GRADE_CAP: only grade I for now)
}

// what drops where: a gem's chance (bosses: always, and a second), the sockets' chances, a grade step up
export const GEM_DROP = {
  creature: { gem: 0.006, s1: 0.004, s2: 0 },
  elite: { gem: 0.03, s1: 0.02, s2: 0.008 },
  wood: { gem: 0.04, s1: 0.03, s2: 0 },
  iron: { gem: 0.1, s1: 0.08, s2: 0.02 },
  stone: { gem: 0.35, s1: 0.4, s2: 0.1 },
  mini: { gem: 0.6, s1: 0.5, s2: 0.2, boost: 1 },
  boss: { gem: 1, gem2: 0.35, s1: 1, s2: 0.5, boost: 1 },
};

// (cls: the player's, so a warrior finds warrior gems and an archer archer gems)
export function gemDrops(kind, ilvl, cls = null) {
  const T = GEM_DROP[kind];
  if (!T) return [];
  const out = [];
  if (Math.random() < T.gem) {
    out.push({ item: genGem(pickGem(cls), gemGrade(ilvl, T.boost || 0)) });
  }
  if (T.gem2 && Math.random() < T.gem2) {
    out.push({ item: genGem(pickGem(cls), gemGrade(ilvl, T.boost || 0)) });
  }
  if (Math.random() < T.s1) out.push({ item: genSocket(1) });
  if (T.s2 && Math.random() < T.s2) out.push({ item: genSocket(2) });
  return out;
}

// A dev server's test stock: on a RAVENHOLD_DEV=1 server Mira the Herbalist also sells both sockets and every gem in
// every grade, DEV_PRICE gold each, listed after her six bottles (shared/sim/items.js buy; the client lists them when
// the welcome message says dev). buyPrice (shared/items.js) is DEV_PRICE for gems and sockets: no real shop sells them.
export const DEV_PRICE = 10;
// The gem trader: Idony the Lapidary, by the stall east of the well (shared/world.js VENDORS, kind 'gems'). tradeGems:
// three gems of any kind or grade, in play or set aside, for one gem: a kind in play chosen by drop weight, never one
// of the three handed in (unless they are all there is), at the lowest of their grades (Sim.gemOp 'trade').
export const TRADE = { n: 3 };

// (cls: the trader's customer, so the new gem is one of their class's)
export function tradeGems(gems, cls = null) {
  const out = new Set(gems.map(gemId));
  let ids = gemsFor(cls).filter(k => !out.has(k));
  if (!ids.length) ids = gemsFor(cls);
  let r = Math.random() * ids.reduce((a, k) => a + GEMS[k].w, 0);
  let kind = ids[ids.length - 1];
  for (const k of ids) {
    if ((r -= GEMS[k].w) <= 0) {
      kind = k;
      break;
    }
  }
  // (never above the grade cap)
  return genGem(kind, Math.min(GRADE_CAP, ...gems.map(g => Math.max(1, Math.min(3, g.g | 0)))));
}

// (the gems in play, at the grades in play)
export const devStock = () => [
  genSocket(1),
  genSocket(2),
  ...liveGems().flatMap(id => liveGrades().map(g => genGem(id, g))),
];
