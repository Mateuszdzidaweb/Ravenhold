// The archer's skills that come down on a spot: Explosive Arrow, Toxic Rain, Meteor Arrow and Plague Swarm. The
// warrior's are in slams.js. `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these methods onto it, so
// `this` is the Sim).
import { CLUSTER, DOWNPOUR, SHOWER } from '../../gems.js';
import { directionOf, spotAlong } from './lines.js';
import { queueBlast } from './skill-use.js';
import { nearestTo } from './targets.js';

export const LOB_SPEED = 30; // metres a second, for an arrow shot at a spot
const BLAST_DELAY = 0.2; // seconds after it lands, for a skill without a delay of its own
const WAVE_GAP = 0.35; // seconds
const DOWNPOUR_SEEK = 1; // metres outside the blast an enemy can be for a Downpour to follow it
const SHOWS_FLIGHT = new Set(['explode', 'meteor', 'swarm']);

export class BlastsPart {
  blastSpot(use) {
    const { player, id, skill, gems, spot, event } = use;
    if (skill.el === 'quake') {
      this.slamSpot(use);
      return;
    }
    const flight = Math.hypot(spot.x - player.x, spot.z - player.z) / LOB_SPEED;
    if (SHOWS_FLIGHT.has(id)) {
      event.r = skill.radius * gems.area;
      event.flight = flight;
    }
    const start = flight + (skill.delay ?? BLAST_DELAY);
    if (skill.pulses) {
      pulse(use, start);
    } else if (gems.shower && skill.big) {
      scatter(use, start, { count: gems.shower, share: gems.showerShare, ...SHOWER });
    } else if (gems.cluster && !skill.hits && !skill.big) {
      scatter(use, start, { count: gems.cluster, share: gems.clusterShare, ...CLUSTER });
    } else {
      this.fallInWaves(use, start);
    }
  }

  // One blast, or Toxic Rain's waves. A Downpour gem: more and weaker ones, which follow the enemy nearest the spot.
  fallInWaves(use, start) {
    const { player, skill, learnedRank, gems, spot, power } = use;
    const radius = skill.radius * gems.area;
    const count = (skill.hits || 1) * (gems.downpour ? DOWNPOUR.x : 1);
    const nearby = gems.downpour ? this.hitTargets(player, spot.x, spot.z, radius + DOWNPOUR_SEEK) : [];
    const followed = nearestTo(spot, nearby)?.id;
    for (let wave = 0; wave < count; wave++) {
      queueBlast(use, {
        t: start + wave * WAVE_GAP,
        x: spot.x,
        z: spot.z,
        r: radius,
        mult: gems.downpour ? power * gems.downpour : power,
        after: wave === count - 1 ? skill.after : undefined,
        prime: true,
        ...(skill.hits > 1 && { wave, tid: followed, rank: learnedRank }),
      });
    }
  }
}

// Plague Swarm: over the same spot again and again, closer in each time.
function pulse(use, start) {
  const { skill, gems, spot, power } = use;
  skill.pulses.forEach(({ scale, share }, index) => {
    queueBlast(use, {
      t: start + index * skill.gap,
      x: spot.x,
      z: spot.z,
      r: skill.radius * gems.area * scale,
      mult: power * share,
      prime: index === 0,
    });
  });
}

// A Shower or Cluster gem: several smaller blasts, the first on the spot and the rest on a ring round it.
//   count, share   how many, and each one's part of the damage
//   r              the radius of each, as a part of the skill's
//   ring, gap      metres from the spot, seconds between two
function scatter(use, start, { count, share, r, ring, gap }) {
  const { skill, gems, spot, power, event } = use;
  const startAngle = Math.random() * Math.PI * 2;
  event.pts = [];
  for (let index = 0; index < count; index++) {
    const isFirst = index === 0;
    const angle = startAngle + ((index - 1) / (count - 1)) * Math.PI * 2;
    const { x, z } = isFirst ? spot : spotAlong(spot, directionOf(angle), ring);
    event.pts.push([+x.toFixed(2), +z.toFixed(2)]);
    queueBlast(use, {
      t: start + index * gap,
      x,
      z,
      r: skill.radius * r * gems.area,
      mult: power * share,
      after: isFirst ? skill.after : undefined,
      prime: isFirst,
    });
  }
}
