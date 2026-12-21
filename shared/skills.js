// Classes, active skill trees, passive tree, and derived character stats.
import { SLOTS, forged, isJewel, implicitOf, SETS, setCounts, RES_CAP } from './items.js';

export const CLASSES = {
  // (Strength now gives life, 1 a point, so a class's own life is lower by what its Strength gives: warrior 120 + 14 a
  // level was, archer 90 + 10; and the archer's Dexterity grows slower now each point counts for more: [15, 1.5] was)
  warrior: {
    name: 'Warrior',
    apsMul: 0.8,
    life: 105,
    lifeLvl: 12.5,
    mana: 60,
    manaLvl: 5,
    armor: 6,
    attr: { str: [15, 1.5], dex: [8, 0.5], int: [5, 0.3] },
    desc: 'Two-handed swords and hammers, or a sword and shield. Close-quarters brawler.',
  },
  archer: {
    name: 'Archer',
    life: 82,
    lifeLvl: 9.5,
    mana: 80,
    manaLvl: 7,
    armor: 3,
    attr: { str: [8, 0.5], dex: [10, 0.6], int: [10, 1] },
    desc: 'Bows and crossbows. Strikes from range, kites and evades.',
  },
};

// Attributes: Strength, Dexterity, Intelligence. Each class starts with some and gains more every level (CLASSES.attr:
// [at level 1, per level]); gear and the passive tree add more. Each has a main use and a smaller one, so none is
// wasted on either class. Per point:
export const ATTR = {
  // (rebalanced a level-42 archer was far too strong; growth per level and the effects per point both lowered)
  str: {
    name: 'Strength',
    life: 1,
    armorPct: 0.4,
    meleeDmg: 0.2,
    desc: '+1 maximum Life; +0.4% Armour; +0.2% damage with melee weapons',
  },
  dex: {
    name: 'Dexterity',
    rangedDmg: 0.5,
    asPct: 0.04,
    crit: 0.02,
    desc: '+0.5% damage with bows and crossbows; +0.04% Attack Speed and +0.02% Critical Chance',
  },
  int: {
    name: 'Intelligence',
    elDmg: 0.25,
    mana: 1,
    manaRegen: 0.02,
    desc: '+0.25% Fire, Lightning, Poison and Frost damage; +1 maximum Mana and +0.02 Mana per second',
  },
};

