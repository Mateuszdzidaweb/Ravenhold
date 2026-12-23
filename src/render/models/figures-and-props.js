// The figures and props listed in /models/index.json.
import * as THREE from 'three';
import { giveShadows, loadModelFile } from './gltf-loader.js';

// `entry`: its line in the list. Returns it with the loaded file (`gltf`), the `scale` that gives it its real height,
// and how low it reaches (`minY`, before scaling).
export async function loadListedModel(entry) {
  const gltf = await loadModelFile(entry.file);
  giveShadows(gltf.scene);
  const box = new THREE.Box3().setFromObject(gltf.scene);
  const height = box.max.y - box.min.y;
  return { ...entry, gltf, scale: height > 0 ? entry.height / height : 1, minY: box.min.y };
}

// A copy of a prop, standing on the ground. It shares the model's shapes and materials.
export function placeProp(model, { x, z, turn, scale }) {
  const prop = model.gltf.scene.clone(true);
  const size = model.scale * scale;
  prop.scale.setScalar(size);
  prop.position.set(x, -model.minY * size, z);
  prop.rotation.y = turn + (model.yaw || 0);
  return prop;
}
