// A player on the way to what they want to hit: they walk until it is in range, then turn to it and strike or cast.
import { ACTIVE } from '../../skills.js';
import { dist } from '../maths.js';
import { angleTo } from './lines.js';

// Seconds.
const REPATH = 0.3;
const CAST_EARLY = 0.15; // a skill needn't wait for the very end of the last blow

// Returns whether the player is in range, and so stands and fights.
export function approach(sim, player, dt) {
  if (player.skill && player.skillPos) return approachSpot(sim, player, dt);
  return player.target ? approachTarget(sim, player, dt) : false;
}

function approachSpot(sim, player, dt) {
  const { skill, skillPos: spot } = player;
  if (dist(spot, player) > ACTIVE[skill].range) {
    walkTowards(sim, player, spot, dt);
    return false;
  }
  stopAndFace(player, spot);
  if (player.atkCd <= CAST_EARLY) {
    sim.fire(player, skill, null, spot);
    player.skill = null;
    player.skillPos = null;
  }
  return true;
}

function approachTarget(sim, player, dt) {
  const target = sim.ents.get(player.target);
  if (!sim.canHurt(player, target)) {
    player.target = null;
    player.skill = null;
    return false;
  }
  player.lastTarget = target.id;
  const range = player.skill ? sim.skillRange(player, player.skill) : player.S.range;
  if (dist(player, target) > range) {
    walkTowards(sim, player, target, dt);
    return false;
  }
  stopAndFace(player, target);
  if (player.skill && player.atkCd <= CAST_EARLY) {
    sim.fire(player, player.skill, target, null);
    player.skill = null;
  } else if (!player.skill && player.atkCd <= 0) {
    sim.basicAttack(player, target);
  }
  return true;
}

function walkTowards(sim, player, { x, z }, dt) {
  player.repathT -= dt;
  if (player.repathT > 0 && player.path.length) return;
  sim.pathTo(player, x, z);
  player.repathT = REPATH;
}

function stopAndFace(player, spot) {
  player.path = [];
  player.rot = angleTo(player, spot);
}
