// A creature or a townsperson from a model with a skeleton. It has the same methods as the figures drawn in code
// (render/characters.js), so the game needn't know which it has.
import * as THREE from 'three';
import { clone as cloneWithSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MODELS } from '../../models.js';
import { findLeftHand, findRightHand, scaleWithin } from './bones.js';
import { ClipPlayer } from './clip-player.js';
import { FightMotion } from './fight-motion.js';
import { Gait } from './gait.js';
import { createSabre, createSmithsHammer, putInHand } from './held-items.js';
import { HitFlash } from './hit-flash.js';
import { createOwnMaterials } from './materials.js';
import { findFigureModel } from './stand-ins.js';
import { keepWalksInPlace } from './walk-clips.js';

const WITH_SABRE = new Set(['bandit', 'lapidary']); // their models come empty-handed
const HEIGHT = 1.7; // metres, of a model that doesn't say
const ATTACK_SPEED = 1.25;
const ATTACK_TIME = 0.8; // seconds, without a clip for it

// `holdsHammer`: the smith at his anvil. `fitsStride`: walks at the pace its clip was made for (see walk-clips.js).
// Returns null if no model for this kind has loaded.
export function createModelFigure(kind, { holdsHammer = false, fitsStride = false } = {}) {
  const found = findFigureModel(kind, MODELS.characters);
  if (!found) return null;
  const { model, modelId, size } = found;
  const { root, body } = createBody(model, size);
  const materials = createOwnMaterials(body, found);
  const muzzle = addMuzzle(root, body);
  fillHand(body, model, { hasSabre: WITH_SABRE.has(modelId), holdsHammer });

  keepWalksInPlace(model);
  const clips = new ClipPlayer(body, model.gltf.animations);
  const gait = new Gait(clips, model, { size, fitsStride });
  const motion = new FightMotion(body, {
    height: model.height || HEIGHT,
    isFourLegged: Boolean(model.gait),
    attackTime: (clips.durationOf('attack') || ATTACK_TIME) / ATTACK_SPEED,
  });
  const hitFlash = new HitFlash(materials);

  return {
    root,
    body,
    muzzle,
    state: { phase: 0 },
    skinned: true,
    prepareAttack: event => motion.prepareAttack(event),
    cancelAttack: () => motion.cancelAttack(),
    swing(event) {
      clips.playOnce('attack', ATTACK_SPEED);
      motion.swing(event);
    },
    shoot: () => clips.playOnce('attack', 1.6),
    roar: () => clips.playOnce('roar', 1.1), // a bear that has seen you
    hurt() {
      hitFlash.startRed();
      motion.flinch();
      if (!clips.once) clips.playOnce('hit', 1.2);
    },
    flash: () => hitFlash.startWhite(),
    setDead(isDead) {
      if (isDead === clips.isDead) return;
      if (isDead) {
        clips.die();
        motion.die(clips.has('death'));
      } else {
        clips.revive();
        motion.revive();
      }
    },
    setSit() {},
    setIdle: name => gait.setStandingClip(name),
    setWalk: name => gait.setWalkingClip(name),
    // `speed`: metres a second. `isFighting`: the server says so.
    update(dt, speed, isFighting = false) {
      const { isDead } = clips;
      gait.follow(speed, dt);
      if (!isDead) gait.playClip(motion.fighting);
      motion.update(dt, { isFighting, speed: gait.speed, isDead });
      hitFlash.update(dt);
      clips.update(dt);
    },
    // Frees what this figure made for itself; the model's shapes and pictures stay.
    dispose() {
      clips.dispose();
      root.traverse(freePart);
    },
  };
}

function createBody(model, size) {
  const root = new THREE.Group();
  const body = cloneWithSkeleton(model.gltf.scene);
  root.scale.setScalar(size);
  body.scale.setScalar(model.scale);
  body.position.y = -model.minY * model.scale;
  body.rotation.y = model.yaw || 0;
  body.traverse(part => {
    if (part.isMesh) part.frustumCulled = false; // three.js can't tell where its bones have taken it
  });
  root.add(body);
  return { root, body };
}

// Where its shots come from: the left hand, or in front of the chest.
function addMuzzle(root, body) {
  const muzzle = new THREE.Object3D();
  const hand = findLeftHand(body);
  if (hand) {
    hand.add(muzzle);
  } else {
    muzzle.position.set(0, 1.35, 0.5);
    root.add(muzzle);
  }
  return muzzle;
}

function fillHand(body, model, { hasSabre, holdsHammer }) {
  const hand = findRightHand(body);
  if (!hand) return;
  const handScale = model.scale * scaleWithin(body, hand);
  if (hasSabre) putInHand(hand, createSabre(), handScale);
  if (holdsHammer) putInHand(hand, createSmithsHammer(), handScale);
}

function freePart(part) {
  if (part.isSkinnedMesh) part.skeleton?.dispose();
  if (!part.isMesh) return;
  if (part.userData.ownGeo) part.geometry.dispose();
  if (!part.userData.sharedMat) part.material.dispose();
}
