// Skills and gems that stay on the ground, and what comes out of them: rains, gas, traps, turrets, swarms, lightning.
import * as THREE from 'three';
import { ACTIVE } from '../../../shared/skills.js';
import { lightningStyle, stormForks } from '../../render/lightning-path.js';
import { elementColor, game, groundPoint, isHere } from './shared.js';

const TURRET_LANDING = 350; // milliseconds until a turret dropped from above touches the ground
const CRYSTAL_HEIGHT = 1.25; // metres: where a zone's lightning starts when its own height is unknown

export const zoneEvents = {
  zone: startZone,
  zoneend: event => game.fx.zoneEnd(event.zid),
  zmove: event => game.fx.zoneMove(event.zid, event.x, event.z),
  wave: rainWave,
  arc: leapToEnemy,
  strike: strikeFromSky,
  bite: swarmBite,
  bloom,
  spread: spreadInfection,
};

function startZone(event) {
  if (event.zn !== game.myZone) return;
  game.fx.zoneStart(event);
  const isGemCloud = event.kid;
  if (event.k === 'ballista') dropTurret(event);
  else if (event.k === 'gas' && !isGemCloud) game.snd.play('poison', event, { gain: 0.8, rate: 0.65 });
  else if (event.k === 'glacial') game.snd.play('icecrack', event, { gain: 0.35, rate: 0.8 });
}

// a Ballista gem's turret: dust and a thud as it lands (effects.js draws the fall)
function dropTurret(event) {
  const place = groundPoint(event);
  setTimeout(() => {
    if (!game.fx.zones?.has(event.zid) || game.myZone !== event.zn) return;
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
  return new THREE.Vector3(x, game.fx.zoneTop?.(x, z) ?? CRYSTAL_HEIGHT, z);
}

function strikeFromSky(event) {
  const place = groundPoint(event);
  game.snd.play('lightning', event, { far: 45 });
  game.fx.skyBolt(place);
  if (game.DARK && event.rank) stormForks(game.fx, place, lightningStyle(event.rank), event.r);
}

// a Plague Swarm feeding: a nip of spores and flies off the enemy
function swarmBite(event, entity) {
  if (!isHere(entity)) return;
  const place = game.headPos(entity, 1.0).clone();
  game.fx.rotBurst(place, 1);
  for (let count = 0; count < 6; count++) {
    game.fx.norm.spawn(
      place.x,
      place.y,
      place.z,
      (Math.random() - 0.5) * 3,
      Math.random() * 1.5,
      (Math.random() - 0.5) * 3,
      0.2 + Math.random() * 0.2,
      0.06,
      0.03,
      [0.1, 0.12, 0.04, 1],
      [0.08, 0.1, 0.03, 0],
      1,
    );
  }
  if (Math.random() < 0.5) game.snd.play('poison', entity, { gain: 0.22, rate: 1.7 + Math.random() * 0.3 });
}

function bloom(event, entity) {
  if (!entity) return;
  game.fx.boom(game.headPos(entity, 0), 0x8aa040);
  game.fx.shock(game.headPos(entity, 0), 4, 0xa6b04a);
}

// Contagion Shot: a stack jumps to a neighbour (`event.to`) while the infected lives; its death spreads all its poison
function spreadInfection(event, entity) {
  if (!isHere(entity)) return;
  const neighbour = event.to && game.ents.get(event.to);
  if (neighbour) infectNeighbour(entity, neighbour);
  else burstInfected(entity);
}

function infectNeighbour(entity, neighbour) {
  game.fx.streak(game.headPos(entity, 1.1), game.headPos(neighbour, 1.1), 0x9ab040, false);
  game.fx.impact(game.headPos(neighbour, 1.0), 'poison', false);
  game.fx.rotBurst(game.headPos(neighbour, 1.0), 1);
  game.snd.play('poison', neighbour, { gain: 0.35, rate: 1.5 });
}

function burstInfected(entity) {
  const place = game.headPos(entity, 0.8).clone();
  game.fx.shock(game.headPos(entity, 0), 5, 0xa6b04a);
  game.fx.rotBurst(place, 6);
  game.fx.statusBurst(place, 'infect');
  for (let count = 0; count < 10; count++) {
    game.fx.norm.spawn(
      place.x,
      0.4,
      place.z,
      (Math.random() - 0.5) * 4,
      Math.random() * 1.2,
      (Math.random() - 0.5) * 4,
      1 + Math.random() * 0.6,
      0.6,
      1.6,
      [0.48, 0.56, 0.2, 0.45],
      [0.4, 0.46, 0.16, 0],
      0,
      1.5,
    );
  }
  game.snd.play('poison', entity, { gain: 0.8, rate: 0.7 });
}
