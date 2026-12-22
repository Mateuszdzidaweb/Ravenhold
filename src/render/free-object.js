// Freeing the graphics memory of a part of the scene that has been taken out of it.

// `object` must be out of the scene already. What the scene still shows is kept: the two may share textures and
// materials.
export function freeUnshared(object, scene) {
  const inUse = new Set();
  scene.traverse(part => addResources(part, inUse));
  const own = new Set();
  object.traverse(part => {
    if (part.isLight || part.isInstancedMesh) part.dispose?.();
    addResources(part, own);
  });
  for (const resource of own) {
    if (!inUse.has(resource)) resource.dispose();
  }
}

// The geometry, materials and textures it is drawn with.
function addResources(part, resources) {
  if (part.geometry) resources.add(part.geometry);
  for (const material of [part.material || []].flat()) {
    resources.add(material);
    for (const value of Object.values(material)) {
      if (value?.isTexture) resources.add(value);
    }
  }
}
