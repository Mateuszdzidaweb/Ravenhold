// The warrior's Earthbreaker way (docs/warrior-paths.md): the slams, as they land. The eruptions, the aftershocks,
// Molten Rift's blast and the maul's crash come with the server's 'quake' events (events/quakes.js), where and when
// they hit. Dark fantasy breaks the ground open (src/render/earth.js, src/render/earthbreaker.js); the other themes get
// plain cracks and rings.
import * as THREE from 'three';
import {
  earthStyle,
  gatherTremor,
  heraldTitan,
  kindleRift,
  leadSpires,
  liftRoar,
  splitFault,
} from '../../render/earthbreaker.js';
import { game } from '../events/shared.js';
import { drawLater, kickOwn, particleKit, shakeOwn, shakeOwnAtLeast } from './shared.js';

const GOLD = 0xc89a4a;
const CRACK_COLOR = 0xffa040;
const FAULT_SPEED = 36; // metres a second
const FAULT_START = 0.7; // metres in front of him
const ROAR_STAMP = 300; // milliseconds

export const earthbreakerSkills = {
  fault: faultLine,
  tremor,
  roar,
  rift: moltenRift,
  spires,
  titan,
};

function faultLine(cast) {
  const { event, caster, skill, feet } = cast;
  playMove(cast, 'slam');
  const direction = faultDirection(cast);
  const from = feet.clone().addScaledVector(direction, FAULT_START);
  const fault = { from, direction, length: event.len || skill.len, width: skill.width, speed: FAULT_SPEED };
  drawLater(caster, skill.windup * 1000, () => {
    if (particleKit()) {
      particleKit().faultLine(fault);
      splitFault(game.fx.earth, earthStyle(event.mt), fault);
      game.fx.knock(from.clone().setY(0.3), 0xffa050, 0.8, 10);
    } else {
      game.fx.cracks(from, 1.6, CRACK_COLOR);
    }
    shakeOwnAtLeast(cast, 0.2);
    kickOwn(cast, 0.5);
  });
}

// towards the enemy, else the way he faces
function faultDirection({ caster, target, feet }) {
  if (!target) return new THREE.Vector3(Math.sin(caster.rot ?? 0), 0, Math.cos(caster.rot ?? 0));
  const direction = new THREE.Vector3(target.x - feet.x, 0, target.z - feet.z);
  const isOnTopOfHim = direction.lengthSq() < 1e-4;
  if (isOnTopOfHim) direction.set(0, 0, 1);
  return direction.normalize();
}

// Its second blow is the 'erupt' event.
function tremor(cast) {
  const { event, caster, skill, feet } = cast;
  playMove(cast, 'slam');
  drawLater(caster, skill.windup * 1000, () => {
    if (particleKit()) {
      const { earth } = game.fx;
      const radius = event.r || skill.radius;
      earth.erupt(feet, { radius: skill.radius * 0.6, rocks: 6 });
      particleKit().impact(feet, radius, 'tremor');
      gatherTremor(earth, earthStyle(event.mt), feet, radius, skill.erupt.delay);
    } else {
      game.fx.cracks(feet, skill.radius, CRACK_COLOR);
    }
    shakeOwn(cast, 0.4);
    kickOwn(cast, 0.6);
  });
}

function roar(cast) {
  const { event, caster, feet } = cast;
  playMove(cast, 'cry');
  drawLater(caster, ROAR_STAMP, () => {
    const style = earthStyle(event.mt);
    const kit = particleKit();
    game.fx.rally(feet, kit ? style.glow : GOLD, { r: 3.2, h: 3.2, motes: 36 });
    if (kit) {
      kit.roar(feet);
      liftRoar(game.fx.earth, style, feet);
    } else {
      game.fx.dustBurst(feet, 1.2);
      game.fx.ring(feet, 4, GOLD, 0.5);
    }
    shakeOwn(cast, 0.18);
  });
}

// The ground glows until it bursts (the 'rift' event).
function moltenRift(cast) {
  const { event, skill, spot } = cast;
  playMove(cast, 'slam');
  if (!spot) return;
  const radius = event.r || skill.radius;
  if (particleKit()) kindleRift(game.fx.earth, earthStyle(event.mt), spot, radius, skill.delay);
  else game.fx.ring(spot, radius * 0.5, 0xff7a2a, skill.delay);
}

function spires(cast) {
  const { event, caster, skill, feet } = cast;
  playMove(cast, 'slam');
  drawLater(caster, skill.windup * 1000, () => {
    const radius = event.r || skill.radius;
    if (particleKit()) {
      const { earth } = game.fx;
      const duration = radius / skill.wave;
      earth.raiseSpikes(feet, { radius, duration });
      particleKit().spireWave(feet, radius, duration);
      leadSpires(earth, earthStyle(event.mt), feet, radius, duration);
    } else {
      game.fx.iceSpikes(feet, radius, 18);
      game.fx.cracks(feet, 2, CRACK_COLOR);
    }
    shakeOwn(cast, 0.45);
    kickOwn(cast, 0.5);
  });
}

// The maul falls from the sky; its crash is the 'maul' event.
function titan(cast) {
  const { event, skill, spot } = cast;
  playMove(cast, 'slam');
  shakeOwn(cast, 0.1);
  if (!spot) return;
  const radius = event.r || skill.radius;
  if (particleKit()) {
    game.fx.earth.dropMaul(spot, radius, skill.delay);
    heraldTitan(game.fx.earth, earthStyle(event.mt), spot, radius, skill.delay);
  } else {
    game.fx.warn(spot.x, spot.z, radius, skill.delay);
  }
}

// the figure's own move for the skill, else a plain one
function playMove({ event, caster }, plainMove) {
  if (!caster.c.skill?.(event.s)) caster.c.play(plainMove, 0.6);
}
