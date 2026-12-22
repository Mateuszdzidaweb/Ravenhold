// Getting about in a fight: the dodge roll, leaps and Shield Charge. The tick (player-tick.js) moves the player along.
// `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is
// the Sim).
import { CHARGE_W, COMET } from '../../gems.js';
import { RUNES } from '../../items.js';
import { walkable } from '../../path.js';
import { STAMINA } from '../../skills.js';
import { dist } from '../maths.js';
import { angleTo, directionOf, directionTo, placeOnLine, spotAlong } from './lines.js';

// Times in seconds.
const ROLL = { duration: 0.42, cooldown: 1.1, speed: 9 }; // speed: metres a second
const PILGRIM_WINDOW = 2.9; // from the roll's start
const LEAP_DURATION = 0.55;
// Distances in metres.
const CHARGE = { stopBefore: 1.1, speed: 18, shortest: 0.12, longest: 0.5, step: 0.5, hitReach: 3 };
const CHARGE_LANE = { behind: 0.5, beyond: 0.8 };

export class MovesPart {
  // Towards a spot, or the way they face if they are on it.
  startRoll(player, x, z) {
    if (!canRoll(player)) return;
    const cost = player.S.rollCost ?? STAMINA.roll;
    if (player.st < cost) {
      this.events.push({ e: 'nostam', id: player.id });
      return;
    }
    payRoll(player, cost);
    player.rolledAt = this.time;
    const spot = { x, z };
    const isOnSpot = dist(player, spot) < 0.1;
    const direction = isOnSpot ? directionOf(player.rot) : directionTo(player, spot);
    if (!isOnSpot) player.rot = angleTo(player, spot);
    player.roll = { dx: direction.x, dz: direction.z, t: ROLL.duration };
    player.rollCd = ROLL.cooldown;
    player.path = [];
    player.target = null;
    player.skill = null;
    this.events.push({ e: 'roll', id: player.id });
    // The Pilgrim's: the next hit is stronger.
    if (player.S.leg?.pilgrim) player.pilgrimT = PILGRIM_WINDOW;
  }

  tickRoll(player, dt) {
    const { roll } = player;
    const spot = spotAlong(player, { x: roll.dx, z: roll.dz }, ROLL.speed * dt);
    if (walkable(this.grids[player.zone], spot.x, spot.z)) Object.assign(player, spot);
    roll.t -= dt;
    if (roll.t <= 0) player.roll = null;
    player.state = 'roll';
  }

  leapTo(use) {
    const { skill, gems, power } = use;
    this.startLeap(use, { mult: power, r: skill.radius || 0, stun: gems.shockwave });
  }

  // Flame Vault leaves fire where the archer stood. With a Comet gem they land in a burst of it too.
  vaultTo(use) {
    const { player, id, skill, gems, power } = use;
    this.spawnZone(player, id, player.x, player.z, power);
    if (!gems.comet) {
      this.startLeap(use, { mult: power, r: skill.radius || 0, stun: 0 });
      return;
    }
    this.startLeap(use, {
      mult: (power / skill.mult) * gems.comet,
      r: COMET.r * gems.area,
      stun: 0,
      src: id,
      imb: skill.imbue,
      el: skill.el,
    });
  }

  // `landing`: what the tick does when they come down.
  startLeap({ player, spot }, landing) {
    const isOpen = walkable(this.grids[player.zone], spot.x, spot.z);
    const { x: tx, z: tz } = isOpen ? spot : player;
    player.leap = { fx: player.x, fz: player.z, tx, tz, t: 0, dur: LEAP_DURATION, ...landing };
    player.path = [];
    player.target = null;
    player.rot = angleTo(player, { x: tx, z: tz });
  }

