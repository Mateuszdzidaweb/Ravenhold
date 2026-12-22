// The skills aimed at an enemy: one arrow or blow, Ice Shot's shards, Phoenix Arrow, Forked Volley and Hail Barrage.
// arrow-flight.js has how gems make arrows fly. `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { DUNGEONS } from '../../dungeon.js';
import { CONCUSSION } from '../../gems.js';
import { ACTIVE } from '../../skills.js';
import { dist } from '../common.js';
import { LINE_START, LINE_SPEED } from './arrow-flight.js';
import { angleTo, directionOf, placeOnLine, spotAlong } from './lines.js';
import { ARROW_SPEED, flightTime, queueHit } from './skill-use.js';

const SHARD_SPEED = 40; // metres a second
const SHARD_NEAREST = 0.01; // metres; nearer, there is no telling which way someone stands from the target
const BARRAGE_GAP = 0.09; // seconds between two arrows
const BARRAGE_OTHERS = 3; // enemies beside the target it spreads over
const BRAZIER_WIDTH = 0.6; // metres; how much easier a brazier is to hit

export class ArrowsPart {
  fireAtOne(use) {
    const { player, id, skill, gems, target, from } = use;
    if (use.arrowShape) {
      this.fireShaped(use);
      return;
    }
    if (skill.execute && isExecutable(use)) use.power *= 1 + skill.execute.bonus;
    this.huntMark(player, id, target);
    const delay = flightTime(use, target);
    const hit = this.rollHit(player, use.power);
    queueHit(use, target, delay, hit, {
      ...(skill.stun && { stun: skill.stun * (1 + gems.concussion), conc: gems.concussion ? CONCUSSION.r : 0 }),
      ...(gems.sunder && { sunder: gems.sunder }),
    });
    this.attackExtras(player, target, hit, { delay, source: id, power: use.power, from });
    if (use.isReturning) this.returnFlight(use, target, delay);
  }

  // Ice Shot: the arrow breaks on its target, and shards fly on into those behind and close by.
  fireCone(use) {
    const { player, skill, gems, target, power, from, event } = use;
    const delay = flightTime(use, target);
    const aim = angleTo(from, target);
    event.aim = aim;
    if (gems.area !== 1) event.area = gems.area;
    if (use.arrowShape) {
      this.fireShaped(use);
    } else {
      queueHit(use, target, delay, this.rollHit(player, power));
      if (use.isReturning) this.returnFlight(use, target, delay);
    }
    const shardPower = power * skill.share;
    for (const creature of this.ents.values()) {
      if (creature === target || !this.canHurt(player, creature)) continue;
      const distance = dist(creature, target);
      if (!isInShards(use, creature, distance, aim)) continue;
      const roll = this.rollHit(player, shardPower);
      queueHit(use, creature, delay + distance / SHARD_SPEED, roll, { mult: shardPower });
    }
  }

  // Phoenix Arrow: through everyone in its way.
  firePiercing(use) {
    const { skill, gems, target, power, from, event } = use;
    const length = skill.len * gems.area;
    event.len = length;
    this.pierceLine(use, { target, length, width: skill.width, power });
    if (use.isReturning) {
      const end = spotAlong(from, directionOf(angleTo(from, target)), length);
      this.returnFlight(use, end, LINE_START + length / LINE_SPEED);
    }
    if (skill.el === 'fire') this.lightBraziers(use);
  }

  // A dungeon's braziers that a burning arrow passes.
  lightBraziers({ player, skill, target, from }) {
    const dungeon = player.dg && this.dungeons.get(player.dg);
    if (!dungeon?.ob) return;
    const direction = directionOf(angleTo(from, target));
    for (const brazier of DUNGEONS[dungeon.key].braziers) {
      const { along, aside } = placeOnLine(from, direction, brazier);
      const isHit = along > 0 && along < skill.len && aside < skill.width + BRAZIER_WIDTH;
      if (isHit) this.fireAt(player, brazier.x, brazier.z, 0);
    }
  }

  // Forked Volley: an arrow at the target, and one at each of the nearest enemies in front that has none yet. Those
  // left over go for the target too.
  fireVolley(use) {
    const { player, skill, gems, target, power, event } = use;
    const ownArrows = skill.arrows + (player.S.extraArrows || 0);
    const aimedAt = [target];
    while (aimedAt.length < ownArrows + gems.proj) {
      aimedAt.push(this.nextForVolley(use, aimedAt) || target);
    }
    event.to = aimedAt.slice(1).map(creature => creature.id);
    aimedAt.forEach((creature, index) => {
      this.fireOneOfMany(use, creature, 0, index < ownArrows ? power : power * gems.twin);
    });
  }

  nextForVolley({ player, skill, target, from }, aimedAt) {
    const aim = angleTo(from, target);
    const isFree = creature =>
      !aimedAt.includes(creature) &&
      dist(from, creature) < player.S.range &&
      Math.cos(angleTo(from, creature) - aim) > Math.cos(skill.cone);
    return this.nearestAround(player, target, skill.reach, isFree);
  }

  // Hail Barrage: the arrows go round the target and the enemies nearest it, the target first.
  fireBarrage(use) {
    const { player, skill, gems, target, power, event } = use;
    const others = this.othersAround(player, target, skill.spread);
    others.sort((a, b) => dist(a, target) - dist(b, target));
    const aimedAt = [target, ...others.slice(0, BARRAGE_OTHERS)];
    event.to = [];
    for (let arrow = 0; arrow < skill.arrows + gems.proj; arrow++) {
      const creature = aimedAt[arrow % aimedAt.length];
      event.to.push(creature.id);
      const arrowPower = arrow < skill.arrows ? power : power * gems.twin;
      this.fireOneOfMany(use, creature, arrow * BARRAGE_GAP, arrowPower, { splash: skill.splash });
    }
  }

  // One arrow of a volley or barrage. A Pierce gem sends it on through its enemy, without what it does where it lands.
  fireOneOfMany(use, creature, delay, power, landing) {
    const { player, from } = use;
    if (use.arrowShape === 'pierce') {
      this.piercePast(use, creature, power, delay);
      return;
    }
    const flight = dist(from, creature) / ARROW_SPEED;
    queueHit(use, creature, flight + delay, this.rollHit(player, power), landing);
  }

  // Contagion's snare lands: harder for each poison on the target, and it holds them if it hurt them.
  snareHit(player, target, hit) {
    const { cap, perStack, duration } = ACTIVE[hit.src].snare;
    const stacks = Math.min(cap, target.fx?.psn?.length || 0);
    const lifeBefore = target.hp;
    this.damage(target, hit.dmg * (1 + stacks * perStack), player, hit.crit, hit.src);
    if (target.hp >= lifeBefore || target.hp <= 0) return;
    const held = this.stun(target, duration, player, true);
    if (held) this.events.push({ e: 'snare', id: target.id, t: held, rank: player.skills[hit.src] });
  }
}

// Execute hits much harder below a share of life, which a Headsman gem raises.
function isExecutable({ skill, gems, target }) {
  return target.hp < target.maxHp * (skill.execute.below + gems.headsman);
}

function isInShards({ skill, gems, target }, creature, distance, aim) {
  if (distance < SHARD_NEAREST) return false;
  if (distance <= skill.burst * gems.area) return true;
  const turn = Math.abs(((angleTo(target, creature) - aim + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return distance <= skill.reach * gems.area && turn < skill.cone;
}
