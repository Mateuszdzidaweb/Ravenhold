// A creature on the server that is drawn as a thing: it can be shot, but it doesn't walk, swing or sit. It answers to
// what the game asks of every figure (src/render/drawn-figure.js), and does nothing.
import * as THREE from 'three';

export function createStillFigure(own) {
  return {
    muzzle: new THREE.Object3D(),
    skinned: false,
    setDead() {},
    swing() {},
    roar() {},
    shoot() {},
    play() {},
    setSit() {},
    ...own,
  };
}
