// What stands in the harbour's water (Dark fantasy): wet and dark where the water laps it, with green slime just above
// the waterline.

// Dry above -0.44 m, as the pier's deck is at -0.38. The waterline wavers a little.
const WET_COLOUR = `#include <color_fragment>
if (vPlace.y < -0.44) {
  float along = vPlace.x + vPlace.z,
    waterline = -0.7 + 0.12 * sin(along * 0.9) * sin(along * 0.37 + 1.3);
  float wet = 1.0 - smoothstep(waterline + 0.05, waterline + 0.45, vPlace.y),
    slime = smoothstep(waterline - 0.1, waterline + 0.05, vPlace.y)
      * (1.0 - smoothstep(waterline + 0.12, waterline + 0.4, vPlace.y)),
    dry = 1.0 - smoothstep(-0.52, -0.44, vPlace.y);
  wet *= dry;
  slime *= dry;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.55, 0.55, 0.52), wet);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.75, 0.42), slime * 0.85);
  gWet = wet;
}`;

// Returns `wet(material)`: the wet copy of a material, one for each.
export function createWetCopies() {
  const copies = new Map();
  return material => {
    if (!copies.has(material)) copies.set(material, createWetCopy(material));
    return copies.get(material);
  };
}

function createWetCopy(source) {
  const material = source.clone();
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n  vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
      .replace('#include <color_fragment>', WET_COLOUR)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.35, gWet);',
      )
      .replace('void main() {', 'float gWet = 0.0;\nvoid main() {');
  };
  material.customProgramCacheKey = () => 'wetLine';
  return material;
}
