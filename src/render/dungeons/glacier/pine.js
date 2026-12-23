// A dead pine covered in frost, 1 metre tall: a dark trunk, and drooping branches, three to a ring.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createSequence } from '../../random.js';

const RINGS = 8;
const BRANCHES = 3; // in a ring
const TRUNK_COLOUR = [0.16, 0.15, 0.15];
const FROST_COLOURS = [
  [0.66, 0.71, 0.78],
  [0.78, 0.82, 0.88],
];

export const PINE = createPine();

function createPine() {
  const trunk = new THREE.CylinderGeometry(0.006, 0.03, 1, 5).translate(0, 0.5, 0);
  const parts = [paint(trunk, TRUNK_COLOUR)];
  const random = createSequence(3);
  for (let ring = 0; ring < RINGS; ring++) {
    for (let index = 0; index < BRANCHES; index++) {
      parts.push(paint(createBranch(ring, index, random), FROST_COLOURS[ring % 2]));
    }
  }
  return mergeGeometries(parts.map(part => part.toNonIndexed()));
}

function createBranch(ring, index, random) {
  const height = 0.22 + ring * 0.09;
  const length = (1.02 - height) * 0.42;
  const turn = (index / BRANCHES + ring * 0.37 + random() * 0.2) * Math.PI * 2;
  const droop = 0.35 + random() * 0.25;
  return new THREE.CylinderGeometry(0.002, 0.009, length, 3)
    .translate(0, length / 2, 0)
    .rotateZ(-(Math.PI / 2 - droop))
    .rotateY(turn)
    .translate(0, height, 0);
}

function paint(geometry, colour) {
  const colours = Array.from({ length: geometry.attributes.position.count }, () => colour).flat();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}
