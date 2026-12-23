// Coming down after a leap or a charge: the archer's Flame Vault, the warrior's Leap Slam and Shield Charge.
import * as THREE from 'three';
import { game, isHere, kickAtLeast } from './shared.js';

const CHARGE_CONTACT = 60; // milliseconds after the charge ends until the shield hits
const SLAM_CONTACT = 90; // milliseconds after the landing until the Dark warrior's weapon goes into the ground

export const landingEvents = { land };

function land(event, entity, isMine) {
  if (!entity) return;
  game.snd.play('thump', entity, { gain: 0.7, rate: 1.2 });
  game.snd.play('rubble', entity, { gain: 0.5, rate: 1.1 });
  if (game.DARK && entity.d.cls === 'archer') {
    landVault(event, entity, isMine);
    return;
  }
  // the Dark warrior's particle effects (particle-kit.js)
  const vfx = game.DARK && isHere(entity) && game.fx.earth.vfx;
  const isShieldCharge = event.ch;
  if (isShieldCharge) landShieldCharge(entity, vfx, isMine);
  else landLeapSlam(entity, vfx, isMine);
}

// Flame Vault; with a Comet gem (`event.r`, its radius) a burst of fire, debris and a dust ring
function landVault(event, entity, isMine) {
  const isComet = event.r;
  if (isHere(entity)) {
    game.fx.fire.land(game.headPos(entity, 0));
    if (isComet) landComet(event, entity);
  }
  if (isMine) game.shake = isComet ? 0.5 : 0.2;
}

function landComet(event, entity) {
  const place = game.headPos(entity, 0).clone();
  game.fx.fire.burst(place, event.r, true);
  game.fx.fire.debris(place, 10);
  game.fx.shock(place, event.r * 1.1, 0xff8a3a);
  game.snd.play('fire', entity, { gain: 0.8, rate: 0.9 });
  game.snd.play('thump', entity, { gain: 0.6, rate: 0.8 });
}

function landShieldCharge(entity, vfx, isMine) {
  entity.c.skill?.('chargeHit');
  const place = game.headPos(entity, 0);
  if (vfx) {
    setTimeout(() => {
      const direction = new THREE.Vector3(Math.sin(entity.rot ?? 0), 0, Math.cos(entity.rot ?? 0));
      vfx.strike(game.headPos(entity, 1.1).addScaledVector(direction, 0.8), direction, 'charge');
      vfx.impact(place, 1.8, 'hop');
      if (isMine) kickAtLeast(0.35);
    }, CHARGE_CONTACT);
  } else {
    game.fx.dustBurst(place, 2.4);
    game.fx.shock(place, 2, 0xd0c0a0);
  }
  if (isMine) game.shake = 0.25;
}

function landLeapSlam(entity, vfx, isMine) {
  const hasOwnMove = !!entity.c.skill?.('land');
  if (!hasOwnMove) entity.c.play('slam', 0.35);
  const crackGround = () => {
    const place = game.headPos(entity, 0);
    if (vfx) {
      vfx.impact(place, 3, 'leap');
      game.fx.earth.erupt(place, { radius: 1.8, rocks: 5, isHot: true, hasSpikes: false });
    } else {
      game.fx.cracks(place, 3, 0xffb060);
    }
    if (!isMine) return;
    game.shake = 0.35;
    if (hasOwnMove) kickAtLeast(0.5);
  };
  if (hasOwnMove) setTimeout(crackGround, SLAM_CONTACT);
  else crackGround();
}
