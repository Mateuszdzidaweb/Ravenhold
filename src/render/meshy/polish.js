// The figures' surface. The relief maps that come with the models are nearly blank, so they read flat, and their
// textures carry near-black patches and near-white bits that bloomed. So each material:
//  - takes its colour texture as a bump map too: seams, straps, folds and quilting stand out under the light. The blank
//    normal map is dropped, one texture fewer to sample;
//  - runs its colours through a curve: a touch more saturation, near-black patches raised, near-white held back.
import { patchShader } from './shader-patch.js';

const BUMP = 2.2;
const SATURATION = 1.14;
const BLOOM_KNEE = 0.36; // brighter than this is held back
const BLOOM_SOFTNESS = 1.8;
// the darkest a texel may be (linear); a hood's painted patches need more
export const DARKEST = 0.012;
export const DARKEST_HOOD = 0.032;

export function polish(material, darkest = DARKEST) {
  if (material.userData.polish || !material.map) return material;
  material.userData.polish = true;
  material.normalMap = null;
  material.bumpMap = material.map;
  material.bumpScale = BUMP;
  patchShader(material, 'polish' + darkest, shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', colourCurve(darkest));
  });
  material.needsUpdate = true;
  return material;
}

// The darkest patches are raised keeping their hue; pure black gets a cold grey.
function colourCurve(darkest) {
  const black = [darkest * 0.8, darkest * 0.9, darkest].map(share => share.toFixed(3)).join(', ');
  return `{ vec3 c = diffuseColor.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = max(mix(vec3(l), c, ${SATURATION.toFixed(2)}), 0.0);
        float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
        c = l2 > 1e-4 ? c * max(1.0, min(4.0, ${darkest.toFixed(3)} / l2)) : vec3(${black});
        c = c / (1.0 + max(c - ${BLOOM_KNEE.toFixed(2)}, 0.0) * ${BLOOM_SOFTNESS.toFixed(1)});
        diffuseColor.rgb = c; }
      #include <color_fragment>`;
}
