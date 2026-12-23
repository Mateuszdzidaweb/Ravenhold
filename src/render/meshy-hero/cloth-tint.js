// The four looks: his shirt, sleeves and shoulder mantle (the grey-blue cloth of the texture) take the look's coat
// colour. Skin, leather, hair and trousers keep their own: cloth is picked out by colour, not saturated and not too
// dark.
import * as THREE from 'three';
import { patchShader } from '../meshy/shader-patch.js';

const CLOTH_BRIGHTNESS = 0.066; // the cloth's own average (linear), kept so that its folds still read
const GREYING = 0.2; // dyed wool, not paint

const TINT_CLOTH = `#include <map_fragment>
  { vec3 c = diffuseColor.rgb; float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
    float sat = (mx - mn) / max(mx, 1e-4), lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float k = (1.0 - smoothstep(0.32, 0.45, sat)) * smoothstep(0.03, 0.045, lum) * smoothstep(-0.01, 0.01, c.b - c.r);
    diffuseColor.rgb = mix(c, uClothTint * (lum / ${CLOTH_BRIGHTNESS.toFixed(3)}), k); }`;

// `coat`: the look's colour; without one the material stays as it is.
export function tintCloth(material, coat) {
  if (coat == null) return material;
  const tint = { value: clothColour(coat) };
  patchShader(material, 'cloth', shader => {
    shader.uniforms.uClothTint = tint;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uClothTint;')
      .replace('#include <map_fragment>', TINT_CLOTH);
  });
  return material;
}

function clothColour(coat) {
  const colour = new THREE.Color(coat);
  const brightness = colour.r * 0.2126 + colour.g * 0.7152 + colour.b * 0.0722;
  colour.multiplyScalar(CLOTH_BRIGHTNESS / Math.max(brightness, 1e-3));
  return colour.lerp(new THREE.Color().setScalar(CLOTH_BRIGHTNESS), GREYING);
}
