// Creatures' shots that fly on their own: arrows, knives, bones, frost bolts and firebolts, and falling icicles.
// The flying ones wait in game.SHOT.live, which creature-missiles.js moves every frame.
import * as THREE from 'three';
import { game, groundPoint, isHere } from './shared.js';

const SHOT_HEIGHT = 1.25; // metres

export const creatureShotEvents = {
  iceshard: launchShot,
  shardend: endShot,
  icicles: dropIcicles,
};

function launchShot(event, entity) {
  if (!isHere(entity)) return;
  if (event.b === 'fire') launchFirebolt(event, entity);
  else launchSolidShot(event, entity);
}

// a Hollow Cultist's firebolt: a run of flame along the ground
function launchFirebolt(event, entity) {
  const from = groundPoint(event);
  const to = new THREE.Vector3(event.x + event.vx * event.t, 0, event.z + event.vz * event.t);
  game.fx.fire.run(from, to, Math.hypot(event.vx, event.vz));
  game.snd.play('fire', entity, { gain: 0.5, rate: 1.3 });
}

// a knife, a bone or a Bone Archer's arrow (`event.a`) flies as an arrow, a frost bolt as an icicle
function launchSolidShot(event, entity) {
  const { SHOT, ICICLE } = game;
  const isArrowShaped = event.a || event.b === 'blade' || event.b === 'bone';
  const mesh = isArrowShaped ? new THREE.Mesh(SHOT.arrowGeo, SHOT.arrowMat) : new THREE.Mesh(SHOT.geo, ICICLE.mat);
  mesh.position.set(event.x, SHOT_HEIGHT, event.z);
  mesh.rotation.y = Math.atan2(event.vx, event.vz);
  game.scene.add(mesh);
  SHOT.live.set(event.sid, { m: mesh, vx: event.vx, vz: event.vz, t: event.t });
  if (event.a) game.snd.play('bow', entity, { gain: 0.5, far: 30 });
  else game.snd.play('icecast', entity, { gain: 0.5, rate: 1.4, far: 30 });
}

function endShot(event) {
  if (event.b === 'fire') {
    game.fx.fire.burst(groundPoint(event), 1.2);
    return;
  }
  const flying = game.SHOT.live.get(event.sid);
  if (!flying) return;
  game.scene.remove(flying.m);
  game.SHOT.live.delete(event.sid);
  const isIce = !event.a && (!event.b || event.b === 'frost');
  if (isIce) game.fx.iceChips(new THREE.Vector3(event.x, 1.1, event.z), 8);
}

function dropIcicles(event, entity) {
  if (!isHere(entity)) return;
  for (const [x, z] of event.pts) {
    game.fx.warn(x, z, event.r, event.t);
    game.dropIcicle(x, z, event.t);
  }
  game.snd.play('icecast', entity, { rate: 0.6, gain: 0.8, far: 40 });
  setTimeout(() => game.snd.play('shatter', game.me || entity, { gain: 0.9, rate: 0.9 }), event.t * 1000);
}
