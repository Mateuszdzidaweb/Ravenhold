// A Ballista gem's turret firing (shared/gems.js): it swings onto its target, kicks and reloads (turret.js in
// src/render/effects/ground-skills/),
// a flare at its head and a heavy bolt with the skill's trail.
import * as THREE from 'three';
import { ACTIVE } from '../../../shared/skills.js';
import { elementColor, game, isHere } from './shared.js';

const MUZZLE_HEIGHT = 1.12; // metres
const PHANTOM_DELAY = 70; // milliseconds
const BOLT_SPEED = 32; // metres a second

export const turretEvents = { bshot: fireTurret };

function fireTurret(event) {
  const target = game.ents.get(event.tid);
  if (!isHere(target)) return;
  const from = new THREE.Vector3(event.x, MUZZLE_HEIGHT, event.z);
  const to = game.headPos(target, 1.2).clone();
  const element = ACTIVE[event.s]?.el;
  const color = elementColor(element);
  const isLightning = element === 'lightning' && game.DARK;
  const direction = to.clone().sub(from).setY(0).normalize();
  turnTurret(event, target, color);
  from.addScaledVector(direction, 0.45);
  game.fx.arrow(from, to, true, color, element, isLightning ? { tail: true } : null);
  game.fx.castFlash(from, element);
  const place = { x: event.x, z: event.z };
  game.snd.play('bow', place, { gain: 0.5, rate: 0.8 });
  game.snd.play('click', place, { gain: 0.35, rate: 1.5 });
  const bolt = { targetId: event.tid, from, direction, color, element, isLightning };
  if (event.twin) setTimeout(() => firePhantom(bolt), PHANTOM_DELAY);
  if (event.ret) setTimeout(() => returnBolt(bolt), (from.distanceTo(to) / BOLT_SPEED) * 1000 + 60);
}

function turnTurret(event, target, color) {
  const turret = game.fx.groundSkills.get(event.zid);
  if (!turret) return;
  turret.aimAt(Math.atan2(target.x - event.x, target.z - event.z));
  turret.shoot(color);
}

// a Multiply gem's phantom beside the bolt
function firePhantom({ targetId, from, direction, color, element, isLightning }) {
  const target = game.ents.get(targetId);
  if (!isHere(target)) return;
  const side = new THREE.Vector3(-direction.z, 0, direction.x).multiplyScalar(0.3);
  const start = from.clone().add(side);
  const end = game.headPos(target, 1.2).clone().addScaledVector(side, 0.5);
  game.fx.arrow(start, end, false, color, element, { ghost: true, tail: isLightning });
}

// a Return gem's bolt curving back to the turret
function returnBolt({ targetId, from, color, element }) {
  const target = game.ents.get(targetId);
  if (!isHere(target)) return;
  const start = game.headPos(target, 1.2).clone();
  const end = from.clone();
  const path = end.clone().sub(start);
  const distance = path.length() || 1;
  const bend = (Math.random() < 0.5 ? -1 : 1) * (0.8 + distance * 0.1);
  const side = new THREE.Vector3(-path.z, 0, path.x).normalize().multiplyScalar(bend);
  game.fx.pierceRing(start, path.clone().normalize(), color, 0.6);
  game.fx.arrow(start, end, false, color, element, {
    via: start.clone().lerp(end, 0.5).add(side).setY(1.9),
    spin: 1,
    speed: 24,
    wake: true,
    catchFx: true,
  });
}
