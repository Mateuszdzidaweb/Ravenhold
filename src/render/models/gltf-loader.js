// Loading model files. Nearly all their shapes are compressed (tools/compress-models.mjs).
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// one for the whole game: it runs a worker
const decoder = new DRACOLoader().setDecoderPath('/draco/');

export const gltfLoader = () => new GLTFLoader().setDRACOLoader(decoder);

const loader = gltfLoader();

// Loads a model whose pictures stay sharp at a slant.
export async function loadModelFile(url) {
  const file = await loader.loadAsync(url);
  file.scene.traverse(part => {
    if (part.isMesh && part.material.map) part.material.map.anisotropy = 8;
  });
  return file;
}

export function giveShadows(model) {
  model.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
  });
}
