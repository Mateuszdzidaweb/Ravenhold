// How an arrow flies: through everyone on a line, back to where it came from, and as the Shape and Multiply gems have
// it. `use`: see skill-use.js. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { PIERCE_W, RAIN, SALVO } from '../../gems.js';
import { dist } from '../common.js';
import { angleTo, directionOf, directionTo, placeOnLine, spotAlong } from './lines.js';
import { flightTime, queueBlast, queueHit } from './skill-use.js';

export const LINE_SPEED = 36; // metres a second
export const LINE_START = 0.15; // seconds before it leaves
const RETURN = { pause: 0.05, behind: 0.6, shortest: 0.5 }; // seconds; metres past its turning point; metres
const SECOND_ARROW_DELAY = 0.12; // seconds

export class ArrowFlightPart {
  // Hits everyone on a line, each as it gets there, and returns the target's hit.
  //   target                 where the line leads, from where the skill is loosed
  //   length, width, delay   metres, and seconds until it is loosed
  //   power, othersShare     its damage, and how much of that everyone but the target takes
  pierceLine(use, { target, length, width, power, delay = 0, othersShare = 1 }) {
    const { player, from } = use;
    const direction = directionOf(angleTo(from, target));
    let targetHit = null;
    for (const creature of this.ents.values()) {
      if (!this.canHurt(player, creature)) continue;
      const { along, aside } = placeOnLine(from, direction, creature);
      if (along <= 0 || along >= length || aside >= width) continue;
      const roll = this.rollHit(player, creature === target ? power : power * othersShare);
      queueHit(use, creature, delay + LINE_START + along / LINE_SPEED, roll);
      if (creature === target) targetHit = roll;
    }
    return targetHit;
  }

  // A Pierce gem: through the target and some way on.
  piercePast(use, target, power, delay = 0) {
    const { gems, from } = use;
    const length = dist(from, target) + gems.len;
    const othersShare = gems.pierceRest || 1;
    return this.pierceLine(use, { target, length, width: PIERCE_W, power, delay, othersShare });
  }

  // A Return gem: back from where the arrow ended to where it was loosed, through everyone on the way. `delay`: when it
  // gets to the end.
  returnFlight(use, end, delay) {
    const { player, from, power, gems } = use;
    const length = dist(from, end);
    if (length < RETURN.shortest) return;
    const direction = directionTo(end, from);
    for (const creature of this.ents.values()) {
      if (!this.canHurt(player, creature)) continue;
      const { along, aside } = placeOnLine(end, direction, creature);
      if (along < -RETURN.behind || along >= length || aside >= PIERCE_W) continue;
      const flight = RETURN.pause + Math.max(0, along) / LINE_SPEED;
      queueHit(use, creature, delay + flight, this.rollHit(player, power * gems.ret), { ret: 1 });
    }
  }

  // A Shape gem changes the skill's arrow. What else the skill does stays as it is.
  fireShaped(use) {
    if (use.arrowShape === 'pierce') this.firePierceShape(use);
    else if (use.arrowShape === 'rain') rainArrows(use);
    else this.fireSalvo(use);
  }

  firePierceShape(use) {
    const { player, id, gems, target, power, from } = use;
    const hit = this.piercePast(use, target, power);
    if (hit) this.attackExtras(player, target, hit, { delay: flightTime(use, target), source: id, power, from });
    if (!use.isReturning) return;
    const length = dist(from, target) + gems.len;
    const end = spotAlong(from, directionOf(angleTo(from, target)), length);
    this.returnFlight(use, end, LINE_START + length / LINE_SPEED);
  }

  // Quick arrows, one after the other.
  fireSalvo(use) {
    const { player, id, gems, target, from } = use;
    const power = use.power * gems.share;
    const flight = flightTime(use, target);
    for (let arrow = 0; arrow < gems.salvo; arrow++) {
      const hit = this.rollHit(player, power);
      queueHit(use, target, flight + arrow * SALVO.gap, hit, { mult: power });
      if (arrow === 0) this.attackExtras(player, target, hit, { delay: flight, source: id, power, from });
    }
  }

  // A Multiply gem's extra arrow, right behind the first. (A volley and a barrage have it among their own.)
  fireSecondArrow(use) {
    const { player, skill, gems, target } = use;
    const power = use.power * gems.twin;
    const delay = SECOND_ARROW_DELAY;
    if (use.arrowShape === 'pierce') {
      this.piercePast(use, target, power, delay);
    } else if (skill.kind === 'pierce') {
      this.pierceLine(use, { target, length: skill.len * gems.area, width: skill.width, power, delay });
    } else {
      queueHit(use, target, flightTime(use, target) + delay, this.rollHit(player, power));
    }
  }
}

// Waves of arrows on the target's spot.
function rainArrows(use) {
  const { gems, target, power } = use;
  const flight = flightTime(use, target);
  for (let wave = 0; wave < gems.waves; wave++) {
    queueBlast(use, {
      t: flight + RAIN.delay + wave * RAIN.gap,
      x: target.x,
      z: target.z,
      r: RAIN.r,
      mult: power * gems.share,
      prime: true,
    });
  }
}
