// What a classic figure is made of.
import * as THREE from 'three';
import { THEME } from '../../theme.js';

const DARKENING = 0.92; // in a theme with paler colours

const create = settings => new THREE.MeshStandardMaterial(settings);

// `all`: those that flash red when the figure is hit (motion.js; armour.js adds its own).
export function createMaterials(look) {
  const clothes = {
    coat: create({ color: look.coat, roughness: 0.85 }),
    trim: create({ color: look.trim, roughness: 0.5, metalness: 0.3 }),
    pants: create({ color: look.pants, roughness: 0.9 }),
    skin: create({ color: look.skin, roughness: 0.7 }),
    boot: create({ color: 0x1e140e, roughness: 0.55 }),
    hair: create({ color: look.hair, roughness: 0.9 }),
    hat: create({ color: look.hatC || 0x111111, roughness: 0.8, metalness: look.hat === 'morion' ? 0.8 : 0 }),
    steel: create({ color: 0xd0d4d8, roughness: 0.25, metalness: 0.95 }),
    leather: create({ color: 0x3a2414, roughness: 0.6 }),
    shirt: create({ color: 0xece4d0, roughness: 0.9 }),
    eyes: create({ color: 0x0a0807, roughness: 0.5 }),
  };
  if (THEME.desat) Object.values(clothes).forEach(makePaler);
  const wood = create({ color: 0x4a3020, roughness: 0.8 });
  const iron = create({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.8 });
  return {
    ...clothes,
    wood,
    iron,
    feather: create({ color: look.feather || 0xffffff, roughness: 1 }),
    bowstring: create({ color: 0xddd6c0 }),
    shield: create({ color: 0x5a3a24, roughness: 0.7 }),
    all: [...Object.values(clothes), wood, iron],
  };
}

function makePaler({ color }) {
  const { h: hue, s: saturation, l: lightness } = color.getHSL({});
  color.setHSL(hue, saturation * (1 - THEME.desat), lightness * DARKENING);
}
