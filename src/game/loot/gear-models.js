// Gear on the ground: its model lying down, or a plain shape until the model has loaded and for what has none.
import * as THREE from 'three';
import { RARITY } from '../../../shared/items.js';
import { dressBow } from '../../render/bow-look.js';
import { ARMOUR_SLOTS, armourGroundModel, groundModel, tierOf, variantOf } from '../../render/item-models.js';

const LYING = Math.PI / 2;

const plainMaterials = RARITY.map(({ color }) => {
  return new THREE.MeshStandardMaterial({
    color: 0x6a6258,
    roughness: 0.5,
    metalness: 0.6,
    emissive: color,
    emissiveIntensity: 0.25,
  });
});

const strapShape = new THREE.TorusGeometry(0.17, 0.03, 3, 14);
const weapon = [{ shape: new THREE.BoxGeometry(0.9, 0.04, 0.08), y: 0.04 }];
const box = [{ shape: new THREE.BoxGeometry(0.4, 0.08, 0.32), y: 0.04 }];

// The parts of each plain shape; a box for the rest.
const PLAIN_SHAPES = {
  sword1: weapon,
  sword2: weapon,
  hammer: weapon,
  bow: weapon,
  crossbow: weapon,
  shield: [{ shape: new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), y: 0.03 }],
  helmet: [{ shape: new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), y: 0 }],
  amulet: [{ shape: new THREE.TorusGeometry(0.12, 0.015, 4, 12), y: 0.02, tilt: LYING }],
  ring: [
    { shape: new THREE.TorusGeometry(0.075, 0.018, 6, 16), y: 0.02, tilt: LYING },
    { shape: new THREE.OctahedronGeometry(0.035, 0), x: 0.075, y: 0.05 },
  ],
  legs: [
    { shape: strapShape, x: -0.09, y: 0.03, tilt: LYING },
    { shape: strapShape, x: 0.09, y: 0.03, tilt: LYING },
  ],
  belt: [
    { shape: strapShape, y: 0.03, tilt: LYING },
    { shape: new THREE.BoxGeometry(0.08, 0.03, 0.1), x: 0.17, y: 0.05 },
  ],
};

// `ll`: the level of the look the glamourer gave it, if any (shared/looks.js).
export function createGearModel({ id, b: base, r: rarity, lv: level, ll: lookLevel = level }) {
  const shape = base.startsWith('a_') ? base.slice('a_'.length) : base; // the archer's leather has its slot's shape
  const model = getModel(shape, lookLevel);
  if (!model) return createPlainShape(shape, rarity);
  model.rotation.y = getAngle(id);
  if (rarity >= 1 && (shape === 'bow' || shape === 'crossbow')) {
    dressBow(model, rarity, null, { crossbow: shape === 'crossbow', root: model.children[0]?.children[0] });
  }
  return new THREE.Group().add(model);
}

function getModel(shape, level) {
  const tier = tierOf(level);
  return ARMOUR_SLOTS.includes(shape) ? armourGroundModel(shape, tier) : groundModel(shape, variantOf(level), tier);
}

// Any angle, but always the same one for the same drop.
function getAngle(id) {
  const hash = [...String(id)].reduce((sum, character) => sum * 31 + character.charCodeAt(0), 7);
  return (hash % 628) / 100;
}

function createPlainShape(name, rarity) {
  const group = new THREE.Group();
  for (const { shape, x = 0, y, tilt = 0 } of PLAIN_SHAPES[name] ?? box) {
    const part = new THREE.Mesh(shape, plainMaterials[rarity]);
    part.position.set(x, y, 0);
    part.rotation.x = tilt;
    part.castShadow = true;
    group.add(part);
  }
  return group;
}
