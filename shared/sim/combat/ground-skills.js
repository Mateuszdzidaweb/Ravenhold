// Skills that stay on the ground: burning ground, gas clouds, storm rods, traps, blizzards, turrets and Ball
// Lightning. This file plants, moves and ends them; ground-pulses.js has what each does on its beat. Part of
// the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
//
// Each is a zone in `sim.zones`, times in seconds:
//   k, Z            its kind, and its tuning (`zone` in shared/skills.js, or a gem's own)
//   s, owner        the skill and the player behind it
//   zone, x, z, r   the map it is on, where, and its radius
//   t, delay, age   time left, time until it starts, time since it started
//   tick, acc       time between two beats, and since the last one
//   mult            its share of the player's damage
//   on              it has started, and the clients know
import { MIASMA, NO_GEMS, SINGULARITY } from '../../gems.js';
import { ACTIVE, skillRadius } from '../../skills.js';
import { rankOf } from './skill-use.js';
import { dist, spotOf } from '../maths.js';
import { canBePulled, pullTowards } from './pull.js';

const GAS_BURST = 2; // times the owner's damage

export class GroundSkillsPart {
  // `tuning`: the skill's own, or a gem's. `extra`: more fields for the zone, such as a drifting ball's speed.
  spawnZone(player, skillId, x, z, mult, delay = 0, tuning = ACTIVE[skillId].zone, extra = null) {
    const gems = player.G?.[skillId] || NO_GEMS;
    this.endOldest(player, tuning.k, mostAtOnce(tuning.k, gems));
    this.zones.push({
      id: 'z' + this.nextId++,
      owner: player.id,
      s: skillId,
      Z: tuning,
      k: tuning.k,
      zone: player.zone,
      x,
      z,
      r: zoneRadius(player, skillId, tuning) * gems.area,
      t: tuning.dur * gems.zoneDur,
      tick: tuning.tick,
      zaps: tuning.zaps || 0,
      acc: 0,
      age: 0,
      mult,
      delay,
      on: false,
      inside: {},
      // A Mantle gem's Blizzard moves with its archer and freezes sooner.
      follow: gems.mantle ? player.id : undefined,
      freezeAfter: gems.mantle && tuning.freezeAfter ? gems.mantle : tuning.freezeAfter,
      ...extra,
    });
  }

  // Makes room for one more of a kind.
  endOldest(player, kind, most) {
    if (!most) return;
    const planted = this.zones.filter(zone => zone.owner === player.id && zone.k === kind);
    const tooMany = Math.max(0, planted.length - most + 1);
    for (const zone of planted.slice(0, tooMany)) {
      this.endZone(zone);
    }
  }

  endZone(zone) {
    this.zones.splice(this.zones.indexOf(zone), 1);
    this.events.push({ e: 'zoneend', zid: zone.id });
  }

  tickZones(dt) {
    // Newest first, from a copy: one zone's beat can end others, such as fire setting off gas clouds.
    for (const zone of this.zones.slice().reverse()) {
      if (this.zones.includes(zone)) this.tickZone(zone, dt);
    }
  }

  tickZone(zone, dt) {
    const player = this.ents.get(zone.owner);
    if (!player) {
      this.endZone(zone);
      return;
    }
    if (zone.delay > 0) {
      zone.delay -= dt;
      return;
    }
    this.followArcher(zone);
    if (!zone.on) this.startZone(zone);
    zone.t -= dt;
    zone.acc += dt;
    zone.age += dt;
    drift(zone, dt);
    if (zone.sg) this.gatherRound(player, zone);
    // A gas cloud can explode during its own beat.
    while (zone.acc >= zone.tick && this.zones.includes(zone) && zone.t > 0) {
      zone.acc -= zone.tick;
      this.zonePulse(player, zone);
    }
    if (zone.t <= 0 && this.zones.includes(zone)) this.endZone(zone);
  }

