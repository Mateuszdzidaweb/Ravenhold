// The simulation's constants and small helpers (split out of shared/sim.js): the creatures (ENEMY), the boss tunings,
// the safe zones, chat limits, elemental blows. Every part of the Sim (shared/sim/*.js) imports from here.
import { baseZone } from '../dungeon.js';
import { LEGENDARIES } from '../items.js';
import { ACTIVE, rankPower } from '../skills.js';
import { ZONES } from '../world.js';

// how close a player has to walk to a pile of gold to pick it up without clicking
export const GOLD_REACH = 1.6;

export const TICK = 1 / 20;
// Conductive Mark: hits on a marked enemy arc 30% of the time
export const MARK_ARC = { chain: 30 };

// hits made by Legendary effects (items.js LEGENDARIES): their element, and they set nothing else off (no procs, so no
// chains of effects)
// crystal: Ice Shot's bursting crystal; hail: Hail Barrage's splash; overload: an Overload gem's discharge
export const SRC_EL = {
  chain: 'lightning',
  fireburst: 'fire',
  thunder: 'lightning',
  shatter: 'frost',
  crystal: 'frost',
  hail: 'frost',
  overload: 'lightning',
};

// (shrapnel, thorns: the passive tree's; overload: an Overload gem's discharge)
export const NO_PROC = new Set([
  'chain',
  'fireburst',
  'thunder',
  'shatter',
  'crystal',
  'hail',
  'holy',
  'oath',
  'shrapnel',
  'thorns',
  'overload',
]);

export const ARROW_KINDS = new Set(['single', 'fork', 'cone', 'pierce', 'multishot', 'barrage']);

// a skill's rank with the +skill levels from gear for its element (items.js: fireSkills, ...)
// a skill's power: its rank's (rankPower, shared/skills.js) and gear's "+1 to Fire skills"
export const rankOf = (player, s) => {
  const skill = player.skills[s];
  if (!skill) return 0;
  const el = ACTIVE[s]?.el;
  return rankPower(skill) + (el ? player.S?.elSkills?.[el] || 0 : 0);
};

export const rnd = (a, b) => a + Math.random() * (b - a);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// where something is, as sent to the clients
export const spotOf = ({ x, z }) => ({ x: +x.toFixed(2), z: +z.toFixed(2) });
export const INV_SIZE = 40;
export const SAVE_VERSION = 1;
// shown on the character, sent as tier*4+rarity+1
export const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
// k5 (key 5) added; older saves load it empty
export const BAR_KEYS = ['rmb', 'k1', 'k2', 'k3', 'k4', 'k5'];

// kept for the older themes' HUD
export const SKILLS = {
  pistol: { name: 'Skill', cd: 6, range: 11, dmg: [38, 50], mana: 25 },
  potion: { name: 'Healing Potion', cd: 1, heal: 45 },
};

