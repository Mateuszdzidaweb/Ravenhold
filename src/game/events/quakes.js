// Earthbreaker's blows landing after a delay (shared/sim/combat/landing.js): Titan's Fall, Molten Rift, Tremor and the
// aftershocks.
import { game, groundPoint, kickAtLeast, shakeAtLeast } from './shared.js';

const FELT_NEARBY = 14; // metres within which another warrior's Titan's Fall shakes your camera

export const quakeEvents = { quake };

const QUAKES = { maul: titansFall, rift: moltenRift };

function quake(event, entity, isMine) {
  if (event.zn !== game.myZone) return;
  const drawQuake = QUAKES[event.k] ?? eruption;
  drawQuake({ event, place: groundPoint(event), radius: event.r || 3, isMine });
}

function titansFall({ event, place, radius, isMine }) {
  const isNear = game.me && Math.hypot(game.me.x - event.x, game.me.z - event.z) < FELT_NEARBY;
  if (game.DARK && game.fx.earth.vfx) {
    drawTitansFall(place, radius);
  } else {
    game.fx.cracks(place, radius * 1.2, 0xffc060, 2.6);
    game.fx.shock(place, radius * 1.5, 0xc89a4a);
    game.fx.dustBurst(place, radius * 0.5);
  }
  game.snd.play('thump', place, { gain: 1, rate: 0.6 });
  game.snd.play('anvil', place, { gain: 0.5, rate: 0.5 });
  game.snd.play('rubble', place, { gain: 0.9, rate: 0.7 });
  if (isMine || isNear) shakeAtLeast(isMine ? 0.6 : 0.3);
  if (isMine) game.kick = 1;
}

function drawTitansFall(place, radius) {
  const { earth, flash } = game.fx;
  earth.vfx.impact(place, radius, 'titan');
  earth.erupt(place, { radius, rocks: 22 });
  flash.color.set(0xffb050);
  flash.position.set(place.x, 1.5, place.z);
  flash.intensity = 45;
}

// (its burning ground comes with the 'zone' event)
function moltenRift({ place, radius, isMine }) {
  if (!game.fx.earth.vfx) game.fx.cracks(place, radius, 0xff6a1a);
  if (game.DARK) {
    game.fx.earth.erupt(place, { radius, rocks: 14, isHot: true, impact: 'rift' });
    game.fx.fire.burst(place, radius * 0.8);
  } else {
    game.fx.boom(place, 0xff6a1a);
  }
  game.snd.play('rubble', place, { gain: 0.7, rate: 0.9 });
  game.snd.play('fire', place, { gain: 0.6, rate: 0.9 });
  if (!isMine) return;
  shakeAtLeast(0.35);
  kickAtLeast(0.6);
}

// Tremor's eruption and the aftershocks, and the smaller echo of Bedrock Roar
function eruption({ event, place, radius, isMine }) {
  const isEcho = event.k === 'echo';
  const impact = isEcho ? 'echo' : 'erupt';
  if (game.DARK) game.fx.earth.erupt(place, { radius, rocks: isEcho ? 6 : 12, impact });
  else game.fx.shock(place, radius, 0xc89a4a);
  if (!isEcho && !game.fx.earth.vfx) game.fx.cracks(place, radius * 0.8, 0xffa040, 1.2);
  game.snd.play('rubble', place, { gain: isEcho ? 0.35 : 0.6, rate: isEcho ? 1.3 : 0.95 });
  game.snd.play('thump', place, { gain: isEcho ? 0.25 : 0.5, rate: 0.9 });
  if (!isMine) return;
  shakeAtLeast(isEcho ? 0.12 : 0.3);
  if (!isEcho) kickAtLeast(0.7);
}
