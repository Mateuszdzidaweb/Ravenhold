// The archer's Fire path in Dark fantasy (src/render/fire.js, src/render/flame-path.js).
import * as THREE from 'three';
import { CLUSTER, SHOWER } from '../../../shared/gems.js';
import { fireArrow, fireBloom, flameStyle, ignite, vaultWake } from '../../render/flame-path.js';
import { elementColor, game, isHere } from '../events/shared.js';
import { bringArrowBack, CHEST, drawBow, flightTime, RELEASE, SHORTEST_FLIGHT, shootAtTarget } from './arrows.js';
import { directionTo, drawLater, kickOwn, particleKit, shakeOwn, shakeOwnAtLeast } from './shared.js';

const LOB_SPEED = 30; // metres a second
const LOB_DELAY = 0.2; // seconds
const SKY_SHOT_DELAY = 0.15; // seconds
const SKY_SHOT_SPEED = 32; // metres a second
const SKYWARD = new THREE.Vector3(0.6, 9, 0.4); // metres from his hand
const PHOENIX_SPEED = 30;
const PHOENIX_TURN = 280; // milliseconds
const PHOENIX_TWIN = 290;
const COMET_TIME = 0.55; // seconds in the air
const KINDLE_RALLY = 120; // milliseconds

export const fireSkills = {
  incend: incendiaryShot,
  explode: explosiveArrow,
  meteor: meteorArrow,
  phoenix: phoenixArrow,
  vault,
  kindle,
};

function incendiaryShot(cast) {
  const { fire } = game.fx;
  const { event, caster, target } = cast;
  const style = flameStyle(event);
  if (target) fire.charge(game.handPos(caster), RELEASE / 1000, 20);
  shootAtTarget(cast, {
    onLeave: (from, to, seconds) => fireArrow(fire, style, from, to, seconds),
    onHit() {
      ignite(fire, style, game.headPos(target, 0.35));
      game.snd.play('fire', target, { gain: 0.45, rate: 1.3 });
    },
  });
}

// ---- Explosive Arrow and Meteor Arrow: several blasts with a Cluster or a Shower gem

function explosiveArrow(cast) {
  const { event, caster, spot } = cast;
  const { fire } = game.fx;
  const style = flameStyle(event);
  const { points, radius, flight } = planBlasts(cast, CLUSTER);
  const landing = flight + LOB_DELAY;
  drawBow(caster, 'power');
  fire.charge(game.handPos(caster), LOB_DELAY);
  drawLater(caster, LOB_DELAY * 1000, () => {
    shootBurningArrow(cast, style, spot.clone().setY(0.3), Math.max(SHORTEST_FLIGHT, flight));
  });
  points.forEach((point, index) => {
    const fuse = index * CLUSTER.gap;
    if (index > 0) drawLater(caster, landing * 1000, () => throwBomblet(cast, point, fuse));
    drawLater(caster, (landing + fuse) * 1000, () => {
      fire.burst(point, radius, false, false);
      fireBloom(fire, style, point, radius, false);
      shakeOwnAtLeast(cast, 0.25);
    });
  });
}

function throwBomblet({ skill, spot }, point, seconds) {
  game.fx.lob(spot.clone().setY(0.6), point.clone().setY(0.15), elementColor(skill.el), seconds, 1);
}

function meteorArrow(cast) {
  const { event, caster, skill } = cast;
  const style = flameStyle(event);
  const { points, radius, flight } = planBlasts(cast, SHOWER);
  drawBow(caster, 'rain');
  drawLater(caster, SKY_SHOT_DELAY * 1000, () => {
    const from = game.handPos(caster);
    const end = from.clone().add(SKYWARD);
    shootBurningArrow(cast, style, end, from.distanceTo(end) / SKY_SHOT_SPEED);
  });
  points.forEach((point, index) => {
    const wait = index * SHOWER.gap;
    drawLater(caster, (flight + wait) * 1000, () => game.fx.fire.meteor(point, skill.delay, radius, style));
    drawLater(caster, (flight + skill.delay + wait) * 1000, () => {
      crashMeteor(cast, style, point, { radius, isFirst: index === 0 });
    });
  });
}

function crashMeteor(cast, style, point, { radius, isFirst }) {
  const { fire } = game.fx;
  fire.burst(point, radius, isFirst, false);
  fireBloom(fire, style, point, radius, true);
  if (isFirst) fire.debris(point);
  particleKit().blast(point, radius, 'meteor');
  kickOwn(cast, isFirst ? 0.7 : 0.35);
  shakeOwnAtLeast(cast, isFirst ? 0.5 : 0.3);
}

// Where it blasts, how wide each blast is, and the seconds the arrow flies. `gem`: the one that makes more of them.
function planBlasts({ event, caster, skill, spot }, gem) {
  const hasGem = event.pts?.length > 0;
  const radius = event.r ?? skill.radius;
  return {
    points: hasGem ? event.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)) : [spot],
    radius: hasGem ? radius * gem.r : radius,
    flight: event.flight ?? Math.hypot(spot.x - caster.x, spot.z - caster.z) / LOB_SPEED,
  };
}

function shootBurningArrow({ caster, skill }, style, end, seconds) {
  const from = game.handPos(caster);
  const speed = from.distanceTo(end) / seconds;
  game.fx.arrow(from, end, true, elementColor(skill.el), 'fire', { speed });
  fireArrow(game.fx.fire, style, from, end, seconds);
}

// ---- the rest

// a bird of fire down the whole line; with a Multiply gem, a phantom arrow after it
function phoenixArrow(cast) {
  const { event, caster, skill, target } = cast;
  drawBow(caster, 'power');
  if (!target) return;
  const { fire } = game.fx;
  const from = game.handPos(caster);
  const end = from.clone().addScaledVector(directionTo(from, target), event.len ?? skill.len);
  fire.charge(from, RELEASE / 1000, 34);
  drawLater(caster, RELEASE, () => {
    fire.phoenix(from, end, flameStyle(event), skill.width);
    kickOwn(cast, 0.45);
  });
  if (event.twin) {
    drawLater(caster, PHOENIX_TWIN, () => {
      game.fx.castFlash(from, skill.el);
      game.fx.arrow(from, end, false, elementColor(skill.el), skill.el, { ghost: true });
    });
  }
  bringArrowBack(cast, end, PHOENIX_TURN + flightTime(from, end, PHOENIX_SPEED));
  shakeOwn(cast, 0.35);
}

// The fire he leaves behind is a zone.
function vault(cast) {
  const { event, caster, feet } = cast;
  const { fire } = game.fx;
  caster.c.skill?.('leap');
  fire.launch(feet);
  particleKit().blast(feet, 1.8, 'vault', 0.3);
  vaultWake(fire, flameStyle(event), () => caster.c.root.position, () => isHere(caster));
  if (event.comet) burnThroughAir(caster, feet);
  kickOwn(cast, 0.25);
}

// a Comet gem
function burnThroughAir(caster, feet) {
  const { fire } = game.fx;
  fire._run(null, COMET_TIME, () => {
    if (isHere(caster)) fire.trail(game.headPos(caster, 0.9));
  });
  fire.embers({ x: feet.x, y: 0.5, z: feet.z }, 20, 3, 4);
}

function kindle(cast) {
  const { event, caster, feet } = cast;
  const { fire } = game.fx;
  drawBow(caster, 'focus');
  fire.pillar(feet);
  ignite(fire, flameStyle(event), caster.c.root.position, 0.85, 2.45);
  drawLater(caster, KINDLE_RALLY, () => particleKit().rally(feet, 'kindle'));
  kickOwn(cast, 0.25);
}
