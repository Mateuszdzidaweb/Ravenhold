// Every creature in the game (ENEMY) and the skills of its own that each has (ENEMY_SKILL), one file for each family in
// bestiary/. Their life, damage and experience are for level 1; sim/creature-growth.js has how they grow.
//
// A creature:
//   hp, dmg, xp      dmg: the least and the most of a blow
//   speed            when it chases, in m/s (players move at 2.64)
//   atkRate, hit     seconds between two swings, and from a swing to its damage
//   aggro            metres at which it notices you
//   reach            metres it strikes from
//   frost, fire      the share of its blows that is that element: resistance stops that part, not armour
//   resist           % less damage it takes from an element
//   pack             its pack or band joins the fight together
//   roar             seconds it stands its ground roaring when it first notices you
//   ranged, arrow    fights from a distance; with arrows
//   elite, mini, boss   leads a pack, guards a rune, or rules a dungeon or a shrine
//   still, stone, noLoot   never moves; a Rift Stone; drops nothing
//   respawn          seconds until it is back, if not as long as the others
//
// A skill (sim/enemy-skills.js casts them, one at a time): a red shape on the ground warns of it for `w` seconds, then
// the blow lands on whoever is still there.
//   n, txt           its name, and what the guide says about it
//   sh               its shape:
//                      cone       `r` metres, `arc` half its angle
//                      ring       round the creature
//                      circle     where you stood; `leap`: it jumps there
//                      pool       ground that lasts `dur` seconds and works once a second
//                      line       `len` metres long, `wd` wide
//                      lunge      a line it dashes along
//                      bolt       a missile, at `speed`
//                      barrage    `k` circles: one on you, the rest up to `spread` metres away
//                      back       it steps out of reach when you are close; hits nobody
//                      howl       its pack swings faster for `dur` seconds: `atk` times the usual wait
//                      rage       once, `below` a share of its life: faster swings (`atk`) and feet (`spd`)
//                      passive    nothing is cast: only a line in the guide
//   cd               seconds between two casts, at least and at most (elites wait less)
//   range, min       the furthest and the nearest it casts from
//   mult             its damage, in times the creature's usual blow
//   el               how it looks and sounds
//   on               what it does to whoever it catches:
//                      stun, frz  seconds; frzChilled: frozen only if already chilled
//                      chill      [share slowed, seconds]
//                      ign, psn   burned or poisoned for so many times the blow
//                      knock      metres thrown back
//                      pull       dragged to the creature
import { bandits, banditSkills } from './bestiary/bandits.js';
import { bears, bearSkills } from './bestiary/bears.js';
import { cultists, cultistSkills } from './bestiary/cultists.js';
import { glacierCreatures, glacierSkills } from './bestiary/glacier.js';
import { goblins, goblinSkills } from './bestiary/goblins.js';
import { undead, undeadSkills } from './bestiary/undead.js';
import { wolves, wolfSkills } from './bestiary/wolves.js';

// Break it and creatures pour out (rift.js).
const riftStone = {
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
  },
};

const creatures = {
  ...bandits,
  ...goblins,
  ...undead,
  ...wolves,
  ...bears,
  ...cultists,
  ...glacierCreatures,
  ...riftStone,
};

// The guide and the map editor list them in this order. Any that are missing here come last.
const LISTED_FIRST = [
  'bandit',
  'goblin',
  'goblin_chief',
  'skeleton',
  'skeleton_warden',
  'zombie',
  'candle_wraith',
  'gristle',
  'bellringer',
  'mire_mother',
  'grave_herald',
  'skeleton_archer',
  'wraith',
  'skeleton_knight',
  'captain',
  'wolf',
  'wolf_black',
  'dire_wolf',
  'pack_leader',
  'bear',
  'bear_black',
  'cave_bear',
  'blight_wolf',
  'frost_wolf',
  'ash_bear',
  'storm_bear',
  'cave_wolf',
  'cultist',
  'brute',
  'hollow_king',
  'shard_golem',
  'ice_golem',
  'frost_colossus',
  'crystal_matron',
  'crystal_pillar',
  'bridge_warden',
  'pale_herald',
  'rift_stone',
  'rime_caster',
  'pale_cultist',
  'warlord',
];

export const ENEMY = {
  ...Object.fromEntries(LISTED_FIRST.map(kind => [kind, creatures[kind]])),
  ...creatures,
};

export const ENEMY_SKILL = {
  ...banditSkills,
  ...goblinSkills,
  ...undeadSkills,
  ...wolfSkills,
  ...bearSkills,
  ...cultistSkills,
  ...glacierSkills,
};
