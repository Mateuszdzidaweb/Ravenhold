// Closed hands. The models have no finger bones: their hands are open in every clip, so a weapon across the palm looked
// as if it floated there. Once per model the fingers are bent round in the pose it is modelled in, and the weapon sits
// in the hollow of the fist. Worn gloves are bent the same way as they are put on.
//
// A hand's frame is read off the mesh itself, in the hand bone's own directions: +Y runs down the fingers, `thumbward`
// along the row of fingers towards the thumb, `palm` out of the palm (the way the fingertips already bend). `middle` is
// the middle of the fingers' row, `knuckles` the height they bend from, `unit` metres for one of the bone's units.
import * as THREE from 'three';

const THUMB_DEPTH = 0.035; // metres: a point this far out of the palm is the thumb, which is left alone
const THUMB_HEIGHT = 0.05; // metres either side of the knuckles
const FEWEST_POINTS = 60; // fewer, and the hand can't be read
const FURTHEST_BEND = 3.4; // radians
const DOWN_FINGERS = new THREE.Vector3(0, 1, 0);

// `fists`: how far each hand closes: the bone's name, and the radius of the bend in metres. Returns each hand's frame.
export function closeHands(model, fists) {
  const { scene } = model.gltf;
  const skins = [];
  scene.updateMatrixWorld(true);
  scene.traverse(part => {
    if (part.isSkinnedMesh) skins.push(part);
  });
  const hands = {};
  for (const [name, radius] of Object.entries(fists)) {
    const bone = skins[0].skeleton.bones.find(part => part.name === name);
    const unit = new THREE.Vector3().setFromMatrixScale(bone.matrixWorld).x * model.scale;
    const points = skins.map(skin => handPoints(skin, bone)?.points || []);
    const mostPoints = points.reduce((most, some) => (some.length > most.length ? some : most));
    if (mostPoints.length < FEWEST_POINTS) throw new Error(`Can't read the model's ${name}`);
    hands[name] = readHand(mostPoints, unit);
    for (const skin of skins) curlFingers(skin, bone, hands[name], radius);
  }
  return hands;
}

// the middle of the fist's hollow, in metres
export function fistMiddle({ middle, knuckles, palm, unit }, radius) {
  return new THREE.Vector3(middle.x, knuckles, middle.z).multiplyScalar(unit).addScaledVector(palm, radius);
}

// Moves a point by metres out of the palm, down the fingers and towards the thumb.
export function nudgeInHand(point, { palm, thumbward }, [outOfPalm, downFingers, toThumb]) {
  return point
    .addScaledVector(palm, outOfPalm)
    .addScaledVector(DOWN_FINGERS, downFingers)
    .addScaledVector(thumbward, toThumb);
}

// Bends a skinned mesh's fingers, once for each hand: the geometry is shared.
export function curlFingers(mesh, bone, hand, radius) {
  const { geometry } = mesh;
  geometry.userData.curled ||= {};
  if (geometry.userData.curled[bone.name]) return;
  geometry.userData.curled[bone.name] = true;
  const found = handPoints(mesh, bone);
  if (!found) return;
  const bend = createBend(hand, radius);
  const toHand = found.toHand;
  const fromHand = toHand.clone().invert();
  const turnToHand = new THREE.Matrix3().setFromMatrix4(toHand);
  const turnFromHand = new THREE.Matrix3().setFromMatrix4(fromHand);
  const { position, normal, tangent } = geometry.attributes;
  const directions = [normal, tangent].filter(Boolean);
  const direction = new THREE.Vector3();
  for (const { index, point } of found.points) {
    if (!bend(point)) continue;
    const { place, turn } = bend;
    place.applyMatrix4(fromHand);
    position.setXYZ(index, place.x, place.y, place.z);
    for (const attribute of directions) {
      direction.fromBufferAttribute(attribute, index).applyMatrix3(turnToHand).applyQuaternion(turn);
      direction.applyMatrix3(turnFromHand).normalize();
      attribute.setXYZ(index, direction.x, direction.y, direction.z);
    }
  }
  position.needsUpdate = true;
  for (const attribute of directions) attribute.needsUpdate = true;
  geometry.computeBoundingSphere();
  geometry.boundingBox = null;
}

