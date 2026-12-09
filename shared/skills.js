// Classes, active skill trees, passive tree, and derived character stats.
import { SLOTS, forged, isJewel, implicitOf, SETS, setCounts, RES_CAP } from './items.js';

export const CLASSES = {
  warrior: { name: 'Warrior', apsMul: 0.8, life: 120, lifeLvl: 14, mana: 60, manaLvl: 5, armor: 6, attr: { str: [15, 1.5], dex: [8, 0.5], int: [5, 0.3] }, desc: 'Two-handed swords and hammers, or a sword and shield. Close-quarters brawler.' },
  archer: { name: 'Archer', life: 90, lifeLvl: 10, mana: 80, manaLvl: 7, armor: 3, attr: { str: [8, 0.5], dex: [15, 1.5], int: [10, 1] }, desc: 'Bows and crossbows. Strikes from range, kites and evades.' },
};
// Attributes (14 Nov 2026): Strength, Dexterity, Intelligence. Each class starts with some and gains more every level
// (CLASSES.attr: [at level 1, per level]); gear and the passive tree add more. Each has a main use and a smaller one,
// so none is wasted on either class. Per point:
export const ATTR = {
  // (rebalanced 14 Nov 2026: a level-42 archer was far too strong; growth per level and the effects per point both lowered)
  str: { name: 'Strength', armorPct: 0.4, meleeDmg: 0.2, desc: '+0.4% Armour; +0.2% damage with melee weapons' },
  dex: { name: 'Dexterity', rangedDmg: 0.2, asPct: 0.04, crit: 0.02, desc: '+0.2% damage with bows and crossbows; +0.04% Attack Speed and +0.02% Critical Chance' },
  int: { name: 'Intelligence', elDmg: 0.25, mana: 1, manaRegen: 0.02, desc: '+0.25% Fire, Lightning, Poison and Frost damage; +1 maximum Mana and +0.02 Mana per second' },
};

