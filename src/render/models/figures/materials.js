// Each figure's own copy of its model's materials, coloured for its kind.
import * as THREE from 'three';

// Models whose dark armour glows a little by its own picture: how much.
const GLOWING = { sentinel: 0.55, candle_wraith: 0.8 };

const LOOKS = {
  // a figure of glacier ice
  ice(material) {
    Object.assign(material, { map: null, roughness: 0.2, metalness: 0.1, flatShading: true });
    material.color.set(0xa8d4ea);
    material.emissive.set(0x163e58);
  },
  // a faint violet glow
  herald(material) {
    material.emissive.set(0x2a1240);
  },
};

// Returns the materials. `tint` and `look`: see stand-ins.js.
export function createOwnMaterials(body, { modelId, tint, look }) {
  const materials = [];
  body.traverse(part => {
    if (!part.isMesh) return;
    const material = part.material.clone();
    if (tint) material.color.multiply(createTint(tint));
    if (look) LOOKS[look](material);
    if (GLOWING[modelId]) glowByPicture(material, GLOWING[modelId]);
    part.material = material;
    materials.push(material);
  });
  return materials;
}

const createTint = tint => (Array.isArray(tint) ? new THREE.Color(...tint) : new THREE.Color(tint));

function glowByPicture(material, strength) {
  if (!material.map) return;
  material.emissiveMap = material.map;
  material.emissive.set(0xffffff);
  material.emissiveIntensity = strength;
}
