// Armour pieces made for one of the models (public/models/<folder>/<name>.glb), each loaded once and shared by every
// figure of it. Its index.json says for each piece its version, and what of the body it covers.
import { gltfLoader } from '../models.js';

export function createPieceLibrary(folder) {
  const loader = gltfLoader();
  const pieces = new Map();
  let index = null;
  let loadingIndex = null;

  // The index is null until this has finished, and empty if it can't be had.
  function loadIndex() {
    loadingIndex ??= fetch(`/models/${folder}/index.json`, { cache: 'no-cache' })
      .then(response => (response.ok ? response.json() : {}))
      .catch(() => ({}))
      .then(found => {
        index = found;
      });
    return loadingIndex;
  }

  // Resolves to the piece's scene, or null if it can't be had.
  function load(name) {
    if (!pieces.has(name)) {
      const version = index?.[name]?.v;
      const url = `/models/${folder}/${name}.glb${version ? '?v=' + version : ''}`;
      const loading = loader.loadAsync(url).then(
        gltf => gltf.scene,
        () => null,
      );
      pieces.set(name, loading);
    }
    return pieces.get(name);
  }

  return {
    loadIndex,
    load,
    has: name => Boolean(index?.[name]),
    coversOf: name => index?.[name]?.covers ?? [],
  };
}
