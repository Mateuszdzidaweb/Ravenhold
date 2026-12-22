// What each skill on the ground does on its beat (ground-skills.js has the zones themselves and their fields). Part of
// the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { SNARE, TETHER } from '../../gems.js';
import { TALENT } from '../../skills.js';
import { spotOf } from './ground-skills.js';
import { canBePulled, pullTowards } from './pull.js';

const LINE_END = 0.2; // metres past either rod the lightning line still strikes

// The method for each kind; the rest (blizzards, frozen ground) hurt whoever is in them.
const PULSES = {
  rod: 'strikeFromRod',
  gas: 'poisonCloud',
  ballista: 'fireTurret',
  orb: 'zapFromOrb',
  trap: 'checkTrap',
  fire: 'burnGround',
};

export class GroundPulsesPart {
  zonePulse(player, zone) {
    const inside = this.hitTargets(player, zone.x, zone.z, zone.r).filter(creature => creature.zone === zone.zone);
    const pulse = PULSES[zone.k] || 'hurtInside';
    this[pulse](player, zone, inside);
  }

  hitFromZone(player, zone, creature, mult = zone.mult) {
    const hit = this.rollHit(player, mult);
    this.damage(creature, hit.dmg, player, hit.crit, zone.s);
  }

  hurtInside(player, zone, inside) {
    for (const creature of inside) {
      this.hitFromZone(player, zone, creature);
      if (zone.freezeAfter && creature.hp > 0) this.chillThrough(zone, creature);
    }
  }

  // A Blizzard freezes whoever stays in it.
  chillThrough(zone, creature) {
    const time = (zone.inside[creature.id] || 0) + zone.tick;
    zone.inside[creature.id] = time;
    if (time < zone.freezeAfter) return;
    this.freeze(creature, zone.Z.freeze || 1);
    zone.inside[creature.id] = 0;
  }

  burnGround(player, zone, inside) {
    this.hurtInside(player, zone, inside);
    this.fireAt(player, zone.x, zone.z, zone.r);
  }

  // The hit on arrival, then only poison.
  poisonCloud(player, cloud, inside) {
    const averageDamage = (player.S.dmgMin + player.S.dmgMax) / 2;
    for (const creature of inside) {
      if (!cloud.opened) this.hitFromCloud(player, cloud, creature);
      if (creature.hp > 0) this.poison(creature, player, averageDamage * cloud.mult, TALENT.poison.dur);
    }
    cloud.opened = true;
  }

  // Counted as 'gas' whatever the skill behind the cloud.
  hitFromCloud(player, cloud, creature) {
    const hit = this.rollHit(player, cloud.mult);
    this.damage(creature, hit.dmg, player, hit.crit, 'gas');
  }

  zapFromOrb(player, orb, inside) {
    const byDistance = inside.sort((a, b) => distanceTo(orb, a) - distanceTo(orb, b));
    for (const creature of byDistance.slice(0, orb.zaps)) {
      this.events.push({ e: 'arc', ...spotOf(orb), to: creature.id });
      this.hitFromZone(player, orb, creature);
    }
  }

  // A Ballista gem's turret fires the skill it was planted with, from where it stands.
  fireTurret(player, turret, inside) {
    const target = nearestTo(turret, inside);
    if (!target || player.hp <= 0 || player.zone !== turret.zone) return;
    const from = { x: turret.x, z: turret.z };
    this.fire(player, turret.s, target, null, { free: true, from, mult: turret.mult, zid: turret.id });
  }

  strikeFromRod(player, rod, inside) {
    const target = nearestTo(rod, inside);
    if (target) {
      this.events.push({ e: 'arc', ...spotOf(rod), to: target.id });
      this.hitFromZone(player, rod, target);
    }
    this.tether(player, rod);
  }

