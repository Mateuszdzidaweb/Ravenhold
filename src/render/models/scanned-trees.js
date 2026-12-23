// Dark fantasy's scanned trees: trunk and boughs as they are, the crown baked into leaf cards
// (tools/polyhaven_trees.py).
import * as THREE from 'three';
import { loadModelFile } from './gltf-loader.js';
import { bakeParts } from './scans.js';

export const SCANNED_TREES = ['island_tree_01', 'island_tree_02', 'tree_small_02'];

const FOOT = 0.3; // metres: the part of the trunk whose middle is where the tree stands
const UP = new THREE.Vector3(0, 1, 0);

// Returns { wood: [{ geo, mat }], cards, atlas, h }, standing where the trunk meets the ground. `h`: its height.
export async function loadScannedTree(id) {
  const [{ scene }, atlas] = await Promise.all([
    loadModelFile(`/models/phtrees/${id}.glb`),
    new THREE.TextureLoader().loadAsync(`/models/phtrees/${id}.webp`),
  ]);
  const { parts, box } = bakeParts(scene);
  const isCards = part => part.mat.name.endsWith('_cards');
  const wood = parts.filter(part => !isCards(part)).map(({ geo, mat }) => ({ geo, mat }));
  const cards = parts.find(isCards).geo;

  const foot = findFoot(wood, box.min.y);
  for (const { geo } of parts) {
    geo.translate(-foot.x, -box.min.y, -foot.z);
  }
  dropAlpha(cards);
  faceOutOfCrown(cards);
  turnInsideOut(cards);

  atlas.flipY = false;
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 4;
  return { wood, cards, atlas, h: box.max.y - box.min.y };
}

function findFoot(wood, ground) {
  const foot = { x: 0, z: 0 };
  let count = 0;
  for (const { geo } of wood) {
    const { position } = geo.attributes;
    for (let index = 0; index < position.count; index++) {
      if (position.getY(index) >= ground + FOOT) continue;
      foot.x += position.getX(index);
      foot.z += position.getZ(index);
      count++;
    }
  }
  return { x: foot.x / count, z: foot.z / count };
}

// Colours of red, green and blue only, like the other trees' leaves, so that they can be drawn together.
function dropAlpha(cards) {
  const { color } = cards.attributes;
  if (color.itemSize !== 4) return;
  const colors = new Float32Array(color.count * 3);
  for (let index = 0; index < color.count; index++) {
    colors[index * 3] = color.getX(index);
    colors[index * 3 + 1] = color.getY(index);
    colors[index * 3 + 2] = color.getZ(index);
  }
  cards.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// Every card is lit as if the crown were one round thing, as the trees built in code are (nature/leaf-cards.js).
function faceOutOfCrown(cards) {
  cards.computeBoundingBox();
  const middle = cards.boundingBox.getCenter(new THREE.Vector3());
  const { position, normal } = cards.attributes;
  const outward = new THREE.Vector3();
  for (let index = 0; index < position.count; index++) {
    outward.fromBufferAttribute(position, index).sub(middle).normalize().lerp(UP, 0.3).normalize();
    normal.setXYZ(index, outward.x, outward.y, outward.z);
  }
}

// They are baked with their backs to the outside.
function turnInsideOut({ index: corners }) {
  for (let first = 0; first < corners.count; first += 3) {
    const second = corners.getX(first + 1);
    corners.setX(first + 1, corners.getX(first + 2));
    corners.setX(first + 2, second);
  }
}
