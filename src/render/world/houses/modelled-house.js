// Dark fantasy's houses, from the building kit made in Blender (tools/blender_buildings.py) or a model of their
// own.
import * as THREE from 'three';
import { MODELS } from '../../models.js';
import { createKitVariant } from '../../models/building-kit/kit-variants.js';
import { addChimneySmoke, pickSmokeRate } from './chimney-smoke.js';

// The walls and roofs that differ from the kit's clay tiles, plaster and rubble stone: the kit's material -> its
// variant (src/render/models/building-kit/kit-variants.js).
const VARIANTS = {
  hall: { stone: 'ashlar' },
  tower: { slate: 'slate2' },
  houseA: { plaster: 'cracked', wood: 'paint' },
  warehouse: { roof: 'roof2', stone: 'brick2' },
  smithy: { roof: 'roof3' },
  houseC: { roof: 'roof2', plaster: 'brick' },
  houseD: { roof: 'roof3', plaster: 'brick' },
  houseE: { roof: 'thatch', plaster: 'planks' }, // the poor house
  houseF: { roof: 'roof2', wood: 'paint', plaster: 'mossy' },
  houseG: { roof: 'roof3', wood: 'paint', plaster: 'mossy' },
  // outside the town: reed thatch, fieldstone footings and grey weathered timbers
  farmhouse: { roof: 'reed', plaster: 'daub', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  barn: { roof: 'reed', plaster: 'barnwood', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  woodhut: { roof: 'reed', plaster: 'logs', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  fishhut: { roof: 'reed', plaster: 'barnwood', stone: 'fieldst', timber: 'weath', wood: 'weath' },
  watchpost: { stone: 'fort', slate: 'slate2' },
};

const OLD_LIMEWASH = new THREE.Color(0.84, 0.8, 0.72); // white plaster glares in the sun

export function createModelledHouse(house) {
  const { building, world } = house;
  const model = MODELS.buildings[building.id].clone(true);
  model.position.set(0, 0, 0);
  const copies = new Map();
  model.traverse(part => {
    if (!part.isMesh) return;
    const source = part.material;
    if (!copies.has(source)) copies.set(source, createOwnMaterial(source, house));
    part.material = copies.get(source);
  });
  const chimney = model.getObjectByName('smoke_' + building.id);
  if (chimney) addChimneySmoke(world, building, chimney.position, pickSmokeRate(building));
  return model;
}

function createOwnMaterial(source, { building, materials, world }) {
  const variant = VARIANTS[building.id]?.[source.name];
  const material = (variant && createKitVariant(source, variant)) || source.clone();
  if (!variant) {
    // a clone leaves the weather in the kit's shader behind
    material.onBeforeCompile = source.onBeforeCompile;
    material.customProgramCacheKey = source.customProgramCacheKey;
    if (source.name === 'roof') material.color.copy(materials.roof.color).multiplyScalar(1.55);
    if (source.name === 'plaster') material.color.copy(materials.plaster.color).multiply(OLD_LIMEWASH);
  }
  if (source.name === 'glassLit') {
    material.emissive = new THREE.Color(0xffa040);
    material.emissiveIntensity = 0;
    world.windowMats.push(material);
  }
  return material;
}