// kind: single (needs enemy target), selfAoe (around caster), groundAoe (at location), leap (jump to location),
//       buff (self), multishot (cone of arrows at target dir), barrage (many arrows at one target)
export const ACTIVE = {
  // warrior
  // ---- the warrior (docs/warrior-paths.md).
  // Heavy Strike is his root; from level 2 each path level offers a Bulwark skill (life, armour, stuns, a riposte) or a
  // Fury skill (damage, attack and movement speed, reach); two picks of a path give its mastery, three its level-20
  // skill (like the archer's elements)
  heavy: {
    cls: 'warrior',
    name: 'Heavy Strike',
    kind: 'single',
    windup: 0.4,
    req: 1,
    mana: 6,
    cd: 0,
    mult: 1.6,
    per: 0.15,
    desc: 'A crushing blow against one enemy.',
    tier: 0,
    col: 0,
  },
  // Bulwark
  bash: {
    cls: 'warrior',
    el: 'bulwark',
    path: 2,
    name: 'Shield Bash',
    kind: 'single',
    windup: 0.3,
    mana: 8,
    cd: 6,
    mult: 1.3,
    per: 0.12,
    stun: 1,
    desc: 'Slam your shield, or your pommel, into one enemy: a hard hit that stuns it for 1 s.',
  },
  slam: {
    cls: 'warrior',
    el: 'bulwark',
    path: 5,
    name: 'Ground Slam',
    kind: 'selfAoe',
    windup: 0.45,
    mana: 14,
    cd: 2.5,
    mult: 1.9,
    per: 0.12,
    radius: 4.2,
    stun: 0.6,
    desc: 'Smash the ground: every enemy around you is hit and staggered for 0.6 s.',
  },
  // (cd 4, mult 1.4 until, a playtest of all seven builds: Bulwark took 44-78 s over an elite or a boss at level
  // 16-21, the others 10-53 s, and had nothing to hit with between Heavy Strikes)
  wall: {
    cls: 'warrior',
    el: 'bulwark',
    path: 8,
    name: 'Shield Wall',
    kind: 'buff',
    mana: 18,
    cd: 18,
    dur: 8,
    buff: { armorPct: 50, lifePct: 20 },
    per: 0.1,
    imbue: { stun: 0.5, stunChance: 15 },
    desc: 'For 8 s, half again your armour and a fifth more life. While it lasts, your hits have a 15% chance to stun for 0.5 s.',
  },
  riposte: {
    cls: 'warrior',
    el: 'bulwark',
    path: 11,
    name: 'Riposte',
    kind: 'buff',
    mana: 16,
    cd: 15,
    dur: 6,
    buff: { thorns: 150 },
    per: 0.1,
    imbue: { stun: 0.6, stunChance: 25 },
    desc: 'For 6 s every blow that lands on you is answered: the attacker takes 150% of your weapon damage. While it lasts, your hits and its answers have a 25% chance to stun for 0.6 s.',
  }, // (thorns 60 until, a playtest of all seven builds: Riposte dealt about 6% of Bulwark's damage against an elite)
  charge: {
    cls: 'warrior',
    el: 'bulwark',
    path: 15,
    name: 'Shield Charge',
    kind: 'charge',
    mana: 16,
    cd: 8,
    mult: 1.5,
    per: 0.13,
    range: 9,
    stun: 1.2,
    share: 0.5,
    desc: 'Charge an enemy up to 9 m away: it takes the hit and is stunned for 1.2 s; enemies you run through take half.',
  },
  unbreakable: {
    cls: 'warrior',
    el: 'bulwark',
    path: 20,
    name: 'Unbreakable',
    kind: 'buff',
    mana: 30,
    cd: 30,
    dur: 8,
    buff: { dr: 40, regenPct: 4 },
    per: 0.08,
    imbue: { stun: 0.5, stunChance: 15 },
    desc: 'For 8 s you take 40% less damage from everything and regain 4% of your life every second. While it lasts, your hits have a 15% chance to stun for 0.5 s.',
  },
  // Fury
  cleave: {
    cls: 'warrior',
    el: 'fury',
    path: 2,
    name: 'Cleave',
    kind: 'selfAoe',
    mana: 8,
    cd: 0,
    mult: 1.1,
    per: 0.1,
    radius: 3,
    arc: true,
    imbue: { ign: 15 },
    desc: 'Sweep your weapon through all enemies in front of you. 15% chance to set them burning.',
  },
  leap: {
    cls: 'warrior',
    el: 'fury',
    path: 5,
    name: 'Leap Slam',
    kind: 'leap',
    mana: 16,
    cd: 5,
    mult: 1.2,
    per: 0.1,
    radius: 3,
    range: 9,
    imbue: { ign: 35 },
    desc: 'Leap to a spot and slam down, hitting enemies where you land. 35% chance to set them burning.',
  },
  warcry: {
    cls: 'warrior',
    el: 'fury',
    path: 8,
    name: 'War Cry',
    kind: 'buff',
    mana: 18,
    cd: 18,
    dur: 8,
    buff: { dmgPct: 20, asPct: 15, msPct: 15, dr: 15 },
    per: 0.1,
    imbue: { ign: 15 },
    desc: 'Roar: for 8 s you hit harder, swing faster, run faster and take 15% less damage. While it lasts, your hits have a 15% chance to set enemies burning. In a party, it also rallies the members within 15 m with half of it.',
  },
  whirl: {
    cls: 'warrior',
    el: 'fury',
    path: 11,
    name: 'Whirlwind',
    kind: 'selfAoe',
    mana: 25,
    cd: 2,
    mult: 0.75,
    per: 0.07,
    radius: 3.6,
    hits: 3,
    imbue: { ign: 10 },
    desc: 'Spin with your weapon, hitting all nearby enemies three times. Each hit has a 10% chance to set them burning.',
  },
  execute: {
    cls: 'warrior',
    el: 'fury',
    path: 15,
    name: 'Execute',
    kind: 'single',
    windup: 0.4,
    mana: 12,
    cd: 8,
    mult: 1.8,
    per: 0.15,
    execute: { below: 0.35, bonus: 1 },
    imbue: { ign: 40 },
    desc: 'A killing blow: double damage against an enemy under 35% life, and a kill with it ends its cooldown. 40% chance to set it burning.',
  },
  berserk: {
    cls: 'warrior',
    el: 'fury',
    path: 20,
    name: 'Berserker Rage',
    kind: 'buff',
    mana: 30,
    cd: 30,
    dur: 10,
    buff: { dmgPct: 50, asPct: 30, msPct: 20 },
    per: 0.08,
    leech: 0.15,
    imbue: { ign: 25 },
    desc: 'For 10 s: half again your damage, a third faster swings, a fifth faster feet, and your hits heal you for 15% of their damage. While it lasts, your hits have a 25% chance to set enemies burning.',
  },
  // Earthbreaker (docs/warrior-paths.md): slams that split the ground. fissure: a crack along the aim (len m long,
  // width m either side), each enemy hit as it reaches it; erupt: the ground bursts again where the slam fell (delay s,
  // r m, mult of the hit); wave: Spire Wave's spikes run out at wave m/s; quakeEcho (a buff stat, Bedrock Roar): each
  // Earthbreaker cast sends an aftershock where it hit; shocks: Titan's Fall's aftershocks
  fault: {
    cls: 'warrior',
    el: 'quake',
    path: 2,
    name: 'Fault Line',
    kind: 'fissure',
    windup: 0.35,
    mana: 9,
    cd: 0,
    mult: 1.05,
    per: 0.1,
    len: 10,
    width: 1.2,
    desc: 'Slam the ground and split it towards an enemy: everything in a 10 m line is hit.',
  },
  tremor: {
    cls: 'warrior',
    el: 'quake',
    path: 5,
    name: 'Tremor',
    kind: 'selfAoe',
    windup: 0.45,
    mana: 14,
    cd: 5,
    mult: 1.0,
    per: 0.09,
    radius: 4,
    erupt: { delay: 1.0, mult: 1.6, r: 4.5 },
    imbue: { shock: 1, shockChance: 25 },
    desc: 'Slam the ground: everything around you is hit, and a second later the ground erupts again, harder. Each hit has a 25% chance to Shock.',
  },
  roar: {
    cls: 'warrior',
    el: 'quake',
    path: 8,
    name: 'Bedrock Roar',
    kind: 'buff',
    mana: 18,
    cd: 18,
    dur: 8,
    buff: { armorPct: 30, quakeEcho: 40 },
    per: 0.1,
    desc: 'Roar: for 8 s a third more armour, and each of your Earthbreaker skills sends an aftershock where it hits.',
  },
  rift: {
    cls: 'warrior',
    el: 'quake',
    path: 11,
    name: 'Molten Rift',
    kind: 'groundAoe',
    windup: 0.45,
    mana: 20,
    cd: 6,
    mult: 1.3,
    per: 0.11,
    radius: 3.5,
    range: 10,
    delay: 0.45,
    melee: true,
    imbue: { ign: 60 },
    after: { k: 'fire', r: 3.5, dur: 4, tick: 0.5, mult: 0.2 },
    desc: 'Split the ground under a spot: molten rock bursts up, and the ground burns for 4 s, setting enemies alight.',
  },
  spires: {
    cls: 'warrior',
    el: 'quake',
    path: 15,
    name: 'Spire Wave',
    kind: 'selfAoe',
    windup: 0.4,
    mana: 22,
    cd: 8,
    mult: 1.5,
    per: 0.12,
    radius: 7,
    wave: 14,
    stun: 0.5,
    imbue: { shock: 1, shockChance: 30 },
    desc: 'Stamp: a ring of stone spikes bursts out around you to 7 m, hitting and stunning each enemy as it reaches them. 30% chance to Shock each.',
  },
  titan: {
    cls: 'warrior',
    el: 'quake',
    path: 20,
    name: "Titan's Fall",
    kind: 'groundAoe',
    mana: 30,
    cd: 30,
    mult: 4.5,
    per: 0.3,
    radius: 5,
    range: 12,
    delay: 1.2,
    melee: true,
    big: true,
    stun: 1.5,
    shocks: { n: 2, gap: 0.6, mult: 0.5 },
    imbue: { shock: 1 },
    desc: 'Mark a spot: a giant spectral maul falls from the sky onto it, crushing and stunning everything there, and the ground shakes twice after. Everything it hits is Shocked.',
  },
  // archer: Power Shot for everyone; the rest are unlocked by picking them in the skill tree (PATHS below).
  // `el` is the element, `imbue` what every hit of the skill does (see Sim.imbue), `path` the level it's picked at.
  power: {
    cls: 'archer',
    name: 'Power Shot',
    kind: 'single',
    req: 1,
    mana: 6,
    cd: 0,
    mult: 1.7,
    per: 0.15,
    desc: 'A heavy, slow arrow that hits one enemy hard. In a party, the target becomes your quarry for 6 s: your party members hit it 15% harder.',
    tier: 0,
    col: 0,
  },
  // level 2: the archer's main attacks, so no cooldown: fired at attack speed like a basic attack, paid for in mana
  // (their damage was lowered the same day and put back: a strong character's damage came from its Legendary bow, not
  // these) Incendiary Shot and Explosive Arrow swapped: Incendiary Shot is the Fire path's level-2 standard shot now,
  // one burning arrow at attack speed with no cooldown (at level 5 it pierced a 12 m line, 1.5 + 0.125 a rank, 14 mana,
  // on a 4 s cooldown); Explosive Arrow moves to level 5 and takes the cooldown (4 s), hitting harder for it (1.3 +
  // 0.12 a rank, 12 mana, no cooldown before)
  incend: {
    cls: 'archer',
    el: 'fire',
    path: 2,
    name: 'Incendiary Shot',
    kind: 'single',
    mana: 10,
    cd: 0,
    mult: 1.45,
    per: 0.13,
    imbue: { ign: 100 },
    desc: 'A burning arrow that sets its target alight.',
  },
  // Lightning Arrow and Forked Volley made different: Lightning Arrow is a bolt of lightning that leaps from enemy to
  // enemy (chain: each leap from the last one hit, a little weaker: 85%, 72%, 61%; it forked from the target at 70%
  // each before); Forked Volley is two arrows that Shock what they hit (TALENT.shock), for wearing down one tough enemy
  // (per arrow
  // 0.65 + 0.056 a rank, was 0.85 + 0.073: with Shock, about 1.5x Lightning Arrow's damage to one enemy, half of it to
  // a pack)
  larrow: {
    cls: 'archer',
    el: 'lightning',
    path: 2,
    name: 'Lightning Arrow',
    kind: 'single',
    mana: 10,
    cd: 0,
    mult: 1.15,
    per: 0.1,
    bolt: true,
    imbue: { shock: 1, shockChance: 30 },
    desc: 'A bolt of lightning that strikes one enemy, hard, with a 30% chance to Shock it. A Cascade gem makes it leap on from enemy to enemy.',
  },
  // its leaps (forks 3, share 0.85, reach 5) are the Chain gem's (set aside) and the Cascade gem's; mult 1.0 -> 1.15
  // for the loss
  venom: {
    cls: 'archer',
    el: 'poison',
    path: 2,
    name: 'Venom Shot',
    kind: 'single',
    mana: 8,
    cd: 0,
    mult: 1.2,
    per: 0.12,
    imbue: { psn: 2 },
    desc: 'A barbed arrow that leaves two stacks of poison.',
  },
  iceshot: {
    cls: 'archer',
    el: 'frost',
    path: 2,
    name: 'Ice Shot',
    kind: 'cone',
    mana: 11,
    cd: 0,
    mult: 1.35,
    per: 0.123,
    share: 0.55,
    reach: 3.5,
    cone: Math.PI / 6,
    burst: 1.5,
    imbue: { chill: 100, frz: 15 },
    desc: 'Shards hit enemies within 1.5 m of the target and in a 60° fan up to 3.5 m behind it for 55% damage. Everything hit is chilled. A Cascade gem grows bursting ice crystals where it strikes.',
  },
  // level 5 (Multishot, Rain of Arrows and Barrage, reworked)
  explode: {
    cls: 'archer',
    el: 'fire',
    path: 5,
    name: 'Explosive Arrow',
    kind: 'groundAoe',
    mana: 14,
    cd: 4,
    mult: 1.6,
    per: 0.14,
    radius: 3,
    range: 12,
    imbue: { ign: 100 },
    desc: 'An arrow that bursts into flame where it lands, setting everything caught alight.',
  },
  multi: {
    cls: 'archer',
    el: 'lightning',
    path: 5,
    name: 'Forked Volley',
    kind: 'multishot',
    mana: 10,
    cd: 0,
    mult: 0.65,
    per: 0.056,
    arrows: 2,
    reach: 2.5,
    cone: 0.35,
    imbue: { chain: 35, shock: 1 },
    desc: 'Two charged arrows at your target; if another enemy stands close beside it, the second flies to that one. Each arrow Shocks what it hits: it takes 4% more damage per Shock, up to 5, for 4 s.',
  }, // (a fan of five until too strong in a crowd)
  rain: {
    cls: 'archer',
    el: 'poison',
    path: 5,
    name: 'Toxic Rain',
    kind: 'groundAoe',
    mana: 16,
    cd: 6,
    mult: 0.6,
    per: 0.06,
    radius: 4.5,
    range: 13,
    hits: 3,
    imbue: { psn: 1 },
    desc: 'Three waves of tainted arrows fall over an area, poisoning on every wave.',
  },
  barrage: {
    cls: 'archer',
    el: 'frost',
    path: 5,
    name: 'Hail Barrage',
    kind: 'barrage',
    mana: 14,
    cd: 3,
    mult: 0.55,
    per: 0.048,
    arrows: 6,
    spread: 3,
    splash: { r: 1.6, share: 0.35 },
    imbue: { chill: 40, frz: 12 },
    desc: 'Six rapid frost arrows rained on your target and up to three enemies around it (all six on a lone one), chilling them until they freeze. Each hailstone splashes enemies standing next to the one it hits.',
  },
  // level 8: ground skills
  vault: {
    cls: 'archer',
    el: 'fire',
    path: 8,
    name: 'Flame Vault',
    kind: 'vault',
    mana: 16,
    cd: 7,
    mult: 0.3,
    per: 0.03,
    range: 8,
    zone: { k: 'fire', r: 2.8, dur: 4, tick: 0.5 },
    imbue: { ign: 100 },
    desc: 'Leap up to 8 m and leave a patch of fire where you stood. Whoever follows you burns.',
  },
  rod: {
    cls: 'archer',
    el: 'lightning',
    path: 8,
    name: 'Storm Rod',
    kind: 'zone',
    mana: 20,
    cd: 10,
    mult: 0.75,
    per: 0.063,
    range: 12,
    zone: { k: 'rod', r: 6, dur: 6, tick: 0.8 },
    imbue: { chain: 30, shock: 1, shockChance: 25 },
    desc: 'Plants a charged arrow that strikes the nearest enemy every 0.8 s for 6 s, each strike with a 25% chance to Shock. One rod at a time.',
  },
  gas: {
    cls: 'archer',
    el: 'poison',
    path: 8,
    name: 'Gas Arrow',
    kind: 'zone',
    mana: 14,
    cd: 6,
    mult: 0.75,
    per: 0.07,
    range: 12,
    zone: { k: 'gas', r: 3.5, dur: 5, tick: 1 },
    desc: 'A corrosive cloud hits on arrival and poisons enemies every second for 5 s. Fire detonates it.',
  },
  // Frost Trap made more of: 0.95 + 0.08 a rank (0.8 + 0.066), an 8 s cooldown (10), and the ground it springs on stays
  // frozen (after: a glacial zone the trap's size for dur s, each tick that share of the hit with the trap's chill on
  // whoever stands in it; combat.js zonePulse)
  trap: {
    cls: 'archer',
    el: 'frost',
    path: 8,
    name: 'Frost Trap',
    kind: 'zone',
    mana: 14,
    cd: 8,
    mult: 0.95,
    per: 0.08,
    range: 10,
    rPer: 0.35,
    zone: {
      k: 'trap',
      r: 3.5,
      trigger: 2.2,
      arm: 0.3,
      dur: 20,
      tick: 0.1,
      freeze: 2.5,
      after: { k: 'glacial', dur: 4, tick: 0.5, mult: 0.06 },
    },
    imbue: { chill: 100 },
    desc: 'Sets a trap on the ground. The first enemy to step near it springs it, freezing everything within 3.5 m for 2.5 s and leaving the ground frozen for 4 s: whoever stands on it is chilled and cut by the ice. Each rank widens the blast. Two traps at a time.',
  },
  // level 11: buffs (Focus, reworked)
  kindle: {
    cls: 'archer',
    el: 'fire',
    path: 11,
    name: 'Kindle',
    kind: 'buff',
    mana: 18,
    cd: 15,
    dur: 6,
    buff: { dmgPct: 30 },
    per: 0.1,
    imbue: { ign: 50 },
    desc: 'For 6 s, more damage, and your arrows often set enemies alight.',
  },
  mark: {
    cls: 'archer',
    el: 'lightning',
    path: 11,
    name: 'Conductive Mark',
    kind: 'single',
    mana: 12,
    cd: 8,
    mult: 0.8,
    per: 0.08,
    imbue: { mark: 8, shock: 1, shockChance: 50 },
    desc: 'Marks an enemy for 8 s: it takes 25% more damage from everyone, and every hit on it may arc to its neighbours. 50% chance to Shock it.',
  },
  leech: {
    cls: 'archer',
    el: 'poison',
    path: 11,
    name: 'Leeching Venom',
    kind: 'buff',
    mana: 18,
    cd: 15,
    dur: 8,
    buff: { regen: 4 },
    per: 0.1,
    leech: 0.4,
    imbue: { psn: 1, psnChance: 50 },
    desc: 'For 8 s, half your arrows poison, and 40% of the poison damage you deal heals you.',
  },
  ward: {
    cls: 'archer',
    el: 'frost',
    path: 11,
    name: 'Frost Ward',
    kind: 'buff',
    mana: 18,
    cd: 15,
    dur: 6,
    buff: { armor: 40 },
    per: 0.1,
    ward: true,
    desc: 'For 6 s, a coat of ice: more armour, and anyone who strikes you is chilled.',
  },
  // level 15
  meteor: {
    cls: 'archer',
    el: 'fire',
    path: 15,
    name: 'Meteor Arrow',
    kind: 'groundAoe',
    mana: 24,
    cd: 12,
    mult: 1.4,
    per: 0.09,
    radius: 3.5,
    range: 14,
    delay: 0.7,
    big: true,
    imbue: { ign: 100 },
    after: { k: 'fire', r: 3, dur: 4, tick: 0.5, mult: 0.15 },
    desc: 'A great burning arrow that crashes down after a moment and leaves the ground on fire.',
  },
  orb: {
    cls: 'archer',
    el: 'lightning',
    path: 15,
    name: 'Ball Lightning',
    kind: 'orb',
    mana: 20,
    cd: 6,
    mult: 0.55,
    per: 0.055,
    range: 14,
    zone: { k: 'orb', r: 3, dur: 2.6, tick: 0.25, speed: 5.5, zaps: 2 },
    imbue: { shock: 1, shockChance: 15 },
    desc: 'Sends a slow ball of lightning drifting forward; it zaps up to two enemies near it four times a second, each zap with a 15% chance to Shock.',
  },
  contagion: {
    cls: 'archer',
    el: 'poison',
    path: 15,
    name: 'Widow’s Snare',
    kind: 'single',
    mana: 16,
    cd: 6,
    mult: 2.8,
    per: 0.22,
    snare: { duration: 2, perStack: 0.12, cap: 5 },
    imbue: { psn: 2 },
    desc: 'Pin one enemy for 2 s and apply two poison stacks. Each prior stack adds 12% damage, up to 60%. Elites and bosses break free sooner. Players are slowed instead.',
  },
  nova: {
    cls: 'archer',
    el: 'frost',
    path: 15,
    name: 'Frost Nova',
    kind: 'selfAoe',
    mana: 20,
    cd: 12,
    mult: 1.0,
    per: 0.085,
    radius: 4.5,
    imbue: { freeze: 1.6, chill: 100 },
    desc: 'A burst of ice around you that freezes every enemy within 4.5 m for 1.6 s. Your way out of a crowd.',
  },
  // level 20: needs three earlier picks of the same element
  phoenix: {
    cls: 'archer',
    el: 'fire',
    path: 20,
    name: 'Phoenix Arrow',
    kind: 'pierce',
    mana: 30,
    cd: 12,
    mult: 3.8,
    per: 0.253,
    len: 18,
    width: 1.4,
    big: true,
    imbue: { ign: 100, pyre: 4 },
    desc: 'A huge flaming arrow that pierces an 18 m line. Enemies it ignites explode when they die.',
  },
  storm: {
    cls: 'archer',
    el: 'lightning',
    path: 20,
    name: 'Stormcaller',
    kind: 'buff',
    mana: 30,
    cd: 20,
    dur: 8,
    buff: { asPct: 20 },
    per: 0.08,
    imbue: { strike: 0.6, shock: 1, shockChance: 20 },
    desc: 'For 8 s, shoot faster, and every arrow calls down lightning on its target, with a 20% chance to Shock it.',
  },
  swarm: {
    cls: 'archer',
    el: 'poison',
    path: 20,
    name: 'Venom Collapse',
    kind: 'groundAoe',
    mana: 26,
    cd: 12,
    mult: 4.8,
    per: 0.36,
    radius: 5,
    range: 14,
    delay: 0.2,
    pulses: [
      { scale: 1, share: 0.25 },
      { scale: 0.75, share: 0.3 },
      { scale: 0.5, share: 0.45 },
    ],
    gap: 0.45,
    imbue: { psn: 1 },
    desc: 'Three poison blasts close in on the target point. Each adds poison. The centre takes all three hits.',
  },
  blizzard: {
    cls: 'archer',
    el: 'frost',
    path: 20,
    name: 'Blizzard',
    kind: 'zone',
    mana: 30,
    cd: 14,
    mult: 0.3,
    per: 0.026,
    range: 13,
    zone: { k: 'blizzard', r: 5, dur: 5, tick: 0.5, freezeAfter: 3, freeze: 1.8 },
    imbue: { chill: 100, slow: 0.35 },
    desc: 'A 5 s blizzard of ice arrows. Enemies who stay in it for 3 s freeze for 1.8 s.',
  },
};

