// Creatures coming into the world, and their level. What they then do is in creature-tick.js. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { ENEMY } from '../bestiary.js';
import { BOUNTY } from '../bounty.js';
import { growCreature } from './creature-growth.js';
import { rnd } from './maths.js';

const FIRST_WANDER = [1, 5]; // seconds before it first takes a stroll
const LONG_AGO = -99; // for when it was last hurt

export class CreaturesPart {
  // `spawn`: { kind, x, z, lvl: [least, most], pack? }. `dg`: the dungeon copy it is in, if any.
  spawnEnemy(spawn, zone = 'town', dg = null) {
    const id = `e${this.nextId++}`;
    const creature = { id, kind: spawn.kind, spawn, zone, home: { x: spawn.x, z: spawn.z }, hitQ: [], dg };
    this.ents.set(id, creature);
    this.resetEnemy(creature);
    return creature;
  }

  // As new, at its spawn: at first, and each time it comes back.
  resetEnemy(creature) {
    const { spawn, huntName } = creature;
    const kind = ENEMY[creature.kind];
    const level = Math.round(rnd(...spawn.lvl));
    Object.assign(creature, {
      ...createFightState(),
      name: huntName || kind.name, // a hunted creature keeps its name (bounty.js)
      def: kind,
      speed: kind.speed,
      x: spawn.x,
      z: spawn.z,
      rot: Math.random() * 6.28,
      path: [],
      state: 'idle',
      wanderT: rnd(...FIRST_WANDER),
      respawnT: 0,
      maxHp: 0,
    });
    this.setLevel(creature, level);
  }

  // A creature's level and everything that follows from it. Its life keeps the same share of the new maximum.
  setLevel(creature, level) {
    const grown = growCreature(creature.def, level, {
      isInDungeon: !!creature.dg,
      hunt: creature.hunt ? BOUNTY.hunt : undefined,
    });
    const share = creature.maxHp ? creature.hp / creature.maxHp : 1;
    const hp = share <= 0 ? creature.hp : Math.max(1, Math.round(grown.maxHp * share));
    Object.assign(creature, { level, ...grown, hp });
  }

  // Only a wild Rift Stone takes the level of whoever is near or starts on it, and its waves with it. The creatures of
  // the wilds keep the levels of their spawns (`lvl` in shared/maps/town.json), so a party of a level 10 and a level 20
  // fights the same creature whoever hits first, and a dungeon copy has its own level (dungeons/copies.js).
  scaleTo(creature, target) {
    if (creature.dg || !creature.def.stone) return;
    const player = findPlayer(this, target);
    if (!player) return;
    const above = creature.spawn.up ?? (creature.def.elite ? 1 : 0);
    const level = Math.max(1, player.level + above);
    if (level !== creature.level) this.setLevel(creature, level);
  }
}

// What a creature keeps track of while it fights.
function createFightState() {
  return {
    aggro: null, // the id of whom it goes for
    returning: false,
    tactics: null,
    combo: 0,
    lastDouble: false,
    swungAt: null,
    repathT: 0,
    atkCd: 0,
    atkMul: null,
    fx: null, // burns, chills and the like
    slowT: 0,
    roarT: 0,
    howlT: 0,
    rageT: 0,
    scaleT: 0,
    sk: null, // its skill (enemy-skills.js)
    bs: null, // its boss fight (bosses/)
    lastHurt: LONG_AGO,
  };
}

// The player, or the one whose escort it is: an escort fights at its owner's level.
function findPlayer(sim, target) {
  const player = target?.owner && target.kind !== 'player' ? sim.ents.get(target.owner) : target;
  return player?.kind === 'player' ? player : null;
}
