// Dark fantasy's town buildings: one file made with the Blender kit, a part for each building.
import { BUILDINGS } from '../../../shared/world.js';
import { dressKit } from './building-kit/kit-surfaces.js';
import { giveShadows, loadModelFile } from './gltf-loader.js';

// Returns the buildings by id.
export async function loadBuildings(url) {
  const { scene } = await loadModelFile(url);
  await dressKit(scene);
  giveShadows(scene);
  // Blender numbers the copies: 'house.001'
  const buildings = Object.fromEntries(scene.children.map(child => [child.name.replace(/\.\d+$/, ''), child]));
  return { ...buildings, ...(await loadOwnModels()) };
}

// The buildings with a model file of their own (`model` in town.json) instead of the kit's.
async function loadOwnModels() {
  const models = {};
  const withModel = BUILDINGS.filter(building => building.model);
  await Promise.all(
    withModel.map(async ({ id, model }) => {
      try {
        const { scene } = await loadModelFile(`/models/${model}.glb`);
        giveShadows(scene);
        models[id] = scene.children[0];
      } catch (error) {
        console.warn('building model failed', id, error);
      }
    }),
  );
  return models;
}