// kind: single (needs enemy target), selfAoe (around caster), groundAoe (at location), leap (jump to location),
//       buff (self), multishot (cone of arrows at target dir), barrage (many arrows at one target)
export const ACTIVE = {
  // warrior
  // ---- the warrior (26 Nov 2026, the user: two paths, one a tank and one a damage dealer, each with a buff; docs/warrior-paths.md).
  // Heavy Strike is his root; from level 2 each path level offers a Bulwark skill (life, armour, stuns, a riposte) or a Fury
  // skill (damage, attack and movement speed, reach); two picks of a path give its mastery, three its level-20 skill (like the archer's elements)
  heavy: { cls: 'warrior', name: 'Heavy Strike', kind: 'single', windup: 0.4, req: 1, mana: 6, cd: 0, mult: 1.6, per: 0.15, desc: 'A crushing blow against one enemy.', tier: 0, col: 0 },
  // Bulwark
  bash: { cls: 'warrior', el: 'bulwark', path: 2, name: 'Shield Bash', kind: 'single', windup: 0.3, mana: 8, cd: 6, mult: 1.3, per: 0.12, stun: 1, desc: 'Slam your shield, or your pommel, into one enemy: a hard hit that stuns it for 1 s.' },
  slam: { cls: 'warrior', el: 'bulwark', path: 5, name: 'Ground Slam', kind: 'selfAoe', windup: 0.45, mana: 14, cd: 4, mult: 1.4, per: 0.12, radius: 4.2, stun: 0.6, desc: 'Smash the ground: every enemy around you is hit and staggered for 0.6 s.' },
  wall: { cls: 'warrior', el: 'bulwark', path: 8, name: 'Shield Wall', kind: 'buff', mana: 18, cd: 18, dur: 8, buff: { armorPct: 50, lifePct: 20 }, per: 0.1, imbue: { stun: 0.5, stunChance: 15 }, desc: 'For 8 s, half again your armour and a fifth more life. While it lasts, your hits have a 15% chance to stun for 0.5 s.' },
  riposte: { cls: 'warrior', el: 'bulwark', path: 11, name: 'Riposte', kind: 'buff', mana: 16, cd: 15, dur: 6, buff: { thorns: 60 }, per: 0.1, imbue: { stun: 0.6, stunChance: 25 }, desc: 'For 6 s every blow that lands on you is answered: the attacker takes 60% of your weapon damage. While it lasts, your hits and its answers have a 25% chance to stun for 0.6 s.' },
  charge: { cls: 'warrior', el: 'bulwark', path: 15, name: 'Shield Charge', kind: 'charge', mana: 16, cd: 8, mult: 1.5, per: 0.13, range: 9, stun: 1.2, share: 0.5, desc: 'Charge an enemy up to 9 m away: it takes the hit and is stunned for 1.2 s; enemies you run through take half.' },
  unbreakable: { cls: 'warrior', el: 'bulwark', path: 20, name: 'Unbreakable', kind: 'buff', mana: 30, cd: 30, dur: 8, buff: { dr: 40, regenPct: 4 }, per: 0.08, imbue: { stun: 0.5, stunChance: 15 }, desc: 'For 8 s you take 40% less damage from everything and regain 4% of your life every second. While it lasts, your hits have a 15% chance to stun for 0.5 s.' },
  // Fury
  cleave: { cls: 'warrior', el: 'fury', path: 2, name: 'Cleave', kind: 'selfAoe', mana: 8, cd: 0, mult: 1.1, per: 0.1, radius: 3, arc: true, imbue: { ign: 15 }, desc: 'Sweep your weapon through all enemies in front of you. 15% chance to set them burning.' },
  leap: { cls: 'warrior', el: 'fury', path: 5, name: 'Leap Slam', kind: 'leap', mana: 16, cd: 5, mult: 1.2, per: 0.1, radius: 3, range: 9, imbue: { ign: 35 }, desc: 'Leap to a spot and slam down, hitting enemies where you land. 35% chance to set them burning.' },
  warcry: { cls: 'warrior', el: 'fury', path: 8, name: 'War Cry', kind: 'buff', mana: 18, cd: 18, dur: 8, buff: { dmgPct: 20, asPct: 15, msPct: 15 }, per: 0.1, imbue: { ign: 15 }, desc: 'Roar: for 8 s you hit harder, swing faster and run faster. While it lasts, your hits have a 15% chance to set enemies burning.' },
  whirl: { cls: 'warrior', el: 'fury', path: 11, name: 'Whirlwind', kind: 'selfAoe', mana: 25, cd: 2, mult: 0.75, per: 0.07, radius: 3.6, hits: 3, imbue: { ign: 10 }, desc: 'Spin with your weapon, hitting all nearby enemies three times. Each hit has a 10% chance to set them burning.' },
  execute: { cls: 'warrior', el: 'fury', path: 15, name: 'Execute', kind: 'single', windup: 0.4, mana: 12, cd: 8, mult: 1.8, per: 0.15, execute: { below: 0.35, bonus: 1 }, imbue: { ign: 40 }, desc: 'A killing blow: double damage against an enemy under 35% life, and a kill with it ends its cooldown. 40% chance to set it burning.' },
  berserk: { cls: 'warrior', el: 'fury', path: 20, name: 'Berserker Rage', kind: 'buff', mana: 30, cd: 30, dur: 10, buff: { dmgPct: 50, asPct: 30, msPct: 20 }, per: 0.08, leech: 0.15, imbue: { ign: 25 }, desc: 'For 10 s: half again your damage, a third faster swings, a fifth faster feet, and your hits heal you for 15% of their damage. While it lasts, your hits have a 25% chance to set enemies burning.' },
  // Earthbreaker (6 Dec 2026, the user: skills like a slam warrior's in a video, as another path; docs/warrior-paths.md §7): slams
  // that split the ground. fissure: a crack along the aim (len m long, width m either side), each enemy hit as it reaches it;
  // erupt: the ground bursts again where the slam fell (delay s, r m, mult of the hit); wave: Spire Wave's spikes run out at wave m/s;
  // quakeEcho (a buff stat, Bedrock Roar): each Earthbreaker cast sends an aftershock where it hit; shocks: Titan's Fall's aftershocks
  fault: { cls: 'warrior', el: 'quake', path: 2, name: 'Fault Line', kind: 'fissure', windup: 0.35, mana: 9, cd: 0, mult: 1.05, per: 0.1, len: 10, width: 1.2, desc: 'Slam the ground and split it towards an enemy: everything in a 10 m line is hit.' },
  tremor: { cls: 'warrior', el: 'quake', path: 5, name: 'Tremor', kind: 'selfAoe', windup: 0.45, mana: 14, cd: 5, mult: 1.0, per: 0.09, radius: 4, erupt: { delay: 1.0, mult: 1.6, r: 4.5 }, imbue: { shock: 1, shockChance: 25 }, desc: 'Slam the ground: everything around you is hit, and a second later the ground erupts again, harder. Each hit has a 25% chance to Shock.' },
  roar: { cls: 'warrior', el: 'quake', path: 8, name: 'Bedrock Roar', kind: 'buff', mana: 18, cd: 18, dur: 8, buff: { armorPct: 30, quakeEcho: 40 }, per: 0.1, desc: 'Roar: for 8 s a third more armour, and each of your Earthbreaker skills sends an aftershock where it hits.' },
  rift: { cls: 'warrior', el: 'quake', path: 11, name: 'Molten Rift', kind: 'groundAoe', windup: 0.45, mana: 20, cd: 6, mult: 1.3, per: 0.11, radius: 3.5, range: 10, delay: 0.45, melee: true, imbue: { ign: 60 }, after: { k: 'fire', r: 3.5, dur: 4, tick: 0.5, mult: 0.2 }, desc: 'Split the ground under a spot: molten rock bursts up, and the ground burns for 4 s, setting enemies alight.' },
  spires: { cls: 'warrior', el: 'quake', path: 15, name: 'Spire Wave', kind: 'selfAoe', windup: 0.4, mana: 22, cd: 8, mult: 1.5, per: 0.12, radius: 7, wave: 14, stun: 0.5, imbue: { shock: 1, shockChance: 30 }, desc: 'Stamp: a ring of stone spikes bursts out around you to 7 m, hitting and stunning each enemy as it reaches them. 30% chance to Shock each.' },
  titan: { cls: 'warrior', el: 'quake', path: 20, name: "Titan's Fall", kind: 'groundAoe', mana: 30, cd: 30, mult: 4.5, per: 0.3, radius: 5, range: 12, delay: 1.2, melee: true, big: true, stun: 1.5, shocks: { n: 2, gap: 0.6, mult: 0.5 }, imbue: { shock: 1 }, desc: 'Mark a spot: a giant spectral maul falls from the sky onto it, crushing and stunning everything there, and the ground shakes twice after. Everything it hits is Shocked.' },
  // archer: Power Shot for everyone; the rest are unlocked by picking them in the skill tree (PATHS below).
  // `el` is the element, `imbue` what every hit of the skill does (see Sim.imbue), `path` the level it's picked at.
  power: { cls: 'archer', name: 'Power Shot', kind: 'single', req: 1, mana: 6, cd: 0, mult: 1.7, per: 0.15, desc: 'A heavy, slow arrow that hits one enemy hard.', tier: 0, col: 0 },
  // level 2: the archer's main attacks, so no cooldown (14 Nov 2026): fired at attack speed like a basic attack, paid for in mana
  // (their damage was lowered the same day and put back: a strong character's damage came from its Legendary bow, not these)
  // Incendiary Shot and Explosive Arrow swapped (24 Nov 2026, the user): Incendiary Shot is the Fire path's level-2 standard shot now, one
  // burning arrow at attack speed with no cooldown (at level 5 it pierced a 12 m line, 1.5 + 0.125 a rank, 14 mana, on a 4 s cooldown);
  // Explosive Arrow moves to level 5 and takes the cooldown (4 s), hitting harder for it (1.3 + 0.12 a rank, 12 mana, no cooldown before)
  incend: { cls: 'archer', el: 'fire', path: 2, name: 'Incendiary Shot', kind: 'single', mana: 10, cd: 0, mult: 1.45, per: 0.13, imbue: { ign: 100 }, desc: 'A burning arrow that sets its target alight.' },
  // Lightning Arrow and Forked Volley made different (20 Nov 2026, the user): Lightning Arrow is a bolt of lightning that leaps from
  // enemy to enemy (chain: each leap from the last one hit, a little weaker: 85%, 72%, 61%; it forked from the target at 70% each
  // before); Forked Volley is two arrows that Shock what they hit (TALENT.shock), for wearing down one tough enemy (per arrow
// 0.65 + 0.056 a rank, was 0.85 + 0.073: with Shock, about 1.5x Lightning Arrow's damage to one enemy, half of it to a pack)
  larrow: { cls: 'archer', el: 'lightning', path: 2, name: 'Lightning Arrow', kind: 'single', mana: 10, cd: 0, mult: 1.15, per: 0.1, bolt: true, imbue: { shock: 1, shockChance: 30 }, desc: 'A bolt of lightning that strikes one enemy, hard, with a 30% chance to Shock it. A Cascade gem makes it leap on from enemy to enemy.' },   // its leaps (forks 3, share 0.85, reach 5) are the Chain gem's since 21 Nov 2026 (set aside) and the Cascade gem's since 23 Nov 2026; mult 1.0 -> 1.15 for the loss
  venom: { cls: 'archer', el: 'poison', path: 2, name: 'Venom Shot', kind: 'single', mana: 8, cd: 0, mult: 1.2, per: 0.12, imbue: { psn: 2 }, desc: 'A barbed arrow that leaves two stacks of poison.' },
  // Frost given damage to groups at range (20 Nov 2026, the user: Lightning does far more range damage than Frost): Ice Shot's
  // shards burst out all round the target (burst m) as well as flying on behind it in a wider, longer fan (cone: radians each
  // side, was 0.52 over 6 m); Hail Barrage's arrows are spread over the target and the enemies round it (spread m); Blizzard
  // hits harder and comes back sooner (0.18 + 0.015 a rank, 20 s before)
  iceshot: { cls: 'archer', el: 'frost', path: 2, name: 'Ice Shot', kind: 'cone', mana: 11, cd: 0, mult: 1.35, per: 0.123, share: 0.55, reach: 7, cone: 0.79, burst: 3, imbue: { chill: 100, frz: 15 }, desc: 'Shatters on impact: shards burst out all round the target and fly on behind it. Everything hit is chilled. A Cascade gem grows bursting ice crystals where it strikes.' },   // its crystal (20% a shot, 3.4 m, 0.8 s, 80%, freezes 1.5 s) is the Charge gem's since 21 Nov 2026 (set aside) and the Cascade gem's since 23 Nov 2026
  // level 5 (Multishot, Rain of Arrows and Barrage, reworked)
  explode: { cls: 'archer', el: 'fire', path: 5, name: 'Explosive Arrow', kind: 'groundAoe', mana: 14, cd: 4, mult: 1.6, per: 0.14, radius: 3, range: 12, imbue: { ign: 100 }, desc: 'An arrow that bursts into flame where it lands, setting everything caught alight.' },
  multi: { cls: 'archer', el: 'lightning', path: 5, name: 'Forked Volley', kind: 'multishot', mana: 10, cd: 0, mult: 0.65, per: 0.056, arrows: 2, reach: 2.5, cone: 0.35, imbue: { chain: 35, shock: 1 }, desc: 'Two charged arrows at your target; if another enemy stands close beside it, the second flies to that one. Each arrow Shocks what it hits: it takes 4% more damage per Shock, up to 5, for 4 s.' },   // (a fan of five until 20 Nov 2026: too strong in a crowd)
  rain: { cls: 'archer', el: 'poison', path: 5, name: 'Toxic Rain', kind: 'groundAoe', mana: 16, cd: 6, mult: 0.6, per: 0.06, radius: 4.5, range: 13, hits: 3, imbue: { psn: 1 }, desc: 'Three waves of tainted arrows fall over an area, poisoning on every wave.' },
  barrage: { cls: 'archer', el: 'frost', path: 5, name: 'Hail Barrage', kind: 'barrage', mana: 14, cd: 3, mult: 0.55, per: 0.048, arrows: 6, spread: 3, splash: { r: 1.6, share: 0.35 }, imbue: { chill: 40, frz: 12 }, desc: 'Six rapid frost arrows rained on your target and up to three enemies around it (all six on a lone one), chilling them until they freeze. Each hailstone splashes enemies standing next to the one it hits.' },   // splash: 20 Nov 2026
  // level 8: ground skills
  vault: { cls: 'archer', el: 'fire', path: 8, name: 'Flame Vault', kind: 'vault', mana: 16, cd: 7, mult: 0.3, per: 0.03, range: 8, zone: { k: 'fire', r: 2.8, dur: 4, tick: 0.5 }, imbue: { ign: 100 }, desc: 'Leap up to 8 m and leave a patch of fire where you stood. Whoever follows you burns.' },
  rod: { cls: 'archer', el: 'lightning', path: 8, name: 'Storm Rod', kind: 'zone', mana: 20, cd: 10, mult: 0.75, per: 0.063, range: 12, zone: { k: 'rod', r: 6, dur: 6, tick: 0.8 }, imbue: { chain: 30, shock: 1, shockChance: 25 }, desc: 'Plants a charged arrow that strikes the nearest enemy every 0.8 s for 6 s, each strike with a 25% chance to Shock. One rod at a time.' },
  gas: { cls: 'archer', el: 'poison', path: 8, name: 'Gas Arrow', kind: 'zone', mana: 14, cd: 6, mult: 0.55, per: 0.05, range: 12, zone: { k: 'gas', r: 3.5, dur: 5, tick: 1 }, desc: 'A toxic cloud for 5 s that poisons everything inside each second. Fire makes it explode.' },   // 0.55 + 0.05 a rank since 24 Nov 2026 (the user: too weak; 0.4 + 0.04 before)
  // Frost Trap made more of (24 Nov 2026, the user: more useful and powerful): 0.95 + 0.08 a rank (0.8 + 0.066), an 8 s cooldown (10), and the
  // ground it springs on stays frozen (after: a glacial zone the trap's size for dur s, each tick that share of the hit with the trap's chill
  // on whoever stands in it; combat.js zonePulse)
  trap: { cls: 'archer', el: 'frost', path: 8, name: 'Frost Trap', kind: 'zone', mana: 14, cd: 8, mult: 0.95, per: 0.08, range: 10, rPer: 0.35, zone: { k: 'trap', r: 3.5, trigger: 2.2, arm: 0.3, dur: 20, tick: 0.1, freeze: 2.5, after: { k: 'glacial', dur: 4, tick: 0.5, mult: 0.06 } }, imbue: { chill: 100 }, desc: 'Sets a trap on the ground. The first enemy to step near it springs it, freezing everything within 3.5 m for 2.5 s and leaving the ground frozen for 4 s: whoever stands on it is chilled and cut by the ice. Each rank widens the blast. Two traps at a time.' },
  // level 11: buffs (Focus, reworked)
  kindle: { cls: 'archer', el: 'fire', path: 11, name: 'Kindle', kind: 'buff', mana: 18, cd: 15, dur: 6, buff: { dmgPct: 30 }, per: 0.1, imbue: { ign: 50 }, desc: 'For 6 s, more damage, and your arrows often set enemies alight.' },
  mark: { cls: 'archer', el: 'lightning', path: 11, name: 'Conductive Mark', kind: 'single', mana: 12, cd: 8, mult: 0.8, per: 0.08, imbue: { mark: 8, shock: 1, shockChance: 50 }, desc: 'Marks an enemy for 8 s: it takes 25% more damage from everyone, and every hit on it may arc to its neighbours. 50% chance to Shock it.' },
  leech: { cls: 'archer', el: 'poison', path: 11, name: 'Leeching Venom', kind: 'buff', mana: 18, cd: 15, dur: 8, buff: { regen: 4 }, per: 0.1, leech: 0.4, imbue: { psn: 1, psnChance: 50 }, desc: 'For 8 s, half your arrows poison, and 40% of the poison damage you deal heals you.' },
  ward: { cls: 'archer', el: 'frost', path: 11, name: 'Frost Ward', kind: 'buff', mana: 18, cd: 15, dur: 6, buff: { armor: 40 }, per: 0.1, ward: true, desc: 'For 6 s, a coat of ice: more armour, and anyone who strikes you is chilled.' },
  // level 15
  meteor: { cls: 'archer', el: 'fire', path: 15, name: 'Meteor Arrow', kind: 'groundAoe', mana: 24, cd: 12, mult: 1.4, per: 0.09, radius: 3.5, range: 14, delay: 0.7, big: true, imbue: { ign: 100 }, after: { k: 'fire', r: 3, dur: 4, tick: 0.5, mult: 0.15 }, desc: 'A great burning arrow that crashes down after a moment and leaves the ground on fire.' },
  orb: { cls: 'archer', el: 'lightning', path: 15, name: 'Ball Lightning', kind: 'orb', mana: 20, cd: 6, mult: 0.55, per: 0.055, range: 14, zone: { k: 'orb', r: 3, dur: 2.6, tick: 0.25, speed: 5.5, zaps: 2 }, imbue: { shock: 1, shockChance: 15 }, desc: 'Sends a slow ball of lightning drifting forward; it zaps up to two enemies near it four times a second, each zap with a 15% chance to Shock.' },
  // Contagion Shot made more of (24 Nov 2026, the user: too weak): 1.6 + 0.15 a rank (1.3 + 0.13), three stacks (two), and the infection spreads
  // while the enemy lives (TALENT.infect: a stack jumps to the nearest enemy every so often; combat.js infectSpread), as well as all of it on its death
  contagion: { cls: 'archer', el: 'poison', path: 15, name: 'Contagion Shot', kind: 'single', mana: 16, cd: 6, mult: 1.6, per: 0.15, imbue: { psn: 3, infect: 6 }, desc: 'Three stacks of poison, and the target is infected for 6 s: every 1.5 s a stack of its poison jumps to the nearest enemy within 5 m, and if it dies all its poison spreads to every enemy within 5 m.' },
  nova: { cls: 'archer', el: 'frost', path: 15, name: 'Frost Nova', kind: 'selfAoe', mana: 20, cd: 12, mult: 1.0, per: 0.085, radius: 4.5, imbue: { freeze: 1.6, chill: 100 }, desc: 'A burst of ice around you that freezes every enemy within 4.5 m for 1.6 s. Your way out of a crowd.' },
  // level 20: needs three earlier picks of the same element
  phoenix: { cls: 'archer', el: 'fire', path: 20, name: 'Phoenix Arrow', kind: 'pierce', mana: 30, cd: 12, mult: 3.8, per: 0.253, len: 18, width: 1.4, big: true, imbue: { ign: 100, pyre: 4 }, desc: 'A huge flaming arrow that pierces an 18 m line. Enemies it ignites explode when they die.' },
  storm: { cls: 'archer', el: 'lightning', path: 20, name: 'Stormcaller', kind: 'buff', mana: 30, cd: 20, dur: 8, buff: { asPct: 20 }, per: 0.08, imbue: { strike: 0.6, shock: 1, shockChance: 20 }, desc: 'For 8 s, shoot faster, and every arrow calls down lightning on its target, with a 20% chance to Shock it.' },
  // Plague Swarm (24 Nov 2026, the user: Toxic Bloom, which burst the target's poison, was too like the path's other skills): a swarm of plague
  // flies loosed at the target that hunts on its own (kind 'swarm': a zone that flies to its prey, combat.js swarmMove; zone.speed m/s, a bite
  // every tick s within r m, moving on after hold s on one enemy or when it dies, to another within SWARM.seek m). Old saves: SKILL_RENAMES
  swarm: { cls: 'archer', el: 'poison', path: 20, name: 'Plague Swarm', kind: 'swarm', mana: 26, cd: 12, mult: 0.55, per: 0.055, zone: { k: 'swarm', r: 1.3, dur: 8, tick: 0.5, speed: 7, hold: 3 }, imbue: { psn: 1 }, desc: 'Looses a swarm of plague flies that hunts for 8 s: it feeds on the nearest enemy, biting twice a second and poisoning with every bite, and moves on to the next when it dies or after 3 s.' },
  blizzard: { cls: 'archer', el: 'frost', path: 20, name: 'Blizzard', kind: 'zone', mana: 30, cd: 14, mult: 0.3, per: 0.026, range: 13, zone: { k: 'blizzard', r: 5, dur: 5, tick: 0.5, freezeAfter: 3, freeze: 1.8 }, imbue: { chill: 100, slow: 0.35 }, desc: 'A 5 s blizzard of ice arrows. Enemies who stay in it for 3 s freeze for 1.8 s.' },
};
const EL_ORDER = ['fire', 'lightning', 'poison', 'frost'];
// the warrior's two paths (26 Nov 2026): what the archer's elements are to him. WAYS: their names and colours; pathEls: a class's path keys
export const WAYS = {
  bulwark: { name: 'Bulwark', col: '#8ab0d0', desc: 'Armour, life and holding the line: a shield wall of a man.' },
  fury: { name: 'Fury', col: '#e8703a', desc: 'Damage, speed and reach: a storm of steel.' },
  quake: { name: 'Earthbreaker', col: '#c89a4a', desc: 'Slams that split the ground: fissures, aftershocks, molten rock and stone.' },
};
export const WAY_ORDER = ['bulwark', 'fury', 'quake'];
export const pathEls = cls => cls === 'warrior' ? WAY_ORDER : EL_ORDER;
export const ROOT_SKILL = { archer: 'power', warrior: 'heavy' };   // each class's first skill, the root of its tree
export const pathName = el => ELEMENTS[el]?.name || WAYS[el]?.name || el, pathCol = el => ELEMENTS[el]?.col || WAYS[el]?.col || '#e8c88a';   // an element's or a way's name and colour
// skills that were replaced: a save's ranks, bar slots, sockets and gems carry over under the new id (shared/sim/players.js restore)
export const SKILL_RENAMES = { bloom: 'swarm' };   // Toxic Bloom became Plague Swarm (24 Nov 2026)
// Plague Swarm hunts within seek m of itself; the client is told where it is every tell s (combat.js swarmMove). A wave of Toxic Rain is
// announced WAVE_LEAD s before it lands ('wave', sim.js), so the client's arrows start falling then
export const SWARM = { seek: 10, tell: 0.1 }, WAVE_LEAD = 0.3;
export const QUAKE_ECHO = { delay: 0.6, r: 2.5 };   // Bedrock Roar's aftershock (combat.js quakeEcho): how long after the hit, how wide
for (const A of Object.values(ACTIVE)) if (A.path) { A.req = A.path; A.tier = [2, 5, 8, 11, 15, 20].indexOf(A.path) + 1; A.col = pathEls(A.cls).indexOf(A.el); }
// tree skills go to rank 5, not 10, so each rank is worth 9/4 of an old warrior rank (rank 5 = the old rank 10); the warrior's too since 26 Nov 2026
for (const A of Object.values(ACTIVE)) if (A.cls === 'archer' || A.cls === 'warrior') { A.maxRank = 5; A.per = +(A.per * 9 / 4).toFixed(4); }
// skills cost more mana than the numbers above (set when mana regenerated faster); costs are whole numbers
export const MANA_COST = 1.35;
for (const A of Object.values(ACTIVE)) A.mana = Math.round(A.mana * MANA_COST);
// how a skill is aimed, shared by the client (what it sends) and the server (what it expects):
// at a spot on the ground, at yourself, or at an enemy (everything else)
export const GROUND_KINDS = ['groundAoe', 'leap', 'zone', 'vault'], SELF_KINDS = ['selfAoe', 'buff'];
export const aimOf = s => GROUND_KINDS.includes(ACTIVE[s]?.kind) ? 'ground' : SELF_KINDS.includes(ACTIVE[s]?.kind) ? 'self' : 'enemy';
export const MAX_RANK = 10;
export const maxRank = s => ACTIVE[s]?.maxRank || MAX_RANK;
// a skill's area at a rank: its blast or ground radius, plus rPer metres for each rank above the first
export const skillRadius = (s, rank) => { const A = ACTIVE[s], base = A?.zone?.r ?? A?.radius; return base == null ? null : +(base + (A.rPer || 0) * (Math.max(1, rank) - 1)).toFixed(2); };
// a rank needs the skill's level requirement + (rank - 1)
export const rankReq = (s, rank) => ACTIVE[s].req + (rank - 1);
// every skill hits 15% harder than its table says (13 Nov 2026); everything that deals skill damage goes through here
export const SKILL_DMG = 1.15;
export const skillMult = (s, rank) => ACTIVE[s].mult ? (ACTIVE[s].mult + ACTIVE[s].per * (rank - 1)) * SKILL_DMG : 0;