// speed: chase speed in m/s (half the original pace, so fights are slower and readable; players move at 2.64 m/s base)
// aggro: how close (m) you can get before it notices you and attacks; pack wolves within 7 m of it join in frost /
// fire: the share of its blows that is frost / fire: armour doesn't stop that part, the resistance does; reach: attack
// distance; hit: delay from swing to damage; pack: a pack (wolves) or band (bandits) joins a fight together; roar:
// seconds a bear stands its ground roaring when it first spots you
export const ENEMY = {
  bandit: { name: 'Bandit', hp: 60, dmg: [4, 7], speed: 1.6, atkRate: 1.6, xp: 35, aggro: 4, pack: true },
  // the waters' goblins and the graveyard's dead. Goblins: quick, fragile, in bands with a boss; the dead: slow, tough,
  // never alone, poison does little to what has no blood
  goblin: {
    name: 'Goblin',
    hp: 42,
    dmg: [3, 6],
    speed: 1.95,
    atkRate: 1.25,
    xp: 32,
    aggro: 5,
    reach: 1.45,
    hit: 0.3,
    pack: true,
  },
  goblin_chief: {
    name: 'Goblin Boss',
    hp: 150,
    dmg: [7, 11],
    speed: 1.8,
    atkRate: 1.5,
    xp: 110,
    aggro: 5.5,
    reach: 1.65,
    hit: 0.35,
    pack: true,
    elite: true,
  },
  skeleton: {
    name: 'Restless Dead',
    hp: 72,
    dmg: [5, 8],
    speed: 1.4,
    atkRate: 1.7,
    xp: 46,
    aggro: 6,
    reach: 1.75,
    hit: 0.4,
    pack: true,
    resist: { poison: 25 },
  },
  // the warden (our own Meshy skeleton with a round shield and a sword, fitted to the bandit's skeleton by
  // tools/blender_fit_humanoid.py): about one in three of the dead, slower and sturdier behind its shield
  skeleton_warden: {
    name: 'Bone Warden',
    hp: 108,
    dmg: [6, 9],
    speed: 1.3,
    atkRate: 1.85,
    xp: 62,
    aggro: 6,
    reach: 1.8,
    hit: 0.42,
    pack: true,
    resist: { poison: 25 },
  },
  // the wraith (a CC0 Meshy community model, "Tattered Hooded Skeletal Figure", fitted by
  // tools/blender_fit_humanoid.py): one with each pack of the dead; quick and clawing, and hard to hurt with frost or
  // poison
  // two more undead: the rotting dead of the burned hamlet and the battlefield, slow and hard to put down; and bone
  // archers in the skeletons' packs, keeping their distance like the Rime Caster (tickCaster)
  zombie: {
    name: 'Rotting Dead',
    hp: 96,
    dmg: [6, 9],
    speed: 1.15,
    atkRate: 1.9,
    xp: 50,
    aggro: 5.5,
    reach: 1.7,
    hit: 0.45,
    pack: true,
    resist: { poison: 50 },
  },
  // the Candlewarden, keeper of the ruined shrine's candles: a floating reaper with a violet-flamed scythe. A boss out
  // in the wilds (no dungeon): it scales to your level like the creatures round it (two above), drops a boss's loot and
  // comes back 15 minutes after it falls (respawn). Its fight (tickCandle, CANDLE): a reaping sweep round itself,
  // candle flames under you, and wraiths called at 2/3 and 1/3 of its life
  candle_wraith: {
    name: 'The Candlewarden',
    hp: 1500,
    dmg: [10, 16],
    speed: 1.7,
    atkRate: 1.7,
    xp: 650,
    aggro: 8,
    reach: 2.6,
    hit: 0.45,
    elite: true,
    boss: true,
    fire: 0.35,
    respawn: 900,
    resist: { poison: 50, fire: 25 },
  },
  // the main story's named elites (shared/quests.js): existing bodies, tinted and sized (src/render/models.js
  // STAND_INS), each at its own camp in town.json, a level above the creatures round it like any elite; they come back
  // 15 minutes after they fall, so a second player on the same mission finds one
  gristle: {
    name: 'Gristle',
    hp: 380,
    dmg: [8, 13],
    speed: 1.85,
    atkRate: 1.45,
    xp: 220,
    aggro: 6,
    reach: 1.7,
    hit: 0.35,
    pack: true,
    elite: true,
    respawn: 900,
  }, // the goblins' boss at Haldane Farm, a pot on his head
  bellringer: {
    name: 'The Bell-ringer',
    hp: 520,
    dmg: [10, 15],
    speed: 1.3,
    atkRate: 2.0,
    xp: 300,
    aggro: 7,
    reach: 2.0,
    hit: 0.45,
    pack: true,
    elite: true,
    respawn: 900,
    resist: { poison: 40, frost: 15 },
  }, // the burned hamlet's dead knight
  mire_mother: {
    name: 'Mother Mire',
    fire: 0.45,
    hp: 560,
    dmg: [9, 14],
    speed: 1.55,
    atkRate: 1.6,
    xp: 340,
    aggro: 7.5,
    reach: 1.9,
    hit: 0.4,
    pack: true,
    elite: true,
    respawn: 900,
    resist: { poison: 30 },
  }, // the Hollow Cultists' crone at the Black Mire
  grave_herald: {
    name: 'The Grave Herald',
    hp: 900,
    dmg: [12, 18],
    speed: 1.7,
    atkRate: 1.5,
    xp: 520,
    aggro: 8,
    reach: 2.0,
    hit: 0.4,
    pack: true,
    elite: true,
    respawn: 900,
    resist: { fire: 25, frost: 25 },
  }, // the pale masks' herald in the wardens' graveyard
  skeleton_archer: {
    name: 'Bone Archer',
    hp: 52,
    dmg: [5, 8],
    speed: 1.6,
    atkRate: 2.5,
    xp: 54,
    aggro: 12,
    reach: 15,
    hit: 0.3,
    pack: true,
    ranged: true,
    arrow: true,
    resist: { poison: 25 },
  },
  wraith: {
    name: 'Hollow Wraith',
    hp: 80,
    dmg: [7, 10],
    speed: 1.75,
    atkRate: 1.5,
    xp: 58,
    aggro: 7,
    reach: 1.7,
    hit: 0.35,
    pack: true,
    resist: { poison: 50, frost: 20 },
  },
  skeleton_knight: {
    name: 'Grave Knight',
    hp: 270,
    dmg: [11, 16],
    speed: 1.35,
    atkRate: 1.9,
    xp: 170,
    aggro: 6.5,
    reach: 1.9,
    hit: 0.45,
    pack: true,
    elite: true,
    resist: { poison: 25, frost: 15 },
  },
  captain: {
    name: 'Bandit Captain',
    hp: 150,
    dmg: [7, 11],
    speed: 1.5,
    atkRate: 1.8,
    xp: 110,
    aggro: 4.5,
    elite: true,
    pack: true,
  },
  // first map: wolves hunt in packs, bears are alone and hit hard
  wolf: {
    name: 'Grey Wolf',
    hp: 36,
    dmg: [2, 5],
    speed: 2.1,
    atkRate: 1.4,
    xp: 28,
    aggro: 5,
    reach: 1.5,
    hit: 0.28,
    pack: true,
  },
  wolf_black: {
    name: 'Black Wolf',
    hp: 55,
    dmg: [3, 6],
    speed: 2.175,
    atkRate: 1.3,
    xp: 36,
    aggro: 5,
    reach: 1.55,
    hit: 0.28,
    pack: true,
  },
  dire_wolf: {
    name: 'Dire Wolf',
    hp: 95,
    dmg: [6, 10],
    speed: 2,
    atkRate: 1.4,
    xp: 62,
    aggro: 5,
    reach: 1.8,
    hit: 0.3,
    pack: true,
  },
  pack_leader: {
    name: 'Pack Leader',
    hp: 190,
    dmg: [8, 13],
    speed: 2.05,
    atkRate: 1.3,
    xp: 140,
    aggro: 5.5,
    reach: 1.9,
    hit: 0.3,
    pack: true,
    elite: true,
  },
  bear: {
    name: 'Brown Bear',
    hp: 150,
    dmg: [9, 14],
    speed: 1.45,
    atkRate: 2.0,
    xp: 80,
    aggro: 3.5,
    reach: 2.1,
    hit: 0.45,
    roar: 1.3,
  },
  bear_black: {
    name: 'Black Bear',
    hp: 170,
    dmg: [10, 15],
    speed: 1.5,
    atkRate: 1.9,
    xp: 92,
    aggro: 3.5,
    reach: 2.1,
    hit: 0.45,
    roar: 1.3,
  },
  cave_bear: {
    name: 'Cave Bear',
    hp: 360,
    dmg: [15, 23],
    speed: 1.4,
    atkRate: 2.2,
    xp: 240,
    aggro: 4,
    reach: 2.5,
    hit: 0.5,
    roar: 1.8,
    elite: true,
  },
  // the deep wilds (levels 7-15). resist: % less damage from that element (docs/archer-paths.md §4), never more than 25
  blight_wolf: {
    name: 'Blighted Wolf',
    hp: 70,
    dmg: [4, 7],
    speed: 2.15,
    atkRate: 1.3,
    xp: 40,
    aggro: 5,
    reach: 1.6,
    hit: 0.28,
    pack: true,
    resist: { poison: 25 },
  },
  frost_wolf: {
    name: 'Frostfang Wolf',
    frost: 0.3,
    hp: 75,
    dmg: [5, 8],
    speed: 2.2,
    atkRate: 1.3,
    xp: 44,
    aggro: 5,
    reach: 1.6,
    hit: 0.28,
    pack: true,
    resist: { frost: 25 },
  },
  ash_bear: {
    name: 'Ashen Bear',
    fire: 0.4,
    hp: 175,
    dmg: [10, 15],
    speed: 1.5,
    atkRate: 2.0,
    xp: 95,
    aggro: 4,
    reach: 2.2,
    hit: 0.45,
    roar: 1.3,
    resist: { fire: 25 },
  },
  storm_bear: {
    name: 'Stormhide Bear',
    hp: 400,
    dmg: [16, 24],
    speed: 1.5,
    atkRate: 2.1,
    xp: 280,
    aggro: 4.5,
    reach: 2.6,
    hit: 0.5,
    roar: 1.8,
    elite: true,
    resist: { lightning: 25 },
  },
  // the Hollow Deep (shared/dungeon.js): cave creatures, and its boss. Levels are set by the player who enters
  cave_wolf: {
    name: 'Cave Wolf',
    hp: 58,
    dmg: [3, 6],
    speed: 2.15,
    atkRate: 1.3,
    xp: 40,
    aggro: 6.5,
    reach: 1.6,
    hit: 0.28,
    pack: true,
  },
  cultist: {
    name: 'Hollow Cultist',
    fire: 0.3,
    hp: 66,
    dmg: [4, 7],
    speed: 1.7,
    atkRate: 1.5,
    xp: 44,
    aggro: 6.5,
    pack: true,
  },
  brute: {
    name: 'Hollow Brute',
    hp: 210,
    dmg: [9, 14],
    speed: 1.45,
    atkRate: 1.9,
    xp: 120,
    aggro: 7,
    reach: 2.0,
    hit: 0.45,
    pack: true,
    elite: true,
  }, // big, slow, hits hard
  // slams the ground where you stand, charges, and calls cave wolves at two thirds and one third of its life
  // (tickHollow, BOSS_AI). Life (npm run balance:play): an archer in rare gear of its level
  // killed it in 7-40 s, in uniques in 6-18 s
  hollow_king: {
    name: 'The Hollow King',
    fire: 0.3,
    hp: 1600,
    dmg: [10, 15],
    speed: 1.6,
    atkRate: 1.8,
    xp: 700,
    aggro: 16,
    reach: 2.9,
    hit: 0.5,
    roar: 2.0,
    elite: true,
    boss: true,
  },
  // Frostfang Glacier (shared/glacier.js): golems of glacier ice, 25% frost resistance (every archer build works; fire
  // is best). Tuned with npm run balance:glacier: a level-15 archer in rare gear should get through with
  // potions
  shard_golem: {
    name: 'Shard Golem',
    frost: 0.3,
    hp: 60,
    dmg: [3, 5],
    speed: 2.3,
    atkRate: 1.2,
    xp: 48,
    aggro: 5.5,
    reach: 1.7,
    hit: 0.3,
    pack: true,
    resist: { frost: 25 },
  },
  ice_golem: {
    name: 'Ice Golem',
    frost: 0.4,
    hp: 220,
    dmg: [8, 12],
    speed: 1.25,
    atkRate: 2.3,
    xp: 135,
    aggro: 6,
    reach: 2.3,
    hit: 0.5,
    pack: true,
    resist: { frost: 25 },
  }, // slow, heavy blows
  frost_colossus: {
    name: 'The Glacial Colossus',
    frost: 0.4,
    hp: 1800,
    dmg: [7, 11],
    speed: 1.5,
    atkRate: 2.3,
    xp: 950,
    aggro: 18,
    reach: 3.4,
    hit: 0.55,
    roar: 2.0,
    elite: true,
    boss: true,
    resist: { frost: 35 },
  },
  // Frostfang Glacier's three guardians (milestone 2), each holding a Frost Rune; their fights are in BOSS_AI
  crystal_matron: {
    name: 'The Crystal Matron',
    frost: 0.5,
    hp: 650,
    dmg: [4, 7],
    speed: 1.5,
    atkRate: 1.8,
    xp: 520,
    aggro: 9,
    reach: 2.3,
    hit: 0.5,
    elite: true,
    mini: true,
    resist: { frost: 25 },
  },
  crystal_pillar: {
    name: 'Crystal Pillar',
    hp: 70,
    dmg: [0, 0],
    speed: 0,
    atkRate: 99,
    xp: 20,
    aggro: 0,
    reach: 0,
    hit: 0,
    still: true,
    noLoot: true,
  }, // shields the Matron while it stands
  // (a playtest of all seven builds: the Warden and the Herald fell in 4-17 s to an archer and 5-34 s to a warrior of
  // the glacier's level, landing almost nothing, while the Hollow King took 21-60 s and the Colossus 33-83 s) twice the
  // life (520 and 480 before), for about 20-30 s to an archer, and the Warden a point more damage each end (9-13
  // before). The Herald's blows stay: her nova and the cultists she calls hurt more as the fight grows longer (a
  // stand-and- shoot archer of level 20 lost 120-170% of his life to her before, 230-270% after). The Matron's pillar
  // shield already makes hers a longer fight
  bridge_warden: {
    name: 'The Bridge Warden',
    frost: 0.3,
    hp: 1040,
    dmg: [10, 14],
    speed: 1.55,
    atkRate: 1.9,
    xp: 560,
    aggro: 9,
    reach: 2.5,
    hit: 0.55,
    roar: 1.4,
    elite: true,
    mini: true,
    resist: { frost: 25 },
  },
  pale_herald: {
    name: 'The Pale Herald',
    hp: 960,
    dmg: [4, 7],
    speed: 1.8,
    atkRate: 1.5,
    xp: 520,
    aggro: 9,
    reach: 2.0,
    hit: 0.4,
    elite: true,
    mini: true,
    resist: { fire: 25 },
  },
  rift_stone: {
    name: 'Rift Stone',
    hp: 830,
    dmg: [0, 0],
    speed: 0,
    atkRate: 99,
    xp: 120,
    aggro: 0,
    reach: 0,
    hit: 0,
    still: true,
    stone: true,
  }, // shared/rift.js: break it and creatures pour out
  rime_caster: {
    name: 'Rime Caster',
    frost: 0.6,
    hp: 45,
    dmg: [5, 8],
    speed: 2.0,
    atkRate: 2.6,
    xp: 60,
    aggro: 9,
    reach: 9,
    hit: 0.3,
    pack: true,
    ranged: true,
    resist: { frost: 25 },
  }, // keeps its distance and throws ice shards (tickCaster)
  pale_cultist: {
    name: 'Pale Cultist',
    hp: 70,
    dmg: [3, 5],
    speed: 2.15,
    atkRate: 1.3,
    xp: 55,
    aggro: 7,
    reach: 1.7,
    hit: 0.3,
    pack: true,
    resist: { fire: 25 },
  }, // the Pale King's masked servants
  warlord: {
    name: 'Warlord Brannoc',
    hp: 600,
    dmg: [13, 20],
    speed: 1.65,
    atkRate: 1.5,
    xp: 450,
    aggro: 5.5,
    reach: 1.9,
    elite: true,
    resist: { frost: 25 },
  },
};

