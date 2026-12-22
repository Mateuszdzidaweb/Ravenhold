// What a death sets off: the statuses the dead one had, the killer's gems, gear and passive tree. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { SHATTER, WILDFIRE } from '../../gems.js';
import { ACTIVE, TALENT } from '../../skills.js';
import { ARROW_KINDS } from './skill-use.js';
import { dist, spotOf } from '../maths.js';

const PYRE_RADIUS = 3;
const BLACK_TIDE = { share: 0.5, radius: 3.5, freeze: 1.2 };
const SHRAPNEL = { share: 0.25, radius: 3 }; // share: of the dead one's life
const RICOCHET = { reach: 7, delay: 0.08, speed: 32 };
const MOST_SHOWN = 8; // of the enemies a Wildfire leaps to

export class OnDeathPart {
  // Whatever killed it.
  onDeathFx(dead) {
    const { pyre, fuse } = dead.fx;
    if (pyre) this.explodePyre(dead, this.ents.get(pyre.by));
    if (!fuse) return;
    dead.fx.fuse = null;
    this.fuseBurst(dead, fuse);
  }

  // Phoenix Arrow
  explodePyre(dead, archer) {
    if (!archer) return;
    this.events.push({ e: 'boom', ...spotOf(dead), el: 'fire' });
    for (const creature of this.othersAround(archer, dead, PYRE_RADIUS)) {
      const hit = this.rollHit(archer, 1);
      this.damage(creature, hit.dmg, archer, hit.crit, 'chain');
    }
  }

  // The reaction gems. `statuses`: the dead one's, as it died; `source`: what killed it. Not from things, such as Rift
  // Stones and pillars.
  reactKill(player, dead, source, statuses) {
    if (!statuses || dead.def?.still) return;
    if (statuses.frz > 0 && player.G?.[source]?.shatter) this.shatterFrozen(player, dead);
    // A burn remembers the skill that lit it, so the gem counts whatever killed the enemy.
    const { ign: burn } = statuses;
    const reach = burn?.src && player.G?.[burn.src]?.wildfire;
    if (reach) this.passBurnOn(player, dead, burn, reach);
  }

  // A Shatter gem: shards that chill.
  shatterFrozen(player, dead) {
    for (const creature of this.othersAround(player, dead, SHATTER.r)) {
      this.chill(creature, TALENT.chill.slow, TALENT.chill.dur, player);
    }
    this.events.push({ e: 'react', k: 'shatter', id: player.id, ...spotOf(dead), r: SHATTER.r });
  }

  // A Wildfire gem: as hot, and for a full burn.
  passBurnOn(player, dead, burn, reach) {
    const lit = this.othersAround(player, dead, reach);
    for (const creature of lit) {
      this.ignite(creature, player, burn.dps * WILDFIRE.dur, WILDFIRE.dur, burn.src);
    }
    const to = lit.slice(0, MOST_SHOWN).map(creature => creature.id);
    this.events.push({ e: 'react', k: 'wildfire', id: player.id, ...spotOf(dead), r: reach, to });
  }

  // The Black Tide: a chilled enemy's death freezes those round it.
  shatter(player, dead) {
    const averageDamage = (player.S.dmgMin + player.S.dmgMax) / 2;
    this.events.push({ e: 'boom', ...spotOf(dead), el: 'frost' });
    for (const creature of this.othersAround(player, dead, BLACK_TIDE.radius)) {
      this.damage(creature, averageDamage * BLACK_TIDE.share, player, false, 'shatter');
      if (creature.hp > 0) this.freeze(creature, BLACK_TIDE.freeze, player);
    }
  }

  // The passive tree's: Bloodthirst, Shrapnel and Ricochet.
  killPerks(player, dead, source) {
    const { killHeal, burstCh, ricoCh } = player.S;
    if (killHeal && player.hp > 0) player.hp = Math.min(player.maxHp, player.hp + (player.maxHp * killHeal) / 100);
    // A burst never sets off another.
    const canBurst = !dead.def.stone && !dead.def.boss && source !== 'shrapnel';
    if (chance(burstCh) && canBurst) this.burstBody(player, dead);
    if (chance(ricoCh) && isArrow(player, source)) this.ricochet(player, dead);
  }

  burstBody(player, dead) {
    this.events.push({ e: 'boom', ...spotOf(dead), el: 'burst' });
    for (const creature of this.othersAround(player, dead, SHRAPNEL.radius)) {
      this.damage(creature, dead.maxHp * SHRAPNEL.share, player, false, 'shrapnel');
    }
  }

  // The arrow flies on.
  ricochet(player, dead) {
    const next = this.nearestAround(player, dead, RICOCHET.reach, () => true);
    if (!next) return;
    player.hitQ.push({
      t: RICOCHET.delay + dist(next, dead) / RICOCHET.speed,
      tid: next.id,
      ...this.rollHit(player, 1),
      any: true,
      src: 'rico',
    });
  }
}

function chance(percent) {
  return percent > 0 && Math.random() * 100 < percent;
}

function isArrow(player, source) {
  if (!player.S.ranged) return false;
  return source === 'atk' || source === 'rico' || source === 'pierce' || ARROW_KINDS.has(ACTIVE[source]?.kind);
}