const EL_ORDER = ['fire', 'lightning', 'poison', 'frost'];

// the warrior's two paths: what the archer's elements are to him. WAYS: their names and colours; pathEls: a class's
// path keys
export const WAYS = {
  bulwark: { name: 'Bulwark', col: '#8ab0d0', desc: 'Armour, life and holding the line: a shield wall of a man.' },
  fury: { name: 'Fury', col: '#e8703a', desc: 'Damage, speed and reach: a storm of steel.' },
  quake: {
    name: 'Earthbreaker',
    col: '#c89a4a',
    desc: 'Slams that split the ground: fissures, aftershocks, molten rock and stone.',
  },
};

export const WAY_ORDER = ['bulwark', 'fury', 'quake'];
export const pathEls = cls => (cls === 'warrior' ? WAY_ORDER : EL_ORDER);
// each class's first skill, the root of its tree
export const ROOT_SKILL = { archer: 'power', warrior: 'heavy' };
// an element's or a way's name and colour
export const pathName = el => ELEMENTS[el]?.name || WAYS[el]?.name || el;
export const pathCol = el => ELEMENTS[el]?.col || WAYS[el]?.col || '#e8c88a';
// skills that were replaced: a save's ranks, bar slots, sockets and gems carry over under the new id
// (shared/sim/players.js restore)
// Toxic Bloom became Plague Swarm
export const SKILL_RENAMES = { bloom: 'swarm' };
// Plague Swarm hunts within seek m of itself; the client is told where it is every tell s (combat.js swarmMove). A wave
// of Toxic Rain is announced WAVE_LEAD s before it lands ('wave', sim.js), so the client's arrows start falling then
export const SWARM = { seek: 10, tell: 0.1 };
export const WAVE_LEAD = 0.3;
// Bedrock Roar's aftershock (combat.js quakeEcho): how long after the hit, how wide
export const QUAKE_ECHO = { delay: 0.6, r: 2.5 };

