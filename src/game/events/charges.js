// The 'charge' event: a creature about to charge along a line, or a Charge gem (shared/gems.js) planted on an enemy,
// which bursts in the skill's element after `event.d` seconds.
import { game, groundPoint, isHere, shakeAtLeast } from './shared.js';

const SHORTEST_FUSE = 0.2; // seconds

export const chargeEvents = { charge };

const GEM_CHARGES = { fire: fireCharge, lightning: lightningCharge, poison: poisonCharge };

function charge(event, entity, isMine) {
  if (!isHere(entity)) return;
  if (event.d == null) {
    warnOfCharge(event, entity);
    return;
  }
  if (!game.DARK) return;
  const plantCharge = GEM_CHARGES[event.el] ?? frostCharge;
  plantCharge({
    event,
    place: groundPoint(event),
    fuse: Math.max(SHORTEST_FUSE, event.d),
    shake: strength => {
      if (isMine) shakeAtLeast(strength);
    },
  });
}

// the Hollow King lowers his head, then charges along the line
function warnOfCharge(event, entity) {
  game.snd.play('roar', entity, { rate: 0.85 });
  game.fx.warnLine(entity.x, entity.z, event.x, event.z, event.t);
  entity.c.roar?.();
}

// a smoulder, then a fireball
function fireCharge({ event, place, fuse, shake }) {
  game.fx.fire.scorch(place, 0.9, fuse + 0.6, 0.6);
  game.snd.play('fire', place, { gain: 0.3, rate: 1.4 });
  setTimeout(() => {
    game.fx.fire.burst(place, event.r * 0.8);
    game.snd.play('fire', place, { gain: 0.7 });
    shake(0.22);
  }, fuse * 1000);
}

// a glow on the ground, then a crack of lightning
function lightningCharge({ event, place, fuse, shake }) {
  game.fx.light.glow(event.x, event.z, 1.2, fuse);
  game.snd.play('charge', place, { gain: 0.35, rate: 1.8 });
  setTimeout(() => {
    game.fx.light.hit(place.clone().setY(0.9), true);
    game.fx.light.glow(event.x, event.z, event.r, 0.35);
    game.fx.shock(place, event.r, 0xb8c8ff);
    game.snd.play('thunder', place, { gain: 0.5, rate: 1.5 });
    shake(0.22);
  }, fuse * 1000);
}

// a spore pod swelling, then bursting
function poisonCharge({ event, place, fuse, shake }) {
  game.fx.aura(place, 0xa6b04a);
  game.snd.play('poison', place, { gain: 0.3 });
  setTimeout(() => {
    game.fx.boom(place, 0xc8a040);
    game.fx.shock(place, event.r, 0xa6b04a);
    game.snd.play('poison', place, { gain: 0.6, rate: 0.8 });
    shake(0.15);
  }, fuse * 1000);
}

// frost, or no element: an ice crystal grows, then bursts and freezes (frost.js)
function frostCharge({ event, place, fuse, shake }) {
  game.fx.frost.crystal(place, event.r, fuse);
  game.snd.play('freeze', place, { gain: 0.25, rate: 1.6 });
  setTimeout(() => {
    game.snd.play('shatter', place, { gain: 0.9, rate: 0.8 });
    game.snd.play('freeze', place, { gain: 0.7 });
    shake(0.22);
  }, fuse * 1000);
}
