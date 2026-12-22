// A creature's part of the tick: it wanders, notices someone, fights, and goes home. Part of the Sim (shared/sim.js
// copies these methods onto it, so `this` is the Sim).
import { ENEMY_SKILL } from '../bestiary.js';
import { walkable } from '../path.js';
import { RIFT } from '../rift.js';
import { BOSS_AI } from './boss-rules.js';
import { FIGHT, fightInReach, pursue } from './enemy-tactics.js';
import { dist, rnd } from './maths.js';

const BODY_TIME = 3; // seconds the body stays of what never comes back
const STONE_LEVEL_REACH = 22; // metres
const PACK_REACH = 7; // metres: how near its pack must be to join in
const DEFAULT_REACH = 1.6; // metres
// How far from home a creature fights, in metres. In the wilds it turns back sooner, unless it is still being hit: or
// someone who shoots as they retreat could drag it away again and again and never finish it.
const LEASH = { wilds: 24, longest: 60 };
const RECENTLY = 5; // seconds since it was last hurt
const RETURN = { speed: 1.1, healing: 0.25 }; // healing: of its life a second
const WANDER = { pause: [3, 7], distance: [1, 4], speed: 0.55 };

export class CreatureTickPart {
  tickEnemy(creature, dt) {
    if (creature.hp <= 0) {
      tickBody(this, creature, dt);
      return;
    }
    if (creature.def.still) {
      tickStill(this, creature, dt);
      return;
    }
    if (hasFaded(this, creature, dt)) return;
    const slow = this.slowOf(creature);
    countDown(creature, dt, slow);
    if (creature.pull) {
      slideTo(creature, dt);
      return;
    }
    if (isHeld(creature)) return;
    if (!creature.aggro && !creature.returning) lookForTarget(this, creature);
    if (creature.roarT > 0) {
      roar(this, creature, dt);
    } else if (creature.aggro) {
      fight(this, creature, dt, slow);
    } else if (creature.returning) {
      goHome(this, creature, dt);
    } else {
      wander(this, creature, dt);
    }
  }

  // It notices someone. Bears roar first, and a pack joins in together.
  engage(creature, targetId) {
    if (creature.aggro === targetId) return;
    const isNew = !creature.aggro;
    const target = this.ents.get(targetId);
    if (isNew) this.scaleTo(creature, target);
    setTarget(this, creature, targetId);
    if (isNew && creature.def.roar) creature.roarT = creature.def.roar;
    if (!creature.def.pack || !creature.spawn.pack) return;
    for (const other of this.ents.values()) {
      if (!canJoin(creature, other)) continue;
      this.scaleTo(other, target);
      setTarget(this, other, targetId);
    }
  }
}

function setTarget(sim, creature, targetId) {
  creature.aggro = targetId;
  creature.returning = false;
  sim.events.push({ e: 'aggro', id: creature.id });
}

function canJoin(creature, other) {
  if (other === creature || other.kind === 'player' || other.hp <= 0 || other.aggro) return false;
  return other.spawn?.pack === creature.spawn.pack && dist(other, creature) < PACK_REACH;
}

// A rift's creatures and Rift Stones are gone for good, and a dungeon's stay dead. The others come back.
function tickBody(sim, creature, dt) {
  if (creature.temp || creature.def.stone) {
    creature.goneT = (creature.goneT ?? BODY_TIME) - dt;
    if (creature.goneT <= 0) sim.ents.delete(creature.id);
    return;
  }
  if (creature.dg) return;
  creature.respawnT -= dt;
  if (creature.respawnT <= 0) sim.resetEnemy(creature);
}

// Things rather than creatures: Rift Stones and the Matron's pillars.
function tickStill(sim, creature, dt) {
  creature.state = 'idle';
  creature.aggro = null;
  const isUntouchedStone = creature.def.stone && !creature.dg && creature.hp >= creature.maxHp;
  if (!isUntouchedStone) return;
  creature.scaleT -= dt;
  if (creature.scaleT > 0) return;
  creature.scaleT = 1;
  const nearest = findNearest(sim.targets, creature, STONE_LEVEL_REACH);
  if (nearest) sim.scaleTo(creature, nearest);
}

// `isWanted`: which of them count, if not all.
function findNearest(targets, creature, reach, isWanted) {
  let nearest = null;
  let nearestDistance = reach;
  for (const target of targets) {
    if (target.zone !== creature.zone || (isWanted && !isWanted(target))) continue;
    const distance = dist(target, creature);
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearest = target;
  }
  return nearest;
}

// A rift's creature that is left alone goes back into it.
function hasFaded(sim, creature, dt) {
  if (creature.aggro) {
    creature.idleT = 0;
    return false;
  }
  if (!creature.temp) return false;
  creature.idleT = (creature.idleT || 0) + dt;
  if (creature.idleT <= RIFT.fade) return false;
  sim.ents.delete(creature.id);
  return true;
}

