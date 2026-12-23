// The bowstring: a line between the bow's two nocks that follows his drawing hand and snaps straight on release.
import * as THREE from 'three';

const COLOUR = 0xcfc6b0;
const PLAIN = new THREE.LineBasicMaterial({ color: COLOUR });
const CATCH_UP = 12; // shares of the way to his hand, a second
const DRAW_LEAD = 1.3; // the string is at his hand before the draw is over
// It follows the hand only where one could draw it: behind the string, between the nocks and within arm's reach.
const LEAST_PULL = 0.03; // metres
const FURTHEST_PULL = 0.8;
const OFF_CENTRE = 0.4; // of the bow's length

// Reused every frame, in the bow's own directions.
const top = new THREE.Vector3();
const bottom = new THREE.Vector3();
const middle = new THREE.Vector3();
const hand = new THREE.Vector3();

// `look`: see dressBow. Returns null for a model that has no nocks marked: its string is part of it.
export function createBowstring(bow, model, look) {
  const topNock = model.getObjectByName('nock_top');
  const bottomNock = model.getObjectByName('nock_bot');
  if (!topNock || !bottomNock) return null;
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]),
    look ? glowingString(look) : PLAIN,
  );
  line.frustumCulled = false;
  bow.add(line);
  const points = line.geometry.attributes.position;
  let pull = 0; // 0 straight, 1 at his hand

  // `drawingHand`: the bone, or null while he isn't drawing. `drawn`: how far the draw is, 0 to 1.
  function update(seconds, drawingHand, drawn) {
    bow.updateWorldMatrix(true, false);
    topNock.updateWorldMatrix(true, false);
    bottomNock.updateWorldMatrix(true, false);
    bow.worldToLocal(topNock.getWorldPosition(top));
    bow.worldToLocal(bottomNock.getWorldPosition(bottom));
    middle.addVectors(top, bottom).multiplyScalar(0.5);
    const wanted = drawingHand && isDrawnBy(drawingHand) ? Math.min(1, drawn * DRAW_LEAD) : 0;
    pull = wanted > 0 ? Math.min(wanted, pull + seconds * CATCH_UP) : 0;
    if (pull > 0) middle.lerp(hand, pull);
    points.setXYZ(0, top.x, top.y, top.z);
    points.setXYZ(1, middle.x, middle.y, middle.z);
    points.setXYZ(2, bottom.x, bottom.y, bottom.z);
    points.needsUpdate = true;
  }

  // Leaves the hand's place in `hand`.
  function isDrawnBy(drawingHand) {
    drawingHand.updateWorldMatrix(true, false);
    bow.worldToLocal(drawingHand.getWorldPosition(hand));
    const back = hand.x - middle.x;
    const isBetweenNocks = Math.abs(hand.y - middle.y) < OFF_CENTRE * top.distanceTo(bottom);
    return isBetweenNocks && back > LEAST_PULL && back < FURTHEST_PULL;
  }

  // The string's three points in the world.
  function readPoints(...places) {
    bow.updateWorldMatrix(true, false);
    places.forEach((place, index) => place.fromBufferAttribute(points, index).applyMatrix4(bow.matrixWorld));
  }

  return { update, readPoints };
}

// A rarer bow's string glows in its colour.
function glowingString(look) {
  const colour = new THREE.Color(COLOUR).lerp(look.col, Math.min(1, look.string * 0.5));
  return new THREE.LineBasicMaterial({ color: colour.multiplyScalar(1 + look.string * 0.6) });
}
