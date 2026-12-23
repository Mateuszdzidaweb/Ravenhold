// The modelled chest (public/models/chest_<kind>.glb): tools/blender_chest.py cut it into a node 'box' and a node
// 'lid', the lid's origin on its hinge.
import * as THREE from 'three';
import { MODELS } from '../models.js';
import { createGlow, createGlowShape } from './glow.js';

const insides = {}; // by kind, measured once: { width, depth, glowShape }
const openMaterials = new Map(); // a box's material -> its copy that shows from within, shared by every chest

// Null until the model has loaded.
export function createModelledChest(kind) {
  const model = MODELS.props?.[`chest_${kind}`];
  if (!model?.gltf) return null;
  const { gltf, scale, minY } = model;
  const root = gltf.scene.clone(true);
  root.scale.setScalar(scale);
  root.position.y = -minY * scale;
  const box = root.getObjectByName('box');
  const lid = root.getObjectByName('lid');
  if (!lid || !box) return null;

  root.traverse(part => {
    if (part.isMesh) part.castShadow = true;
  });
  showInside(box);
  const hinge = hangLid(lid, root, scale);
  insides[kind] ??= measureInside(root, box);
  const { width, depth, glowShape } = insides[kind];
  const body = new THREE.Group();
  body.add(root);
  const rim = hinge.position.y;
  return { body, lid: hinge, glow: createGlow(glowShape, rim - 0.09), rim, width, depth };
}

// Its walls are seen from within once it is open.
function showInside(box) {
  box.traverse(part => {
    if (part.isMesh) part.material = getOpenMaterial(part.material);
  });
}

function getOpenMaterial(material) {
  if (!openMaterials.has(material)) {
    openMaterials.set(material, Object.assign(material.clone(), { side: THREE.DoubleSide }));
  }
  return openMaterials.get(material);
}

// Moves the lid to a group of its own at the hinge, in metres, so that it opens as the built chest's does.
function hangLid(lid, root, scale) {
  const hinge = new THREE.Group();
  hinge.position.copy(lid.position).multiplyScalar(scale);
  hinge.position.y += root.position.y;
  root.remove(lid);
  lid.position.set(0, 0, 0);
  lid.scale.multiplyScalar(scale);
  hinge.add(lid);
  return hinge;
}

function measureInside(root, box) {
  root.updateMatrixWorld(true);
  const { min, max } = new THREE.Box3().setFromObject(box);
  const width = max.x - min.x;
  const depth = max.z - min.z;
  return { width, depth, glowShape: createGlowShape(width * 0.82, depth * 0.78) };
}
