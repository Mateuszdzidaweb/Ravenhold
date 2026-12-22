// Skills and gems that stay on the ground, and what comes out of them: rains, gas, traps, turrets, lightning.
import * as THREE from 'three';
import { ACTIVE } from '../../../shared/skills.js';
import { lightningStyle, stormForks } from '../../render/lightning-path.js';
import { elementColor, game, groundPoint, isHere } from './shared.js';

const TURRET_LANDING = 350; // milliseconds until a turret dropped from above touches the ground
const CRYSTAL_HEIGHT = 1.25; // metres: where a zone's lightning starts when its own height is unknown

export const zoneEvents = {
  zone: startZone,
  zoneend: event => game.fx.groundSkills.end(event.zid),
  wave: rainWave,
  arc: leapToEnemy,
  strike: strikeFromSky,
};

function startZone(event) {
  if (event.zn !== game.myZone) return;
  game.fx.groundSkills.start(event);
  const isGemCloud = event.kid;
  if (event.k === 'ballista') dropTurret(event);
  else if (event.k === 'gas' && !isGemCloud) game.snd.play('poison', event, { gain: 0.8, rate: 0.65 });
  else if (event.k === 'glacial') game.snd.play('icecrack', event, { gain: 0.35, rate: 0.8 });
}

// a Ballista gem's turret: dust and a thud as it lands (src/render/effects/ground-skills/turret.js draws the fall)
function dropTurret(event) {
  const place = groundPoint(event);
  setTimeout(() => {
    if (!game.fx.groundSkills.get(event.zid) || game.myZone !== event.zn) return;
    game.fx.dustBurst(place, 0.6);
    game.snd.play('thunk', place, { gain: 0.6, rate: 0.9 });
    game.snd.play('rubble', place, { gain: 0.3, rate: 1.2 });
  }, TURRET_LANDING);
}

function rainWave(event) {
  if (event.zn !== game.myZone) return;
  const place = groundPoint(event);
  const element = ACTIVE[event.s]?.el || null;
  game.fx.rainWave(place, event.r, elementColor(element), element, event.rank);
  const sound = element === 'poison' ? 'poison' : 'arrow';
  game.snd.play(sound, place, { gain: 0.5, rate: 0.9 + Math.random() * 0.3, at: 0.25 });
}

// Lightning leaping to an enemy: from another one (Lightning Arrow, `event.b`), or from a Storm Rod's crystal or a Ball
// Lightning's heart (`event.x`). A Chain gem leaps in its own skill's element.
function leapToEnemy(event, entity) {
  const target = game.ents.get(event.to);
  if (!isHere(target)) return;
  const otherElement = event.el && event.el !== 'lightning' ? event.el : null;
  playLeap(otherElement, target);
  const from = leapStart(event, entity);
  if (!from) return;
  if (otherElement) {
    game.fx.streak(from, game.headPos(target, 1.2), elementColor(otherElement), false);
    game.fx.impact(game.headPos(target, 1.0), otherElement === 'plain' ? null : otherElement, false);
  } else if (event.b && game.DARK) {
    game.fx.light.beam(from, game.headPos(target, 1.2));
  } else {
    game.fx.arc(from, game.headPos(target, 1.2));
  }
}

const LEAP_SOUNDS = { frost: 'icecrack', plain: 'thunk' }; // the other elements' sounds have the element's own name

function playLeap(otherElement, target) {
  if (otherElement) {
    game.snd.play(LEAP_SOUNDS[otherElement] ?? otherElement, target, { gain: 0.45, rate: 1.2 });
  } else if (game.DARK) {
    game.snd.play('zap', target, { gain: 0.55, rate: 0.9 + Math.random() * 0.3 });
  } else {
    game.snd.play('lightning', target, { gain: 0.5, rate: 1.3 });
  }
}

function leapStart(event, entity) {
  if (event.x != null) return crystalPoint(event.x, event.z);
  return entity ? game.headPos(entity, 1.2) : null;
}

// the top of the zone standing at a point: a rod's crystal, a ball's heart
export function crystalPoint(x, z) {
  return new THREE.Vector3(x, game.fx.groundSkills.leapHeightAt(x, z) ?? CRYSTAL_HEIGHT, z);
}

function strikeFromSky(event) {
  const place = groundPoint(event);
  game.snd.play('lightning', event, { far: 45 });
  game.fx.skyBolt(place);
  if (game.DARK && event.rank) stormForks(game.fx, place, lightningStyle(event.rank), event.r);
}
