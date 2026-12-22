// Cloth: the market stalls' canvas, the banners, the windmill's sails and the sacks, in a scanned rough linen (Dark
// fantasy only). The stall canvas's grime and rain streaks lie over it at a whole stall's size.
import * as THREE from 'three';
import { scanned } from './materials.js';

export const CLOTH_TILE = 3.4; // metres of cloth to one repeat of the grime

export function createCloth(textures, colour) {
  const linen = textures.clothP;
  const linenRepeats = linen.map.repeat.x.toFixed(2);
  // a strong relief: a weaker one doesn't show from the game's camera
  const material = scanned(linen, { relief: 2, shade: 0.8, colour, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.uGrime = { value: textures.canvas.map };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGrime;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n  diffuseColor.rgb *= texture2D(uGrime, vMapUv / ${linenRepeats}).rgb;`,
      );
  };
  // one shader for every colour
  material.customProgramCacheKey = () => 'clothGrime';
  return material;
}

// Turns a flat sheet's UVs, 0 to 1 across it, into metres of cloth.
export function layClothFlat(geometry, width, height) {
  const uv = geometry.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, (uv.getX(index) * width) / CLOTH_TILE, (uv.getY(index) * height) / CLOTH_TILE);
  }
  return geometry;
}