// ---------------------------------------------------------------- passive tree
// Rebuilt 18 Nov 2026 (TREE_VERSION 3; the user: "those passive skills give too much boost... more passive skills with
// smaller bonuses, so the progress is slower, and a few key bonuses that change how the character plays"). Six branches
// radiate from the centre, each longer than before: a spine of seven small nodes (the 3rd and 6th "Greater"), five clusters
// hanging off it on alternating sides (two smalls, a notable, a small, and attribute nodes beside them), two playstyle
// nodes ('mech': a new way to fight, like Piercing Shots or Twin Shot) at the end of the 2nd and 4th clusters, and the
// keystone with its big trade-off at the tip. Bridges join neighbouring branches at two rings. About 265 nodes (151 before),
// each small one giving about 40% of what it did, so a point a level buys less and the tree lasts much longer.
// One point a level; a node needs a neighbour you already have (canAllocate). Positions are in tree units (drawn in src/ui/game-ui.js).
export const BRANCHES = [
  { key: 'might', name: 'Might', col: '#d0453a', glyph: 'swords', attr: 'str', small: { dmgPct: 1.2 },
    notes: [{ name: 'Brutality', dmgPct: 7, flatDmg: 1 }, { name: 'Bloodletter', dmgPct: 5, lifeOnHit: 1 }, { name: 'Executioner', critMulti: 12, dmgPct: 4 }, { name: 'Heavy Draw', dmgPct: 6, flatDmg: 2 }, { name: 'Warpath', dmgPct: 5, asPct: 3 }],
    mech: [{ name: 'Bloodthirst', desc: 'Every enemy you kill gives back 2% of your maximum Life.', killHeal: 2 },
      { name: 'Shrapnel', desc: '15% chance that an enemy you kill bursts apart, dealing a quarter of its maximum Life to the enemies around it (3 m).', burstCh: 15 }],
    key_: { name: "Berserker's Oath", desc: 'Fight with abandon: far more damage and faster attacks, but your armour counts for less.', dmgPct: 22, asPct: 7, armorPct: -25 } },
  { key: 'fort', name: 'Fortitude', col: '#d39a3a', glyph: 'heart', attr: 'str', small: { life: 5 },
    notes: [{ name: 'Iron Hide', life: 25, armor: 12 }, { name: 'Second Wind', regen: 2, life: 15 }, { name: 'Bulwark', armor: 20, str: 4 }, { name: 'Thick Skin', lifePct: 4 }, { name: 'Stalwart', armor: 15, regen: 1 }],
    mech: [{ name: 'Last Stand', desc: 'When your Life falls below 30%, you recover a quarter of it at once. Once every 45 seconds.', lastStand: 1 },
      { name: 'Thorns', desc: 'Enemies that hit you take 15% of the damage back.', thorns: 15 }],
    key_: { name: 'Unbreakable', desc: 'A wall of a body: more life and armour, but you move a little slower.', lifePct: 10, armorPct: 18, msPct: -8 } },
  { key: 'agi', name: 'Agility', col: '#6fb04a', glyph: 'boot', attr: 'dex', small: { asPct: 0.6 },
    notes: [{ name: 'Fleetfoot', msPct: 5, asPct: 3 }, { name: 'Quickdraw', asPct: 5, dex: 4 }, { name: 'Wind Dancer', stRegen: 3, stamina: 20, msPct: 3 }, { name: 'Light Step', msPct: 4, stamina: 15 }, { name: 'Nimble', asPct: 4, stRegenPct: 10 }],
    mech: [{ name: 'Twin Shot', desc: 'Each attack has a 12% chance to loose a second arrow at another enemy nearby (or the same one). In melee: to strike twice.', twinCh: 12 },
      { name: 'Evasion', desc: '7% chance to evade an enemy\'s hit completely.', evadeCh: 7 }],
    key_: { name: 'Blur', desc: 'Faster than anything on the field, at the cost of a thinner skin.', asPct: 10, msPct: 8, lifePct: -10 } },
  { key: 'prec', name: 'Precision', col: '#4a8ad8', glyph: 'star', attr: 'dex', small: { crit: 0.5 },
    notes: [{ name: 'Deadeye', crit: 3, critMulti: 15 }, { name: 'Weak Spot', critMulti: 22 }, { name: 'Hawk Eye', crit: 2.5, dex: 4 }, { name: 'Steady Aim', crit: 2, dmgPct: 3 }, { name: 'Killer Instinct', critMulti: 15, crit: 1.5 }],
    mech: [{ name: 'Piercing Shots', desc: 'Your arrows have a 20% chance to pass through their target and hit the next enemy behind it, for 70% damage. In melee: to hit a second enemy beside it.', pierceCh: 20 },
      { name: 'Ricochet', desc: 'When your arrow kills an enemy, it has a 25% chance to fly on to the nearest enemy within 7 m.', ricoCh: 25 }],
    key_: { name: "Assassin's Mark", desc: 'Everything rides on the critical hit: far more of them, and far harder, but ordinary hits are weaker.', crit: 7, critMulti: 35, dmgPct: -10 } },
  { key: 'fortune', name: 'Fortune', col: '#a8c040', glyph: 'gem', attr: 'int', small: { mf: 2, gf: 3 },
    notes: [{ name: 'Treasure Hunter', mf: 9, gf: 15 }, { name: 'Golden Touch', gf: 25 }, { name: 'Lucky Find', mf: 12 }, { name: 'Scavenger', mf: 6, gf: 10 }, { name: 'Prospector', gf: 15, mf: 4 }],
    mech: [{ name: 'Lucky Strike', desc: '6% chance that a hit deals double damage.', luckyHit: 6 },
      { name: 'Thrifty', desc: '15% chance that a potion you drink is not used up.', potionKeep: 15 }],
    key_: { name: "Fate's Favour", desc: 'The world turns your way: rarer loot, more gold, and the odd lucky strike.', mf: 22, gf: 30, crit: 2 } },
  { key: 'arcana', name: 'Arcana', col: '#9a5ad0', glyph: 'drop', attr: 'int', small: { mana: 4, manaRegen: 0.1 },
    notes: [{ name: 'Wellspring', mana: 20, manaRegen: 1 }, { name: 'Elemental Focus', fireDmg: 4, lightDmg: 4, psnDmg: 4, frostDmg: 4 }, { name: 'Lingering Spells', statusDur: 9, int: 4 }, { name: 'Deep Well', mana: 25 }, { name: 'Attunement', fireDmg: 3, lightDmg: 3, psnDmg: 3, frostDmg: 3, manaRegen: 0.5 }],
    mech: [{ name: 'Quickened Mind', desc: 'Your skills recharge 10% faster.', cdr: 10 },
      { name: 'Spellweaver', desc: 'Your skills cost 15% less mana.', manaCostPct: -15 }],
    key_: { name: 'Archmage', desc: 'Mind over matter: much stronger elements and a deep well of mana.', int: 14, fireDmg: 10, lightDmg: 10, psnDmg: 10, frostDmg: 10, mana: 35 } },
];
const statsOf = o => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'name' && k !== 'desc'));
const scaleStats = (o, k) => Object.fromEntries(Object.entries(o).map(([a, v]) => [a, Math.round(v * k * 10) / 10]));
export const PASSIVES = { root: { x: 0, y: 0, name: 'Origin', stats: {}, links: [], kind: 'root' } };
export const TREE_TIP = 720;   // the keystones' radius (the drawing frames the tree from this)
{
  const D = Math.PI / 180, link = (a, b) => { PASSIVES[a].links.push(b); PASSIVES[b].links.push(a); };
  const put = (id, r, ang, o) => { PASSIVES[id] = { x: Math.round(Math.cos(ang * D) * r), y: Math.round(Math.sin(ang * D) * r), links: [], ...o }; return id; };
  const RINGS = [170, 245, 320, 395, 470, 545, 620];   // the spine's seven small nodes
  BRANCHES.forEach((B, k) => {
    const A = k * 60 - 90, S = { ...B.small };   // this branch's angle (Might at the top), and its small node
    const AT = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' }[B.attr];
    const spine = RINGS.map((r, i) => put(`${B.key}${i + 1}`, r, A, { name: i === 2 || i === 5 ? `Greater ${B.name}` : B.name, stats: i === 2 || i === 5 ? scaleStats(S, 2) : S, branch: k, kind: 'small' }));
    link('root', spine[0]); for (let i = 1; i < spine.length; i++) link(spine[i - 1], spine[i]);
    const ks = put(`${B.key}K`, TREE_TIP, A, { name: B.key_.name, desc: B.key_.desc, stats: statsOf(B.key_), branch: k, kind: 'keystone' }); link(spine[6], ks);
    // five clusters, off the 2nd to 6th spine nodes, on alternating sides (the same side for every branch at a ring, so
    // neighbours' clusters never meet): two smalls, a notable, a small beyond it, and +2 to the branch's attribute twice
    B.notes.forEach((N, j) => {
      const from = spine[j + 1], side = j % 2 ? -1 : 1, r0 = RINGS[j + 1], da = side * [12, 9.5, 8, 7, 6][j];
      const c1 = put(`${B.key}c${j}a`, r0 + 12, A + da, { name: B.name, stats: S, branch: k, kind: 'small' });
      const c2 = put(`${B.key}c${j}b`, r0 + 38, A + da * 1.55, { name: B.name, stats: S, branch: k, kind: 'small' });
      const n = put(`${B.key}n${j}`, r0 + 60, A + da * 2.05, { name: N.name, stats: statsOf(N), branch: k, kind: 'notable' });
      const c3 = put(`${B.key}c${j}c`, r0 + 90, A + da * 1.7, { name: B.name, stats: S, branch: k, kind: 'small' });
      link(from, c1); link(c1, c2); link(c2, n); link(n, c3);
      const a1 = put(`${B.key}a${j}`, r0 + 118, A + da * 1.25, { name: AT, stats: { [B.attr]: 2 }, branch: k, kind: 'attr' });
      const a2 = put(`${B.key}s${j}`, r0 + 22, A - da * 0.8, { name: AT, stats: { [B.attr]: 2 }, branch: k, kind: 'attr' });
      link(c3, a1); link(from, a2);
      // the playstyle nodes, at the far end of the 2nd and 4th clusters
      if (j === 1 || j === 3) { const M = B.mech[j === 1 ? 0 : 1], m = put(`${B.key}m${j === 1 ? 0 : 1}`, r0 + 128, A + da * 2.35, { name: M.name, desc: M.desc, stats: statsOf(M), branch: k, kind: 'mech' }); link(c3, m); }
    });
  });
  // bridges between neighbours: a mixed node at the 5th and 7th rings, halfway round, joined to both spines
  BRANCHES.forEach((B, k) => {
    const nb = BRANCHES[(k + 1) % 6], A = k * 60 - 60;
    for (const [r, i] of [[500, 5], [650, 7]]) {
      const id = put(`${B.key}-${nb.key}${i}`, r, A, { name: `${B.name} & ${nb.name}`, stats: { ...scaleStats(B.small, 0.6), ...scaleStats(nb.small, 0.6) }, bridge: true, kind: 'small' });
      link(`${B.key}${i}`, id); link(id, `${nb.key}${i}`);
    }
  });
}
export const TREE_NODES = Object.keys(PASSIVES).length;
export const canAllocate = (have, id) => !have.has(id) && PASSIVES[id] && PASSIVES[id].links.some(l => have.has(l));

