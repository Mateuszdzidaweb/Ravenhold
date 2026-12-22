// The warrior's weapon and shield on his back while he isn't fighting. After a few calm seconds each hand reaches over
// its shoulder and hangs its item on the upper back; the next blow swings them back into his hands. Once hung they are
// children of the chest bone, and only the tilt of his back is followed each frame. The archer's bow has its own
// version in meshy-hero.js.
import * as THREE from 'three';

const CALM_SECONDS = 5;
const STOW_SECONDS = 1.3;
const DRAW_SECONDS = 0.16; // under the plain blow's 0.25 s draw-back, so the blade is in his hand when it lands
const ARM_RETURN_SECONDS = 0.12;

// Positions are metres from the chest bone in his own directions: +X his left, +Y up, +Z the way he faces.
// How far his back stands out behind the chest bone, measured.
export const BACK_DEPTH = { ordinary: 0.2, setArmour: 0.22 };
const WEAPON_GRIP = new THREE.Vector2(-0.25, 0.24);
const WEAPON_TILT = 0.55; // from the right shoulder down to the left hip
const SHIELD_CENTRE = new THREE.Vector2(0, -0.22);
// A guard or a maul's head may sink this far into the hollows beside the shoulder blade and the hip, so that the blade
// or the haft lies on the back itself.
const HOLLOW_DEPTH = 0.12;
const GAP_FOR_WEAPON = 0.03; // the blade lies between his back and the shield
const RIM_WRAP = 0.5; // how much of a shield's hollow his back fills, its rim reaching round his sides

// `start` and `end` are shares of STOW_SECONDS; `over` is the point the item passes on its way round the shoulder, and
// `flip` how far back it is tipped there, so a blade swings behind his head and not through it.
const WEAPON_PATH = { start: 0, end: 0.75, over: new THREE.Vector3(-0.42, 0.5, -0.12), flip: 2.4 };
const SHIELD_PATH = { start: 0.25, end: 1, over: new THREE.Vector3(0.5, 0.2, -0.25), flip: 0 };
const RIGHT_REACH = new THREE.Vector3(-0.24, 0.24, -0.18);
const LEFT_REACH = new THREE.Vector3(0.24, 0.2, -0.16);

const SIDEWAYS = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const smoothstep = THREE.MathUtils.smoothstep;

// Reused every frame.
const inverse = new THREE.Matrix4();
const matrix = new THREE.Matrix4();
const handPosition = new THREE.Vector3();
const handRotation = new THREE.Quaternion();
const tipped = new THREE.Quaternion();
const turn = new THREE.Quaternion();
const parentRotation = new THREE.Quaternion();
const boneRotation = new THREE.Quaternion();
const itemScale = new THREE.Vector3();
const shoulder = new THREE.Vector3();
const elbow = new THREE.Vector3();
const hand = new THREE.Vector3();
const target = new THREE.Vector3();
const newElbow = new THREE.Vector3();
const along = new THREE.Vector3();
const outward = new THREE.Vector3();
const jointPosition = new THREE.Vector3();
const from = new THREE.Vector3();
const to = new THREE.Vector3();