// the people you escort: walking pace, how far ahead of you they go before waiting, and their (weak) fighting
export const ESCORT = { speed: 1.7, leash: 6, fightRange: 6, reach: 1.7, atkRate: 1.5, dmg: [2, 4], dmgLvl: 0.5 };
// once a creature is fighting someone it is a little quicker: chases faster and swings more often
export const FIGHT = { speed: 1.2, swing: 0.85 };
// Town portal: T (or the button at the right of the bottom bar) opens a portal home after a short cast; you step out on
// the town square beside your end of it, and walking back through it returns you to the spot you left (in the Hollow
// Deep, to your own copy, which is kept while the portal is open). Then it closes.
// s to cast; s a portal stays open; m from the town spawn to the portal spots
export const TP = { cast: 2.5, life: 900, ring: 3.2 };

// inside the walls of Ravenhold (the main map, zone 'town', is the town and the wilds round it) or in the tavern
export const inTownWalls = p =>
  p.zone === 'tavern' ||
  p.zone === 'market' ||
  baseZone(p.zone) === 'home' ||
  (p.zone === 'town' && p.x < 34.5 && Math.abs(p.z) < 34.5);

// experience from kills: 60% of what each creature gave before, at every level
export const KILL_XP = 0.42;
// experience from dungeon creatures (a playtest of all seven builds: every one ended Act 1 at level 25-28, the act is
// written for 1-19): a dungeon copy is at the party's level, so one clear of the Hollow Deep or the glacier was worth
// over 6 levels. Everything in a copy (packs, guardians, the boss, Rift Stones and their waves) gives this share of its
// kill experience; the first clear's FIRST_CLEAR_XP stays whole.
export const DUNGEON_XP = 0.25;
// 4: the web around one medallion
export const TREE_VERSION = 4;
// // the passive tree's shape; a save from an older one has its points refunded (restore). 3: rebuilt bigger, 18 Nov
// 2026
// m: an idle creature takes the level of the nearest player this close (see scaleTo)
export const SCALE_NEAR = 22;
// every creature has 10% less life than its table says (with weapons 10% stronger: fights were too long)
export const ENEMY_HP = 0.9;
// how a creature grows each level above 1. Was +30% life, +18% damage and 3 armour a level; now a level-30 creature has
// about half the life and two thirds the damage it had, so an archer kills one about as fast at 30 as at 1 before
// passives and better gear, and takes longer to wear down
export const ENEMY_GROW = { hp: 0.13, dmg: 0.1, armor: 2 };
// ...by where they are. ENEMY_GROW stays the curve of the dungeons' creatures (their packs are built dense: 10-14 to a
// room). In the open world, where packs are three or four, creatures hit harder as they rise (WILD_GROW), and the lone
// elites leading them grow much tougher (WILD_ELITE_GROW): on the old curve a Pack Leader or a Bandit Captain fell in
// 2-3 s from level 10 on, as an archer's skills, passives and gear stacked up, and landed nothing. The bosses and
// guardians grow a little faster (BOSS_GROW; the Hollow King also has more life, ENEMY). hp2: a squared term in life
// (an elite's keeps pace with an archer's damage, which compounds as his skills, passives and gear stack up: about 16 s
// for an elite at level 3, 10-20 s from 6 to 40 in rare gear). At level 1 everything is as before
export const WILD_GROW = { hp: 0.15, dmg: 0.15 };
export const WILD_ELITE_GROW = { hp: 0.45, hp2: 0.02, dmg: 0.15 };
export const BOSS_GROW = { hp: 0.18, dmg: 0.12 };
// and weaker again: every creature that fights has 12% less life and deals 15% less damage, at every level. Things that
// stand still (Rift Stones, the Matron's pillars) keep their life
export const ENEMY_EASE = { hp: 0.88, dmg: 0.85 };
// the late game: every creature above level `from` gains `pct` more life and damage a level, up to `max` (+36% from
// level 21). The wilds, dungeons and bosses alike.
export const LATE = { from: 15, pct: 0.06, max: 0.36 };
// creatures that expect upgraded gear: from level `from` every creature gains `pct` more life and damage a level, up to
// `max`, so a character in magic and rare gear at their level fights as before, and one in plain or outdated gear
// struggles
export const GEAR_CHECK = { from: 3, pct: 0.03, max: 0.45 };
export const gearMul = lvl => 1 + Math.min(GEAR_CHECK.max, Math.max(0, lvl - GEAR_CHECK.from) * GEAR_CHECK.pct);
export const lateMul = lvl => 1 + Math.min(LATE.max, Math.max(0, lvl - LATE.from) * LATE.pct);

