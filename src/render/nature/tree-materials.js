// What the trees are made of.
import * as THREE from 'three';
import { moveInWind } from './leaf-wind.js';

// `textures`: Dark fantasy has photographs of bark and leaf sprays, the other themes painted ones.
// `palette`: see tree-tints.js.
export function createTreeMaterials(textures, time, palette) {
  const { barkP, birchP, bark, birch, treeSprays, leaves2, needles } = textures;
  return {
    palette,
    bark: barkP ? createBark(barkP, { color: 0xd8d0c4 }) : createBark(bark, { color: 0x9a8a78 }),
    birch: birchP
      ? createBark(birchP, { normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.85 })
      : createBark(birch, { roughness: 0.85 }),
    leaf: treeSprays
      ? createLeaves(treeSprays, time, { alphaTest: 0.5, roughness: 0.82 })
      : createLeaves(leaves2, time, { alphaTest: 0.45, roughness: 0.75 }),
    hasLeafPhotos: Boolean(treeSprays),
    needle: createLeaves(needles, time, { alphaTest: 0.4, roughness: 0.85, flutter: 0.4 }),
  };
}

// Leaves on cards: `picture` is cut out where it is see-through, and each point has a tint.
export function createLeaves(picture, time, { alphaTest, roughness, flutter = 1 }) {
  const material = new THREE.MeshStandardMaterial({
    map: picture,
    alphaTest,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness,
  });
  return moveInWind(material, time, flutter);
}

function createBark({ map, normal }, look) {
  return new THREE.MeshStandardMaterial({ map, normalMap: normal, roughness: 0.95, ...look });
}
