// Blender-made item models: weapons and shields (tools/blender_items.py → public/models/items, three
// looks by tier: crude, forged, ornate) and armour (tools/blender_armour.py → public/models/armour,
// one look per tier; each file holds one piece per body joint, named after the joint).
// Models load on first use and are cached; callers get null until a model is ready and can subscribe with onItemModel
// to swap the procedural stand-in for the real thing.
import * as THREE from 'three';
import { gltfLoader } from './models.js';
import { THEME } from '../theme.js';

import {
  MODEL_BASES,
  ARMOUR_SLOTS,
  MESHY_LOOK,
  tierOf,
  variantOf,
  variantOfCode,
  tierOfCode,
  hasModel,
  itemIconUrl,
  itemPictureUrl,
} from '../../shared/item-icons.js';

export {
  MODEL_BASES,
  ARMOUR_SLOTS,
  tierOf,
  variantOf,
  variantOfCode,
  tierOfCode,
  hasModel,
  itemIconUrl,
  itemPictureUrl,
};

import { MESHY_TIERS } from '../../shared/gear-models.js';

const WARRIOR_GEAR = ['sword1_m0', 'sword2_m0', 'hammer_m0', 'shield_m0'];

if (THEME.id === 'dark') {
  // the warrior's armour pieces, rendered by tools/blender_archer_icons.py (BODY=warrior)
  Object.assign(MESHY_LOOK, {
    sword1: 'sword1_m0',
    sword2: 'sword2_m0',
    hammer: 'hammer_m0',
    shield: 'shield_m0',
    helmet: 'warrior/helmet_r0',
    body: 'warrior/body_r0',
    gloves: 'warrior/gloves_r0',
    boots: 'warrior/boots_r0',
    legs: 'warrior/legs_r0',
  });
}

const meshyId = (base, tier) => (THEME.id === 'dark' && tier != null ? MESHY_TIERS[base]?.[tier] : null) || null;
// which icon an item uses: shared/item-icons.js

const loader = gltfLoader();
const cache = new Map();
const pending = new Map();
const listeners = new Set();
let prepare = null; // optional material hook (rim light), set by the character code

export function setItemMaterialHook(fn) {
  prepare = fn;
}

// Returns what ends it: whoever leaves must call that, or they are kept in memory for good.
export function onItemModel(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function load(id) {
  if (cache.has(id) || pending.has(id)) return;
  const url = id.startsWith('armour/') ? `/models/${id}.glb` : `/models/items/${id}.glb`;
  pending.set(
    id,
    loader
      .loadAsync(url)
      .then(g => {
        const root = g.scene;
        root.userData.modelId = id; // its copies keep it
        root.traverse(part => {
          if (!part.isMesh) return;
          part.castShadow = true;
          part.receiveShadow = true;
          const material = part.material;
          if (material.map) material.map.anisotropy = 4;
          if (material.emissiveIntensity > 1 && material.emissive && material.emissive.getHex() !== 0) {
            material.userData.glow = true;
            material.emissiveIntensity = Math.min(material.emissiveIntensity, 2.2);
          } else {
            material.emissiveIntensity = 1;
          }
          // the town's sky environment is brighter than the icon studio: keep polished metal from washing out to white
          if (material.metalness > 0.5) {
            material.envMapIntensity = 0.55;
            material.roughness = Math.max(material.roughness, 0.4);
            material.color.multiplyScalar(0.82);
          }
          prepare?.(material);
        });
        cache.set(id, root);
        pending.delete(id);
        for (const listener of listeners) {
          listener(id);
        }
      })
      .catch(error => {
        pending.delete(id);
        console.warn('item model failed', id, error.message);
      }),
  );
}

// A fresh copy of the model (geometry and materials shared), or null while it loads.
// `tier` (0-4, optional) picks a Meshy model where one exists for that tier.
export function itemModel(base, variant, tier) {
  if (!hasModel(base)) return null;
  const id = itemModelId(base, variant, tier);
  const src = cache.get(id);
  if (src) return src.clone(true);
  load(id);
  return null;
}

function itemModelId(base, variant, tier) {
  return meshyId(base, tier) || `${base}_v${variant | 0}`;
}

export async function equipmentReady(character, outfit) {
  const [armourReady] = await Promise.all([
    character.whenArmourReady?.(),
    pendingItemModel(outfit.wp, outfit.wq),
    outfit.sh && pendingItemModel('shield', outfit.sq),
  ]);
  return armourReady !== false && character.modelled !== false;
}

function pendingItemModel(base, code) {
  if (!base || !hasModel(base)) return;
  return pending.get(itemModelId(base, variantOfCode(code), tierOfCode(code)));
}

export function preloadItemModels(list) {
  for (const [b, v] of list) {
    if (hasModel(b)) load(`${b}_v${v}`);
  }
  if (THEME.id === 'dark') {
    for (const id of WARRIOR_GEAR) {
      load(id);
    }
  }
}

// every item and armour model loaded so far (tools/perf-check.mjs counts their textures and shapes as in use, cached on
// purpose)
export function cachedItemModels() {
  return [...cache.values()];
}

// A model laid flat on the ground, centred on its bounding box (for loot drops).
export function groundModel(base, variant, tier) {
  const m = itemModel(base, variant, tier);
  if (!m) return null;
  const holder = new THREE.Group();
  const pivot = new THREE.Group();
  holder.add(pivot);
  pivot.add(m);
  pivot.rotation.x = -Math.PI / 2; // length (+y) lies along the ground; shields face up
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot);
  const center = box.getCenter(new THREE.Vector3());
  pivot.position.set(-center.x, -box.min.y + 0.01, -center.z);
  return holder;
}

