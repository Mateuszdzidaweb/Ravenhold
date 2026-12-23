// What the farm's people carry and work with: an axe, a bucket, a crate and logs. Each figure has them all, hidden but
// for the one it needs. They are scanned models the world uses too, or a plain box and logs, so their shapes and
// materials are shared and never freed with the figure.
import * as THREE from 'three';
import { MODELS } from '../../models.js';
import { findRightHand } from '../../models/figures/bones.js';

const BARK = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 });
const PLANKS = new THREE.MeshStandardMaterial({ color: 0x6a5238, roughness: 0.9 });
const LOG = new THREE.CylinderGeometry(0.07, 0.07, 0.62, 7).rotateZ(Math.PI / 2);
const CRATE = new THREE.BoxGeometry(0.5, 0.32, 0.36);

const IN_ARMS = [0, 1, 0.3]; // metres from the feet

// Returns show(name): shows that one ('axe', 'bucket', 'crate' or 'logs') and hides the others; all, without a name.
export function addCarriedThings({ root, body }) {
  const things = { crate: createCrate(), logs: createLogs() };
  root.add(things.crate, things.logs);
  const hand = findRightHand(body);
  if (hand) Object.assign(things, addToHand(root, hand));

  const show = name => {
    for (const [thingName, thing] of Object.entries(things)) {
      thing.visible = thingName === name;
    }
  };
  show(null);
  return show;
}

function createCrate() {
  const crate = new THREE.Group();
  crate.add(createScanned('wooden_crate_01', 0.27) || createPart(CRATE, PLANKS));
  crate.position.set(...IN_ARMS);
  return crate;
}

function createLogs() {
  const logs = new THREE.Group();
  const places = [
    [-0.07, 0],
    [0.07, 0],
    [0, 0.12],
  ];
  for (const [x, y] of places) {
    const log = createPart(LOG, BARK);
    log.position.set(x, y, 0);
    logs.add(log);
  }
  logs.position.set(...IN_ARMS);
  return logs;
}

// The axe and the bucket, those that have loaded.
function addToHand(root, hand) {
  root.updateMatrixWorld(true);
  const metre = 1 / hand.getWorldScale(new THREE.Vector3()).x; // the bones shrink what hangs on them
  const things = {};
  const axe = createScanned('wooden_axe_03', 0.8, { standsOnEnd: true });
  if (axe) {
    // the handle through the fist, gripped near its end, the head forward of the hand
    axe.position.set(0, -0.12, 0);
    things.axe = new THREE.Group().add(axe);
    things.axe.position.set(0, 0.08 * metre, 0.02 * metre);
    things.axe.rotation.z = Math.PI / 2;
  }
  const bucket = createScanned('wooden_bucket_01', 0.32);
  if (bucket) {
    // a hand bone's y runs out along the fingers: the bucket hangs from them, upside down to the bone
    bucket.position.set(0, 0.4, 0.02);
    bucket.rotation.x = Math.PI;
    things.bucket = new THREE.Group().add(bucket);
  }
  for (const thing of Object.values(things)) {
    thing.scale.setScalar(metre);
    hand.add(thing);
  }
  return things;
}

// A scanned model `height` metres high, centred, with its foot at 0; null if it hasn't loaded. A scan's parts are its
// variants: this is the first. `standsOnEnd`: put upright, for one that lies flat in its scan.
function createScanned(id, height, { standsOnEnd = false } = {}) {
  const variant = MODELS.ph[id]?.[0];
  if (!variant) return null;
  variant.geo.computeBoundingBox();
  const { min } = variant.geo.boundingBox;
  const size = variant.geo.boundingBox.getSize(new THREE.Vector3());
  const middle = variant.geo.boundingBox.getCenter(new THREE.Vector3());
  const upAxis = standsOnEnd ? findLongestAxis(size) : 'y';

  const part = createPart(variant.geo, variant.mat);
  part.position.copy(middle).negate();
  part.position[upAxis] = -min[upAxis];
  const upright = new THREE.Group().add(part);
  if (upAxis === 'x') upright.rotation.z = Math.PI / 2;
  if (upAxis === 'z') upright.rotation.x = -Math.PI / 2;
  upright.scale.setScalar(height / size[upAxis]);
  return new THREE.Group().add(upright);
}

function findLongestAxis({ x, y, z }) {
  if (x >= y && x >= z) return 'x';
  return z >= y ? 'z' : 'y';
}

function createPart(geometry, material) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.userData.sharedMat = true;
  return mesh;
}
