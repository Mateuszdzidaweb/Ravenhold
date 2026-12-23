// The wild places' materials. Dark fantasy's wood, stone and thatch are the farm buildings' own (kit-variants.js), so
// their textures are loaded once.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { MODELS } from '../../models.js';
import { createKitVariant } from '../../models/building-kit/kit-variants.js';
import { createCloth } from '../cloth.js';
import { scanned } from '../materials.js';

const standard = options => new THREE.MeshStandardMaterial(options);

// Drawn over the ground it lies on.
const ON_GROUND = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// The kit's materials: its name -> [the variant used here, the name of its shader].
const KIT_VARIANTS = {
  roof: ['reed', 'hay'],
  timber: ['weath', 'farmplank'],
  stone: ['fieldst', 'ruinstone'],
};

export function createWildMaterials(textures, { wood, woodDark, stone, iron, bark, rock }) {
  const kit = findKitMaterials();
  const soil = createSoil(textures);
  return {
    iron,
    bark,
    rock,
    soil,
    ...createFurrows(textures, soil),
    ...createCropMaterials(textures),
    ...createClothMaterials(textures),
    plank: kit.timber ?? wood,
    plankDark: kit.timber ?? woodDark,
    plankTile: kit.timber ? 1.6 : 1, // metres to one repeat, as on the buildings
    charred: createCharred(kit.timber ?? woodDark),
    stone: kit.stone ?? stone,
    stoneTile: kit.stone ? 2.5 : 2,
    hay: kit.roof ?? standard({ map: textures.thatch?.map ?? null, color: 0xc8a868, roughness: 1 }),
    logEnd: standard({ color: 0xb08a5c, roughness: 0.9 }),
    darkOpening: standard({ color: 0x1c1a18, roughness: 0.9 }),
    wax: standard({ color: 0xcfc2a2, roughness: 0.8 }),
    bone: standard({ color: 0xb4aa94, roughness: 0.8 }),
    rope: standard({ color: 0x6a5a40, roughness: 1 }),
    candleFlame: new THREE.MeshBasicMaterial({ color: 0xffb45a }),
    troughWater: standard({ color: 0x1a2224, roughness: 0.08, metalness: 0.3 }),
    wellWater: standard({ color: 0x0a0c0c, roughness: 0.2 }),
  };
}

function findKitMaterials() {
  const found = {};
  if (THEME.id !== 'dark') return found;
  for (const building of Object.values(MODELS.buildings)) {
    building.traverse?.(part => {
      const name = part.isMesh && part.material.name;
      if (!KIT_VARIANTS[name] || found[name]) return;
      const [variant, shaderName] = KIT_VARIANTS[name];
      const material = createKitVariant(part.material, variant);
      if (!material) return;
      // without the buildings' damp foot
      material.onBeforeCompile = () => {};
      material.customProgramCacheKey = () => shaderName;
      found[name] = material;
    });
  }
  return found;
}

function createSoil({ soilP }) {
  if (!soilP) return standard({ color: 0x5a4632, roughness: 1, ...ON_GROUND });
  return scanned(soilP, { relief: 1.4, shade: 0.8, colour: 0xb8a690, ...ON_GROUND });
}

// The fields' ploughed ground; the vegetables' ridges on it are of the finer soil.
function createFurrows({ furrowP }, soil) {
  if (!furrowP) return { furrows: soil, furrowTile: 2.5 };
  return {
    furrows: scanned(furrowP, { relief: 1.5, shade: 0.9, colour: 0xc8b8a4, ...ON_GROUND }),
    furrowTile: 2.1, // metres to one repeat
  };
}

// The wheat is the meadow's dry tufts, tinted to ripe straw.
function createCropMaterials({ grassTufts }) {
  const straw = { side: THREE.DoubleSide };
  return {
    wheat: grassTufts
      ? standard({ map: grassTufts, alphaTest: 0.42, roughness: 0.9, color: 0xf0d8a0, ...straw })
      : standard({ color: 0xc8a860, roughness: 1, ...straw }),
    outerLeaf: standard({ color: 0x3e5230, roughness: 0.85, flatShading: true, side: THREE.DoubleSide }),
    cabbage: standard({ color: 0x5c6e3c, roughness: 0.8, flatShading: true }),
  };
}

function createClothMaterials(textures) {
  const create = (color, others = {}) =>
    textures.clothP ? createCloth(textures, new THREE.Color(color)) : standard({ color, roughness: 1, ...others });
  const banners = new Map(); // colour -> material
  return {
    coat: create(0x4a4236),
    sackcloth: create(0xa89a78),
    bannerOf(colour) {
      if (!banners.has(colour)) banners.set(colour, create(colour, { side: THREE.DoubleSide }));
      return banners.get(colour);
    },
  };
}

function createCharred(wood) {
  const charred = wood.clone();
  charred.color.set(0x564c44);
  charred.roughness = 1;
  charred.customProgramCacheKey = () => 'charred';
  return charred;
}
