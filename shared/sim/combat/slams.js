// Blows on everyone round the player (Whirlwind, Ground Slam, Frost Nova...) and the Earthbreaker's on the ground:
// Fault Line, Molten Rift and Titan's Fall. `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { AFTERSHOCK, VORTEX } from '../../gems.js';
import { dist } from '../common.js';
import { LINE_START } from './arrow-flight.js';
import { canBePulled, pullTowards } from './pull.js';
import { queueBlast, queueHit } from './skill-use.js';

const SLAM_WINDUP = 0.22; // seconds, for a skill without a windup of its own
const HIT_GAP = 0.25; // seconds between two of Whirlwind's turns
const SHOCK_RADIUS = 0.9; // of Titan's Fall itself, for its aftershocks

export class SlamsPart {
  slamAround(use) {
    const { player, skill, gems, event } = use;
    const radius = skill.radius * gems.area * (skill.el === 'quake' ? quakeSize(player) : 1);
    const windup = (skill.windup ?? SLAM_WINDUP) + (gems.vortex ? VORTEX.t : 0);
    const struck = gems.vortex ? this.vortex(use, radius) : this.aroundPlayer(use, radius);
    const turns = (skill.hits || 1) + gems.cyclone;
    for (let turn = 0; turn < turns; turn++) {
      this.slamAll(use, struck, windup + turn * HIT_GAP, turn === 0);
    }
    // How far the clients draw Spire Wave's ring.
    if (skill.wave) event.r = +radius.toFixed(1);
    if (skill.erupt) eruptAgain(use, windup);
    if (gems.aftershock) {
      const { x, z } = player;
      queueBlast(use, { t: windup + AFTERSHOCK.delay, x, z, r: radius, mult: use.power * gems.aftershock });
    }
  }

  // Cleave reaches only those in front, unless a Wide Arc gem opens it up.
  aroundPlayer({ player, skill, gems }, radius) {
    const facing = skill.arc && !gems.widearc ? player.rot : null;
    return this.hitTargets(player, player.x, player.z, radius, facing);
  }

  // Spire Wave's spikes run outwards, and reach those further away later.
  slamAll(use, struck, delay, isFirstTurn) {
    const { player, skill, gems, power } = use;
    const stun = isFirstTurn && skill.stun ? { stun: skill.stun + gems.impale } : {};
    for (const creature of struck) {
      const travel = skill.wave ? dist(player, creature) / skill.wave : 0;
      queueHit(use, creature, delay + travel, this.rollHit(player, power), stun);
    }
  }

  // A Vortex gem's Frost Nova first drags in everyone around. Returns who it then hits: the dragged, and whoever
  // stood within its own radius anyway.
  vortex({ player, gems }, radius) {
    const reach = gems.vortex * gems.area;
    const caught = this.hitTargets(player, player.x, player.z, reach);
    const grid = this.grids[player.zone];
    for (const creature of caught) {
      if (!canBePulled(creature) || dist(player, creature) <= VORTEX.at) continue;
      pullTowards(grid, creature, player, VORTEX.at, VORTEX.t);
    }
    this.events.push({ e: 'vortex', id: player.id, r: +reach.toFixed(1) });
    return caught.filter(creature => creature.pull || dist(player, creature) <= radius);
  }

  // Fault Line: a crack runs out from the warrior, through everyone in its way. A Long Fault gem runs it further.
  crackGround(use) {
    const { player, skill, gems, target, power, event } = use;
    const length = +(skill.len * (1 + gems.faultLen) * quakeSize(player)).toFixed(1);
    const delay = skill.windup - LINE_START;
    event.len = length;
    this.pierceLine(use, { target, length, width: skill.width, power, delay });
  }

  // Molten Rift leaves molten ground, for longer with a Magma gem; Titan's Fall stuns and shakes the ground again
  // after, more often with a Cataclysm gem.
  slamSpot(use) {
    const { player, skill, gems, spot, power, event } = use;
    const { x, z } = spot;
    const size = quakeSize(player);
    const radius = skill.radius * gems.area * size;
    const { delay } = skill;
    const after = skill.after && { ...skill.after, r: skill.after.r * size, dur: skill.after.dur + gems.magma };
    event.r = +radius.toFixed(1);
    queueBlast(use, {
      t: delay,
      x,
      z,
      r: radius,
      mult: power,
      after,
      prime: true,
      fx: skill.big ? 'maul' : 'rift',
      ...(skill.stun && { stun: skill.stun }),
    });
    if (!skill.shocks) return;
    const { n: count, gap, mult: share } = skill.shocks;
    for (let shock = 1; shock <= count + gems.cataclysm; shock++) {
      queueBlast(use, { t: delay + shock * gap, x, z, r: radius * SHOCK_RADIUS, mult: power * share, fx: 'erupt' });
    }
  }
}

// Tremor: the ground erupts where it fell, harder with a Deep Tremor gem.
function eruptAgain(use, windup) {
  const { player, skill, gems, power } = use;
  const { delay, r, mult } = skill.erupt;
  queueBlast(use, {
    t: windup + delay,
    x: player.x,
    z: player.z,
    r: r * gems.area * quakeSize(player),
    mult: power * mult * (1 + gems.deepTremor),
    fx: 'erupt',
  });
}

// The Stoneblood mastery's larger slams.
function quakeSize(player) {
  return 1 + (player.S?.quakeArea || 0) / 100;
}