for (const skill of Object.values(ACTIVE)) {
  if (skill.path) {
    skill.req = skill.path;
    skill.tier = [2, 5, 8, 11, 15, 20].indexOf(skill.path) + 1;
    skill.col = pathEls(skill.cls).indexOf(skill.el);
  }
}

// a step of power is worth 9/4 of `per` as written above (from when skills went to rank 5; rankPower below says how
// many steps of power a rank is worth)
for (const skill of Object.values(ACTIVE)) {
  if (skill.cls === 'archer' || skill.cls === 'warrior') {
    skill.per = +((skill.per * 9) / 4).toFixed(4);
  }
}

// skills cost more mana than the numbers above (set when mana regenerated faster); costs are whole numbers
export const MANA_COST = 1.35;
for (const skill of Object.values(ACTIVE)) {
  skill.mana = Math.round(skill.mana * MANA_COST);
}
// how a skill is aimed, shared by the client (what it sends) and the server (what it expects):
// at a spot on the ground, at yourself, or at an enemy (everything else)
export const GROUND_KINDS = ['groundAoe', 'leap', 'zone', 'vault'];
export const SELF_KINDS = ['selfAoe', 'buff'];

export const aimOf = s => {
  if (GROUND_KINDS.includes(ACTIVE[s]?.kind)) return 'ground';
  return SELF_KINDS.includes(ACTIVE[s]?.kind) ? 'self' : 'enemy';
};