export const STAT_LABEL = {
  thorns: v => `Strikes back for ${v}% weapon damage`, dr: v => `${v}% less damage taken`, regenPct: v => `+${v}% life a second`,
  life: v => `+${v} maximum Life`, mana: v => `+${v} maximum Mana`, armor: v => `+${v} Armour`, dmgPct: v => `+${v}% increased Damage`, flatDmg: v => `Adds +${v} Damage`,
  asPct: v => `+${v}% Attack Speed`, crit: v => `+${v}% Critical Chance`, critMulti: v => `+${v}% Critical Multiplier`, msPct: v => `+${v}% Movement Speed`,
  mf: v => `+${v}% Rarity of Items found`, gf: v => `+${v}% Gold found`, manaRegen: v => `+${v} Mana Regeneration`, regen: v => `+${v} Life Regeneration`,
  stamina: v => `+${v} maximum Stamina`, stRegen: v => `+${v} Stamina Regeneration`, stRegenPct: v => `+${v}% Stamina Regeneration`,
  hpPots: v => `+${v} Healing Potions on the belt`, mpPots: v => `+${v} Mana Potions on the belt`,
  str: v => `+${v} Strength`, dex: v => `+${v} Dexterity`, int: v => `+${v} Intelligence`, allAttr: v => `+${v} to all Attributes`,
  lifePct: v => `+${v}% maximum Life`, armorPct: v => `+${v}% Armour`, statusDur: v => `+${v}% Status duration`,
  fireDmg: v => `+${v}% Fire Damage`, lightDmg: v => `+${v}% Lightning Damage`, psnDmg: v => `+${v}% Poison Damage`, frostDmg: v => `+${v}% Frost Damage`,
  firePen: v => `+${v}% Fire Penetration`, lightPen: v => `+${v}% Lightning Penetration`, psnPen: v => `+${v}% Poison Penetration`, frostPen: v => `+${v}% Frost Penetration`,
  fireSkills: v => `+${v} Fire skills`, lightSkills: v => `+${v} Lightning skills`, psnSkills: v => `+${v} Poison skills`, frostSkills: v => `+${v} Frost skills`,
  ignDur: v => `+${v}% Ignite duration`, chillEff: v => `+${v}% Chill strength`, psnCap: v => `+${v} Poison stacks`, chains: v => `+${v} Lightning arcs`,
  lifeOnHit: v => `+${v} Life per Hit`, manaOnHit: v => `+${v} Mana per Hit`, block: v => `+${v}% Block`,
  frzOnHit: v => `${v}% chance to Freeze on Hit`, ignOnHit: v => `${v}% chance to Ignite on Hit`, psnOnHit: v => `${v}% chance to Poison on Hit`, shockOnHit: v => `${v}% chance to Shock on Hit`,
  // the playstyle nodes (18 Nov 2026)
  killHeal: v => `Kills restore ${v}% of your Life`, burstCh: v => `${v}% chance slain enemies burst apart`, lastStand: () => 'Last Stand: recover 25% Life below 30% (45 s)',
  thorns: v => `Attackers take ${v}% of their damage back`, twinCh: v => `${v}% chance to loose a second arrow`, evadeCh: v => `${v}% chance to evade a hit`,
  pierceCh: v => `${v}% chance your arrows pierce`, ricoCh: v => `${v}% chance a killing arrow flies on`, luckyHit: v => `${v}% chance to deal double damage`,
  potionKeep: v => `${v}% chance a potion is not used up`, cdr: v => `Skills recharge ${v}% faster`, manaCostPct: v => `Skills cost ${Math.abs(v)}% ${v < 0 ? 'less' : 'more'} mana`,
};

