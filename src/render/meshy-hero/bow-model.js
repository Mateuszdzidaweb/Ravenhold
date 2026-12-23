// The bow or crossbow he holds: the item's model, or a plain bow while that is loading.
import * as THREE from 'three';
import { dressBow } from '../bow-look.js';
import { addRim } from '../hero/rim-light.js';
import { itemModel, tierOfCode, variantOfCode } from '../item-models.js';
import { createBowstring } from './bowstring.js';

// `code`: the item's tier and rarity in one number. `legend`: its Legendary or set id, if any.
// Returns { group, string, glow, isModel }: `string` is null for a bow whose string is part of the model, `glow` the
// colour of a Legendary bow's embers or null.
export function buildBow(kind, code, legend) {
  const group = new THREE.Group();
  const model = itemModel(kind, variantOfCode(code), tierOfCode(code));
  if (!model) {
    if (kind === 'bow') addPlainBow(group);
    return { group, string: null, glow: null, isModel: false };
  }
  // the model's shapes are every such item's: not to be disposed of with this one
  model.traverse(part => {
    part.userData.shared = true;
  });
  group.add(model);
  const look = dressBow(model, (code - 1) % 4, legend, { crossbow: kind === 'crossbow' });
  return { group, string: createBowstring(group, model, look), glow: look?.fx || null, isModel: true };
}

export function removeBow({ group }) {
  group.removeFromParent();
  group.traverse(part => {
    if (!part.userData.shared) part.geometry?.dispose();
  });
}

const PLAIN_BOW = [
  [0.06, 0.66],
  [-0.02, 0.5],
  [-0.09, 0.24],
  [-0.1, 0],
  [-0.09, -0.24],
  [-0.02, -0.5],
  [0.06, -0.66],
];

function addPlainBow(group) {
  const curve = new THREE.CatmullRomCurve3(PLAIN_BOW.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const wood = addRim(new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.75 }));
  const limbs = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.013, 6), wood);
  limbs.position.x = 0.1;
  limbs.castShadow = true;
  const string = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0025, 0.0025, 1.32, 3),
    new THREE.MeshStandardMaterial({ color: 0xd8d0b8 }),
  );
  string.position.x = 0.16;
  group.add(limbs, string);
}
