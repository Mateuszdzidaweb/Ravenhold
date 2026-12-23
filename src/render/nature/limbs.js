// Trunks, branches and roots: bent paths, and the tubes of bark along them.
import * as THREE from 'three';
import { randomBetween } from './sequence.js';

const UP = new THREE.Vector3(0, 1, 0);
const EAST = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const THICK = 0.12; // metres: thicker ones are rounder

// The points from `start` on, in `bends` steps, each turning a little. `bend`: how much. `droop`: how much each step
// leans down.
export function traceLimb(start, direction, { length, bends, bend, droop = 0 }) {
  const points = [start.clone()];
  const ahead = direction.clone().normalize();
  for (let count = 0; count < bends; count++) {
    const turn = new THREE.Vector3(
      randomBetween(-bend, bend),
      randomBetween(-bend, bend) * 0.5 - droop,
      randomBetween(-bend, bend),
    );
    ahead.add(turn).normalize();
    points.push(points.at(-1).clone().addScaledVector(ahead, length / bends));
  }
  return points;
}

// `direction` turned `angle` radians aside, the way `around` says (radians round it).
export function turnAside(direction, angle, around) {
  const across = Math.abs(direction.y) < 0.9 ? UP : EAST;
  const axis = new THREE.Vector3().crossVectors(direction, across).normalize().applyAxisAngle(direction, around);
  return direction.clone().applyAxisAngle(axis, angle).normalize();
}

// `from` and `to`: how thick it is at its two ends, as radii in metres.
export function addLimb(batch, material, { points, from, to }) {
  const last = points.length - 1;
  const radiusAt = index => from + (to - from) * (index / last);
  for (let index = 0; index < last; index++) {
    addTube(batch, material, [points[index], points[index + 1]], [radiusAt(index), radiusAt(index + 1)]);
  }
}

function addTube(batch, material, [start, end], [startRadius, endRadius]) {
  const direction = end.clone().sub(start);
  const length = direction.length();
  const sides = startRadius > THICK ? 9 : 6;
  // a little longer, so that no gap shows where two meet
  const tube = new THREE.CylinderGeometry(endRadius, startRadius, length * 1.04, sides).translate(0, length / 2, 0);
  const { uv } = tube.attributes;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, uv.getX(index) * Math.max(1, startRadius * 8), uv.getY(index) * length);
  }
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize());
  batch.addMatrix(material, tube, new THREE.Matrix4().compose(start, turn, ONE));
}
