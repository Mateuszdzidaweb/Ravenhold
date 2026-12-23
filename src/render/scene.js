// The scene everything is in, and `actors`, the part of it that holds every player and creature.
//
// Positions are worked out once a frame, just before drawing (src/game/picture/draw.js), and not again by every pass
// that draws the scene: of about 8,600 objects some 4,500 are bones, and each time costs about 0.4 ms. What is hidden
// is skipped: the places you are not in, and the actors off screen. One that comes back into view is updated in that
// same frame, before it is drawn.
import * as THREE from 'three';

export function createScene() {
  const scene = new THREE.Scene();
  scene.matrixWorldAutoUpdate = false;
  scene.updateMatrixWorld = updateShownOnly;

  const actors = new THREE.Group();
  actors.name = 'actors';
  actors.updateMatrixWorld = updateShownOnly;
  scene.add(actors);
  return { scene, actors };
}

// For another group that never moves: what is hidden in it is skipped.
export function skipHidden(group) {
  group.updateMatrixWorld = updateShownOnly;
}

// In place of three.js's own updateMatrixWorld. Neither object ever moves, so its own matrix is its place in the world.
function updateShownOnly(force) {
  if (this.matrixWorldNeedsUpdate || force) {
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
  }
  for (const child of this.children) {
    if (child.visible) child.updateMatrixWorld(force);
  }
}

// Leaves these out of the soft shadows in corners (src/render/post.js), such as glass and light beams.
export function skipSoftShadows(scene, objects = []) {
  scene.userData.noAO ||= [];
  scene.userData.noAO.push(...objects);
}

// The same for something that will be taken out of the scene again, for as long as it is there. `owner`: what is taken
// out, if the object is a part of it.
export function skipSoftShadowsUntilRemoved(scene, object, owner = object) {
  skipSoftShadows(scene, [object]);
  owner.addEventListener('removed', function release() {
    owner.removeEventListener('removed', release);
    const skipped = scene.userData.noAO;
    const index = skipped.indexOf(object);
    if (index >= 0) skipped.splice(index, 1);
  });
}
