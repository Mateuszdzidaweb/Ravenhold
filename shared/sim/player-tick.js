// A player's part of the tick: their timers and what they get back, then what they are doing. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { approach } from './combat/approach.js';
import { landBlasts } from './combat/landing.js';
import { gatherGold, goToBrazier, goToChest, goToLoot } from './errands.js';
import { tickDead } from './waking.js';

// Seconds.
const LOOK_AROUND_EVERY = 0.25;
const OUT_OF_FIGHT = 5; // since the last blow
const RESTING_REGEN = 2; // life a second more, out of a fight

export class PlayerTickPart {
  tickPlayer(player, dt) {
    countDown(player, dt, this.slowOf(player));
    lookAround(this, player, dt);
    endBuffs(this, player, dt);
    if (player.hp <= 0) {
      tickDead(this, player, dt);
      return;
    }
    noteMoving(this, player);
    recover(this, player, dt);
    tickTownPortal(this, player, dt);
    recoverStamina(player, dt);
    if (player.echoQ?.length) this.tickEcho(player, dt);
    if (player.delayed?.length) landBlasts(this, player, dt);
    if (player.roll) {
      this.tickRoll(player, dt);
    } else if (isHeld(player)) {
      player.path = [];
      player.state = player.fx.frz > 0 ? 'frozen' : 'stunned';
    } else if (player.leap) {
      this.tickLeap(player, dt);
    } else {
      act(this, player, dt);
    }
  }
}

function countDown(player, dt, slow) {
  for (const key in player.cds) {
    player.cds[key] = Math.max(0, player.cds[key] - dt);
  }
  player.atkCd = Math.max(0, player.atkCd - dt * (1 - slow));
  player.rollCd = Math.max(0, player.rollCd - dt);
  player.potCd = Math.max(0, player.potCd - dt);
}

// Where they are: a quest's place, a shut gate, a waystone.
function lookAround(sim, player, dt) {
  player.qReachT = (player.qReachT || 0) + dt;
  if (player.qReachT <= LOOK_AROUND_EVERY) return;
  player.qReachT = 0;
  sim.qReach(player);
  sim.gateHint(player);
  sim.wayTouch(player);
}

function endBuffs(sim, player, dt) {
  if (!player.buffs.length) return;
  for (const buff of player.buffs) {
    buff.t -= dt;
  }
  const lasting = player.buffs.filter(buff => buff.t > 0);
  const hasEnded = lasting.length !== player.buffs.length;
  player.buffs = lasting;
  if (hasEnded) sim.recalc(player);
}

// For Deadly Momentum (apsNow in combat/attacks.js).
function noteMoving(sim, player) {
  if (player.x === player.lastX && player.z === player.lastZ) return;
  player.lastX = player.x;
  player.lastZ = player.z;
  player.movedAt = sim.time;
}

function recover(sim, player, dt) {
  const { S: stats } = player;
  const isResting = sim.time - player.lastHurt > OUT_OF_FIGHT;
  const regen = isResting ? stats.regen + RESTING_REGEN : stats.regen;
  const share = (player.maxHp * (stats.regenPct || 0)) / 100;
  player.hp = Math.min(player.maxHp, player.hp + (regen + share) * dt);
  player.mp = Math.min(player.maxMp, player.mp + stats.manaRegen * dt);
  player.hp = drinkOn(player.hotHp, player.hp, player.maxHp, dt);
  player.mp = drinkOn(player.hotMp, player.mp, player.maxMp, dt);
  if (player.shroudT > 0) player.shroudT -= dt;
  if (player.pilgrimT > 0) player.pilgrimT -= dt;
}

// It comes back a moment after the last roll.
function recoverStamina(player, dt) {
  player.stWait = Math.max(0, (player.stWait || 0) - dt);
  if (player.stWait <= 0) player.st = Math.min(player.maxSt, player.st + player.S.stRegen * dt);
}

// What a potion still has to give back, a little at a time. Returns the new life or mana.
function drinkOn(potion, current, most, dt) {
  if (!(potion?.left > 0)) return current;
  const amount = Math.min(potion.left, potion.rate * dt);
  potion.left -= amount;
  if (potion.left <= 0) potion.rate = 0;
  return Math.min(most, current + amount);
}

function tickTownPortal(sim, player, dt) {
  if (player.tpCast > 0) {
    player.path = [];
    player.tpCast -= dt;
    if (player.tpCast <= 0) sim.openTownPortal(player);
  }
  if (!player.tp) return;
  player.tp.t -= dt;
  if (player.tp.t <= 0) sim.closeTownPortal(player);
}

const isHeld = ({ fx }) => fx?.stun > 0 || fx?.frz > 0;

function act(sim, player, dt) {
  const isFighting = approach(sim, player, dt);
  const isMoving = sim.stepPath(player, player.S.ms * (1 - sim.slowOf(player)), dt);
  if (isMoving) player.state = 'run';
  else player.state = isFighting ? 'fight' : 'idle';
  gatherGold(sim, player);
  goToBrazier(sim, player, isMoving);
  goToChest(sim, player, isMoving);
  goToLoot(sim, player, isMoving);
  sim.goThroughPortal(player, isMoving);
}