// each boss's own fight (milestone 2): the method that runs its abilities while it fights; true = it acted this tick.
// The Hollow King: slam, charge, calling its pack. The Glacial Colossus (milestone 3): three phases (COLOSSUS)
export const BOSS_AI = {
  candle_wraith: 'tickCandle',
  rime_caster: 'tickCaster',
  skeleton_archer: 'tickCaster',
  hollow_king: 'tickHollow',
  frost_colossus: 'tickColossus',
  crystal_matron: 'tickMatron',
  bridge_warden: 'tickWarden',
  pale_herald: 'tickHerald',
};

// the Glacial Colossus's fight (milestone 3): by his life, three phases.
// 1 (100-60%): his slam, and icicles: red circles round you, the ice falls ICICLE_T later.
// 2 (60-30%): ice armour (ARMOUR less damage) until he comes within ARMOUR_REACH of one of his hall's four burning
// braziers;
//   it shatters, and forms again ARMOUR_BACK s later.
// 3 (30-0%): a whiteout every WHITEOUT_EVERY s for WHITEOUT_T s (you see only round yourself), Shard Golems join him,
// and he
//   swings faster. After ENRAGE_T s of fighting he rages: every blow ENRAGE_DMG times as hard.
export const COLOSSUS = {
  ICICLE_T: 1.2,
  ICICLE_R: 1.7,
  ARMOUR: 0.7,
  ARMOUR_REACH: 2.6,
  ARMOUR_BACK: 20,
  WHITEOUT_EVERY: 25,
  WHITEOUT_T: 8,
  ENRAGE_T: 420,
  ENRAGE_DMG: 2.5,
  FAST: 0.7,
};

