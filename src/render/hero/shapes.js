// The shapes the figures are built from, and the joints that hold them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const FULL_TURN = Math.PI * 2;
const MERGED_ATTRIBUTES = ['position', 'normal', 'uv'];

export function createJoint(parent, x = 0, y = 0, z = 0) {
  const joint = new THREE.Group();
  joint.position.set(x, y, z);
  parent.add(joint);
  return joint;
}

// `at` is in metres, `turn` in radians.
export function addPiece(parent, geometry, material, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const piece = new THREE.Mesh(geometry, material);
  piece.position.set(...at);
  piece.rotation.set(...turn);
  piece.scale.set(...scale);
  piece.castShadow = true;
  piece.receiveShadow = true;
  parent.add(piece);
  return piece;
}

// A round shape from its outline, [radius, height] from top to bottom. Closed, its ends are capped; `start` and `sweep`
// (radians) make only a part of the way round.
export function createTurned(outline, sides, { isClosed = true, start = 0, sweep = FULL_TURN } = {}) {
  const rising = [...outline].sort((first, second) => first[1] - second[1]);
  if (isClosed) {
    const [bottom, top] = [rising[0][1], rising[rising.length - 1][1]];
    rising.unshift([0.0005, bottom - 0.002]);
    rising.push([0.0005, top + 0.002]);
  }
  const points = rising.map(([radius, height]) => new THREE.Vector2(radius, height));
  return new THREE.LatheGeometry(points, sides, start, sweep);
}

export const createSphere = (radius, sides = 14, rings = 10) => new THREE.SphereGeometry(radius, sides, rings);

// The top of a sphere, down to `reach` of the way to its bottom.
export function createDome(radius, sides, rings, reach) {
  return new THREE.SphereGeometry(radius, sides, rings, 0, FULL_TURN, 0, Math.PI * reach);
}

export const createCapsule = (radius, length, rings = 4, sides = 10) =>
  new THREE.CapsuleGeometry(radius, length, rings, sides);

export const createBox = (width, height, depth) => new THREE.BoxGeometry(width, height, depth);

export const createCylinder = (top, bottom, height, sides) => new THREE.CylinderGeometry(top, bottom, height, sides);

// A cylinder without its ends.
export const createTube = (top, bottom, height, sides) =>
  new THREE.CylinderGeometry(top, bottom, height, sides, 1, true);

export const createCone = (radius, height, sides) => new THREE.ConeGeometry(radius, height, sides);

export const createRing = (radius, thickness, rings, sides) => new THREE.TorusGeometry(radius, thickness, rings, sides);

// Joins a joint's pieces into one per material, to save draw calls. Hoods and beards stay apart: a helmet hides them.
export function mergePieces(joint) {
  const byMaterial = new Map();
  for (const piece of joint.children) {
    if (!piece.isMesh || piece.userData.hood || piece.userData.beard) continue;
    byMaterial.set(piece.material, [...(byMaterial.get(piece.material) ?? []), piece]);
  }
  for (const [material, pieces] of byMaterial) {
    if (pieces.length < 2) continue;
    addPiece(joint, mergeGeometries(pieces.map(bakePlace)), material);
    for (const piece of pieces) {
      joint.remove(piece);
      piece.geometry.dispose();
    }
  }
}

// A copy of a piece's geometry with its place, turn and size built in.
function bakePlace(piece) {
  piece.updateMatrix();
  const geometry = piece.geometry.index ? piece.geometry.toNonIndexed() : piece.geometry.clone();
  geometry.applyMatrix4(piece.matrix);
  for (const name of Object.keys(geometry.attributes)) {
    if (!MERGED_ATTRIBUTES.includes(name)) geometry.deleteAttribute(name);
  }
  return geometry;
}
