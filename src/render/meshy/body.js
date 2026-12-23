// A figure's body: the model's skinned mesh with its own bones and materials, and a soft shadow at its feet.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createGroundShadow } from '../hero/ground-shadow.js';
import { addRim } from '../hero/rim-light.js';
import { polish } from './polish.js';

// The camera looks down from high up, where a true-size head in a hood shrank to a dot.
const HEAD_SCALE = 1.07;
const SPINE = ['Spine02', 'Spine01', 'Spine']; // from the chest down

// `dressMaterial`: what the figure adds to each of its materials. `shadowSize`: metres.
export function createBody(model, { dressMaterial, shadowSize }) {
  const root = new THREE.Group();
  const body = cloneSkinned(model.gltf.scene);
  body.scale.setScalar(model.scale);
  root.add(body);

  const bones = {};
  const materials = [];
  body.traverse(part => {
    if (part.isBone) bones[part.name] ??= part;
    if (!part.isMesh) return;
    part.material = addRim(polish(dressMaterial(part.material.clone())));
    materials.push(part.material);
    part.frustumCulled = false;
    part.castShadow = true;
    part.receiveShadow = true;
  });

  const { patch } = createGroundShadow();
  patch.scale.setScalar(shadowSize);
  root.add(patch);

  // Something to hang things on, in metres whatever the bone's own scale.
  function addHolder(bone) {
    const holder = new THREE.Group();
    holder.scale.setScalar(1 / (model.scale * scaleWithin(bone, body)));
    bone.add(holder);
    return holder;
  }

  // How far off the ground the game has him, in metres.
  function setHeight(height) {
    body.position.y = height - model.minY * model.scale;
  }

  // Radians to his left from where the game has him facing.
  function setTurn(angle) {
    body.rotation.y = (model.yaw || 0) + angle;
  }

  // After the clips, which may set it too.
  function enlargeHead() {
    bones.Head.scale.setScalar(HEAD_SCALE);
  }

  setHeight(0);
  const spine = SPINE.map(name => bones[name]);
  return { root, body, bones, spine, materials, addHolder, setHeight, setTurn, enlargeHead };
}

// The scale from `ancestor` down to `object`: the bones carry scales of 0.01.
export function scaleWithin(object, ancestor) {
  let scale = 1;
  for (let part = object; part !== ancestor; part = part.parent) {
    scale *= part.scale.x;
  }
  return scale;
}