  // A Mantle gem's Blizzard keeps over its archer.
  followArcher(zone) {
    const archer = zone.follow && this.ents.get(zone.follow);
    if (!archer || archer.zone !== zone.zone || archer.hp <= 0) return;
    zone.x = archer.x;
    zone.z = archer.z;
  }

  // The first beat comes at once.
  startZone(zone) {
    zone.on = true;
    zone.acc = zone.tick;
    this.events.push({
      e: 'zone',
      zid: zone.id,
      k: zone.k,
      zn: zone.zone,
      ...spotOf(zone),
      r: zone.r,
      dur: zone.t,
      vx: zone.vx,
      vz: zone.vz,
      ...(zone.follow && { fo: zone.follow }),
      ...(zone.sg && { sg: +zone.sg.toFixed(1) }),
      ...(zone.k === 'ballista' && { s: zone.s }),
      ...(zone.depth && { kid: zone.depth }),
      ...(zone.rank && { rank: zone.rank }),
    });
  }

  // A Singularity gem's Ball Lightning drags along every enemy within `sg` metres.
  gatherRound(player, zone) {
    const grid = this.grids[zone.zone];
    for (const creature of this.hitTargets(player, zone.x, zone.z, zone.sg)) {
      if (!canBePulled(creature) || creature.zone !== zone.zone) continue;
      pullTowards(grid, creature, zone, SINGULARITY.at, SINGULARITY.t);
    }
  }

  // Fire on an enemy explodes the gas clouds it stands in.
  gasBurst(player, burning) {
    const lit = this.zones.filter(zone => zone.k === 'gas' && zone.on && isInside(zone, burning));
    for (const cloud of lit.reverse()) {
      const owner = this.ents.get(cloud.owner) || player;
      this.endZone(cloud);
      this.events.push({ e: 'boom', ...spotOf(cloud), el: 'gas' });
      for (const creature of this.targetsAround(owner, cloud, cloud.r)) {
        const hit = this.rollHit(owner, GAS_BURST);
        this.damage(creature, hit.dmg, owner, hit.crit, 'chain');
      }
    }
  }

  // A Miasma gem's Gas Arrow: an enemy that dies in the cloud bursts into a smaller, weaker one where it stood.
  miasma(player, dead) {
    const cloud = this.zones.find(zone => canBreed(zone, player, dead));
    const gems = cloud && player.G?.[cloud.s];
    if (!gems?.miasma) return;
    cloud.kids = (cloud.kids || 0) + 1;
    const tuning = { ...cloud.Z, dur: MIASMA.dur };
    const extra = { r: cloud.r * MIASMA.r, depth: (cloud.depth || 0) + 1 };
    this.spawnZone(player, cloud.s, dead.x, dead.z, cloud.mult * gems.miasma, MIASMA.delay, tuning, extra);
    this.events.push({ e: 'boom', ...spotOf(dead), el: 'gas' });
  }
}

// How many of a kind a player can have; undefined: any number.
function mostAtOnce(kind, gems) {
  if (kind === 'rod') return gems.tether ? 2 : 1;
  if (kind === 'trap') return gems.minefield || 2;
  if (kind === 'ballista') return 1;
  return undefined;
}

// A skill's own ground grows with its rank.
function zoneRadius(player, skillId, tuning) {
  if (tuning !== ACTIVE[skillId]?.zone) return tuning.r;
  return skillRadius(skillId, rankOf(player, skillId) || 1);
}

function drift(zone, dt) {
  // Either can be missing or 0: a ball cast dead along one axis.
  if (!zone.vx && !zone.vz) return;
  zone.x += zone.vx * dt;
  zone.z += zone.vz * dt;
}

function canBreed(zone, player, dead) {
  if (zone.k !== 'gas' || zone.owner !== player.id || !zone.on) return false;
  if ((zone.depth || 0) >= MIASMA.depth || (zone.kids || 0) >= MIASMA.kids) return false;
  return isInside(zone, dead);
}

function isInside(zone, creature) {
  return creature.zone === zone.zone && dist(creature, zone) <= zone.r;
}
