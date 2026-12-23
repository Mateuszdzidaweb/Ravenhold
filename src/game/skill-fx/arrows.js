// The archer's arrows: drawing the bow, an arrow's flight, and what the arrow gems (shared/gems.js) add to it.
import * as THREE from 'three';
import { elementColor, game } from '../events/shared.js';
import { directionTo, drawLater, sideOf } from './shared.js';

export const RELEASE = 220; // milliseconds from the start of the draw until the arrow leaves
export const ARROW_SPEED = 32; // metres a second
export const SHORTEST_FLIGHT = 0.08; // seconds
export const CHEST = 1.2; // metres up a body, where arrows strike
export const PAST_TARGET = 6; // metres a Pierce gem's arrow flies on, when the server doesn't say
const SKY_RELEASE = 150; // milliseconds: a quicker draw
const SKYWARD = new THREE.Vector3(0.5, 9, 0.3); // metres from his hand
const RETURN_SPEED = 24; // metres a second
const RETURN_PAUSE = 60; // milliseconds between the hit and the arrow's way back
const PHANTOM_DELAY = 70; // milliseconds after the first arrow
const PHANTOM_LANE = 0.32; // metres beside the first arrow

// the figure's own move, else a plain shot
export function drawBow(caster, move) {
  if (!caster.c.skill?.(move)) playShot(caster);
}

export function playShot(caster) {
  caster.c.play(caster.c.weapon === 'crossbow' ? 'xbow' : 'bow', 0.45);
}

export const flightTime = (from, to, speed = ARROW_SPEED) => (from.distanceTo(to) / speed) * 1000; // milliseconds

// In Dark fantasy a dark shaft is lost against the ground: lightning's arrows trail light.
export const hasLitTail = ({ skill }) => game.DARK && skill.el === 'lightning';

// One arrow, as the bow is let go.
//   getLook(from, to)            what fx.arrow is to draw besides the arrow
//   onLeave(from, to, seconds)   as it leaves; `seconds` is how long it flies
//   onHit                        as it lands
export function shootArrow({ caster, skill }, to, { getLook, onLeave, onHit } = {}) {
  drawLater(caster, RELEASE, () => {
    const from = game.handPos(caster);
    const seconds = Math.max(SHORTEST_FLIGHT, from.distanceTo(to) / ARROW_SPEED);
    const look = getLook ? getLook(from, to) : null;
    game.fx.arrow(from, to, true, elementColor(skill.el), skill.el, look);
    onLeave?.(from, to, seconds);
    if (onHit) drawLater(caster, seconds * 1000, onHit);
  });
}

// a single arrow at an enemy, with what the gems add; `parts`: see shootArrow
export function shootAtTarget(cast, parts) {
  const { caster, target } = cast;
  drawBow(caster, 'power');
  if (!target) return;
  const end = game.headPos(target, CHEST);
  shootArrow(cast, end, parts);
  shootPhantom(cast, () => game.headPos(target, CHEST));
  bringArrowBack(cast, end);
}

// an arrow at the sky, up out of the picture
export function shootAtSky({ caster, skill }) {
  const from = game.handPos(caster);
  const end = from.clone().add(SKYWARD);
  drawLater(caster, SKY_RELEASE, () => game.fx.arrow(from, end, true, elementColor(skill.el), skill.el));
}

// A Multiply gem: the second arrow is a phantom of the first, all glow, loosed a hair after it and flying beside it.
// `getEnd`: where to, read as it leaves.
export function shootPhantom(cast, getEnd) {
  const { event, caster, skill } = cast;
  if (!event.twin) return;
  drawLater(caster, RELEASE + PHANTOM_DELAY, () => {
    const from = game.handPos(caster);
    const to = getEnd().clone();
    const lane = sideOf(directionTo(from, to)).multiplyScalar(PHANTOM_LANE);
    game.fx.castFlash(from, skill.el);
    const look = { ghost: true, tail: hasLitTail(cast) };
    game.fx.arrow(from.add(lane), to.addScaledVector(lane, 0.5), false, elementColor(skill.el), skill.el, look);
  });
}

// A Return gem: the arrow comes back the way a thrown blade does, swinging out wide and turning end over end, with a
// ring where it turned and a flare in his hand as he catches it. `delay`: milliseconds from now until it turns.
export function bringArrowBack(cast, end, delay = arrivalOf(cast, end) + RETURN_PAUSE) {
  const { event, caster, skill } = cast;
  if (!event.ret) return;
  const start = end.clone();
  drawLater(caster, delay, () => {
    const hand = game.handPos(caster);
    const color = elementColor(skill.el);
    const way = hand.clone().sub(start);
    const swing = (Math.random() < 0.5 ? -1 : 1) * (0.9 + (way.length() || 1) * 0.12);
    const via = start.clone().lerp(hand, 0.5).addScaledVector(sideOf(way).normalize(), swing);
    via.y = Math.max(start.y, hand.y) + 0.8;
    game.fx.pierceRing(start, way.normalize(), color, 0.7);
    const look = { via, spin: 1, speed: RETURN_SPEED, wake: true, tail: hasLitTail(cast), catchFx: true };
    game.fx.arrow(start, hand, false, color, skill.el, look);
    game.snd.play('arrow', start, { gain: 0.5, rate: 0.85 });
  });
}

// milliseconds from now until an arrow drawn now gets there
const arrivalOf = ({ caster }, end) => RELEASE + flightTime(game.handPos(caster), end);
