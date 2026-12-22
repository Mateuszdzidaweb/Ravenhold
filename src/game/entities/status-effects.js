// The fire, poison and other effects a body wears, the glow of its buffs, and the dust of running feet.
import { ACTIVE } from '../../../shared/skills.js';
import { bodyOf } from './bodies.js';

const DUST_SPEED = 3; // metres a second
const DUST_INTERVAL = 0.18; // seconds

let game; // src/main.js's shared state

export function initStatusEffects(sharedState) {
  game = sharedState;
}

export function updateStatusEffects(view, dt) {
  const { hp, fx: statuses, sk, bf: buffs } = view.d;
  if (hp <= 0 || view.zone !== game.myZone) return;
  const { position } = view.c.root;
  if (statuses) game.fx.statusTick(position, statuses, dt, bodyOf(view.d.k), sk);
  if (!buffs) return;
  for (const buff of buffs) {
    const element = ACTIVE[buff]?.el;
    if (element) game.fx.buffAura(position, element, dt);
  }
}

export function kickUpDust(view, dt, speed) {
  if (speed <= DUST_SPEED || !view.c.root.visible || game.myZone !== 'town') return;
  view.stepT -= dt;
  if (view.stepT > 0) return;
  view.stepT = DUST_INTERVAL;
  game.fx.dust(view.c.root.position);
}