// ---- skill ranks (skills start much weaker and go to level 10 "not stronger, but slower progression", then M1 to
// M10 with skill books (shared/books.js) and P, perfect). A rank is one whole number: 1-10, then 11-20 for M1-M10, then
// 21 for P. Skill points raise it up to M1; from there only books do. Its power is in steps of the old five ranks: rank
// 10 is worth exactly the old rank 5, rank 1 about three quarters of the old rank 1; each M step adds 0.27 (about 3% of
// rank 10) and P 1.27 more.
export const POINT_RANKS = 11;
export const M_RANK = 11;
export const P_RANK = 21;
export const MAX_RANK = P_RANK;
export const maxRank = s => (ACTIVE[s] ? MAX_RANK : 0);

export const rankPower = r => {
  if (r <= 0) return 0;
  if (r <= 10) return -0.3 + (5.3 * (r - 1)) / 9;
  return r < P_RANK ? 5.3 + 0.27 * (r - M_RANK) : 9;
};

export const rankName = r => {
  if (r >= P_RANK) return 'P';
  return r >= M_RANK ? 'M' + (r - 10) : String(r);
};

// how a skill looks: plain, mastered, perfect (src/game/mastery-fx.js)
export const rankTier = r => {
  if (r >= P_RANK) return 2;
  return r >= M_RANK ? 1 : 0;
};

// the skill points in a rank (the first comes free; books aren't points)
export const rankRefund = r => Math.max(0, Math.min(r, POINT_RANKS) - 1);
// a save's skill ranks: 2 = this scale; older ones are carried over (shared/sim/players.js)
export const SKILL_SAVE = 2;
// an old rank (1-5) on the new scale: as strong as it was
export const oldRank = r => Math.min(10, 2 * r + 1);

// a skill's area at a rank: its blast or ground radius, plus rPer metres for each rank above the first
// (rank here and in skillMult: steps of power, rankPower(rank), plus gear's bonus)
export const skillRadius = (s, rank) => {
  const skill = ACTIVE[s];
  const base = skill?.zone?.r ?? skill?.radius;
  return base == null ? null : +(base + (skill.rPer || 0) * (Math.max(1, rank) - 1)).toFixed(2);
};

// a rank needs the skill's level requirement + (rank - 1), up to rank 10; M1 and up need no more level than rank 10
export const rankReq = (s, rank) => ACTIVE[s].req + (Math.min(rank, M_RANK - 1) - 1);
// every skill hits 15% harder than its table says; everything that deals skill damage goes through here
export const SKILL_DMG = 1.15;
export const skillMult = (s, rank) => (ACTIVE[s].mult ? (ACTIVE[s].mult + ACTIVE[s].per * (rank - 1)) * SKILL_DMG : 0);

// ---------------------------------------------------------------- passive tree
// v4: the web around the class medallion lives in shared/passive-tree.js (REGIONS, PASSIVES, routes, refunds).
import { PASSIVES, nodeStats } from './passive-tree.js';

export {
  REGIONS,
  FORTUNE,
  ALL_REGIONS,
  PASSIVES,
  TREE_NODES,
  TREE_W,
  TREE_H,
  MEDALLION,
  ATTR_PICK,
  canAllocate,
  routeTo,
  canRefund,
  refundCost,
  nodeStats,
  regionOf,
} from './passive-tree.js';

