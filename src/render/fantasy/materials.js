// What a High fantasy figure is made of.
import * as THREE from 'three';

const SPELL = 0x9a8aff;

const create = settings => new THREE.MeshStandardMaterial(settings);

// Brighter than white, so that the bloom picks it up.
const createLight = (color, brightness) =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(brightness) });

// `all`: those that flash red when the figure is hit (../classic/motion.js).
export function createMaterials(look) {
  const isDull = look.outfit === 'darkplate';
  const solid = {
    metal: create({ color: look.metal || 0x9a9ea4, roughness: isDull ? 0.7 : 0.32, metalness: 0.9 }),
    cloth: create({ color: look.cloth || 0x5a4a3a, roughness: 0.9 }),
    under: create({ color: look.under || 0x2a2420, roughness: 0.9 }),
    trim: create({ color: look.trim || 0xc9a24a, roughness: 0.4, metalness: 0.7 }),
    leather: create({ color: look.leather || 0x4a3020, roughness: 0.7 }),
    skin: create({ color: look.skin || 0xd9a77f, roughness: 0.7 }),
    hair: create({ color: look.hair || 0x2a1a10, roughness: 0.9 }),
    boot: create({ color: 0x1e140e, roughness: 0.6 }),
    dark: create({ color: 0x050404, roughness: 0.6 }),
    bone: create({ color: 0xd6ccb4, roughness: 0.85 }),
    steel: create({ color: 0xd8dde4, roughness: 0.2, metalness: 1 }),
    rust: create({ color: 0x6a4a34, roughness: 0.9, metalness: 0.4 }),
    wood: create({ color: 0x4a3020, roughness: 0.8 }),
    cape: create({ color: look.cape || 0x5a1010, roughness: 0.95, side: THREE.DoubleSide }),
  };
  return {
    ...solid,
    apron: create({ color: 0xc8b898, roughness: 1 }),
    glow: createLight(look.eyes || look.glow || 0x8a7aff, 2.2),
    spell: createLight(SPELL, 2.5),
    all: Object.values(solid),
  };
}