// Its swing, and what a howl and a rage do to it (enemy-skills.js).
function countDown(creature, dt, slow) {
  creature.atkCd = Math.max(0, creature.atkCd - dt * (1 - slow));
  if (creature.howlT > 0) {
    creature.howlT -= dt;
    if (creature.howlT <= 0) creature.atkMul = null;
  }
  if (creature.rageT > 0) {
    creature.rageT -= dt;
    if (creature.rageT <= 0) creature.rageSpd = 0;
  }
}

// Dragged in by a Vortex gem (combat/slams.js).
function slideTo(creature, dt) {
  const { pull } = creature;
  const share = Math.min(1, dt / pull.t);
  creature.x += (pull.x - creature.x) * share;
  creature.z += (pull.z - creature.z) * share;
  pull.t -= dt;
  if (pull.t <= 0) creature.pull = null;
}

// Frozen or stunned: it does nothing, and a skill it was winding up is broken off.
function isHeld(creature) {
  const isFrozen = creature.fx?.frz > 0;
  if (!isFrozen && !(creature.fx?.stun > 0)) return false;
  if (creature.sk?.cast && !creature.sk.cast.go) creature.sk.cast = null;
  creature.state = isFrozen ? 'frozen' : 'stunned';
  return true;
}

// In the wilds creatures leave players alone until they are hurt, but go for someone who is being escorted. In the
// dungeons they attack on sight.
function lookForTarget(sim, creature) {
  const isPrey = creature.dg ? isAlive : isEscort;
  const target = findNearest(sim.targets, creature, creature.def.aggro, isPrey);
  if (target) sim.engage(creature, target.id);
}

const isAlive = ({ hp }) => hp > 0;
const isEscort = ({ hp, kind }) => hp > 0 && kind !== 'player';

function roar(sim, creature, dt) {
  creature.roarT -= dt;
  creature.state = 'fight';
  const target = creature.aggro && sim.ents.get(creature.aggro);
  if (target) creature.rot = Math.atan2(target.x - creature.x, target.z - creature.z);
}

function fight(sim, creature, dt, slow) {
  const { kind, def } = creature;
  const target = sim.ents.get(creature.aggro);
  // Its own skill, or a boss's script, may take the whole tick.
  if (ENEMY_SKILL[kind] && sim.tickSkill(creature, dt, target)) return;
  if (BOSS_AI[kind] && sim[BOSS_AI[kind]](creature, dt)) return;
  if (!target || target.hp <= 0 || target.zone !== creature.zone || isTooFar(sim, creature)) {
    giveUp(sim, creature);
    return;
  }
  const speed = def.speed * FIGHT.speed * (1 - slow) * (creature.rageT > 0 ? creature.rageSpd : 1);
  if (dist(creature, target) <= (def.reach || DEFAULT_REACH)) {
    const isStepping = fightInReach(sim, creature, target, dt * speed);
    creature.state = isStepping ? 'run' : 'fight';
    return;
  }
  pursue(sim, creature, target, dt);
  creature.state = sim.stepPath(creature, speed, dt) ? 'run' : 'idle';
}

const wasJustHurt = (sim, { lastHurt = -99 }) => sim.time - lastHurt <= RECENTLY;

function isTooFar(sim, creature) {
  const distance = dist(creature, creature.home);
  if (distance > LEASH.longest) return true;
  return !creature.dg && distance > LEASH.wilds && !wasJustHurt(sim, creature);
}

function giveUp(sim, creature) {
  creature.aggro = null;
  creature.tactics = null;
  creature.returning = true;
  creature.state = 'idle';
  sim.pathTo(creature, creature.home.x, creature.home.z);
}

// It heals on the way, unless someone is still shooting at it.
function goHome(sim, creature, dt) {
  if (!wasJustHurt(sim, creature)) {
    creature.hp = Math.min(creature.maxHp, creature.hp + creature.maxHp * RETURN.healing * dt);
  }
  creature.returning = sim.stepPath(creature, creature.def.speed * RETURN.speed, dt);
  creature.state = creature.returning ? 'run' : 'idle';
}

function wander(sim, creature, dt) {
  creature.wanderT -= dt;
  if (creature.wanderT <= 0) {
    creature.wanderT = rnd(...WANDER.pause);
    const angle = Math.random() * 6.28;
    const distance = rnd(...WANDER.distance);
    const x = creature.home.x + Math.cos(angle) * distance;
    const z = creature.home.z + Math.sin(angle) * distance;
    if (walkable(sim.grids[creature.zone], x, z)) sim.pathTo(creature, x, z);
  }
  creature.state = sim.stepPath(creature, WANDER.speed, dt) ? 'walk' : 'idle';
}
