// Skills that shoot several arrows: Forked Volley and Hail Barrage. Which enemy each arrow flies at comes from the
// server (`event.to`), and a Pierce gem sends each on past its enemy.
import * as THREE from 'three';
import { game } from '../events/shared.js';
import { CHEST, PAST_TARGET } from './arrows.js';
import { directionTo, drawLater } from './shared.js';

const LOWER_HIT = 1; // metres up a body: a second arrow into the same enemy
const FIRST_HAIL = 140; // milliseconds
const HAIL_GAP = 90;
const HAIL_SPREAD = 0.12; // metres round his hand

// Forked Volley's arrows, as they leave: `end`, and whether it is one more into the target (`isSameEnemy`).
export function aimForkedVolley({ event, target }, from) {
  const arrows = [{ end: game.headPos(target, CHEST), isSameEnemy: false }];
  for (const id of event.to || []) {
    const other = id && id !== event.tid && game.ents.get(id);
    const end = other ? game.headPos(other, CHEST) : game.headPos(target, LOWER_HIT);
    arrows.push({ end, isSameEnemy: !other });
  }
  for (const { end } of arrows) flyPastEnemy(event, from, end);
  return arrows;
}

// Hail Barrage's arrows stream off the bow one after another: `shoot` draws each as it leaves. A Multiply gem's extra
// one is in `event.to`.
export function streamBarrage({ event, caster, skill, target }, shoot) {
  const count = Math.max(skill.arrows, event.to?.length || 0);
  for (let index = 0; index < count; index++) {
    drawLater(caster, FIRST_HAIL + index * HAIL_GAP, () => {
      const enemy = (event.to?.[index] && game.ents.get(event.to[index])) || target;
      const from = game.handPos(caster).add(randomOffset());
      const end = game.headPos(enemy, CHEST);
      flyPastEnemy(event, from, end);
      shoot({ from, end, enemy, index, isLast: index === count - 1 });
    });
  }
}

function flyPastEnemy(event, from, end) {
  if (event.shape === 'pierce') end.addScaledVector(directionTo(from, end), event.len || PAST_TARGET);
}

function randomOffset() {
  const offset = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  return offset.multiplyScalar(HAIL_SPREAD);
}
