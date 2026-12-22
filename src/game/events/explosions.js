// The 'boom' event: something bursting at a place, drawn by its element `event.el`.
import * as THREE from 'three';
import { game, groundPoint } from './shared.js';

const TRAP_SHATTER_DELAY = 440; // milliseconds after a frost trap springs

export const explosionEvents = { boom: explode };

const EXPLOSIONS = {
  frost: burstOfFrost,
  burst: burstOfShrapnel,
  holy: burstOfLight,
  void: burstOfVoid,
  slam: groundSlam,
  fire: burstOfFire,
};

function explode(event) {
  const place = groundPoint(event);
  if (event.el === 'nova') {
    frostNova(event, place);
    return;
  }
  if (event.el === 'frost' && game.DARK) {
    springFrostTrap(event, place);
    return;
  }
  game.snd.play('thump', event, { far: 45 });
  game.snd.play('rubble', event, { far: 45, rate: 0.8 });
  const drawExplosion = EXPLOSIONS[event.el] ?? plainBurst;
  drawExplosion(event, place);
}

// a frost nova or a crystal burst (the glacier's guardians)
function frostNova(event, place) {
  const radius = event.r || 5;
  game.snd.play('freeze', event, { far: 45 });
  game.snd.play('shatter', event, { far: 45, gain: 0.7 });
  game.fx.shock(place, radius, 0xa8dcff);
  game.fx.iceSpikes(place, radius * 0.8, 16);
  game.fx.frost?.wave?.(place, radius);
}

function springFrostTrap(event, place) {
  game.snd.play('freeze', event, { far: 45 });
  game.snd.play('thump', event, { far: 45, gain: 0.6 });
  setTimeout(() => game.snd.play('shatter', event, { far: 45, gain: 0.8 }), TRAP_SHATTER_DELAY);
  game.fx.frost.springTrap(place, event.r || 3.5);
  game.fx.statusBurst(place.clone().setY(0.6), 'frz');
  // a Minefield gem's mine will spring again: it stays, dimmed, until it is armed
  if (event.rearm && event.zid) game.fx.groundSkills.get(event.zid)?.rearmIn(event.rearm);
}

function burstOfFrost(event, place) {
  game.fx.iceSpikes(place, 2.4, 10);
  game.fx.shock(place, 3.5, 0xc8dce6);
  game.fx.statusBurst(place.clone().setY(0.6), 'frz');
  const middle = place.clone().setY(0.5);
  game.fx.shards(middle, middle.clone().add(new THREE.Vector3(0.01, 0, 0)), 3.5, Math.PI);
}

// Shrapnel (the passive tree): a slain enemy bursts
function burstOfShrapnel(event, place) {
  game.fx.boom(place, 0xc83a2a);
  game.fx.shock(place, 3, 0xd0453a);
}

// Saint's Ruin
function burstOfLight(event, place) {
  game.fx.shock(place, 3, 0xffe2a0);
  game.fx.shock(place, 1.6, 0xfff6e0);
  game.fx.aura(place, 0xffd27a);
}

// the Candlewarden's scythe sweep, or a candle bursting
function burstOfVoid(event, place) {
  const radius = event.r || 2.2;
  game.fx.shock(place, radius, 0x9a4adc);
  game.fx.shock(place, radius * 0.55, 0xe0b0ff);
  game.fx.dustBurst(place, radius * 0.8);
  if (radius > 3) game.shake = Math.max(game.shake, 0.35);
}

function groundSlam(event, place) {
  const radius = event.r || 3.6;
  game.fx.shock(place, radius, event.ice ? 0x9cdfff : 0xb08a5a);
  if (event.ice && game.DARK) game.fx.iceSpikes(place, radius * 0.78, 12);
  else game.fx.dustBurst(place, radius * 0.94);
  game.shake = Math.max(game.shake, 0.45);
}

// a burning enemy going up (Phoenix Arrow's pyre)
function burstOfFire(event, place) {
  if (game.DARK) game.fx.fire.burst(place, 2.6);
  else plainBurst(event, place);
}

function plainBurst(event, place) {
  const isGas = event.el === 'gas';
  game.fx.boom(place, isGas ? 0xc8a040 : 0xff7a2a);
  game.fx.shock(place, 3, isGas ? 0xa6b04a : 0xff8a3a);
}
