// Players in the air: the warrior's Leap Slam and the archer's Flame Vault, which trails fire.
import * as THREE from 'three';

const LEAP_HEIGHT = 2.2; // metres

const inTheAir = new THREE.Vector3(); // scratch

let game; // src/main.js's shared state

export function initLeaps(sharedState) {
  game = sharedState;
}

// Every frame, after the figures have moved. lp: how much of the leap is done, 0 to 1.
export function updateLeaps() {
  for (const view of game.ents.values()) {
    if (view.d.k !== 'player') continue;
    const { lp: progress, cls } = view.d;
    const height = progress == null ? 0 : Math.sin(progress * Math.PI) * LEAP_HEIGHT;
    view.c.setLift?.(height);
    if (progress == null || !game.DARK || cls !== 'archer' || view.zone !== game.myZone) continue;
    game.fx.fire.trail(inTheAir.set(view.x, height, view.z));
  }
}
