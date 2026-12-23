// The effects (src/render/effects.js) connected to the game, and what gives off particles by itself: fires, chimneys,
// and the dust or lights in the air around you.
import * as THREE from 'three';
import { setChestEffects } from '../render/chests.js';
import { Effects } from '../render/effects.js';
import { THEME } from '../theme.js';
import { camera, cameraTarget, jolt } from './picture/camera.js';

const KICK_DISTANCE = 12; // metres

const motes = {
  type: THEME.world.wisps ? 'wisps' : 'motes',
  zone: 'town',
  pos: new THREE.Vector3(),
  rate: pickMotesRate(),
};

// Returns { fx, emitters, motesPosition }. Dungeons add their emitters to the list, and take them out again.
export function createEffects(game, textures) {
  const fx = new Effects(game.scene, textures);
  fx.camera = camera; // flames turn to face it
  fx.posOf = id => game.ents.get(id); // for an effect that follows someone
  // A big burst nearby jolts the camera, whoever made it.
  fx.kickNear = (x, z, strength) => {
    const hero = game.ents.get(game.myId);
    if (!hero || (hero.x - x) ** 2 + (hero.z - z) ** 2 >= KICK_DISTANCE ** 2) return;
    jolt.kick = Math.max(jolt.kick, strength);
  };
  setChestEffects(fx);
  const emitters = [...game.world.emitters, motes];
  fx.setEmitters(emitters);
  return { fx, emitters, motesPosition: motes.pos };
}

// Every frame: they stay around you.
export function moveMotes() {
  motes.pos.copy(cameraTarget);
}

function pickMotesRate() {
  if (THEME.world.dust) return 14; // a second
  return THEME.world.wisps ? 10 : 0;
}
