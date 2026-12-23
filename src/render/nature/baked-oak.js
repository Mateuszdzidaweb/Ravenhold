// Dark fantasy's oaks: scanned trees whose crowns were baked into leaf cards (tools/polyhaven_trees.py). Which one, and
// how it is turned, comes from the place. The birches keep their white bark and the pines, which looked flat baked this
// way, their needles.
import * as THREE from 'three';
import { Batch } from '../builder.js';
import { hashOf } from './noise.js';
import { createLeaves } from './tree-materials.js';

const KINDS = ['island_tree_01', 'island_tree_02', 'tree_small_02'];
const HEIGHT = 6.8; // metres, for a tree of size 1
const BRIGHTNESS = 1.1;
const DEPTH_CONTRAST = 1.8; // cards deep in the crown are darker than they were baked

const UP = new THREE.Vector3(0, 1, 0);
const WHITE = new THREE.Color(1, 1, 1);

// `models`: MODELS.phTree in models.js. Returns the oaks there are, or null if none could be loaded.
export function createBakedOaks(models, time) {
  const oaks = KINDS.filter(kind => models[kind]).map(kind => {
    const { wood, cards, atlas, h: height } = models[kind];
    const leaf = createLeaves(atlas, time, { alphaTest: 0.5, roughness: 0.85 });
    return { wood, cards, height, leaf: lightBothSidesAlike(leaf) };
  });
  return oaks.length ? oaks : null;
}

export function createBakedOak({ x, z, scale }, oaks, tint) {
  const oak = oaks[Math.floor(hashOf(x + 0.37, z - 0.71) * oaks.length) % oaks.length];
  const size = (HEIGHT * scale) / oak.height;
  const matrix = new THREE.Matrix4().compose(
    new THREE.Vector3(x, 0, z),
    new THREE.Quaternion().setFromAxisAngle(UP, hashOf(z - 3.1, x + 1.7) * Math.PI * 2),
    new THREE.Vector3(size, size, size),
  );
  const batch = new Batch();
  for (const { mat, geo } of oak.wood) {
    batch.addMatrix(mat, geo, matrix);
  }
  batch.addMatrix(oak.leaf, tintLeaves(oak.cards, tint), matrix);
  return batch;
}

// The cards come with a grey shade: how deep in the crown each is.
function tintLeaves(cards, { hue, saturation, isAutumn }) {
  const leaves = cards.clone();
  const { color } = leaves.attributes;
  const tint = new THREE.Color()
    .setHSL(hue, Math.min(1, saturation * 1.6), 0.5)
    .lerp(WHITE, isAutumn ? 0.3 : 0.5)
    .multiplyScalar(BRIGHTNESS);
  for (let index = 0; index < color.count; index++) {
    const shade = color.getX(index) ** DEPTH_CONTRAST;
    color.setXYZ(index, shade * tint.r, shade * tint.g, shade * tint.b);
  }
  return leaves;
}

// A card's back would be lit from inside the crown: half of it went dark.
function lightBothSidesAlike(material) {
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  const normals = THREE.ShaderChunk.normal_fragment_begin.replace(
    'float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;',
    'float faceDirection = 1.0;',
  );
  material.userData.isBakedLeaf = true;
  material.onBeforeCompile = shader => {
    onBeforeCompile(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', normals);
  };
  material.customProgramCacheKey = () => `baked-${key}`;
  return material;
}
