// Reaction gems (shared/gems.js): Shatter's frozen kill, Wildfire's burn passed on, Overload's discharge.
import { ELEMENT_COLORS, game, groundPoint, isHere, shakeAtLeast } from './shared.js';

const FLAME_SPEED = 22; // metres a second: Wildfire racing along the ground

export const reactionEvents = { react };

const REACTIONS = { shatter: shatterFrozen, wildfire: passBurnOn, overload: dischargeStorm };

function react(event, entity, isMine) {
  if (!isHere(entity)) return;
  REACTIONS[event.k]?.({ event, place: groundPoint(event), radius: event.r || 3, isMine });
}

// a dome of ice swells over the body and bursts: crystals up round it, a wave and rime on the ground, a white flash
function shatterFrozen({ place, radius, isMine }) {
  if (game.DARK) {
    const frost = game.fx.frost;
    frost.dome(place, radius * 0.5, 0.28, true);
    frost.spikes(place, radius * 0.7, 9, 1, 1.3);
    frost.wave(place, radius);
    frost.decal(place, radius * 0.8, 3);
    frost.flash(chestPoint(place), 26);
  } else {
    game.fx.iceSpikes(place, radius * 0.8, 10);
  }
  game.fx.shatter(place, 0.7);
  game.fx.shock(place, radius, 0xc8dce6);
  game.fx.statusBurst(place.clone().setY(0.6), 'frz');
  game.snd.play('shatter', place, { gain: 0.8, rate: 1.1 });
  game.snd.play('icecrack', place, { gain: 0.6 });
  game.snd.play('thump', place, { gain: 0.4 });
  if (isMine) shakeAtLeast(0.22);
}

const chestPoint = place => place.clone().setY(0.9);

// the pyre: a burst where it died with embers thrown up, and flames racing to each enemy it lights
function passBurnOn({ event, place, radius, isMine }) {
  if (game.DARK) {
    game.fx.fire.burst(place, radius * 0.45);
    game.fx.fire.embers({ x: place.x, y: 0.6, z: place.z }, 30, 3.5, 5);
  } else {
    game.fx.boom(place, 0xff7a2a);
  }
  for (const id of event.to || []) {
    const enemy = game.ents.get(id);
    if (enemy) runFlameTo(enemy, place);
  }
  game.snd.play('fire', place, { gain: 0.7, rate: 1.05 });
  if (isMine) shakeAtLeast(0.12);
}

function runFlameTo(enemy, place) {
  const distance = Math.hypot(enemy.x - place.x, enemy.z - place.z);
  if (game.DARK) game.fx.fire.run(place, enemy, FLAME_SPEED);
  else game.fx.streak(place.clone().setY(1), game.headPos(enemy, 1), ELEMENT_COLORS.fire, false);
  setTimeout(() => catchFire(enemy), (distance / FLAME_SPEED) * 1000);
}

function catchFire(enemy) {
  if (!isHere(enemy)) return;
  const feet = game.headPos(enemy, 0).clone();
  if (game.DARK) {
    game.fx.fire.ring(feet, 0.55, 8, 0.9, 0.7, 1.2);
    game.fx.fire.light(feet.x, 1, feet.z, 16);
  }
  game.fx.statusBurst(game.headPos(enemy, 0.9), 'ign');
  game.snd.play('fire', enemy, { gain: 0.35, rate: 1.3 });
}

// the storm answers: a bolt from above, the charge leaping to each enemy round it, bolts crawling over the ground
function dischargeStorm({ event, place, radius, isMine }) {
  if (game.DARK) drawDischarge(event, place, radius);
  game.fx.shock(place, radius, 0xb8c8ff);
  game.fx.shock(place, radius * 0.5, 0xeeeeff);
  game.snd.play('thunder', place, { gain: 0.5, rate: 1.25 });
  game.snd.play('zap', place, { gain: 0.6, rate: 0.7 });
  if (isMine) shakeAtLeast(0.25);
}

function drawDischarge(event, place, radius) {
  const light = game.fx.light;
  const chest = chestPoint(place);
  const sky = { x: event.x + (Math.random() - 0.5), y: 5.5, z: event.z + (Math.random() - 0.5) };
  light.bolt(sky, chest, { w: 0.1, life: 0.3, br: 3, down: 0.6, rough: 0.12, every: 0.05, flash: 32 });
  light.hit(chest, true);
  light.glow(event.x, event.z, radius, 0.45, 1);
  for (let count = 0; count < 4; count++) {
    crawlOverGround(event);
  }
  for (const id of event.to || []) {
    const enemy = game.ents.get(id);
    if (enemy) light.beam(chest, game.headPos(enemy, 1.1).clone(), false);
  }
}

function crawlOverGround({ x, z }) {
  const angle = Math.random() * 6.28;
  const length = 0.8 + Math.random() * 1.2;
  const end = { x: x + Math.cos(angle) * length, y: 0.03, z: z + Math.sin(angle) * length };
  game.fx.light.bolt({ x, y: 0.03, z }, end, { w: 0.024, life: 0.16, br: 0, rough: 0.25 });
}