// the Rime Caster's ice shard (milestone 4): it aims for AIM s (a red line along the throw), then the shard flies at
// SPEED m/s up to RANGE m, hitting the first player within R of it; a roll dodges it, walls stop it. It backs off
// inside BACK m the Candlewarden's fight (tickCandle): SWEEP a red ring round itself, then the scythe sweeps it (mult x
// its blow); FLAMES candles lit under you and either side, each bursting after t; WRAITHS called at 2/3 and 1/3 of its
// life (gone if left alone, like a rift's)
export const CANDLE = {
  SWEEP: { cd: [7, 9], r: 4.5, t: 1.2, mult: 1.8 },
  FLAMES: { cd: [6, 8], n: 3, r: 2.2, t: 1.3, spread: 3.2, mult: 1.2, range: 14 },
  WRAITHS: 3,
};

export const RIME = { AIM: 0.45, SPEED: 10, RANGE: 11, R: 0.6, BACK: 4.5 };

// the Bone Archer: no red line; it turns with you while it draws and looses where you're heading (LEAD seconds ahead at
// most), a faster arrow from further away Each kind's own skill, cast by tickSkill (shared/sim/enemy-skills.js): a
// telegraph (a red shape on the ground for w s, the 'eskill' event) and then the blow, mult x its usual hit, and `on`
// for whoever it catches. Rolling out (or being somewhere else) dodges it. Shapes: ring (round itself), circle (where
// you stood; leap: it jumps there), cone (r m, arc: half its angle), line (len m, wd wide), lunge (a line it dashes
// along), bolt (a missile at you), pool (lasting ground, dur s, its `on` once a second), howl (its pack swings faster,
// atk x their pace, for dur s), passive (nothing cast: a note for the guide; the Bone Archer's every third arrow,
// dungeons.js throwShard). cd [min, max] s (elites 20% sooner); range: the farthest (min: the nearest) it casts from. A
// player is never caught by two skills within PLAYER_CC... see tickSkill (eskT). on: stun s, frz s, frzChilled (freezes
// you 1 s if you were chilled already), chill [slow, s], ign / psn (x the blow, burned over 3 s / poisoned over 4 s),
// knock m. txt: the guide's line
// shapes: cone, ring (round itself), circle (at your feet; leap: it jumps onto it), pool (lasting ground), line, lunge
// (it dashes along the line), bolt (a thrown missile), barrage (k circles round you), back (it steps back out of reach
// when you're close; no hit), howl (its pack swings faster), rage (once, below `below` of its life: faster swings and
// feet for dur s), passive
// each kind: its skills, one cast at a time (shared/sim/enemy-skills.js; the second and third added)
export const ENEMY_SKILL = {
  bandit: [
    {
      n: 'Dirty Kick',
      sh: 'cone',
      cd: [9, 13],
      range: 2.2,
      w: 0.7,
      r: 2.6,
      arc: 0.8,
      mult: 1.1,
      on: { knock: 2.5 },
      el: 'kick',
      txt: 'a kick that throws you back',
    },
    {
      n: 'Throwing Knife',
      sh: 'bolt',
      cd: [8, 12],
      range: 9,
      min: 3.5,
      w: 0.5,
      speed: 16,
      mult: 0.9,
      on: { chill: [0.3, 1.5] },
      el: 'blade',
      txt: 'throws a knife that slows you',
    },
  ],
  captain: [
    {
      n: 'Shield Bash',
      sh: 'cone',
      cd: [7, 10],
      range: 2.4,
      w: 0.8,
      r: 2.8,
      arc: 0.7,
      mult: 1.4,
      on: { stun: 1 },
      el: 'slam',
      txt: 'a shield bash that stuns',
    },
    {
      n: 'Rallying Cry',
      sh: 'howl',
      cd: [14, 18],
      range: 9,
      w: 0.7,
      r: 9,
      dur: 5,
      atk: 0.7,
      txt: 'a battle cry: the band swings faster for a while',
    },
    {
      n: 'Whirling Blade',
      sh: 'ring',
      cd: [9, 12],
      range: 2.6,
      w: 0.8,
      r: 3,
      mult: 1.2,
      on: { knock: 1.5 },
      el: 'slam',
      txt: 'spins with its blade, throwing back everything round it',
    },
  ],
  goblin: [
    {
      n: 'Firepot',
      sh: 'circle',
      cd: [9, 13],
      range: 9,
      w: 1.0,
      r: 1.8,
      mult: 0.9,
      on: { ign: 0.8 },
      el: 'fire',
      txt: 'throws a firepot that sets you burning',
    },
    { n: 'Scurry', sh: 'back', cd: [7, 10], range: 2.2, w: 0.15, len: 4.5, txt: 'scurries back out of reach' },
  ],
  goblin_chief: [
    {
      n: 'Leaping Smash',
      sh: 'circle',
      leap: 1,
      cd: [8, 11],
      range: 8,
      min: 2.5,
      w: 0.9,
      r: 2.4,
      mult: 1.5,
      on: { knock: 2.5, stun: 0.6 },
      el: 'slam',
      txt: 'leaps onto you, knocking you back and stunning',
    },
    {
      n: 'Firepot Barrage',
      sh: 'barrage',
      cd: [11, 14],
      range: 10,
      w: 1.1,
      r: 1.6,
      k: 3,
      spread: 3,
      mult: 0.9,
      on: { ign: 0.8 },
      el: 'fire',
      txt: 'hurls three firepots round you',
    },
    {
      n: 'War Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.6,
      spd: 1.3,
      dur: 8,
      w: 0.6,
      txt: 'below half life, flies into a frenzy: faster blows, faster feet',
    },
  ],
  skeleton: [
    {
      n: 'Grasping Hands',
      sh: 'circle',
      cd: [10, 14],
      range: 8,
      w: 0.9,
      r: 2,
      mult: 0.6,
      on: { chill: [0.5, 2] },
      el: 'grasp',
      txt: 'hands from the ground that slow you',
    },
    {
      n: 'Bone Toss',
      sh: 'bolt',
      cd: [8, 12],
      range: 9,
      min: 3,
      w: 0.5,
      speed: 13,
      mult: 0.9,
      on: {},
      el: 'bone',
      txt: 'throws a bone at you',
    },
  ],
  skeleton_warden: [
    {
      n: 'Shield Bash',
      sh: 'cone',
      cd: [8, 11],
      range: 2.3,
      w: 0.75,
      r: 2.6,
      arc: 0.7,
      mult: 1.3,
      on: { stun: 0.8 },
      el: 'slam',
      txt: 'a shield bash that stuns',
    },
    {
      n: 'Shield Charge',
      sh: 'lunge',
      cd: [10, 13],
      range: 7,
      min: 3,
      w: 0.8,
      len: 7,
      wd: 1.5,
      mult: 1.2,
      on: { knock: 2 },
      el: 'slam',
      txt: 'charges behind its shield, throwing you back',
    },
  ],
  zombie: [
    {
      n: 'Bile',
      sh: 'pool',
      cd: [10, 14],
      range: 6,
      w: 0.9,
      r: 2.2,
      dur: 4,
      mult: 0.8,
      on: { psn: 0.5 },
      el: 'poison',
      txt: 'spews a pool of bile that poisons',
    },
    {
      n: 'Rotten Grasp',
      sh: 'line',
      cd: [10, 14],
      range: 6,
      min: 2.5,
      w: 0.8,
      len: 6.5,
      wd: 1.2,
      mult: 0.7,
      on: { pull: 1, psn: 0.4 },
      el: 'poison',
      txt: 'reaches out and drags you to it, poisoning',
    },
  ],
  skeleton_archer: [
    { n: 'Pinning Shot', sh: 'passive', txt: 'every third arrow pins you, slowing you' },
    {
      n: 'Volley',
      sh: 'barrage',
      cd: [10, 14],
      range: 14,
      min: 4,
      w: 1.0,
      r: 1.5,
      k: 4,
      spread: 3.2,
      mult: 0.8,
      on: {},
      el: 'arrows',
      txt: 'looses a volley that rains on the ground round you',
    },
    { n: 'Leap Back', sh: 'back', cd: [7, 10], range: 2.5, w: 0.15, len: 5, txt: 'leaps back to shoot again' },
  ],
  wraith: [
    {
      n: 'Chilling Wail',
      sh: 'ring',
      cd: [9, 12],
      range: 3,
      w: 0.8,
      r: 3.5,
      mult: 0.8,
      on: { chill: [0.45, 2.5] },
      el: 'frost',
      txt: 'a wail that chills everything round it',
    },
    {
      n: 'Spectral Rush',
      sh: 'lunge',
      cd: [9, 12],
      range: 7,
      min: 2.5,
      w: 0.6,
      len: 7,
      wd: 1.2,
      mult: 1.0,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'rushes through you, chilling',
    },
  ],
  skeleton_knight: [
    {
      n: 'Grave Cleave',
      sh: 'line',
      cd: [7, 10],
      range: 4.5,
      w: 0.9,
      len: 5.5,
      wd: 1.4,
      mult: 1.7,
      on: { knock: 2, stun: 1.2 },
      el: 'slam',
      txt: 'a cleave that knocks you back and stuns',
    },
    {
      n: 'Grave Chain',
      sh: 'line',
      cd: [10, 13],
      range: 8,
      min: 3,
      w: 0.8,
      len: 8.5,
      wd: 1.2,
      mult: 0.8,
      on: { pull: 1 },
      el: 'grasp',
      txt: 'throws a chain that drags you to it',
    },
    {
      n: 'Death March',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it presses on faster and swings harder',
    },
  ],
  wolf: [
    {
      n: 'Lunge',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.2,
      on: {},
      el: 'bite',
      txt: 'lunges at you from a distance',
    },
    {
      n: 'Hamstring Snap',
      sh: 'cone',
      cd: [9, 13],
      range: 2,
      w: 0.5,
      r: 2.3,
      arc: 0.6,
      mult: 0.9,
      on: { chill: [0.3, 1.5] },
      el: 'bite',
      txt: 'a snap at your legs that slows you',
    },
  ],
  wolf_black: [
    {
      n: 'Lunge',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.2,
      on: {},
      el: 'bite',
      txt: 'lunges at you from a distance',
    },
    {
      n: 'Hamstring Snap',
      sh: 'cone',
      cd: [9, 13],
      range: 2,
      w: 0.5,
      r: 2.3,
      arc: 0.6,
      mult: 0.9,
      on: { chill: [0.3, 1.5] },
      el: 'bite',
      txt: 'a snap at your legs that slows you',
    },
  ],
  cave_wolf: [
    {
      n: 'Lunge',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.2,
      on: {},
      el: 'bite',
      txt: 'lunges at you from a distance',
    },
    {
      n: 'Hamstring Snap',
      sh: 'cone',
      cd: [9, 13],
      range: 2,
      w: 0.5,
      r: 2.3,
      arc: 0.6,
      mult: 0.9,
      on: { chill: [0.3, 1.5] },
      el: 'bite',
      txt: 'a snap at your legs that slows you',
    },
  ],
  dire_wolf: [
    {
      n: 'Hamstring',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.2,
      on: { chill: [0.4, 2] },
      el: 'bite',
      txt: 'a lunge that bites at your legs, slowing you',
    },
    {
      n: 'Pounce',
      sh: 'circle',
      leap: 1,
      cd: [10, 13],
      range: 8,
      min: 3,
      w: 0.8,
      r: 2,
      mult: 1.3,
      on: { knock: 1.5 },
      el: 'slam',
      txt: 'pounces onto you, knocking you down',
    },
  ],
  pack_leader: [
    {
      n: 'Howl',
      sh: 'howl',
      cd: [14, 18],
      range: 10,
      w: 0.8,
      r: 10,
      dur: 5,
      atk: 0.65,
      txt: 'howls: its pack bites faster for a while',
    },
    {
      n: 'Lunge',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.3,
      on: {},
      el: 'bite',
      txt: 'lunges at you from a distance',
    },
    {
      n: 'Alpha Fury',
      sh: 'rage',
      below: 0.5,
      atk: 0.6,
      spd: 1.3,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it fights faster and harder',
    },
  ],
  bear: [
    {
      n: 'Maul',
      sh: 'cone',
      cd: [8, 11],
      range: 2.6,
      w: 0.8,
      r: 3,
      arc: 0.9,
      mult: 1.2,
      on: { knock: 3 },
      el: 'slam',
      txt: 'a swipe that throws you back',
    },
    {
      n: 'Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it flies into a frenzy',
    },
  ],
  bear_black: [
    {
      n: 'Maul',
      sh: 'cone',
      cd: [8, 11],
      range: 2.6,
      w: 0.8,
      r: 3,
      arc: 0.9,
      mult: 1.2,
      on: { knock: 3 },
      el: 'slam',
      txt: 'a swipe that throws you back',
    },
    {
      n: 'Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it flies into a frenzy',
    },
  ],
  cave_bear: [
    {
      n: 'Earthshaker',
      sh: 'ring',
      cd: [8, 11],
      range: 3.5,
      w: 1.0,
      r: 4,
      mult: 1.3,
      on: { stun: 1 },
      el: 'slam',
      txt: 'slams the ground round it, stunning',
    },
    {
      n: 'Maul',
      sh: 'cone',
      cd: [8, 11],
      range: 2.6,
      w: 0.8,
      r: 3,
      arc: 0.9,
      mult: 1.2,
      on: { knock: 3 },
      el: 'slam',
      txt: 'a swipe that throws you back',
    },
    {
      n: 'Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it flies into a frenzy',
    },
  ],
  blight_wolf: [
    {
      n: 'Blight Bite',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.1,
      on: { psn: 0.8 },
      el: 'poison',
      txt: 'a lunging bite that poisons',
    },
    {
      n: 'Plague Cloud',
      sh: 'pool',
      cd: [12, 16],
      range: 5,
      w: 0.8,
      r: 2.2,
      dur: 4,
      mult: 0.6,
      on: { psn: 0.5 },
      el: 'poison',
      txt: 'coughs up a cloud of blight that poisons',
    },
  ],
  frost_wolf: [
    {
      n: 'Frost Bite',
      sh: 'lunge',
      cd: [7, 10],
      range: 6,
      min: 2.5,
      w: 0.6,
      len: 6,
      wd: 1.2,
      mult: 1.1,
      on: { frzChilled: 1, chill: [0.4, 2] },
      el: 'frost',
      txt: 'a lunging bite that chills, and freezes you if you are chilled already',
    },
    {
      n: 'Frost Breath',
      sh: 'cone',
      cd: [10, 13],
      range: 3.5,
      w: 0.8,
      r: 4,
      arc: 0.5,
      mult: 0.8,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'breathes frost that chills',
    },
  ],
  ash_bear: [
    {
      n: 'Ember Breath',
      sh: 'cone',
      cd: [8, 11],
      range: 4,
      w: 0.9,
      r: 4.5,
      arc: 0.5,
      mult: 1.0,
      on: { ign: 0.8 },
      el: 'fire',
      txt: 'breathes embers that set you burning',
    },
    {
      n: 'Molten Ground',
      sh: 'pool',
      cd: [12, 16],
      range: 6,
      w: 0.9,
      r: 2.4,
      dur: 4,
      mult: 0.6,
      on: { ign: 0.5 },
      el: 'fire',
      txt: 'cracks the ground into burning embers',
    },
    {
      n: 'Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it flies into a frenzy',
    },
  ],
  storm_bear: [
    {
      n: 'Thunderclap',
      sh: 'ring',
      cd: [8, 11],
      range: 3.5,
      w: 1.0,
      r: 4.2,
      mult: 1.3,
      on: { stun: 1 },
      el: 'storm',
      txt: 'a clap of thunder round it that stuns',
    },
    {
      n: 'Lightning Strikes',
      sh: 'barrage',
      cd: [11, 14],
      range: 10,
      w: 1.1,
      r: 1.6,
      k: 3,
      spread: 3,
      mult: 1.0,
      on: { stun: 0.5 },
      el: 'storm',
      txt: 'calls three bolts of lightning round you that stun',
    },
    {
      n: 'Frenzy',
      sh: 'rage',
      below: 0.5,
      atk: 0.65,
      spd: 1.25,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it flies into a frenzy',
    },
  ],
  cultist: [
    {
      n: 'Firebolt',
      sh: 'bolt',
      cd: [6, 9],
      range: 10,
      min: 3,
      w: 0.6,
      speed: 14,
      mult: 1.2,
      on: { ign: 0.7 },
      el: 'fire',
      txt: 'throws a firebolt that sets you burning',
    },
    {
      n: 'Ring of Fire',
      sh: 'ring',
      cd: [10, 13],
      range: 2.8,
      w: 0.9,
      r: 3.2,
      mult: 0.9,
      on: { ign: 0.7 },
      el: 'fire',
      txt: 'up close, a ring of fire that sets you burning',
    },
    { n: 'Shadow Step', sh: 'back', cd: [8, 11], range: 2.4, w: 0.15, len: 5, txt: 'steps back out of reach' },
  ],
  brute: [
    {
      n: 'Bull Rush',
      sh: 'lunge',
      cd: [9, 12],
      range: 8,
      min: 3,
      w: 0.9,
      len: 7,
      wd: 1.6,
      mult: 1.6,
      on: { knock: 3, stun: 0.8 },
      el: 'slam',
      txt: 'charges, knocking you back and stunning',
    },
    {
      n: 'Ground Slam',
      sh: 'ring',
      cd: [9, 12],
      range: 3,
      w: 1.0,
      r: 3.5,
      mult: 1.3,
      on: { stun: 0.8 },
      el: 'slam',
      txt: 'slams the ground round it, stunning',
    },
    {
      n: 'Rage',
      sh: 'rage',
      below: 0.5,
      atk: 0.6,
      spd: 1.3,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it rages: faster blows, faster feet',
    },
  ],
  shard_golem: [
    {
      n: 'Shard Burst',
      sh: 'ring',
      cd: [8, 11],
      range: 2.8,
      w: 0.8,
      r: 3.2,
      mult: 0.9,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'bursts into ice shards that chill',
    },
    {
      n: 'Shard Toss',
      sh: 'bolt',
      cd: [9, 13],
      range: 9,
      min: 3.5,
      w: 0.6,
      speed: 13,
      mult: 0.9,
      on: { chill: [0.3, 2] },
      el: 'frost',
      txt: 'throws a shard of ice that chills',
    },
  ],
  ice_golem: [
    {
      n: 'Frost Stomp',
      sh: 'ring',
      cd: [9, 12],
      range: 3,
      w: 1.1,
      r: 3.6,
      mult: 1.3,
      on: { frz: 1.2 },
      el: 'nova',
      txt: 'stomps, freezing everything round it',
    },
    {
      n: 'Ice Spikes',
      sh: 'line',
      cd: [9, 12],
      range: 7,
      min: 2,
      w: 0.9,
      len: 8,
      wd: 1.6,
      mult: 1.1,
      on: { chill: [0.45, 2] },
      el: 'frost',
      txt: 'drives a line of ice spikes at you that chill',
    },
    {
      n: 'Avalanche',
      sh: 'barrage',
      cd: [13, 17],
      range: 11,
      w: 1.2,
      r: 1.8,
      k: 4,
      spread: 3.5,
      mult: 1.0,
      on: { frz: 0.8 },
      el: 'nova',
      txt: 'brings down blocks of ice round you that freeze',
    },
  ],
  rime_caster: [
    {
      n: 'Frost Nova',
      sh: 'ring',
      cd: [9, 12],
      range: 3.2,
      w: 0.9,
      r: 3.5,
      mult: 1.0,
      on: { frz: 1 },
      el: 'nova',
      txt: 'throws ice shards; up close, a nova that freezes',
    },
    {
      n: 'Hailstorm',
      sh: 'barrage',
      cd: [11, 14],
      range: 12,
      min: 3,
      w: 1.1,
      r: 1.6,
      k: 4,
      spread: 3.2,
      mult: 0.8,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'calls hail down round you that chills',
    },
    { n: 'Blink', sh: 'back', cd: [8, 11], range: 2.6, w: 0.15, len: 5.5, txt: 'blinks away from you' },
  ],
  pale_cultist: [
    {
      n: 'Blink Strike',
      sh: 'lunge',
      cd: [8, 11],
      range: 7,
      min: 2.5,
      w: 0.6,
      len: 7,
      wd: 1.1,
      mult: 1.2,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'darts at you, chilling',
    },
    {
      n: 'Frost Bolt',
      sh: 'bolt',
      cd: [7, 10],
      range: 10,
      min: 3,
      w: 0.6,
      speed: 14,
      mult: 1.0,
      on: { chill: [0.4, 2] },
      el: 'frost',
      txt: 'throws a bolt of frost that chills',
    },
  ],
  warlord: [
    {
      n: 'Leap Slam',
      sh: 'circle',
      leap: 1,
      cd: [8, 11],
      range: 9,
      min: 2.5,
      w: 1.0,
      r: 2.8,
      mult: 1.6,
      on: { knock: 2.5, stun: 1 },
      el: 'slam',
      txt: 'leaps onto you, knocking you back and stunning',
    },
    {
      n: 'Whirlwind',
      sh: 'ring',
      cd: [9, 12],
      range: 2.8,
      w: 0.9,
      r: 3.4,
      mult: 1.4,
      on: { knock: 2 },
      el: 'slam',
      txt: 'whirls its blade, throwing back everything round it',
    },
    {
      n: 'War Cry',
      sh: 'howl',
      cd: [16, 20],
      range: 10,
      w: 0.8,
      r: 10,
      dur: 6,
      atk: 0.65,
      txt: 'a war cry: it and its men swing faster for a while',
    },
    {
      n: 'Last Stand',
      sh: 'rage',
      below: 0.5,
      atk: 0.6,
      spd: 1.3,
      dur: 8,
      w: 0.6,
      txt: 'below half life, it fights faster and harder',
    },
  ],
};

