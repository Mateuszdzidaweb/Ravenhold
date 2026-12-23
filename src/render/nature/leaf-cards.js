// Leaves on cards, scattered round a point. They are lit as if the crown were one round thing, and darker deep inside.
import * as THREE from 'three';
import { ShapeBuilder } from './geometry.js';
import { random, randomBetween } from './sequence.js';

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);
const NOT_MOVED = new THREE.Matrix4();

const DRAWS_PER_CARD = 10; // random numbers, for a card without a spray

// The photographed sprays are in a picture 4 wide and 2 high (tools/tree_atlas.py).
const SPRAY_COLUMNS = 4;
const SPRAY_ROWS = 2;

const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

// `cluster`: { crown: { center, radius }, count, spread, size }: `count` cards within `spread` metres, `size` metres
// wide. `tint`: see tree-tints.js. `sprays`: which photographs to pick from, as [column, row]; none for a picture that
// is one spray.
export function addLeafCards(batch, material, center, cluster, tint, sprays = null) {
  const shape = new ShapeBuilder();
  for (let count = 0; count < cluster.count; count++) {
    addCard(shape, center, cluster, tint, sprays);
  }
  batch.addMatrix(material, shape.build(), NOT_MOVED);
}

// Leaves the sequence where `count` cards without sprays would.
export function skipLeafCards(count) {
  for (let draw = 0; draw < count * DRAWS_PER_CARD; draw++) random();
}

function addCard(shape, center, { crown, spread, size }, tint, sprays) {
  const outward = new THREE.Vector3(randomBetween(-1, 1), randomBetween(-0.5, 1), randomBetween(-1, 1)).normalize();
  const middle = center.clone().addScaledVector(outward, spread * Math.cbrt(random()));
  const roughly = new THREE.Vector3(randomBetween(-1, 1), randomBetween(-0.3, 0.3), randomBetween(-1, 1)).normalize();
  const upward = new THREE.Vector3().crossVectors(outward, roughly).normalize();
  const across = new THREE.Vector3().crossVectors(upward, outward).normalize();
  const width = size * randomBetween(0.75, 1.25);

  const fromCrown = middle.clone().sub(crown.center);
  const depth = Math.min(1, fromCrown.length() / crown.radius); // 0 in the middle of the crown
  const normal = fromCrown.normalize().lerp(UP, 0.3).normalize();
  const shade = (0.45 + 0.55 * depth) * (0.75 + 0.25 * Math.max(0, normal.y));

  const spray = sprays && sprays[Math.floor(random() * sprays.length)];
  const color = spray ? tintPhoto(tint, shade) : tintPainted(tint, shade);
  const first = shape.pointCount;
  for (const [u, v] of CORNERS) {
    const point = middle
      .clone()
      .addScaledVector(across, (u - 0.5) * width)
      .addScaledVector(upward, (v - 0.5) * width);
    shape.addPoint(point.toArray(), normal.toArray(), spray ? sprayUv(spray, u, v) : [u, v], color);
  }
  shape.addQuad(first, first + 1, first + 2, first + 3);
}

// The photograph has the colour already, so the tree's own is mixed towards white, less for autumn.
function tintPhoto({ hue, saturation, isAutumn }, shade) {
  return new THREE.Color()
    .setHSL(hue + randomBetween(-0.015, 0.015), saturation, 0.5)
    .lerp(WHITE, isAutumn ? 0.25 : 0.5)
    .multiplyScalar(shade * randomBetween(0.95, 1.15));
}

function tintPainted({ hue, saturation, light }, shade) {
  const ownHue = hue + randomBetween(-0.02, 0.02);
  return new THREE.Color().setHSL(ownHue, saturation, light * shade * randomBetween(0.85, 1.12));
}

function sprayUv([column, row], u, v) {
  return [(column + u) / SPRAY_COLUMNS, 1 - (row + 1 - v) / SPRAY_ROWS];
}
