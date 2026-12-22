// What basic attacks and skills share: rolling the damage, attack speed, and the passive tree's extra arrows and blows.
// Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { dist, rnd } from '../maths.js';
import { angleTo, directionOf, placeOnLine } from './lines.js';
import { ARROW_SPEED } from './skill-use.js';

const LUCKY = 2; // times the damage
const MOMENTUM = { window: 1, moving: 1.25, standing: 0.9 };
// Distances in metres, delays in seconds.
const ARROW_NOCK = 0.18; // before a basic attack's arrow flies
const BLOW_TIME = 0.26;
// Oathbreaker: every third blow cleaves all round.
const OATH = { every: 3, radius: 2.8, delay: 0.3, share: 0.5 };
const TWIN = { reach: 6, arrowDelay: 0.12, blowDelay: 0.2 };
const PIERCING_ARROW = { reach: 8, width: 1, share: 0.7 };
const PIERCING_BLOW = { reach: 2.6, delay: 0.05, share: 0.5 };

export class AttacksPart {
  basicAttack(player, target) {
    const { S: stats } = player;
    const hit = this.rollHit(player, 1);
    player.atkCd = 1 / this.apsNow(player);
    if (stats.ranged) {
      const delay = ARROW_NOCK + dist(player, target) / ARROW_SPEED;
      this.events.push({ e: 'shoot', id: player.id, tid: target.id, w: stats.weapon, el: player.mastery?.[0] });
      player.hitQ.push({ t: delay, tid: target.id, ...hit, any: true, src: 'atk' });
      this.attackExtras(player, target, hit, { delay, source: 'atk' });
      return;
    }
    this.events.push({ e: 'swing', id: player.id });
    player.hitQ.push({ t: BLOW_TIME, tid: target.id, ...hit, src: 'atk' });
    this.attackExtras(player, target, hit, { delay: BLOW_TIME, source: 'atk' });
    if (stats.leg?.oathbreaker) this.countOath(player, target, hit);
  }

  countOath(player, target, { dmg, crit }) {
    player.oathN++;
    if (player.oathN % OATH.every !== 0) return;
    this.events.push({ e: 'skill', id: player.id, s: 'cleave' });
    for (const other of this.hitTargets(player, player.x, player.z, OATH.radius)) {
      if (other === target) continue;
      player.hitQ.push({ t: OATH.delay, tid: other.id, dmg: dmg * OATH.share, crit, any: true, src: 'oath' });
    }
  }

  // `power`: times the player's own damage.
  rollHit(player, power) {
    const { S: stats } = player;
    const crit = chance(stats.crit);
    const isLucky = stats.luckyHit > 0 && chance(stats.luckyHit);
    const damage = rnd(stats.dmgMin, stats.dmgMax) * power * (crit ? stats.critMulti / 100 : 1);
    return { dmg: isLucky ? damage * LUCKY : damage, crit };
  }

  // Attacks a second. Deadly Momentum (passive tree): faster right after moving, slower standing still.
  apsNow(player) {
    const { aps, momentum } = player.S;
    if (!momentum) return aps;
    const hasMoved = this.time - (player.movedAt ?? -Infinity) <= MOMENTUM.window;
    return aps * (hasMoved ? MOMENTUM.moving : MOMENTUM.standing);
  }

  // Twin Shot and Piercing Shots (passive tree), on a basic attack or a skill's single arrow. `attack`:
  //   delay, source, power   when it lands, 'atk' or the skill, and its damage in times the player's own
  //   from                   where it comes from: the player, or a Ballista gem's turret
  attackExtras(player, target, hit, { delay, source, power = 1, from = player }) {
    const attack = { delay, source, power, from };
    if (extraChance(player.S.twinCh)) this.twinAttack(player, target, attack);
    if (extraChance(player.S.pierceCh)) this.pierceOn(player, target, hit, attack);
  }

  // A second arrow, at another enemy nearby if there is one, or a second blow.
  twinAttack(player, target, { delay, source, power, from }) {
    const { ranged, range, weapon } = player.S;
    if (!ranged) {
      const roll = this.rollHit(player, power);
      player.hitQ.push({ t: delay + TWIN.blowDelay, tid: target.id, ...roll, src: source });
      return;
    }
    const isInRange = creature => dist(from, creature) <= range;
    const { id: tid } = this.nearestAround(player, target, TWIN.reach, isInRange) || target;
    this.events.push({ e: 'shoot', id: player.id, tid, w: weapon, el: player.mastery?.[0], twin: 1 });
    player.hitQ.push({ t: delay + TWIN.arrowDelay, tid, ...this.rollHit(player, power), any: true, src: source });
  }

  // The arrow flies on to the next enemy behind the target; a blow reaches one beside it.
  pierceOn(player, target, hit, { delay, from }) {
    const extra = player.S.ranged
      ? this.nextBehind(player, target, from)
      : { creature: this.nearestAround(player, player, PIERCING_BLOW.reach, creature => creature !== target) };
    if (!extra.creature) return;
    const { share } = player.S.ranged ? PIERCING_ARROW : PIERCING_BLOW;
    player.hitQ.push({
      t: delay + (player.S.ranged ? extra.distance / ARROW_SPEED : PIERCING_BLOW.delay),
      tid: extra.creature.id,
      dmg: hit.dmg * share,
      crit: hit.crit,
      any: true,
      src: 'pierce',
    });
  }

  nextBehind(player, target, from) {
    const direction = directionOf(angleTo(from, target));
    const next = { creature: null, distance: PIERCING_ARROW.reach };
    for (const creature of this.ents.values()) {
      if (creature === target || !this.canHurt(player, creature)) continue;
      const { along, aside } = placeOnLine(target, direction, creature);
      if (along <= 0 || along >= next.distance || aside >= PIERCING_ARROW.width) continue;
      next.creature = creature;
      next.distance = along;
    }
    return next;
  }
}

function chance(percent) {
  return Math.random() * 100 < percent;
}

// Most players have none of these.
function extraChance(percent) {
  return percent > 0 && chance(percent);
}