// `backHolder` hangs on the chest bone, in metres; `bone` finds a bone by name.
export function createBackCarry(backHolder, bone) {
  const followBack = backFollower(backHolder, bone('Hips'));
  const arms = {
    right: armOf(bone, 'Right', -1, RIGHT_REACH),
    left: armOf(bone, 'Left', 1, LEFT_REACH),
  };
  const items = { weapon: null, shield: null };
  let stowed = true;
  let alwaysInHand = false;
  let calmSeconds = CALM_SECONDS;
  let clock = STOW_SECONDS;
  let backDepth = BACK_DEPTH.ordinary;

  function setItems(weapon, shield) {
    items.weapon = weapon && createItem(weapon, WEAPON_PATH, weaponOnBack(weapon));
    items.shield = shield && createItem(shield, SHIELD_PATH, shieldOnBack(shield, !!weapon));
    for (const item of Object.values(items)) {
      if (!item) continue;
      item.onBack = stowed ? 1 : 0;
      item.back.position.z = -backDepth - item.back.standsOff;
      placeItem(item, backHolder);
    }
  }

  // Thicker armour pushes the items out.
  function setBackDepth(depth) {
    if (depth === backDepth) return;
    backDepth = depth;
    for (const item of Object.values(items)) {
      if (!item) continue;
      item.back.position.z = -backDepth - item.back.standsOff;
      placeItem(item, backHolder);
    }
  }

  function draw() {
    calmSeconds = 0;
    stowed = false;
  }

  // The character window's figure shows its weapons in hand.
  function keepInHand() {
    alwaysInHand = true;
    draw();
    for (const item of Object.values(items)) {
      if (!item) continue;
      item.onBack = 0;
      placeItem(item, backHolder);
    }
  }

  function update(seconds, isBusy) {
    if (alwaysInHand) return;
    calmSeconds += seconds;
    if (!stowed && !isBusy && calmSeconds > CALM_SECONDS) {
      stowed = true;
      clock = 0;
    }
    followBack();
    if (stowed && clock >= STOW_SECONDS) return;
    clock += seconds;
    moveItem(items.weapon, arms.right, seconds);
    moveItem(items.shield, arms.left, seconds);
  }

  function moveItem(item, arm, seconds) {
    if (!item) return;
    if (stowed) {
      const progress = THREE.MathUtils.clamp((clock / STOW_SECONDS - item.path.start) / stowShare(item.path), 0, 1);
      arm.reach = smoothstep(progress, 0, 0.5) * (1 - smoothstep(progress, 0.55, 1));
      item.onBack = smoothstep(progress, 0.12, 0.55);
    } else {
      arm.reach = Math.max(0, arm.reach - seconds / ARM_RETURN_SECONDS);
      item.onBack = Math.max(0, item.onBack - seconds / DRAW_SECONDS);
    }
    if (arm.reach > 0) reachBack(arm, backHolder);
    const isResting = item.onBack === item.placedAt && (item.onBack === 0 || item.onBack === 1);
    if (!isResting) placeItem(item, backHolder);
  }

  return {
    setItems,
    setBackDepth,
    draw,
    keepInHand,
    update,
    get inHand() {
      return !stowed;
    },
    get weaponInHand() {
      return items.weapon?.onBack === 0;
    },
  };
}

const stowShare = path => path.end - path.start;

// The holder has his own directions (he faces +Z in the pose he is modelled in, read here), tipped each frame to the
// line from his chest to his hips: his back bends as he stands, walks and runs, and the items stay flat against it.
function backFollower(backHolder, hips) {
  const chest = backHolder.parent;
  chest.updateWorldMatrix(true, false);
  const upright = chest.getWorldQuaternion(new THREE.Quaternion()).invert();
  const toUpright = upright.clone().invert();

  return () => {
    hips.updateWorldMatrix(true, false);
    chest.updateWorldMatrix(true, false);
    jointPosition.setFromMatrixPosition(hips.matrixWorld);
    chest.worldToLocal(jointPosition).applyQuaternion(toUpright);
    const bend = Math.atan2(-jointPosition.z, -jointPosition.y);
    backHolder.quaternion.copy(upright).multiply(turn.setFromAxisAngle(SIDEWAYS, bend));
  };
}

function createItem(object, path, back) {
  return {
    object,
    path,
    back,
    hand: { holder: object.parent, position: object.position.clone(), rotation: object.quaternion.clone() },
    onBack: 0, // 0 in his hand, 1 on his back
    placedAt: null,
  };
}

// ---------------------------------------------------------------- where the items hang

// The model's own size: its grip or centre at the origin, a blade along +Y and flat to Z, a shield's face to +Z.
const sizeOf = object => new THREE.Box3().setFromObject(object.children[0].clone());

function weaponOnBack(object) {
  return {
    position: new THREE.Vector3(WEAPON_GRIP.x, WEAPON_GRIP.y, 0),
    standsOff: Math.max(0, sizeOf(object).max.z - HOLLOW_DEPTH),
    rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI + WEAPON_TILT)),
  };
}

function shieldOnBack(object, isOverWeapon) {
  const hollow = -sizeOf(object).min.z;
  return {
    position: new THREE.Vector3(SHIELD_CENTRE.x, SHIELD_CENTRE.y, 0),
    standsOff: hollow * (1 - RIM_WRAP) + (isOverWeapon ? GAP_FOR_WEAPON : 0),
    rotation: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0)),
  };
}

function placeItem(item, backHolder) {
  const { object, back, onBack } = item;
  item.placedAt = onBack;
  if (onBack === 0) {
    item.hand.holder.add(object);
    object.position.copy(item.hand.position);
    object.quaternion.copy(item.hand.rotation);
    return;
  }
  if (object.parent !== backHolder) backHolder.add(object);
  object.position.copy(back.position);
  object.quaternion.copy(back.rotation);
  if (onBack < 1) placeBetween(item, backHolder);
}

