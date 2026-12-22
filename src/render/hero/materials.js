// The materials of one figure, in its look's colours. Each figure has its own: it flashes red when it is hit.
import * as THREE from 'three';
import { THEME } from '../../theme.js';
import { lerp } from './easing.js';
import { addRim } from './rim-light.js';
import { getRelief } from './textures.js';

const FADED = THEME.desat || 0; // how much colour the theme takes away, 0 to 1
const FADED_LIGHTNESS = 0.92;
const SKIN_FADE = 0.25; // skin keeps most of its colour

const withRelief = (kind, depth) => ({
  normalMap: getRelief(kind),
  normalScale: new THREE.Vector2(depth, depth),
});

// `all` lists every material made; `create(options, fade)` adds one, faded by the theme unless `fade` is 0.
export function createMaterials(look, isHero) {
  const all = [];

  function create(options, fade = 1) {
    const material = addRim(new THREE.MeshStandardMaterial(options));
    if (FADED && fade) {
      const { h, s, l } = material.color.getHSL({});
      material.color.setHSL(h, s * (1 - FADED * fade), l * lerp(1, FADED_LIGHTNESS, fade));
    }
    all.push(material);
    return material;
  }

  const isSteelHat = look.hat === 'morion';
  const coat = create({ color: look.coat, roughness: 0.88, ...withRelief('cloth', 0.28) });
  const coatInside = addRim(coat.clone());
  coatInside.side = THREE.DoubleSide;
  all.push(coatInside);
  return {
    all,
    create,
    coat,
    coatInside, // for skirts, seen from both sides
    trim: create({ color: look.trim, roughness: 0.42, metalness: 0.55 }),
    pants: create({ color: look.pants, roughness: 0.9, ...withRelief('cloth', 0.25) }),
    skin: create({ color: look.skin, roughness: 0.62 }, SKIN_FADE),
    lip: create({ color: new THREE.Color(look.skin).multiplyScalar(0.72).getHex(), roughness: 0.6 }, SKIN_FADE),
    boot: create({ color: 0x2a1c12, roughness: 0.55, ...withRelief('leather', 0.6) }),
    leather: create({ color: 0x4a2e1a, roughness: 0.58, ...withRelief('leather', 0.5) }),
    hair: create({ color: look.hair, roughness: 0.82 }),
    hat: create({
      color: look.hatC || 0x111111,
      roughness: 0.8,
      metalness: isSteelHat ? 0.8 : 0,
      ...withRelief('cloth', 0.4),
      ...(isSteelHat && { normalMap: null }),
    }),
    steel: create({ color: 0x9a9ea4, roughness: 0.3, metalness: 0.95 }),
    shirt: create({ color: 0xd8d0bc, roughness: 0.9, normalMap: getRelief('cloth') }),
    dark: create({ color: 0x0a0807, roughness: 0.5 }),
    eye: create({ color: 0x1a1410, roughness: 0.2 }, 0),
    cape: create({
      color: new THREE.Color(look.capeC ?? look.coat).multiplyScalar(0.62),
      roughness: 0.92,
      ...withRelief('cloth', 0.5),
      side: THREE.DoubleSide,
    }),
    wood: create({ color: 0x4a3020, roughness: 0.75, ...withRelief('leather', 0.3) }),
    iron: create({ color: 0x3a3a3e, roughness: 0.42, metalness: 0.85 }),
    blade: create({ color: 0x80848a, roughness: 0.32, metalness: 1 }, 0),
    grip: create({ color: 0x2a1a10, roughness: 0.7, normalMap: getRelief('leather') }),
    bowstring: create({ color: 0xd8d0b8, roughness: 0.6 }),
    shield: create({
      color: look.shieldC ?? (isHero ? look.coat : 0x5a3a24),
      roughness: 0.75,
      ...withRelief('leather', 0.4),
    }),
  };
}