  // Shield Charge: a run up to the enemy, through whoever is in the way.
  chargeAt({ player, id, skill, gems, target, power }) {
    const angle = angleTo(player, target);
    const distance = Math.max(0, Math.min(dist(player, target) - CHARGE.stopBefore, skill.range));
    const end = lastOpenSpot(this.grids[player.zone], player, directionOf(angle), distance);
    player.leap = {
      fx: player.x,
      fz: player.z,
      tx: end.x,
      tz: end.z,
      t: 0,
      dur: Math.max(CHARGE.shortest, Math.min(CHARGE.longest, distance / CHARGE.speed)),
      mult: power,
      r: 0,
      src: id,
      charge: 1,
      tid: target.id,
      stun: skill.stun,
      // A Trample gem: those run over take the whole hit, and a stun.
      share: gems.trample ? 1 : skill.share,
      stunAll: gems.trampleStun,
    };
    player.path = [];
    player.target = null;
    player.rot = angle;
  }

  tickLeap(player, dt) {
    const { leap } = player;
    leap.t += dt;
    const share = Math.min(1, leap.t / leap.dur);
    player.x = leap.fx + (leap.tx - leap.fx) * share;
    player.z = leap.fz + (leap.tz - leap.fz) * share;
    player.state = 'leap';
    if (share < 1) return;
    player.leap = null;
    if (leap.charge) this.chargeLand(player, leap);
    else this.leapLand(player, leap);
    this.events.push({
      e: 'land',
      id: player.id,
      ...(leap.charge && { ch: 1 }),
      ...(leap.src && { r: +leap.r.toFixed(1), el: leap.el }),
    });
  }

  leapLand(player, { r, mult, src, el, imb, stun }) {
    if (el === 'fire') this.fireAt(player, player.x, player.z, r);
    for (const target of this.hitTargets(player, player.x, player.z, r)) {
      const hit = this.rollHit(player, mult);
      this.damage(target, hit.dmg, player, hit.crit, src);
      if (imb) this.imbue(player, target, hit.dmg, hit.dmg, imb);
      if (stun && target.hp > 0) this.stun(target, stun, player);
    }
  }

  // The charge arrives: `run` is the leap chargeAt set up.
  chargeLand(player, run) {
    const target = this.ents.get(run.tid);
    const isReached = this.canHurt(player, target) && dist(player, target) < CHARGE.hitReach;
    if (isReached) this.chargeHit(player, target, run.src, run.mult, run.stun);
    for (const creature of this.ents.values()) {
      if ((isReached && creature === target) || !this.canHurt(player, creature)) continue;
      if (isInLane(run, creature)) this.chargeHit(player, creature, run.src, run.mult * run.share, run.stunAll);
    }
  }

  chargeHit(player, creature, source, power, stunTime) {
    const hit = this.rollHit(player, power);
    this.damage(creature, hit.dmg, player, hit.crit, source);
    if (stunTime && creature.hp > 0) this.stun(creature, stunTime, player);
  }
}

function canRoll(player) {
  const isHeld = player.fx?.stun > 0 || player.fx?.frz > 0;
  const isMoving = player.roll || player.leap;
  return !isHeld && !isMoving && !(player.rollCd > 0) && !player.S.noRoll;
}

function payRoll(player, cost) {
  const legendary = player.S.leg;
  player.st -= cost;
  player.stWait = STAMINA.delay;
  if (legendary?.runebound_boots || legendary?.thorn_greaves) player.st += Math.min(cost, RUNES.rollRefund);
}

// As far that way as there is open ground to stand on, or where they are.
function lastOpenSpot(grid, player, direction, distance) {
  for (let tried = distance; tried > 0; tried -= CHARGE.step) {
    const spot = spotAlong(player, direction, tried);
    if (walkable(grid, spot.x, spot.z)) return spot;
  }
  return { x: player.x, z: player.z };
}

function isInLane({ fx, fz, tx, tz }, creature) {
  const start = { x: fx, z: fz };
  const end = { x: tx, z: tz };
  const length = dist(start, end) || 1;
  const { along, aside } = placeOnLine(start, directionTo(start, end), creature);
  return along >= -CHARGE_LANE.behind && along <= length + CHARGE_LANE.beyond && aside <= CHARGE_W;
}