// On the way: along a curve from the moving hand, past the `over` point, to the back.
function placeBetween({ object, hand: grip, back, path, onBack }, backHolder) {
  backHolder.updateWorldMatrix(true, false);
  grip.holder.updateWorldMatrix(true, false);
  matrix.compose(grip.position, grip.rotation, ONE).premultiply(grip.holder.matrixWorld);
  matrix.premultiply(inverse.copy(backHolder.matrixWorld).invert());
  matrix.decompose(handPosition, handRotation, itemScale);

  const left = 1 - onBack;
  object.position.copy(handPosition).multiplyScalar(left * left);
  object.position.addScaledVector(path.over, 2 * left * onBack);
  object.position.addScaledVector(back.position, onBack * onBack);

  turn.setFromAxisAngle(SIDEWAYS, path.flip * (1 - smoothstep(onBack, 0.4, 1)));
  tipped.multiplyQuaternions(turn, back.rotation);
  object.quaternion.slerpQuaternions(handRotation, tipped, smoothstep(onBack, 0, 0.6));
}

// ---------------------------------------------------------------- the reaching arm

function armOf(bone, side, outwardX, reachTo) {
  return {
    upper: bone(`${side}Arm`),
    fore: bone(`${side}ForeArm`),
    hand: bone(`${side}Hand`),
    elbowOut: new THREE.Vector3(outwardX, 0.9, 0.35).normalize(),
    reachTo,
    reach: 0, // 0 as the clip has it, 1 with the hand behind the shoulder
  };
}

// Lifts the hand from where the clip holds it, round the side, to the spot behind the shoulder: the elbow is placed
// from the two bones' lengths, then each bone is turned towards the next joint.
function reachBack(arm, backHolder) {
  arm.hand.updateWorldMatrix(true, false);
  backHolder.updateWorldMatrix(true, false);
  shoulder.setFromMatrixPosition(arm.upper.matrixWorld);
  elbow.setFromMatrixPosition(arm.fore.matrixWorld);
  hand.setFromMatrixPosition(arm.hand.matrixWorld);
  const upperLength = shoulder.distanceTo(elbow);
  const foreLength = elbow.distanceTo(hand);

  aimHand(arm, backHolder);
  along.subVectors(target, shoulder);
  const distance = THREE.MathUtils.clamp(
    along.length(),
    Math.abs(upperLength - foreLength) + 0.01,
    upperLength + foreLength - 0.01,
  );
  along.normalize();
  target.copy(shoulder).addScaledVector(along, distance);

  aimElbow(arm, backHolder);
  const alongUpper = (upperLength ** 2 - foreLength ** 2 + distance ** 2) / (2 * distance);
  const elbowHeight = Math.sqrt(Math.max(0, upperLength ** 2 - alongUpper ** 2));
  newElbow.copy(shoulder).addScaledVector(along, alongUpper).addScaledVector(outward, elbowHeight);

  turnBone(arm.upper, arm.fore, newElbow);
  turnBone(arm.fore, arm.hand, target);
}

// Leaves the hand's place on its way in `target`.
function aimHand(arm, backHolder) {
  const left = 1 - arm.reach;
  const side = Math.sign(arm.reachTo.x);
  target.copy(hand).multiplyScalar(left * left);
  target.addScaledVector(from.set(side * 0.55, 0.15, 0.2).applyMatrix4(backHolder.matrixWorld), 2 * left * arm.reach);
  target.addScaledVector(from.copy(arm.reachTo).applyMatrix4(backHolder.matrixWorld), arm.reach ** 2);
}

// Leaves the direction the elbow bends to in `outward`: the clip's own at first, up and out as the arm rises.
function aimElbow(arm, backHolder) {
  outward.subVectors(elbow, shoulder);
  outward.addScaledVector(along, -outward.dot(along)).normalize();
  from.copy(arm.elbowOut).transformDirection(backHolder.matrixWorld);
  outward.lerp(from, smoothstep(arm.reach, 0, 0.6));
  outward.addScaledVector(along, -outward.dot(along)).normalize();
}

function turnBone(bone, nextBone, aim) {
  bone.updateWorldMatrix(true, false);
  nextBone.updateWorldMatrix(false, false);
  from.setFromMatrixPosition(bone.matrixWorld);
  to.subVectors(aim, from).normalize();
  from.subVectors(jointPosition.setFromMatrixPosition(nextBone.matrixWorld), from).normalize();
  turn.setFromUnitVectors(from, to);
  bone.parent.getWorldQuaternion(parentRotation);
  boneRotation.multiplyQuaternions(parentRotation, bone.quaternion);
  bone.quaternion.copy(parentRotation.invert()).multiply(turn).multiply(boneRotation);
  bone.updateWorldMatrix(false, true);
}
