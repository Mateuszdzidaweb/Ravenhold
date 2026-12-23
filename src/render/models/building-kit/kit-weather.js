// What the weather does to the buildings, worked out in the shader as the scans can't know it: damp and moss at the
// foot of the walls, stains over the plaster, moss on the roofs, and dew.

// How wet with dew everything is, 0 to 1 (set by src/game/picture/lighting.js). A uniform for all of them.
export const DEW = { value: 0 };

const WALLS = new Set(['stone', 'plaster', 'timber', 'wood']);
const ROOFS = new Set(['roof', 'slate']);

const VERTEX_START = 'varying vec3 vPlace, vFacing;\n';
const VERTEX = `
#include <worldpos_vertex>
vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
vFacing = normalize(mat3(modelMatrix) * objectNormal);`;

const FRAGMENT_START = `
varying vec3 vPlace, vFacing;
uniform float uDew;
float takesDew = 1.0;
float chanceAt(vec3 cell) {
  return fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}
float noiseAt(vec3 place) {
  vec3 cell = floor(place);
  vec3 along = fract(place);
  along = along * along * (3.0 - 2.0 * along);
  float lowNear = mix(chanceAt(cell), chanceAt(cell + vec3(1, 0, 0)), along.x);
  float highNear = mix(chanceAt(cell + vec3(0, 1, 0)), chanceAt(cell + vec3(1, 1, 0)), along.x);
  float lowFar = mix(chanceAt(cell + vec3(0, 0, 1)), chanceAt(cell + vec3(1, 0, 1)), along.x);
  float highFar = mix(chanceAt(cell + vec3(0, 1, 1)), chanceAt(cell + vec3(1, 1, 1)), along.x);
  return mix(mix(lowNear, highNear, along.y), mix(lowFar, highFar, along.y), along.z);
}
`;

// Rising damp and splashed mud, with moss creeping up from it. The foot of a wall takes the most dew.
const WALL_FOOT = `
float foot = 1.0 - smoothstep(0.05, 1.1 + noiseAt(vPlace * 1.7) * 0.5, vPlace.y);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.58, 0.52), foot);
float mossHeight = 1.0 - smoothstep(0.1, 1.7 + noiseAt(vPlace * 0.9) * 0.8, vPlace.y);
float moss = mossHeight * smoothstep(0.42, 0.7, noiseAt(vPlace * 1.9) * 0.7 + noiseAt(vPlace * 6.0) * 0.3);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.11, 0.04), moss * 0.75);
takesDew = 0.45 + foot * 0.55;`;

// Broad, taller than wide.
const PLASTER_STAINS = `
float stain = noiseAt(vPlace * vec3(0.7, 0.35, 0.7)) * 0.65 + noiseAt(vPlace * 2.3) * 0.35;
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.8, 0.76, 0.68), smoothstep(0.5, 0.85, stain));`;

// In patches, most on the slopes that face north, away from the sun.
const ROOF_MOSS = `
float shade = mix(0.55, 1.0, smoothstep(0.05, 0.45, -vFacing.z));
float roofMoss = shade * smoothstep(0.5, 0.76, noiseAt(vPlace * 0.8) * 0.6 + noiseAt(vPlace * 3.3) * 0.4);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.1, 0.035), roofMoss * 0.8);`;

const DEW_COLOR = `
diffuseColor.rgb *= 1.0 - uDew * 0.12 * takesDew;`;

const DEW_GLOSS = `
#include <roughnessmap_fragment>
roughnessFactor *= 1.0 - uDew * 0.6 * takesDew;`;

// `surface`: 'stone', 'plaster', 'timber', 'wood', 'roof' or 'slate'.
export function addWeather(material, surface) {
  const color = [
    '#include <color_fragment>',
    WALLS.has(surface) ? WALL_FOOT : '',
    surface === 'plaster' ? PLASTER_STAINS : '',
    ROOFS.has(surface) ? ROOF_MOSS : '',
    DEW_COLOR,
  ].join('');
  material.onBeforeCompile = shader => {
    shader.uniforms.uDew = DEW;
    shader.vertexShader = VERTEX_START + shader.vertexShader.replace('#include <worldpos_vertex>', VERTEX);
    shader.fragmentShader =
      FRAGMENT_START +
      shader.fragmentShader
        .replace('#include <color_fragment>', color)
        .replace('#include <roughnessmap_fragment>', DEW_GLOSS);
  };
  material.customProgramCacheKey = () => `kit-${surface}`;
}
