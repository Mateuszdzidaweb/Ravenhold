// Leaves moving in the wind: the crown sways, more the higher it is, and each leaf flutters.

const leafWind = flutter => `
#include <begin_vertex>
vec4 place = modelMatrix * vec4(transformed, 1.0);
float height = max(0.0, place.y - 1.2);
float sway = sin(uTime * 1.4 + place.x * 0.35 + place.z * 0.27) * 0.6;
sway += sin(uTime * 2.9 + place.x * 1.3 + place.y * 0.7) * 0.25;
transformed.x += sway * 0.022 * height;
transformed.z += sway * 0.015 * height;
float shiver = sin(uTime * 7.0 + place.x * 9.0 + place.y * 11.0 + place.z * 5.0);
transformed += objectNormal * shiver * 0.025 * ${flutter.toFixed(2)};`;

// `time`: a uniform, in seconds. `flutter`: 1 for broad leaves, less for needles.
export function moveInWind(material, time, flutter = 1) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader =
      'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', leafWind(flutter));
  };
  material.customProgramCacheKey = () => `leaf-wind-${flutter}`;
  return material;
}
