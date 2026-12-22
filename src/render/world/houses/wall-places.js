// Putting things on a house's walls: where each wall is, and beams and trimmings laid on it.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';

const NO_SCALE = new THREE.Vector3(1, 1, 1);

// A place `x`, `y`, `z` from another one, turned by the angles given.
export function placeFrom(base, x, y, z, turnX = 0, turnY = 0, turnZ = 0) {
  const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(turnX, turnY, turnZ));
  return base.clone().multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, NO_SCALE));
}

const wallPlace = (turn, x, y, z) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);

// The four walls by their side of the house. `at(along, y)`: the place that far along the wall from its middle, seen
// from outside, with z pointing out of the wall.
export function wallsOf(width, depth) {
  return {
    s: { length: width, at: (along, y) => wallPlace(0, along, y, depth / 2) },
    n: { length: width, at: (along, y) => wallPlace(Math.PI, -along, y, -depth / 2) },
    e: { length: depth, at: (along, y) => wallPlace(Math.PI / 2, width / 2, y, -along) },
    w: { length: depth, at: (along, y) => wallPlace(-Math.PI / 2, -width / 2, y, along) },
  };
}

// Even gaps along a wall: the middle of each of `count` equal stretches.
export const evenlyAlong = (length, count) =>
  Array.from({ length: count }, (_, index) => -length / 2 + (length * (index + 0.5)) / count);

export const middlesBetween = places => places.slice(1).map((place, index) => (places[index] + place) / 2);

// style: { depth, z, overlap }, overlap being how far a beam runs past its ends, as a share of its thickness.
export function addBeam(batch, material, base, [x1, y1], [x2, y2], style) {
  const { thickness = 0.16, depth, z, overlap } = style;
  const length = Math.hypot(x2 - x1, y2 - y1);
  const shape = boxGeo(length + thickness * overlap, thickness, depth, 2);
  const place = placeFrom(base, (x1 + x2) / 2, (y1 + y2) / 2, z, 0, 0, Math.atan2(y2 - y1, x2 - x1));
  batch.addMatrix(material, shape, place);
}
