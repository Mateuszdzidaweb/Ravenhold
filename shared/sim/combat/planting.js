// Skills that leave something on the ground: storm rods, gas clouds, traps, blizzards, Ball Lightning and a Ballista
// gem's turret. ground-skills.js has what happens to it from there. `use`: see skill-use.js. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { BALLISTA, MINEFIELD, TETHER } from '../../gems.js';
import { walkable } from '../../path.js';
import { skillRadius } from '../../skills.js';
import { angleTo, directionOf, spotAlong } from './lines.js';
import { LOB_SPEED } from './blasts.js';

const SHOWS_RANK = new Set(['blizzard', 'gas', 'rod']); // drawn differently once mastered
// Seconds until each is there.
const PLANT_DELAY = 0.2;
const MINE_GAP = 0.05;
const SECOND_ROD_DELAY = 0.15;
const ORB_DELAY = 0.15;
const BALLISTA_DELAY = 0.35;
const BALLISTA_AHEAD = 0.9; // metres

export class PlantingPart {
  plantZone(use) {
    const { player, id, skill, learnedRank, gems, spot, power } = use;
    const flight = gems.mantle ? 0 : Math.hypot(spot.x - player.x, spot.z - player.z) / LOB_SPEED;
    const delay = flight + PLANT_DELAY;
    if (gems.minefield && skill.zone.k === 'trap') {
      this.layMines(use, delay);
      return;
    }
    const extra = SHOWS_RANK.has(id) ? { rank: learnedRank } : null;
    this.spawnZone(player, id, spot.x, spot.z, power, delay, skill.zone, extra);
    if (gems.tether && skill.zone.k === 'rod') this.plantSecondRod(use, delay);
  }

  // A Minefield gem: smaller traps under the enemies nearest the spot, the rest on a ring round it.
  layMines({ player, id, skill, rank, gems, spot, power }, delay) {
    const startAngle = Math.random() * Math.PI * 2;
    const enemies = this.hitTargets(player, spot.x, spot.z, MINEFIELD.seek).filter(creature => !creature.def?.boss);
    enemies.sort((a, b) => distanceTo(spot, a) - distanceTo(spot, b));
    const mine = {
      ...skill.zone,
      r: skillRadius(id, rank) * MINEFIELD.r,
      trigger: MINEFIELD.trigger,
      rearm: MINEFIELD.rearm,
    };
    for (let index = 0; index < gems.minefield; index++) {
      const direction = directionOf(startAngle + (index / gems.minefield) * Math.PI * 2);
      const { x, z } = enemies[index] || spotAlong(spot, direction, MINEFIELD.ring);
      this.spawnZone(player, id, x, z, power * gems.mineShare, delay + index * MINE_GAP, mine);
    }
  }

  // A Tether gem: another rod on the way back to the archer.
  plantSecondRod({ player, id, skill, learnedRank, spot, power }, delay) {
    const share = Math.min(1, TETHER.gap / (distanceTo(spot, player) || 1));
    const x = spot.x + (player.x - spot.x) * share;
    const z = spot.z + (player.z - spot.z) * share;
    const extra = { rank: learnedRank };
    this.spawnZone(player, id, x, z, power * TETHER.rod2, delay + SECOND_ROD_DELAY, skill.zone, extra);
  }

  // Ball Lightning drifts from the archer towards the target.
  looseOrb({ player, id, skill, learnedRank, gems, target, power }) {
    const direction = directionOf(angleTo(player, target));
    const { x, z } = spotAlong(player, direction, 1);
    this.spawnZone(player, id, x, z, power, ORB_DELAY, skill.zone, {
      rank: learnedRank,
      vx: direction.x * skill.zone.speed,
      vz: direction.z * skill.zone.speed,
      ...(gems.singularity && { sg: gems.singularity * gems.area }),
    });
  }

  // A Ballista gem: a turret a step ahead of the archer uses the skill instead (fireTurret, ground-pulses.js). A skill
  // with a cooldown is fired a few times in that long, not every beat.
  plantBallista({ player, id, skill, gems, target, power }) {
    const ahead = spotAlong(player, directionOf(angleTo(player, target)), BALLISTA_AHEAD);
    const { x, z } = walkable(this.grids[player.zone], ahead.x, ahead.z) ? ahead : player;
    const cooldown = skill.cd || 0;
    this.spawnZone(player, id, x, z, power * gems.ballista, BALLISTA_DELAY, {
      k: 'ballista',
      r: BALLISTA.range,
      dur: Math.max(BALLISTA.dur, cooldown),
      tick: Math.max(BALLISTA.gap, cooldown / BALLISTA.cdShots),
    });
  }
}

function distanceTo(spot, { x, z }) {
  return Math.hypot(x - spot.x, z - spot.z);
}