export const STAT_LABEL = {
  thorns: v => `Strikes back for ${v}% weapon damage`,
  dr: v => `${v}% less damage taken`,
  regenPct: v => `+${v}% life a second`,
  life: v => `+${v} maximum Life`,
  mana: v => `+${v} maximum Mana`,
  armor: v => `+${v} Armour`,
  dmgPct: v => `+${v}% increased Damage`,
  flatDmg: v => `Adds +${v} Damage`,
  asPct: v => `+${v}% Attack Speed`,
  crit: v => `+${v}% Critical Chance`,
  critMulti: v => `+${v}% Critical Multiplier`,
  msPct: v => `+${v}% Movement Speed`,
  mf: v => `+${v}% Rarity of Items found`,
  gf: v => `+${v}% Gold found`,
  manaRegen: v => `+${v} Mana Regeneration`,
  regen: v => `+${v} Life Regeneration`,
  stamina: v => `+${v} maximum Stamina`,
  stRegen: v => `+${v} Stamina Regeneration`,
  stRegenPct: v => `+${v}% Stamina Regeneration`,
  hpPots: v => `+${v} Healing Potions on the belt`,
  mpPots: v => `+${v} Mana Potions on the belt`,
  str: v => `+${v} Strength`,
  dex: v => `+${v} Dexterity`,
  int: v => `+${v} Intelligence`,
  allAttr: v => `+${v} to all Attributes`,
  lifePct: v => `+${v}% maximum Life`,
  armorPct: v => `+${v}% Armour`,
  statusDur: v => `+${v}% Status duration`,
  fireDmg: v => `+${v}% Fire Damage`,
  lightDmg: v => `+${v}% Lightning Damage`,
  psnDmg: v => `+${v}% Poison Damage`,
  frostDmg: v => `+${v}% Frost Damage`,
  firePen: v => `+${v}% Fire Penetration`,
  lightPen: v => `+${v}% Lightning Penetration`,
  psnPen: v => `+${v}% Poison Penetration`,
  frostPen: v => `+${v}% Frost Penetration`,
  furyDmg: v => `+${v}% damage with Fury skills`,
  bulwarkDmg: v => `+${v}% damage with Bulwark skills`,
  quakeDmg: v => `+${v}% damage with Earthbreaker skills`,
  furySkills: v => `+${v} Fury skills`,
  bulwarkSkills: v => `+${v} Bulwark skills`,
  quakeSkills: v => `+${v} Earthbreaker skills`,
  fireSkills: v => `+${v} Fire skills`,
  lightSkills: v => `+${v} Lightning skills`,
  psnSkills: v => `+${v} Poison skills`,
  frostSkills: v => `+${v} Frost skills`,
  ignDur: v => `+${v}% Ignite duration`,
  chillEff: v => `+${v}% Chill strength`,
  psnCap: v => `+${v} Poison stacks`,
  chains: v => `+${v} Lightning arcs`,
  lifeOnHit: v => `+${v} Life per Hit`,
  leechPct: v => `Hits heal you for ${v}% of their damage`,
  quakeEcho: v => `Earthbreaker skills send an aftershock for ${v}% of the hit`,
  manaOnHit: v => `+${v} Mana per Hit`,
  block: v => `+${v}% Block`,
  frzOnHit: v => `${v}% chance to Freeze on Hit`,
  ignOnHit: v => `${v}% chance to Ignite on Hit`,
  psnOnHit: v => `${v}% chance to Poison on Hit`,
  shockOnHit: v => `${v}% chance to Shock on Hit`,
  // the playstyle nodes
  killHeal: v => `Kills restore ${v}% of your Life`,
  burstCh: v => `${v}% chance slain enemies burst apart`,
  lastStand: () => 'Last Stand: recover 25% Life below 30% (45 s)',
  thorns: v => `Attackers take ${v}% of their damage back`,
  twinCh: v => `${v}% chance to loose a second arrow`,
  evadeCh: v => `${v}% chance to evade a hit`,
  pierceCh: v => `${v}% chance your arrows pierce`,
  ricoCh: v => `${v}% chance a killing arrow flies on`,
  luckyHit: v => `${v}% chance to deal double damage`,
  potionKeep: v => `${v}% chance a potion is not used up`,
  // the v4 tree
  bowAs: v => `+${v}% Attack Speed with bows and crossbows`,
  meleeAs: v => `+${v}% Attack Speed in melee`,
  meleeCritMulti: v => `+${v}% Critical Multiplier in melee`,
  shieldArmorPct: v => `+${v}% Armour while holding a shield`,
  stunOnHit: v => `${v}% chance to Stun on Hit (0.5 s)`,
  leapDmg: v => `+${v}% damage with leaps and charges`,
  rollCostPct: v => `Rolls cost ${Math.abs(v)}% ${v < 0 ? 'less' : 'more'} Stamina`,
  ccReduce: v => `Stuns and freezes on you last ${v}% shorter`,
  ccImmune: () => "Can't be stunned, frozen or knocked back",
  noRoll: () => "You can't roll",
  secondWind: v => `Rolling out of an enemy skill gives back ${v} Stamina`,
  bloodMagic: () => 'Skills cost Life instead of Mana; no Mana',
  momentum: () => '+25% Attack Speed after moving, −10% when standing still',
  statusEff: v => `Burns, poisons and chills ${v}% stronger; shocks last ${v}% longer`,
  noCrit: () => 'Your hits can never be critical',
  fireRes: v => `+${v}% Fire Resistance`,
  frostRes: v => `+${v}% Frost Resistance`,
  quakeArea: v => `Earthbreaker slams reach ${v}% further`,
  cdr: v => `Skills recharge ${v}% faster`,
  manaCostPct: v => `Skills cost ${Math.abs(v)}% ${v < 0 ? 'less' : 'more'} mana`,
};

// ---------------------------------------------------------------- derived stats
// stamina, spent by rolling (Space) so it can't be done all the time; boots, body armour, helmets and necklaces can add
// to it
const BASES_RANGED = ['bow', 'crossbow'];
// pool, per second, a roll's cost, pause before it refills
export const STAMINA = { max: 100, regen: 12, roll: 40, delay: 0.6 };