// Returns a function that works out where a point of the hand goes. It returns false for one that stays; else the new
// place is in its `place`, and how far it turned in `turn`.
function createBend({ thumbward, palm, middle, knuckles, unit }, radiusInMetres) {
  const radius = radiusInMetres / unit;
  const axis = new THREE.Vector3(palm.z, 0, -palm.x); // turns the fingers towards the palm
  const centreX = middle.x + palm.x * radius;
  const centreZ = middle.z + palm.z * radius;
  const bend = point => {
    const downFinger = point.y - knuckles;
    if (downFinger <= 0) return false;
    const offX = point.x - middle.x;
    const offZ = point.z - middle.z;
    const depth = offX * palm.x + offZ * palm.z;
    const isThumb = depth > THUMB_DEPTH / unit && downFinger < THUMB_HEIGHT / unit;
    if (isThumb) return false;
    const along = offX * thumbward.x + offZ * thumbward.z;
    const fromCentre = radius - depth;
    const angle = Math.min(downFinger / radius, FURTHEST_BEND);
    const beyond = downFinger - radius * angle; // what is left of the finger past the bend
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    bend.place.set(
      centreX - palm.x * fromCentre * cosine + thumbward.x * along + palm.x * beyond * sine,
      knuckles + fromCentre * sine + beyond * cosine,
      centreZ - palm.z * fromCentre * cosine + thumbward.z * along + palm.z * beyond * sine,
    );
    bend.turn.setFromAxisAngle(axis, angle);
    return true;
  };
  bend.place = new THREE.Vector3();
  bend.turn = new THREE.Quaternion();
  return bend;
}

// The points of a skinned mesh that the bone moves, in the bone's own directions; `toHand` turns the mesh's into those.
function handPoints(mesh, bone) {
  const { skeleton, geometry } = mesh;
  const boneIndex = skeleton.bones.indexOf(bone);
  if (boneIndex < 0) return null;
  const toHand = new THREE.Matrix4().multiplyMatrices(skeleton.boneInverses[boneIndex], mesh.bindMatrix);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const points = [];
  for (let index = 0; index < position.count; index++) {
    let weight = 0;
    for (let slot = 0; slot < 4; slot++) {
      if (skinIndex.getComponent(index, slot) === boneIndex) weight += skinWeight.getComponent(index, slot);
    }
    if (weight < 0.5) continue;
    points.push({ index, point: new THREE.Vector3().fromBufferAttribute(position, index).applyMatrix4(toHand) });
  }
  return { toHand, points };
}

function readHand(points, unit) {
  const tip = points.reduce((furthest, { point }) => Math.max(furthest, point.y), -Infinity);
  // those between two distances (metres) from the fingertips
  const between = (far, near) =>
    points.filter(({ point }) => point.y > tip - far / unit && point.y <= tip - near / unit);
  const fingers = between(0.065, 0.035); // the thumb ends lower down
  const middle = new THREE.Vector3(mean(fingers, point => point.x), 0, mean(fingers, point => point.z));
  const thumbward = longAxis(fingers, middle);
  const palm = new THREE.Vector3(-thumbward.z, 0, thumbward.x);
  const along = (point, axis) => (point.x - middle.x) * axis.x + (point.z - middle.z) * axis.z;

  const tips = between(0.035, 0);
  const bendsAway = mean(tips, point => along(point, palm)) - mean(fingers, point => along(point, palm)) < 0;
  if (bendsAway) palm.negate();

  const knuckles = tip - 0.105 / unit;
  const thumb = points.filter(
    ({ point }) => Math.abs(point.y - knuckles) < THUMB_HEIGHT / unit && along(point, palm) > THUMB_DEPTH / unit,
  );
  if (thumb.length && mean(thumb, point => along(point, thumbward)) < 0) thumbward.negate();
  return { thumbward, palm, middle, knuckles, unit };
}

// the way the points spread furthest, level with the hand
function longAxis(points, middle) {
  let spreadX = 0;
  let spreadZ = 0;
  let together = 0;
  for (const { point } of points) {
    const x = point.x - middle.x;
    const z = point.z - middle.z;
    spreadX += x ** 2;
    spreadZ += z ** 2;
    together += x * z;
  }
  const angle = 0.5 * Math.atan2(2 * together, spreadX - spreadZ);
  return new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
}

const mean = (points, read) => points.reduce((sum, { point }) => sum + read(point), 0) / Math.max(1, points.length);
