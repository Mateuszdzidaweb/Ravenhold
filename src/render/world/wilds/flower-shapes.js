// The shapes of the wild flowers and mushrooms, small and coloured by their corners: one shape for a whole plant.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRandom } from '../../random.js';

const FULL_TURN = Math.PI * 2;

// A tuft of thin stalks leaning outwards, purple at the tips.
export function createHeather() {
  const { randomBetween } = createRandom(77);
  const stalks = [];
  for (let index = 0; index < 9; index++) {
    const angle = (index / 9) * FULL_TURN;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    const stalk = new THREE.ConeGeometry(0.035, randomBetween(0.28, 0.42), 3);
    stalk.rotateX(z * 0.4).rotateZ(-x * 0.4).translate(x * 0.08, 0.16, z * 0.08);
    stalks.push(colourByHeight(stalk, [0.1, 0.09, 0.05], [0.42, 0.18, 0.36]));
  }
  return mergeGeometries(stalks);
}

// A stem with four broad leaves at its foot and bells winding up it.
export function createFoxglove() {
  const stem = new THREE.CylinderGeometry(0.012, 0.018, 1.0, 4).translate(0, 0.5, 0);
  const parts = [colourByHeight(stem, [0.08, 0.12, 0.05], [0.12, 0.16, 0.06])];
  for (let index = 0; index < 4; index++) {
    const angle = (index / 4) * FULL_TURN + 0.4;
    const leaf = new THREE.SphereGeometry(0.16, 5, 3);
    leaf.translate(Math.cos(angle) * 0.13, 0.04, Math.sin(angle) * 0.13).scale(1, 0.25, 1);
    parts.push(colourByHeight(leaf, [0.05, 0.09, 0.03], [0.09, 0.14, 0.05]));
  }
  for (let index = 0; index < 9; index++) {
    const angle = index * 2.1;
    const bell = new THREE.ConeGeometry(0.03, 0.07, 5, 1, true);
    bell.rotateX(Math.PI).translate(Math.cos(angle) * 0.03, 0.5 + index * 0.055, Math.sin(angle) * 0.03);
    parts.push(colourByHeight(bell, [0.5, 0.18, 0.4], [0.62, 0.3, 0.5]));
  }
  return mergeGeometries(parts);
}

export function createMushroom() {
  const stalk = new THREE.CylinderGeometry(0.018, 0.024, 0.09, 5).translate(0, 0.045, 0);
  const cap = new THREE.SphereGeometry(0.055, 7, 3, 0, FULL_TURN, 0, Math.PI / 2);
  cap.translate(0, 0.085, 0).scale(1, 0.7, 1);
  return mergeGeometries([
    colourByHeight(stalk, [0.6, 0.55, 0.45], [0.7, 0.65, 0.55]),
    colourByHeight(cap, [0.42, 0.28, 0.16], [0.3, 0.18, 0.1]),
  ]);
}

// Colours are [red, green, blue], 0 to 1.
function colourByHeight(shape, bottomColour, topColour) {
  const geometry = shape.toNonIndexed();
  geometry.deleteAttribute('uv');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const positions = geometry.attributes.position;
  const colours = [];
  for (let index = 0; index < positions.count; index++) {
    const height = (positions.getY(index) - min.y) / (max.y - min.y || 1);
    colours.push(...bottomColour.map((bottom, channel) => bottom + (topColour[channel] - bottom) * height));
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}