// ---- armour
// Fresh copy of an armour set: { parts: { jointName: Object3D } }, or null while it loads.
export function armourModel(slot, tier) {
  const id = `armour/${slot}_t${Math.max(0, Math.min(4, tier | 0))}`;
  const src = cache.get(id);
  if (!src) {
    load(id);
    return null;
  }
  const copy = src.clone(true);
  const parts = {};
  for (const child of [...copy.children]) {
    parts[child.name] = child;
  }
  copy.traverse(part => {
    part.userData.shared = true;
  });
  return parts;
}

export function preloadArmour(tiers = [0, 1, 2]) {
  for (const key in SHOW) {
    for (const tier of tiers) {
      load(`armour/${key}_t${tier}`);
    }
  }
}

// where the pieces sit relative to each other on the body (for showing a set on its own)
const REL = {
  torso: [0, 0, 0],
  skirt_f: [0, 0.02, 0],
  skirt_b: [0, 0.02, 0],
  sh_n: [-0.205, 0.515, 0],
  sh_p: [0.205, 0.515, 0],
  el_n: [-0.205, 0.215, 0],
  el_p: [0.205, 0.215, 0],
  head: [0, 0, 0],
  hand_p: [0, 0, 0],
  knee_p: [0, 0, 0],
  ankle_p: [0, -0.4, 0],
};

const SHOW = {
  helmet: ['head'],
  body: ['torso', 'skirt_f', 'skirt_b', 'sh_n', 'sh_p', 'el_n', 'el_p'],
  gloves: ['hand_p'],
  boots: ['knee_p', 'ankle_p'],
};

// An armour piece lying on the ground (loot): helmets sit upright, the rest lie down.
export function armourGroundModel(slot, tier) {
  // trousers have no code-built set
  if (!SHOW[slot]) return null;
  const parts = armourModel(slot, tier);
  if (!parts) return null;
  const holder = new THREE.Group();
  const pivot = new THREE.Group();
  holder.add(pivot);
  for (const name of SHOW[slot]) {
    if (parts[name]) {
      parts[name].position.set(...REL[name]);
      pivot.add(parts[name]);
    }
  }
  if (slot === 'body' || slot === 'gloves') pivot.rotation.x = -Math.PI / 2;
  if (slot === 'boots') pivot.rotation.z = Math.PI / 2;
  holder.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(pivot);
  const center = box.getCenter(new THREE.Vector3());
  pivot.position.set(-center.x, -box.min.y + 0.005, -center.z);
  return holder;
}
