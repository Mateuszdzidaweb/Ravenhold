// The archer's skills in Classic and High fantasy, where the paths have no look of their own. A skill that isn't here
// is a single arrow at its target.
import * as THREE from 'three';
import { elementColor, game } from '../events/shared.js';
import { bringArrowBack, CHEST, drawBow, flightTime, playShot, RELEASE, shootArrow, shootPhantom } from './arrows.js';
import { shatterIceShot } from './frost.js';
import { toxicRain, venomCollapse } from './poison.js';
import { directionTo, drawLater, shakeOwn, sideOf } from './shared.js';
import { aimForkedVolley, streamBarrage } from './volleys.js';

const ICE = 0xc8dce6;
const PHANTOM_DELAY = 290; // milliseconds

export const plainSkills = {
  iceshot: iceShot,
  phoenix: phoenixArrow,
  multi: forkedVolley,
  barrage: hailBarrage,
  rain: toxicRain,
  swarm: venomCollapse,
  meteor: meteorArrow,
  explode: explosiveArrow,
  trap: frostTrap,
  gas: callDown,
  rod: callDown,
  blizzard: callDown,
  kindle: glow,
  leech: glow,
  ward: glow,
  storm: glow,
  vault,
  orb: ({ caster }) => drawBow(caster, 'power'), // the ball is a zone
  nova: frostNova,
};

function iceShot(cast) {
  const { caster, target } = cast;
  drawBow(caster, 'power');
  if (!target) return;
  const end = game.headPos(target, CHEST);
  shootArrow(cast, end, { onHit: shatterIceShot(cast) });
  shootPhantom(cast, () => end);
  bringArrowBack(cast, end);
}

function phoenixArrow(cast) {
  const { event, caster, skill, target } = cast;
  drawBow(caster, 'power');
  if (!target) return;
  const color = elementColor(skill.el);
  const from = game.handPos(caster);
  const direction = directionTo(from, target);
  const end = from.clone().addScaledVector(direction, event.len ?? skill.len);
  drawLater(caster, RELEASE, () => {
    game.fx.arrow(from, end, true, color, skill.el);
    game.fx.streak(from, end, color, true);
    spreadWings(from, end, sideOf(direction), color);
  });
  if (event.twin) {
    drawLater(caster, PHANTOM_DELAY, () => {
      game.fx.castFlash(from, skill.el);
      game.fx.arrow(from, end, false, color, skill.el, { ghost: true });
    });
  }
  bringArrowBack(cast, end);
  shakeOwn(cast, 0.3);
}

function spreadWings(from, end, side, color) {
  for (const wing of [-1, 1]) {
    const tip = side.clone().multiplyScalar(wing * 0.7).setY(0.25);
    game.fx.streak(from.clone().addScaledVector(tip, 0.3), end.clone().add(tip), color, false);
  }
}

function forkedVolley(cast) {
  const { caster, skill, target } = cast;
  playShot(caster);
  if (!target) return;
  drawLater(caster, RELEASE, () => {
    const from = game.handPos(caster);
    for (const { end } of aimForkedVolley(cast, from)) {
      game.fx.arrow(from, end, false, elementColor(skill.el), skill.el);
    }
  });
}

function hailBarrage(cast) {
  const { caster, skill, target } = cast;
  if (!target) return;
  drawBow(caster, 'barrage');
  streamBarrage(cast, ({ from, end }) => game.fx.arrow(from, end, false, elementColor(skill.el), skill.el));
}

function meteorArrow(cast) {
  const { caster, skill, spot } = cast;
  const color = elementColor(skill.el);
  drawBow(caster, 'rain');
  game.fx.meteor(spot.clone().setY(0.4), skill.delay);
  drawLater(caster, skill.delay * 1000, () => {
    game.fx.boom(spot, color);
    game.fx.shock(spot, skill.radius, color);
    game.fx.impact(spot.clone().setY(0.5), skill.el, true);
    shakeOwn(cast, 0.45);
  });
}

function explosiveArrow({ caster, skill, spot, feet }) {
  const color = elementColor(skill.el);
  playShot(caster);
  drawLater(caster, RELEASE, () => {
    game.fx.arrow(game.handPos(caster), spot.clone().setY(0.3), true, color, skill.el);
    drawLater(caster, flightTime(feet, spot), () => game.fx.boom(spot, color));
  });
}

function frostTrap(cast) {
  playShot(cast.caster);
  shootArrow(cast, cast.spot.clone().setY(0.2));
}

// an arrow at the spot; what it calls down there is a zone
function callDown(cast) {
  drawBow(cast.caster, 'rain');
  shootArrow(cast, cast.spot.clone().setY(0.2));
}

function glow({ caster, skill, feet }) {
  drawBow(caster, 'focus');
  game.fx.aura(feet, elementColor(skill.el));
}

function vault({ caster, skill, feet }) {
  caster.c.skill?.('leap');
  game.fx.boom(feet, elementColor(skill.el));
}

function frostNova(cast) {
  const { caster, skill, feet } = cast;
  const middle = feet.clone().setY(0.6);
  const justBeside = middle.clone().add(new THREE.Vector3(0.01, 0, 0)); // the shards need a direction
  drawBow(caster, 'focus');
  game.fx.iceSpikes(feet, skill.radius * 0.8, 16);
  game.fx.shock(feet, skill.radius, ICE);
  game.fx.statusBurst(game.headPos(caster, 0.8), 'frz');
  game.fx.shards(middle, justBeside, skill.radius, Math.PI);
  shakeOwn(cast, 0.3);
}