// `lasting`: what finished quests have given for good (lastingStats in quests.js)
export function computeStats(player, lasting = {}) {
  const C = CLASSES[player.cls] || CLASSES.warrior;
  const add = {};
  const acc = o => {
    for (const key in o) {
      if (typeof o[key] === 'number') add[key] = (add[key] || 0) + o[key];
    }
  };
  // a forged necklace's or ring's bonuses are stronger
  for (const slot of SLOTS) {
    const item = player.equip?.[slot];
    if (!item) continue;
    acc(isJewel(item) && item.up ? forged(item).mods : item.mods);
    // and their base maximum Life and Mana
    const imp = implicitOf(item);
    if (imp) acc(imp);
  }
  // (an attribute node: the attribute you chose for it)
  for (const id of player.passives || []) {
    acc(nodeStats(id, player.attrPick?.[id]));
  }
  for (const buff of player.buffs || []) {
    acc(buff.stats);
  }
  acc(lasting);
  // the warrior's path masteries (always on)
  for (const el of player.mastery || []) {
    acc(MASTERY[el]?.stats || {});
  }
  // set bonuses: each threshold reached adds its stats (msPct, extraArrows, statusDur)
  const sets = setCounts(player.equip);
  for (const [id, set] of Object.entries(sets)) {
    for (const [need, value] of Object.entries(SETS[id]?.bonus || {})) {
      if (set >= +need) acc(value);
    }
  }
  // Legendaries worn: their special effects (Sim checks S.leg.<id>)
  const leg = {};
  for (const slot of SLOTS) {
    const item = player.equip?.[slot];
    if (item?.leg) leg[item.leg] = 1;
  }
  const weapon = player.equip?.weapon;
  const offhand = player.equip?.offhand;
  // attributes: the class's own (growing with level), plus gear and passives
  const at = k =>
    Math.floor(
      (C.attr?.[k]?.[0] || 0) + (C.attr?.[k]?.[1] || 0) * (player.level - 1) + (add[k] || 0) + (add.allAttr || 0),
    ); // whole points
  const str = at('str');
  const dex = at('dex');
  const int = at('int');
  const isRanged = !!(weapon && BASES_RANGED.includes(weapon.base));
  const melee = !isRanged;
  const rangedW = !!(weapon && (weapon.base === 'bow' || weapon.base === 'crossbow'));
  // the tree's weapon-bound bonuses (v4): with a bow or crossbow, in melee, with a shield
  if (rangedW) add.asPct = (add.asPct || 0) + (add.bowAs || 0);
  else add.asPct = (add.asPct || 0) + (add.meleeAs || 0);
  if (melee) add.critMulti = (add.critMulti || 0) + (add.meleeCritMulti || 0);
  if (offhand) add.armorPct = (add.armorPct || 0) + (add.shieldArmorPct || 0);
  let armor = C.armor + (add.armor || 0);
  // base armour, with its forge level
  for (const sl of ['helmet', 'body', 'gloves', 'boots', 'legs', 'offhand', 'belt']) {
    const item = player.equip?.[sl];
    if (item?.stats.armor) armor += forged(item).armor ?? item.stats.armor - (item.mods.armor || 0);
  }
  armor *= 1 + (str * ATTR.str.armorPct) / 100; // Strength
  armor = Math.max(0, armor * (1 + (add.armorPct || 0) / 100)); // keystones: ± % armour
  // Dexterity for bows, Strength in melee
  const dmgMul = 1 + ((add.dmgPct || 0) + (isRanged ? dex * ATTR.dex.rangedDmg : str * ATTR.str.meleeDmg)) / 100;
  const elInt = int * ATTR.int.elDmg; // Intelligence
  const S = {
    maxHp: Math.max(
      1,
      Math.round(
        (C.life + C.lifeLvl * (player.level - 1) + (add.life || 0) + str * ATTR.str.life) *
          (1 + (add.lifePct || 0) / 100),
      ),
    ),
    maxMp: add.bloodMagic
      ? 0
      : // Blood Magic: no mana at all
        Math.round(C.mana + C.manaLvl * (player.level - 1) + (add.mana || 0) + int * ATTR.int.mana),
    armor: Math.round(armor),
    dmgMin: Math.round(((weapon ? forged(weapon).dmgMin : 2) + (add.flatDmg || 0)) * dmgMul),
    dmgMax: Math.round(((weapon ? forged(weapon).dmgMax : 4) + (add.flatDmg || 0)) * dmgMul),
    aps: +(
      (weapon ? weapon.stats.aps : 1.2) *
      (C.apsMul || 1) *
      (1 + ((add.asPct || 0) + dex * ATTR.dex.asPct) / 100)
    ).toFixed(2), // (apsMul: the warrior's weapons swing 20% slower than their base)
    // % attack speed from gear, passives and Dexterity (for the character sheet)
    asBonus: +((add.asPct || 0) + dex * ATTR.dex.asPct).toFixed(1),
    range: weapon ? weapon.stats.range : 1.6,
    ranged: !!(weapon && (weapon.base === 'bow' || weapon.base === 'crossbow')),
    weapon: weapon ? weapon.base : null,
    shield: !!offhand,
    crit: add.noCrit ? 0 : Math.min(75, +(5 + (add.crit || 0) + dex * ATTR.dex.crit).toFixed(1)),
    critMulti: 150 + (add.critMulti || 0), // (Elemental Conduit: no crits)
    // base walking pace 2.85 m/s; boots, necklaces and Agility raise it
    ms: +(2.85 * (1 + (add.msPct || 0) / 100)).toFixed(2),
    regen: +(1 + (add.regen || 0)).toFixed(1),
    // base 1.5 mana a second (2.8 before mana came back too fast)
    manaRegen: +(1.5 + (add.manaRegen || 0) + int * ATTR.int.manaRegen).toFixed(1),
    maxSt: Math.round(STAMINA.max + (add.stamina || 0)),
    // stamina: what rolling spends
    stRegen: +((STAMINA.regen + (add.stRegen || 0)) * (1 + (add.stRegenPct || 0) / 100)).toFixed(1),
    lifeOnHit: add.lifeOnHit || 0,
    leechPct: add.leechPct || 0,
    manaOnHit: add.manaOnHit || 0,
    mf: add.mf || 0,
    gf: add.gf || 0,
    thorns: add.thorns || 0,
    dr: Math.min(75, add.dr || 0),
    regenPct: add.regenPct || 0,
    quakeEcho: add.quakeEcho || 0,
    // (quakeEcho: Bedrock Roar's aftershocks, %; quakeArea: the Stoneblood mastery, % larger Earthbreaker slams) //
    // the warrior's buffs: Riposte strikes back for % of weapon damage; Unbreakable: % less damage taken, % of life
    // back a second
    quakeArea: add.quakeArea || 0,
    // a shield's own block bonus is already in its stats; passives' block (Shield Wall Drill) counts with a shield
    block: offhand ? Math.min(60, (offhand.stats.block || 0) + (add.block || 0) - (offhand.mods?.block || 0)) : 0,
    // the archer's elements (items: EL_STATS): % more damage, resistance ignored, skill levels; and status tweaks
    elDmg: {
      fire: +((add.fireDmg || 0) + elInt).toFixed(1),
      lightning: +((add.lightDmg || 0) + elInt).toFixed(1),
      poison: +((add.psnDmg || 0) + elInt).toFixed(1),
      frost: +((add.frostDmg || 0) + elInt).toFixed(1),
    },
    str,
    dex,
    int,
    elPen: { fire: add.firePen || 0, lightning: add.lightPen || 0, poison: add.psnPen || 0, frost: add.frostPen || 0 },
    elSkills: {
      fire: add.fireSkills || 0,
      lightning: add.lightSkills || 0,
      poison: add.psnSkills || 0,
      frost: add.frostSkills || 0,
      fury: add.furySkills || 0,
      bulwark: add.bulwarkSkills || 0,
      quake: add.quakeSkills || 0,
    },
    // the warrior's paths (items.js: furyDmg, ...): % more damage with that path's skills
    wayDmg: { fury: add.furyDmg || 0, bulwark: add.bulwarkDmg || 0, quake: add.quakeDmg || 0 },
    // resistances: what's taken off elemental damage you take (Sim.damage), capped; resRaw before the cap
    res: { frost: Math.min(RES_CAP, add.frostRes || 0), fire: Math.min(RES_CAP, add.fireRes || 0) },
    resRaw: { frost: add.frostRes || 0, fire: add.fireRes || 0 },
    ignDur: add.ignDur || 0,
    chillEff: add.chillEff || 0,
    psnCap: add.psnCap || 0,
    chains: add.chains || 0,
    statusDur: add.statusDur || 0,
    frzOnHit: add.frzOnHit || 0,
    ignOnHit: add.ignOnHit || 0,
    psnOnHit: add.psnOnHit || 0,
    shockOnHit: add.shockOnHit || 0,
    extraArrows: add.extraArrows || 0,
    // the passive tree's playstyle nodes (used in shared/sim/combat.js, sim.js and items.js)
    killHeal: add.killHeal || 0,
    burstCh: add.burstCh || 0,
    lastStand: add.lastStand ? 1 : 0,
    thorns: add.thorns || 0,
    twinCh: Math.min(50, add.twinCh || 0),
    evadeCh: Math.min(30, add.evadeCh || 0),
    pierceCh: Math.min(75, add.pierceCh || 0),
    ricoCh: Math.min(75, add.ricoCh || 0),
    luckyHit: Math.min(30, add.luckyHit || 0),
    potionKeep: Math.min(50, add.potionKeep || 0),
    cdr: Math.min(40, add.cdr || 0),
    manaCost: Math.max(0.5, 1 + (add.manaCostPct || 0) / 100),
    // the v4 tree's new nodes (used in shared/sim/combat.js, sim.js, enemy-skills.js and items.js)
    stunOnHit: Math.min(30, add.stunOnHit || 0),
    leapDmg: add.leapDmg || 0,
    rollCost: Math.round(STAMINA.roll * Math.max(0.5, 1 + (add.rollCostPct || 0) / 100)),
    ccReduce: Math.min(60, add.ccReduce || 0),
    ccImmune: add.ccImmune ? 1 : 0,
    noRoll: add.noRoll ? 1 : 0,
    secondWind: add.secondWind || 0,
    bloodMagic: add.bloodMagic ? 1 : 0,
    momentum: add.momentum ? 1 : 0,
    statusEff: add.statusEff || 0,
    noCrit: add.noCrit ? 1 : 0,
    sets,
    leg,
  };
  return S;
}

