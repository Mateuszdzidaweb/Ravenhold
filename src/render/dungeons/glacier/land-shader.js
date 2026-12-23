// The land's shader in every theme: grain and bands in the rock, soft unevenness and wind ripples in the snow, and
// a few specks of snow that catch the light and twinkle.
// land-scans-shader.js adds the photographed snow, ice and rock at the two marks below.

export const COLOUR_MARK = '// scans: colour';
export const RELIEF_MARK = '// scans: relief';

const NOISE_GLSL = `
float gH(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float gN(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float top = mix(gH(i), gH(i + vec2(1, 0)), f.x);
  float bottom = mix(gH(i + vec2(0, 1)), gH(i + vec2(1, 1)), f.x);
  return mix(top, bottom, f.y);
}`;

// The land's vertex colours are dark where it is rock and light where it is snow.
const COLOUR_GLSL = `
float rock = 1.0 - smoothstep(0.4, 0.75, dot(vColor.rgb, vec3(0.333)));
float patches = gN(vWp.xz * 0.9 + vWp.y * 0.6);
float grain = gN(vWp.xz * 3.7 - vWp.y * 2.9);
float drifts = gN(vWp.xz * 0.25);
float snowShade = 0.93 + 0.12 * patches + 0.06 * drifts;
float rockShade = 0.62 + 0.42 * patches * (0.6 + 0.8 * grain) + 0.12 * sin(vWp.y * 7.0 + patches * 6.0);
diffuseColor.rgb *= mix(snowShade, rockShade, rock);
${COLOUR_MARK}`;

// Ripples and grain at two sizes and broad drifts, which the low sun picks out.
const RELIEF_GLSL = `
{
  float upward = smoothstep(0.5, 0.9, normalize(vWn).y);
  float snow = (1.0 - rock) * upward;
  vec3 ripples = texture2D(uSnowN, vWp.xz / 5.5).xyz * 2.0 - 1.0;
  vec3 fine = texture2D(uSnowN, vWp.xz / 1.9 + 0.37).xyz * 2.0 - 1.0;
  vec3 broad = snow > 0.01 ? texture2D(uSnowN, vWp.xz / 13.0 + 0.71).xyz * 2.0 - 1.0 : vec3(0.0);
  vec2 slope = ripples.xy + fine.xy * 0.5 + broad.xy * 1.2;
  vec3 relief = vec3(slope.x, 0.0, -slope.y) * 0.7 * snow;
  ${RELIEF_MARK}
  normal = normalize(normal + (viewMatrix * vec4(relief, 0.0)).xyz);
}`;

const GLINTS_GLSL = `
{
  vec2 place = vWp.xz * 7.0;
  vec2 cell = floor(place);
  float chance = gH(cell);
  vec2 speck = vec2(gH(cell + 17.0), gH(cell + 31.0)) * 0.6 + 0.2;
  float twinkle = 0.5 + 0.5 * sin(uTime * (2.0 + chance * 3.0) + chance * 60.0);
  float glint = step(0.985, chance) * smoothstep(0.12, 0.0, length(fract(place) - speck)) * twinkle;
  glint *= (1.0 - rock) * smoothstep(-0.5, 0.0, vWp.y);
  totalEmissiveRadiance += vec3(0.85, 0.93, 1.0) * glint * 2.2;
}`;

export function addSnowAndRock(shader, relief, uTime) {
  shader.uniforms.uTime = uTime;
  shader.uniforms.uSnowN = { value: relief };
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp;\nvarying vec3 vWn;')
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
      vWn = normalize(mat3(modelMatrix) * objectNormal);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vWp;
      varying vec3 vWn;
      uniform float uTime;
      uniform sampler2D uSnowN;
      ${NOISE_GLSL}`,
    )
    .replace('#include <color_fragment>', `#include <color_fragment>\n${COLOUR_GLSL}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEF_GLSL}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLINTS_GLSL}`);
}