  // A Tether gem: with each beat of the newer rod, a line of lightning between the two strikes everyone near it.
  tether(player, rod) {
    const gems = player.G?.[rod.s];
    if (!gems?.tether) return;
    const other = this.olderRod(player, rod);
    if (!other) return;
    const length = Math.hypot(other.x - rod.x, other.z - rod.z);
    const middle = { x: (rod.x + other.x) / 2, z: (rod.z + other.z) / 2 };
    // As strong as the first rod: a cast's second is weaker.
    const mult = Math.max(rod.mult, other.mult) * gems.tether;
    for (const creature of this.hitTargets(player, middle.x, middle.z, (length || 1) / 2 + TETHER.w)) {
      if (creature.zone !== rod.zone || !isOnLine(rod, other, creature)) continue;
      this.hitFromZone(player, rod, creature, mult);
    }
    const end = spotOf(other);
    this.events.push({ e: 'tether', zn: rod.zone, ...spotOf(rod), x2: end.x, z2: end.z });
  }

  olderRod(player, rod) {
    const own = this.zones.indexOf(rod);
    return this.zones.find((other, index) => {
      if (index >= own || other.k !== 'rod' || other.owner !== player.id) return false;
      return other.on && other.zone === rod.zone && distanceTo(rod, other) <= TETHER.reach;
    });
  }

  // A trap is armed after a moment; then the first enemy near it springs it.
  checkTrap(player, trap, inside) {
    if (trap.age < trap.Z.arm) return;
    // (missing before it first springs, null once it has re-armed)
    const isSprung = trap.springAt != null;
    if (!isSprung) {
      if (!inside.some(creature => distanceTo(trap, creature) < trap.Z.trigger)) return;
      this.springTrap(player, trap);
    }
    if (trap.age >= trap.springAt) this.blastTrap(player, trap, inside);
  }

  // A Snare gem first drags the pack onto it, and the blast waits for them.
  springTrap(player, trap) {
    const gems = player.G?.[trap.s];
    trap.springAt = trap.age;
    if (!gems?.snare) return;
    this.snare(player, trap, gems.snare * gems.area);
    trap.springAt += SNARE.t;
  }

  snare(player, trap, reach) {
    const grid = this.grids[trap.zone];
    for (const creature of this.hitTargets(player, trap.x, trap.z, reach)) {
      if (!canBePulled(creature) || creature.zone !== trap.zone) continue;
      if (distanceTo(trap, creature) <= SNARE.at) continue;
      pullTowards(grid, creature, trap, SNARE.at, SNARE.t);
    }
    this.events.push({ e: 'snare', zn: trap.zone, ...spotOf(trap), r: +reach.toFixed(1) });
  }

  blastTrap(player, trap, inside) {
    const { arm, rearm, freeze, after } = trap.Z;
    // A Minefield gem's mines spring twice.
    const isSpringingAgain = !!rearm && !trap.rearmed;
    this.events.push({
      e: 'boom',
      ...spotOf(trap),
      el: 'frost',
      r: +trap.r.toFixed(1),
      ...(isSpringingAgain && { zid: trap.id, rearm }),
    });
    for (const creature of inside) {
      this.hitFromZone(player, trap, creature);
      if (creature.hp > 0) this.freeze(creature, freeze);
    }
    if (after) this.leaveIce(player, trap, after);
    if (isSpringingAgain) {
      trap.rearmed = 1;
      trap.age = arm - rearm;
      trap.springAt = null;
    } else {
      trap.t = 0;
    }
  }

  // The ground a trap leaves frozen, as wide as its blast (spawnZone widens it for the gems again).
  leaveIce(player, trap, ice) {
    const r = trap.r / (player.G?.[trap.s]?.area || 1);
    this.spawnZone(player, trap.s, trap.x, trap.z, trap.mult * ice.mult, 0, { ...ice, r });
  }
}

function distanceTo(zone, { x, z }) {
  return Math.hypot(x - zone.x, z - zone.z);
}

function nearestTo(zone, creatures) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const creature of creatures) {
    const distance = distanceTo(zone, creature);
    if (distance >= nearestDistance) continue;
    nearestDistance = distance;
    nearest = creature;
  }
  return nearest;
}

// On the line of lightning between two rods.
function isOnLine(from, to, creature) {
  const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const ux = (to.x - from.x) / length;
  const uz = (to.z - from.z) / length;
  const dx = creature.x - from.x;
  const dz = creature.z - from.z;
  const along = dx * ux + dz * uz;
  const aside = Math.abs(dx * uz - dz * ux);
  return along >= -LINE_END && along <= length + LINE_END && aside <= TETHER.w;
}