// ---------------------------------------------------------------- derived stats
// stamina, spent by rolling (Space) so it can't be done all the time; boots, body armour, helmets and necklaces can add to it
const BASES_RANGED = ['bow', 'crossbow'];
export const STAMINA = { max: 100, regen: 12, roll: 40, delay: 0.6 };   // pool, per second, a roll's cost, pause before it refills
export function computeStats(p) {
  const C = CLASSES[p.cls] || CLASSES.warrior, add = {};
  const acc = o => { for (const k in o) if (typeof o[k] === 'number') add[k] = (add[k] || 0) + o[k]; };
  for (const sl of SLOTS) { const it = p.equip?.[sl]; if (!it) continue; acc(isJewel(it) && it.up ? forged(it).mods : it.mods);   // a forged necklace's or ring's bonuses are stronger
    const imp = implicitOf(it); if (imp) acc(imp); }   // and their base maximum Life and Mana (19 Nov 2026)
  for (const id of p.passives || []) acc(PASSIVES[id]?.stats || {});
  for (const b of p.buffs || []) acc(b.stats);
  for (const el of p.mastery || []) acc(MASTERY[el]?.stats || {});   // the warrior's path masteries (always on)
  // set bonuses: each threshold reached adds its stats (msPct, extraArrows, statusDur)
  const sets = setCounts(p.equip);
  for (const [id, n] of Object.entries(sets)) for (const [need, st] of Object.entries(SETS[id]?.bonus || {})) if (n >= +need) acc(st);
  // Legendaries worn: their special effects (Sim checks S.leg.<id>)
  const leg = {}; for (const sl of SLOTS) { const it = p.equip?.[sl]; if (it?.leg) leg[it.leg] = 1; }
  const w = p.equip?.weapon, sh = p.equip?.offhand;
  // attributes: the class's own (growing with level), plus gear and passives
  const at = k => Math.floor((C.attr?.[k]?.[0] || 0) + (C.attr?.[k]?.[1] || 0) * (p.level - 1) + (add[k] || 0) + (add.allAttr || 0));   // whole points
  const str = at('str'), dex = at('dex'), int = at('int'), isRanged = !!(w && BASES_RANGED.includes(w.base));
  let armor = C.armor + (add.armor || 0);
  for (const sl of ['helmet', 'body', 'gloves', 'boots', 'offhand', 'belt']) { const it = p.equip?.[sl]; if (it?.stats.armor) armor += forged(it).armor ?? (it.stats.armor - (it.mods.armor || 0)); }   // base armour, with its forge level
  armor *= 1 + str * ATTR.str.armorPct / 100;                                                            // Strength
  armor = Math.max(0, armor * (1 + (add.armorPct || 0) / 100));                                           // keystones: ± % armour
  const dmgMul = 1 + ((add.dmgPct || 0) + (isRanged ? dex * ATTR.dex.rangedDmg : str * ATTR.str.meleeDmg)) / 100;   // Dexterity for bows, Strength in melee
  const elInt = int * ATTR.int.elDmg;                                                                     // Intelligence
  const S = {
    maxHp: Math.max(1, Math.round((C.life + C.lifeLvl * (p.level - 1) + (add.life || 0)) * (1 + (add.lifePct || 0) / 100))),
    maxMp: Math.round(C.mana + C.manaLvl * (p.level - 1) + (add.mana || 0) + int * ATTR.int.mana),
    armor: Math.round(armor),
    dmgMin: Math.round(((w ? forged(w).dmgMin : 2) + (add.flatDmg || 0)) * dmgMul),
    dmgMax: Math.round(((w ? forged(w).dmgMax : 4) + (add.flatDmg || 0)) * dmgMul),
    aps: +((w ? w.stats.aps : 1.2) * (C.apsMul || 1) * (1 + ((add.asPct || 0) + dex * ATTR.dex.asPct) / 100)).toFixed(2),   // (apsMul: the warrior's weapons swing 20% slower than their base, 30 Nov 2026)
    asBonus: +((add.asPct || 0) + dex * ATTR.dex.asPct).toFixed(1),   // % attack speed from gear, passives and Dexterity (for the character sheet)
    range: w ? w.stats.range : 1.6,
    ranged: !!(w && (w.base === 'bow' || w.base === 'crossbow')),
    weapon: w ? w.base : null, shield: !!sh,
    crit: Math.min(75, +(5 + (add.crit || 0) + dex * ATTR.dex.crit).toFixed(1)), critMulti: 150 + (add.critMulti || 0),
    ms: +(2.85 * (1 + (add.msPct || 0) / 100)).toFixed(2), // base walking pace 2.85 m/s; boots, necklaces and Agility raise it
    regen: +(1 + (add.regen || 0)).toFixed(1), manaRegen: +(1.5 + (add.manaRegen || 0) + int * ATTR.int.manaRegen).toFixed(1), // base 1.5 mana a second (2.8 before 15 Nov 2026: mana came back too fast)
    maxSt: Math.round(STAMINA.max + (add.stamina || 0)), stRegen: +((STAMINA.regen + (add.stRegen || 0)) * (1 + (add.stRegenPct || 0) / 100)).toFixed(1),   // stamina: what rolling spends
    lifeOnHit: add.lifeOnHit || 0, manaOnHit: add.manaOnHit || 0, mf: add.mf || 0, gf: add.gf || 0,
    thorns: add.thorns || 0, dr: Math.min(75, add.dr || 0), regenPct: add.regenPct || 0, quakeEcho: add.quakeEcho || 0, quakeArea: add.quakeArea || 0,   // (quakeEcho: Bedrock Roar's aftershocks, %; quakeArea: the Stoneblood mastery, % larger Earthbreaker slams; 6 Dec 2026)   // the warrior's buffs (26 Nov 2026): Riposte strikes back for % of weapon damage; Unbreakable: % less damage taken, % of life back a second
    block: sh ? Math.min(60, sh.stats.block || 0) : 0,   // a shield's own block bonus is already in its stats
    // the archer's elements (items: EL_STATS): % more damage, resistance ignored, skill levels; and status tweaks
    elDmg: { fire: +((add.fireDmg || 0) + elInt).toFixed(1), lightning: +((add.lightDmg || 0) + elInt).toFixed(1), poison: +((add.psnDmg || 0) + elInt).toFixed(1), frost: +((add.frostDmg || 0) + elInt).toFixed(1) },
    str, dex, int,
    elPen: { fire: add.firePen || 0, lightning: add.lightPen || 0, poison: add.psnPen || 0, frost: add.frostPen || 0 },
    elSkills: { fire: add.fireSkills || 0, lightning: add.lightSkills || 0, poison: add.psnSkills || 0, frost: add.frostSkills || 0 },
    // resistances (17 Nov 2026): what's taken off elemental damage you take (Sim.damage), capped; resRaw before the cap
    res: { frost: Math.min(RES_CAP, add.frostRes || 0), fire: Math.min(RES_CAP, add.fireRes || 0) }, resRaw: { frost: add.frostRes || 0, fire: add.fireRes || 0 },
    ignDur: add.ignDur || 0, chillEff: add.chillEff || 0, psnCap: add.psnCap || 0, chains: add.chains || 0, statusDur: add.statusDur || 0, frzOnHit: add.frzOnHit || 0, ignOnHit: add.ignOnHit || 0, psnOnHit: add.psnOnHit || 0, shockOnHit: add.shockOnHit || 0, extraArrows: add.extraArrows || 0,
    // the passive tree's playstyle nodes (18 Nov 2026; used in shared/sim/combat.js, sim.js and items.js)
    killHeal: add.killHeal || 0, burstCh: add.burstCh || 0, lastStand: add.lastStand ? 1 : 0, thorns: add.thorns || 0, twinCh: Math.min(50, add.twinCh || 0),
    evadeCh: Math.min(30, add.evadeCh || 0), pierceCh: Math.min(75, add.pierceCh || 0), ricoCh: Math.min(75, add.ricoCh || 0), luckyHit: Math.min(30, add.luckyHit || 0),
    potionKeep: Math.min(50, add.potionKeep || 0), cdr: Math.min(40, add.cdr || 0), manaCost: Math.max(0.5, 1 + (add.manaCostPct || 0) / 100),
    sets, leg,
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
export const PATHS = Object.fromEntries(PATH_LEVELS.map(l => [l, Object.fromEntries(Object.entries(ACTIVE).filter(([, A]) => A.path === l).map(([id, A]) => [A.el, id]))]));
// what a mastered element adds to every hit (percent chances)
export const MASTERY = {
  fire: { name: 'Ember Arrows', imbue: { ign: 20 }, desc: 'Every hit has a 20% chance to set the enemy alight.' },
  lightning: { name: 'Static Arrows', imbue: { chain: 20 }, desc: 'Every hit has a 20% chance to arc on to a nearby enemy.' },
  poison: { name: 'Venom Arrows', imbue: { psn: 1, psnChance: 30 }, desc: 'Every hit has a 30% chance to add a stack of poison.' },
  // the warrior's (26 Nov 2026): no imbue, stats that are always on (computeStats)
  bulwark: { name: 'Iron Constitution', stats: { lifePct: 10, armorPct: 15 }, desc: 'Always: 10% more life and 15% more armour.' },
  fury: { name: 'Battle Fury', stats: { dmgPct: 10, asPct: 8 }, desc: 'Always: 10% more damage and 8% faster attacks.' },
  quake: { name: 'Stoneblood', stats: { armorPct: 15, quakeArea: 15 }, desc: 'Always: 15% more armour, and your Earthbreaker slams reach 15% further.' },   // (6 Dec 2026; quakeArea: combat.js quakeR)
  frost: { name: 'Frost Arrows', imbue: { chill: 25, frz: 10 }, chilledDmg: 15, desc: 'Every hit has a 25% chance to chill; chilled enemies may freeze. Your hits on chilled enemies deal 15% more damage.' },   // chilledDmg: 20 Nov 2026 (Frost had no damage of its own here)
};
export const MASTERY_PICKS = 2, CAPSTONE_PICKS = 3;
// how the statuses work (seconds, shares of damage, caps)
export const TALENT = {
  ignite: { share: 0.6, dur: 4 },
  chain: { share: 0.6, range: 5 },
  shock: { per: 4, pvp: 2, max: 5, dur: 4, stun: 0.5, next: 40 },   // Shock: % more damage taken per stack (from players: pvp), stacks, seconds (refreshed by each); since 9 Dec 2026 (the user: a shock should stun and make the next hit hurt more) a fresh shock stuns stun s (stun()'s immunity and caps) and charges the enemy: the next hit on it takes next % more and spends the charge
  poison: { share: 0.4, dur: 4, cap: 6 },
  infect: { every: 1.5, r: 5 },   // Contagion Shot's infection (24 Nov 2026): every `every` s a stack of its poison jumps to the nearest enemy within r m, and all of it on a death
  chill: { slow: 0.25, dur: 2, freezeChance: 10, freeze: 2.5, immune: 4, frozenDmg: 50 },
  stun: { immune: 3, chanceImm: 1, elite: 1, boss: 0.5 },   // the warrior's stuns (26 Nov 2026): seconds of immunity after one; an elite's longest stun; a boss's share of it   // freeze: seconds frozen when a chilled enemy freezes (14 Nov 2026: 2.5, was 1.8) // frozenDmg: % more damage a frozen enemy takes
};
const picksOf = (picks, el, below = 99) => PATH_LEVELS.filter(l => l < below && picks[l] === el).length;
export const masteries = p => pathEls(p.cls).filter(el => picksOf(p.paths || {}, el) >= MASTERY_PICKS);
// can this archer take `el` at tree level `lvl`? Levels are taken in order; level 20 needs 3 picks of that element
export function canPickPath(p, lvl, el) {
  lvl = +lvl; const picks = p.paths || {};
  if (typeof el !== 'string' || !Object.hasOwn(PATHS[lvl] || {}, el) || ACTIVE[PATHS[lvl][el]]?.cls !== p.cls || p.level < lvl || picks[lvl]) return false;   // (a path of another class is not his)
  if (!PATH_LEVELS.filter(l => l < lvl).every(l => picks[l])) return false;
  return lvl !== 20 || picksOf(picks, el, 20) >= CAPSTONE_PICKS;
}
// resetting the tree: costs gold that grows with level, and is only done in town (Sim.handle 'respec')
export const respecCost = p => 20 * p.level;
export const hasTreePicks = p => Object.keys(p.paths || {}).length > 0;
// tree choices waiting to be made (for the badge)
export const pathsWaiting = p => PATH_LEVELS.filter(l => pathEls(p.cls).some(el => canPickPath(p, l, el))).length;
