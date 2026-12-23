// Finishes the building kit's surfaces after loading, so that the kit needn't be built again: each gets its scan's map
// of shade and roughness, sharper pictures where the graphics allow (tools/building_textures_2k.py), and the weather.
import * as THREE from 'three';
import { sharpable } from '../../sharp-textures.js';
import { pictureOf, prepareTexture } from './kit-textures.js';
import { addWeather } from './kit-weather.js';

// By the material's name. `shade`: how strongly the shade map shows; the maps differ a lot, so that each takes about
// 15% off on average. `relief`: how much deeper than the scan's.
const SURFACES = {
  stone: { shade: 0.27 },
  plaster: { shade: 1 },
  timber: { shade: 1 },
  wood: { shade: 0.55 },
  roof: { shade: 0.3, relief: 1.5 },
  slate: { shade: 0.49, relief: 1.3 },
};

const WARM_STONE = new THREE.Color(1.0, 0.95, 0.88); // the scan's grey looks blue next to plaster and timber

export async function dressKit(scene) {
  const materials = new Set();
  scene.traverse(part => {
    if (part.isMesh && SURFACES[part.material.name]) materials.add(part.material);
  });
  await Promise.all([...materials].map(dressSurface));
}

async function dressSurface(material) {
  const { name } = material;
  const { shade, relief = 1 } = SURFACES[name];
  const shadeAndRoughness = await loadLike(material.map, pictureOf(name, 'arm'));
  if (shadeAndRoughness) {
    material.aoMap = shadeAndRoughness;
    material.aoMapIntensity = shade;
    material.roughnessMap = shadeAndRoughness;
    material.roughness = 1;
  }
  sharpable(material.map, pictureOf(name, 'c_2k'));
  sharpable(material.normalMap, pictureOf(name, 'n_2k'));
  material.normalScale.multiplyScalar(relief);
  if (name === 'stone') material.color.multiply(WARM_STONE);
  addWeather(material, name);
  material.needsUpdate = true;
}

// A map laid the same way as the surface's picture. None if it can't be loaded: the surface does without.
async function loadLike(picture, url) {
  try {
    const texture = prepareTexture(await new THREE.TextureLoader().loadAsync(url));
    texture.wrapS = picture.wrapS;
    texture.wrapT = picture.wrapT;
    texture.repeat.copy(picture.repeat);
    texture.offset.copy(picture.offset);
    texture.rotation = picture.rotation;
    texture.channel = picture.channel;
    return texture;
  } catch (error) {
    console.warn('building texture failed', url, error);
    return null;
  }
}
