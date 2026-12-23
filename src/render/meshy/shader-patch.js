// Adds a few lines of our own to a material's shader, after whatever was added before. `name` keeps shaders with
// different additions apart: three.js would otherwise give them the same program.
export function patchShader(material, name, patch) {
  const earlierPatch = material.onBeforeCompile;
  const earlierKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    earlierPatch.call(material, shader, renderer);
    patch(shader);
  };
  material.customProgramCacheKey = () => `${earlierKey()}|${name}`;
}