// a creature's stun or freeze on a player (combat.js stun/freeze): at most stun / frz s, then immune s before the next
export const PLAYER_CC = { stun: 1.2, frz: 1.5, immune: 3 };
export const ARROW = { AIM: 0.4, SPEED: 20, RANGE: 17, R: 0.6, BACK: 5.5, LEAD: 0.6 };
// each boss's own named Legendary (shared/items.js LEGENDARIES, `boss`): how often it drops; and the first clear's
// bonus
// (3000 until)
export const BOSS_LEG_CHANCE = { mini: 0.1, boss: 0.15 };
export const FIRST_CLEAR_XP = 2100;
// how much less damage the Crystal Matron takes while any of her pillars stands
export const MATRON_SHIELD = 0.85;
// seconds between the pillars she grows back
export const PILLAR_REGROW = 30;
// zone → number, for separate's grid
export const ZONE_I = Object.fromEntries(Object.keys(ZONES).map((z, index) => [z, index]));
// seconds before a slain creature returns to its spot (5 minutes)
export const RESPAWN = 300;
// XP to the next level. Creatures give XP growing with their level, and they scale to yours, so kills per level used to
// barely rise (26 black wolves at level 40). The climb steepens: about the same to level 5, twice the kills at 20,
// nearly five times at 40 (123 black wolves a level).
export const xpNeed = lvl => Math.round(100 * Math.pow(lvl, 1.25) * (1 + Math.pow((lvl - 1) / 18, 1.7)));
// inside the walls (and indoors): no PvP
export const SAFE = (z, x) =>
  z === 'tavern' || z === 'farm' || z === 'market' || baseZone(z) === 'home' || (z === 'town' && x < 33.5);
// your house: your own copy of the 'home' zone, so nobody else walks in (the server shows it as 'home' to you, 'away'
// to others) elemental blows (frost, then fire): the elemental part skips armour. To keep every fight as hard as it was
// for someone with typical armour (ELEM_DR0: what an archer in rare gear stops, measured 0.31 at levels 8-12, 0.32 at
// 15-22) and no resistance, such a blow is scaled by this; resistance only helps
export const ELEM_DR0 = 0.32;
export const ELEM_K = f => 1 / (1 - f + f / (1 - ELEM_DR0));
// chat: longest message, and at most `max` messages per `per` seconds each
export const CHAT = { len: 160, max: 5, per: 8 };
export const homeZone = p => 'home~' + (String(p.id).replace(/\D/g, '') || '0');
