// The models the game loads before it starts (public/models). Whatever is missing, the world and the creatures are
// built in code instead.
import { THEME } from '../theme.js';
import { loadBuildings } from './models/buildings.js';
import { loadListedModel, placeProp } from './models/figures-and-props.js';
import { SCANNED_TREES, loadScannedTree } from './models/scanned-trees.js';
import { SCANS, loadScan } from './models/scans.js';

export { gltfLoader } from './models/gltf-loader.js';

// What has loaded, by id. `ph` and `phTree`: Poly Haven's scans and trees.
export const MODELS = { characters: {}, props: {}, buildings: {}, ph: {}, phTree: {} };

const LIST = '/models/index.json';

// `onLoaded(id)`: called after each one.
export async function loadModels(onLoaded) {
  const list = await fetchList();
  if (!list) return;

  const load = async (group, id, loading) => {
    try {
      MODELS[group][id] = await loading;
      onLoaded?.(id);
    } catch (error) {
      console.warn('model failed', id, error);
    }
  };

  const jobs = [];
  for (const group of ['characters', 'props']) {
    for (const [id, entry] of Object.entries(list[group] || {})) {
      jobs.push(load(group, id, loadListedModel(entry)));
    }
  }
  if (THEME.id === 'dark') {
    jobs.push(loadTown(list.buildings, onLoaded));
    jobs.push(...SCANS.map(id => load('ph', id, loadScan(id))));
    jobs.push(...SCANNED_TREES.map(id => load('phTree', id, loadScannedTree(id))));
  }
  await Promise.all(jobs);
}

async function fetchList() {
  try {
    const response = await fetch(LIST, { cache: 'no-cache' });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function loadTown(entry, onLoaded) {
  if (!entry) return;
  try {
    Object.assign(MODELS.buildings, await loadBuildings(entry.file));
    onLoaded?.('buildings');
  } catch (error) {
    console.warn('buildings failed', error);
  }
}

// A copy of a prop standing on the ground, or null if its model isn't there.
export function propInstance(type, x, z, turn = 0, scale = 1) {
  const model = MODELS.props[type];
  return model ? placeProp(model, { x, z, turn, scale }) : null;
}