// damage reduction from armour vs. an attacker's level
export const armourDR = (armor, atkLvl) => Math.min(0.75, armor / (armor + 50 + 12 * atkLvl));

// ---------------------------------------------------------------- archer skill tree (docs/archer-paths.md)
// At each tree level an archer unlocks one of four element skills (at rank 1, for free); skill points
// then raise its rank like any skill. Two picks in an element give every arrow that element's
// mastery (MASTERY); three unlock its level-20 skill.
export const ELEMENTS = {
  fire: { name: 'Fire', col: '#e8823a' },
  lightning: { name: 'Lightning', col: '#9ab4ff' },
  poison: { name: 'Poison', col: '#a6b04a' },
  frost: { name: 'Frost', col: '#c4d6de' },
};

export const PATH_LEVELS = [2, 5, 8, 11, 15, 20];

export const PATHS = Object.fromEntries(
  PATH_LEVELS.map(pathLevel => [
    pathLevel,
    Object.fromEntries(
      Object.entries(ACTIVE)
        .filter(([, A]) => A.path === pathLevel)
        .map(([id, A]) => [A.el, id]),
    ),
  ]),
);

// what a mastered element adds to every hit (percent chances)
export const MASTERY = {
  fire: { name: 'Ember Arrows', imbue: { ign: 20 }, desc: 'Every hit has a 20% chance to set the enemy alight.' },
  lightning: {
    name: 'Static Arrows',
    imbue: { chain: 20 },
    desc: 'Every hit has a 20% chance to arc on to a nearby enemy.',
  },
  poison: {
    name: 'Venom Arrows',
    imbue: { psn: 1, psnChance: 30 },
    desc: 'Every hit has a 30% chance to add a stack of poison.',
  },
  // the warrior's: no imbue, stats that are always on (computeStats)
  bulwark: {
    name: 'Iron Constitution',
    stats: { lifePct: 10, armorPct: 15, dmgPct: 20 },
    desc: 'Always: 10% more life, 15% more armour and 20% more damage.',
  },
  // (dmgPct 20, a playtest of all seven builds: with Ground Slam's and Riposte's raise, Bulwark kills an elite about a
  // quarter slower than Earthbreaker instead of twice)
  // (leechPct since "toughen Fury": a playtest's Fury died 48 times in the Hollow Deep, pulled into two or three packs
  // at once)
  fury: {
    name: 'Battle Fury',
    stats: { dmgPct: 10, asPct: 8, leechPct: 3 },
    desc: 'Always: 10% more damage, 8% faster attacks, and your hits heal you for 3% of their damage.',
  },
  quake: {
    name: 'Stoneblood',
    stats: { armorPct: 15, quakeArea: 15 },
    desc: 'Always: 15% more armour, and your Earthbreaker slams reach 15% further.',
  }, // (quakeArea: combat.js quakeR)
  frost: {
    name: 'Frost Arrows',
    imbue: { chill: 25, frz: 10 },
    chilledDmg: 15,
    desc: 'Every hit has a 25% chance to chill; chilled enemies may freeze. Your hits on chilled enemies deal 15% more damage.',
  }, // chilledDmg (Frost had no damage of its own here)
};

export const MASTERY_PICKS = 2;
export const CAPSTONE_PICKS = 3;

// how the statuses work (seconds, shares of damage, caps)
export const TALENT = {
  ignite: { share: 0.6, dur: 4 },
  chain: { share: 0.6, range: 5 },
  // Shock: % more damage taken per stack (from players: pvp), stacks, seconds (refreshed by each); a fresh shock stuns
  // stun s (stun's immunity and caps) and charges the enemy: the next hit on it takes next % more and spends the charge
  shock: { per: 4, pvp: 2, max: 5, dur: 4, stun: 0.5, next: 40 },
  poison: { share: 0.4, dur: 4, cap: 6 },
  // Contagion Shot's infection: every `every` s a stack of its poison jumps to the nearest enemy within r m, and all
  // of it on a death
  infect: { every: 1.5, r: 5 },
  chill: { slow: 0.25, dur: 2, freezeChance: 10, freeze: 2.5, immune: 4, frozenDmg: 50 },
  // the warrior's stuns: seconds of immunity after one; an elite's longest stun; a boss's share of it // freeze:
  // seconds frozen when a chilled enemy freezes (2.5, was 1.8) // frozenDmg: % more damage a frozen enemy takes
  stun: { immune: 3, chanceImm: 1, elite: 1, boss: 0.5 },
};

const picksOf = (picks, el, below = 99) =>
  PATH_LEVELS.filter(pathLevel => pathLevel < below && picks[pathLevel] === el).length;

// The paths a character is known for, the one picked most first: every mastered one, or before any is mastered, the
// first pick.
export function mainPaths(character) {
  const picks = PATH_LEVELS.map(level => character.paths?.[level]).filter(path => typeof path === 'string');
  const paths = [...new Set(picks)];
  const timesPicked = path => picks.filter(pick => pick === path).length;
  const mastered = paths.filter(path => timesPicked(path) >= MASTERY_PICKS);
  if (!mastered.length) return paths.slice(0, 1);
  return mastered.sort((a, b) => timesPicked(b) - timesPicked(a));
}

export const masteries = p => pathEls(p.cls).filter(el => picksOf(p.paths || {}, el) >= MASTERY_PICKS);

// can this archer take `el` at tree level `lvl`? Levels are taken in order; level 20 needs 3 picks of that element
export function canPickPath(p, lvl, el) {
  lvl = +lvl;
  const picks = p.paths || {};
  // (a path of another class is not his)
  if (
    typeof el !== 'string' ||
    !Object.hasOwn(PATHS[lvl] || {}, el) ||
    ACTIVE[PATHS[lvl][el]]?.cls !== p.cls ||
    p.level < lvl ||
    picks[lvl]
  ) {
    return false;
  }
  if (!PATH_LEVELS.filter(pathLevel => pathLevel < lvl).every(pathLevel => picks[pathLevel])) {
    return false;
  }
  return lvl !== 20 || picksOf(picks, el, 20) >= CAPSTONE_PICKS;
}

// resetting the tree: costs gold that grows with level, and is only done in town (Sim.handle 'respec')
export const respecCost = p => 20 * p.level;
export const hasTreePicks = p => Object.keys(p.paths || {}).length > 0;
// tree choices waiting to be made (for the badge)
export const pathsWaiting = p =>
  PATH_LEVELS.filter(pathLevel => pathEls(p.cls).some(el => canPickPath(p, pathLevel, el))).length;
