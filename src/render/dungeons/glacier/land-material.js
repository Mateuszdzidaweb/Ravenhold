// What the land is made of: the floor's picture on the paths, and detail no picture could hold at this size, worked out
// for each pixel from its place in the world.
import * as THREE from 'three';
import { createFloorPicture } from './floor-picture.js';
import { addSnowAndRock } from './land-shader.js';
import { addLandScans } from './land-scans-shader.js';
import { createSnowRelief } from './snow-relief.js';
import { createTrailMask } from './trail-mask.js';

// `scans`: the photographed snow, ice and rock (dungeonTextures), or null in the themes without them.
export function createLandMaterial(dungeon, scans, uTime) {
  const relief = scans?.snowN ?? createSnowRelief();
  const material = new THREE.MeshStandardMaterial({
    map: createFloorPicture(dungeon, scans !== null),
    vertexColors: true,
    roughness: 0.75,
    metalness: 0.02,
  });
  const mask = scans && createTrailMask(dungeon);
  material.onBeforeCompile = shader => {
    addSnowAndRock(shader, relief, uTime);
    if (scans) addLandScans(shader, { scans, mask, bounds: dungeon.bounds });
  };
  material.customProgramCacheKey = () => (scans ? 'glacierLandScans' : 'glacierLand');
  return material;
}
