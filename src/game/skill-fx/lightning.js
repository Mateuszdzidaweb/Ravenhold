// The archer's Lightning path in Dark fantasy (src/render/lightning.js, src/render/lightning-path.js). Forked Volley is
// in forked-volley.js.
import * as THREE from 'three';
import { boltWake, lightningStyle, stormForks, volleyWake } from '../../render/lightning-path.js';
import { game, isHere } from '../events/shared.js';
import { CHEST, drawBow, RELEASE, shootAtTarget } from './arrows.js';
import { alongBowstring } from './bowstring.js';
import { shootForkedVolley } from './forked-volley.js';
import { directionTo, drawLater, kickOwn, particleKit, shakeOwn, shakeOwnAtLeast, sideOf } from './shared.js';

const TWIN_BOLT_DELAY = 90; // milliseconds after the first bolt
const RETURN_BOLT_DELAY = 160;
const ROD_LEAVES = 320;
const ROD_FLIGHT = 0.42; // seconds
const ORB_LEAVES = 450; // milliseconds
const STORM_GATHERS = 180;
const STORM_STRIKES = 500;
const LOWEST_HAND = 0.3; // metres; lower, and the figure isn't in place yet
const LOWEST_RAISED_HAND = 1.7;

export const lightningSkills = {
  larrow: lightningArrow,
  mark: conductiveMark,
  multi: shootForkedVolley,
  rod: stormRod,
  orb: ballLightning,
  storm: stormcaller,
};

// No arrow but a bolt: the string turns to lightning as he draws, and the ground under the enemy is scorched. Its leaps
// to other enemies are 'arc' events.
function lightningArrow(cast) {
  const { caster, target } = cast;
  const { light } = game.fx;
  drawBow(caster, 'power');
  light.charge(game.handPos(caster), RELEASE / 1000);
  if (!target) return;
  const step = alongBowstring(caster, ({ top, pull, bottom }, progress) => {
    light.charString(top, pull, bottom, progress);
  });
  light._run(RELEASE / 1000, step);
  drawLater(caster, RELEASE, () => looseBolt(cast));
}

function looseBolt(cast) {
  const { event, caster, target } = cast;
  const { light, fire } = game.fx;
  const from = game.handPos(caster);
  const end = game.headPos(target, CHEST);
  const direction = directionTo(from, end);
  light.muzzle(from, direction, true);
  light.beam(from, end, true);
  boltWake(game.fx, from, end, lightningStyle(event.rank, event.mt));
  fire.scorch({ x: target.x, z: target.z }, 0.55, 4, 0.22);
  if (event.twin) drawLater(caster, TWIN_BOLT_DELAY, () => shootTwinBolt(cast, direction));
  if (event.ret) {
    drawLater(caster, RETURN_BOLT_DELAY, () => {
      light.beam(game.headPos(target, CHEST), game.handPos(caster), false);
    });
  }
  game.snd.play('thunder', target, { gain: 0.35, rate: 1.6 });
  shakeOwn(cast, 0.18);
}

// a Multiply gem: a second bolt in a lane beside the first
function shootTwinBolt({ caster, target }, direction) {
  const lane = sideOf(direction).multiplyScalar(0.3);
  const from = game.handPos(caster).add(lane);
  const end = game.headPos(target, CHEST).addScaledVector(lane, 0.6);
  game.fx.light.beam(from, end, false);
}

function conductiveMark(cast) {
  const { event, caster } = cast;
  const style = lightningStyle(event.rank, event.mt);
  game.fx.light.charge(game.handPos(caster), RELEASE / 1000);
  shootAtTarget(cast, {
    getLook: (from, to) => ({ tail: true, current: volleyWake(game.fx, from, to, style, 1) }),
  });
}

// He hurls a crackling iron rod like a javelin, and the sky finds it where it lands.
function stormRod(cast) {
  const { event, caster, spot } = cast;
  const { light } = game.fx;
  drawBow(caster, 'rod');
  light.charge(rightHand(caster), 0.3, 0.8);
  drawLater(caster, ROD_LEAVES, () => {
    light.throwRod(rightHand(caster), spot.clone().setY(0.8), ROD_FLIGHT, () => {
      if (!isHere(caster)) return;
      game.snd.play('thunder', spot, { gain: 0.65, rate: 1.3, far: 45 });
      game.snd.play('zap', spot, { gain: 0.6 });
      stormForks(game.fx, spot, lightningStyle(event.rank, event.mt), 1.25);
      particleKit().blast(spot, 2.4, 'rod', 0.5);
      shakeOwnAtLeast(cast, 0.3);
      kickOwn(cast, 0.3);
    });
  });
}

// It gathers between his hands and he pushes it off; the ball is a zone.
function ballLightning({ caster }) {
  if (!caster.c.skill?.('orb')) drawBow(caster, 'power');
  drawLater(caster, ORB_LEAVES, () => {
    game.snd.play('zap', caster, { gain: 0.7, rate: 0.75 });
    game.snd.play('magic', caster, { rate: 1.4, gain: 0.35 });
  });
}

// Power gathers in his raised hand, then a bolt from the sky goes into it and down through him into the ground.
function stormcaller(cast) {
  const { event, caster } = cast;
  if (!caster.c.skill?.('storm')) drawBow(caster, 'focus');
  drawLater(caster, STORM_GATHERS, () => game.fx.light.charge(rightHand(caster), 0.28, 1.3));
  drawLater(caster, STORM_STRIKES, () => {
    const feet = game.headPos(caster, 0);
    game.fx.light.called(raisedHand(caster), feet);
    stormForks(game.fx, feet, lightningStyle(event.rank, event.mt), 1.45);
    particleKit().rally(feet, 'storm');
    game.snd.play('thunder', caster, { gain: 0.9, far: 50 });
    game.snd.play('zap', caster, { gain: 0.6, rate: 0.9 });
    shakeOwnAtLeast(cast, 0.35);
    kickOwn(cast, 0.4);
  });
}

function rightHand(caster) {
  const hand = new THREE.Vector3();
  const isInPlace = caster.c.handR?.(hand) && hand.y > LOWEST_HAND;
  return isInPlace ? hand : game.handPos(caster);
}

function raisedHand(caster) {
  const hand = rightHand(caster);
  return hand.y < LOWEST_RAISED_HAND ? game.headPos(caster, 2.2) : hand;
}
