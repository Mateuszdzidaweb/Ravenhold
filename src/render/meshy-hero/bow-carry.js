// The bow in his hand while he fights and on his back while he doesn't. Some seconds after his last shot, skill, roll
// or hit he reaches back over his shoulder (STOW in moves.js) and the weapon swings in an arc onto his back. The next
// shot swings it back into his hand under the draw, so the arrow isn't held back. The warrior's weapons have their own
// version (back-carry.js).
import * as THREE from 'three';

const CALM_SECONDS = 5;
const REACH_SECONDS = 0.12; // his hand sets off before the weapon does
const STOW_SECONDS = 0.45;
const DRAW_SECONDS = 0.16;
const ARC_HEIGHT = 0.3; // metres over the middle of the way

// On his back, in metres from the upper spine. A crossbow keeps upright whichever way he bends.
const CROSSBOW_TILT = 0.45; // radians
const CROSSBOW_PLACE = new THREE.Vector3(-0.04, -0.12, -0.22);
const CROSSBOW_ROTATION = tiltedRotation(CROSSBOW_TILT);
// A bow follows his back, over the quiver.
const BOW_PLACE = new THREE.Vector3(-0.09, 0.17, -0.265);
const BOW_ROTATION = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.15, 0, -0.77));
const ONE = new THREE.Vector3(1, 1, 1);

// Reused every frame.
const matrix = new THREE.Matrix4();
const grip = new THREE.Matrix4();
const handPosition = new THREE.Vector3();
const handRotation = new THREE.Quaternion();
const handScale = new THREE.Vector3();
const backPosition = new THREE.Vector3();
const backRotation = new THREE.Quaternion();
const arcTop = new THREE.Vector3();
const offset = new THREE.Vector3();

// `handHolder`: what hangs in his hand, in metres. `upperSpine`: the bone, still in the pose he is modelled in.
export function createBowCarry({ root, handHolder, upperSpine }) {
  const backHolder = new THREE.Group();
  root.add(backHolder);
  const restInverse = upperSpine.getWorldQuaternion(new THREE.Quaternion()).invert();
  let isStowed = true;
  let isAlwaysInHand = false;
  let onBack = 1; // 0 in his hand, 1 on his back
  let delay = 0;
  let calmSeconds = CALM_SECONDS;

  function draw() {
    isStowed = false;
    delay = 0;
    stayReady();
  }

  function stayReady() {
    calmSeconds = 0;
  }

  // The character window's figure never puts it away.
  function keepInHand() {
    isAlwaysInHand = true;
    isStowed = false;
    onBack = 0;
  }

  // Returns true as he starts to put the weapon away.
  function update(seconds, isBusy) {
    if (isAlwaysInHand) return false;
    calmSeconds += seconds;
    const isPuttingAway = !isStowed && !isBusy && calmSeconds > CALM_SECONDS;
    if (isPuttingAway) {
      isStowed = true;
      delay = REACH_SECONDS;
    }
    if (delay > 0) delay -= seconds;
    else if (isStowed) onBack = Math.min(1, onBack + seconds / STOW_SECONDS);
    else onBack = Math.max(0, onBack - seconds / DRAW_SECONDS);
    return isPuttingAway;
  }

  // `place`: where the weapon sits in his hand (bow-hand.js).
  function placeWeapon(weapon, kind, place) {
    if (onBack <= 0) {
      if (weapon.parent !== handHolder) handHolder.add(weapon);
      weapon.position.copy(place.position);
      weapon.quaternion.copy(place.rotation);
      weapon.scale.setScalar(1);
      return;
    }
    readHand(place);
    readBack(kind);
    const share = THREE.MathUtils.smoothstep(onBack, 0, 1);
    const left = 1 - share;
    arcTop.addVectors(handPosition, backPosition).multiplyScalar(0.5);
    arcTop.y += ARC_HEIGHT;
    weapon.position.copy(handPosition).multiplyScalar(left * left);
    weapon.position.addScaledVector(arcTop, 2 * left * share);
    weapon.position.addScaledVector(backPosition, share * share);
    weapon.quaternion.slerpQuaternions(handRotation, backRotation, share);
    weapon.scale.copy(handScale);
    if (weapon.parent !== backHolder) backHolder.add(weapon);
  }

  function readHand(place) {
    handHolder.updateWorldMatrix(true, false);
    grip.compose(place.position, place.rotation, ONE);
    matrix.copy(root.matrixWorld).invert().multiply(handHolder.matrixWorld).multiply(grip);
    matrix.decompose(handPosition, handRotation, handScale);
  }

  function readBack(kind) {
    root.worldToLocal(upperSpine.getWorldPosition(backPosition));
    if (kind === 'crossbow') {
      backPosition.add(CROSSBOW_PLACE);
      backRotation.copy(CROSSBOW_ROTATION);
      return;
    }
    matrix.copy(root.matrixWorld).invert().multiply(upperSpine.matrixWorld);
    grip.extractRotation(matrix);
    backRotation.setFromRotationMatrix(grip).multiply(restInverse);
    backPosition.add(offset.copy(BOW_PLACE).applyQuaternion(backRotation));
    backRotation.multiply(BOW_ROTATION);
  }

  return {
    draw,
    stayReady,
    keepInHand,
    update,
    placeWeapon,
    get isStowed() {
      return isStowed;
    },
    get isOnBack() {
      return onBack === 1;
    },
  };
}

function tiltedRotation(tilt) {
  const up = new THREE.Vector3(Math.sin(tilt), Math.cos(tilt), 0);
  const ahead = new THREE.Vector3(0, 0, 1);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, ahead), up, ahead);
  return new THREE.Quaternion().setFromRotationMatrix(basis);
}
