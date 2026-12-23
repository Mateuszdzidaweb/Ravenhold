// Puts a photo of stone on a material from three sides, in metres along each stone (its size is taken from its instance
// matrix), so it needs no texture coordinates and doesn't stretch up the tall spikes.

const SCALE = '0.550'; // pictures a metre
const GAIN = '5.8'; // brings the photo's average, about 0.15, back to the material's own colour

const VARYINGS = 'varying vec3 vTriP, vTriN;';

const SIZED_POSITION = `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vTriP = position * vec3(
      length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)
    );
  #else
    vTriP = position;
  #endif
  vTriN = normal;`;

// Mostly the photo's light and shade: a third of its own sandy colour is kept.
const PHOTO_COLOR = `
  vec3 triW = pow(abs(normalize(vTriN)), vec3(4.0));
  triW /= dot(triW, vec3(1.0));
  vec3 triP = vTriP * ${SCALE};
  vec3 triC = texture2D(triMap, triP.yz).rgb * triW.x
    + texture2D(triMap, triP.xz).rgb * triW.y
    + texture2D(triMap, triP.xy).rgb * triW.z;
  float triL = dot(triC, vec3(0.333)) * ${GAIN};
  diffuseColor.rgb *= mix(vec3(triL), triC * ${GAIN}, 0.35);`;

const CREVICE_GLOW = `#include <emissivemap_fragment>
  totalEmissiveRadiance *= clamp(1.7 - triL, 0.15, 1.6);`;

// `glowsInCrevices`: the material's glow is strongest where the photo is dark.
export function showScan(material, picture, { glowsInCrevices = false } = {}) {
  material.onBeforeCompile = shader => {
    shader.uniforms.triMap = { value: picture };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VARYINGS}`)
      .replace('#include <begin_vertex>', SIZED_POSITION);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D triMap; ${VARYINGS}`)
      .replace('#include <map_fragment>', PHOTO_COLOR);
    if (!glowsInCrevices) return;
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', CREVICE_GLOW);
  };
  // their own names, or three.js would give both kinds of stone the first one's shader
  material.customProgramCacheKey = () => (glowsInCrevices ? 'hot stone scan' : 'stone scan');
  material.needsUpdate = true;
}
