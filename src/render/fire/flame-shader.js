// How a flame is drawn: one upright card facing the camera, a small body of fire on it. Noise warped by noise rises
// through a soft column that breaks into tongues, white-yellow low in the middle, orange, then deep red at the edges.

// iSize: width, height and heat. iAge: how far through its life it is (0 to 1), and its seed.
export const FLAME_VERTEX_SHADER = `
attribute vec3 iPos;
attribute vec3 iSize;
attribute vec2 iAge;
uniform vec3 uRight;
varying vec2 vUv;
varying vec3 vFlame;
void main() {
  vUv = uv;
  vFlame = vec3(iAge, iSize.z);
  float grow = smoothstep(0.0, 0.18, iAge.x);
  // a little wider and taller than asked: the fire inside the card is narrower
  vec2 size = iSize.xy * vec2(1.35 * mix(0.55, 1.0, grow), 1.15 * grow * mix(1.0, 0.5, iAge.x));
  vec3 place = iPos + uRight * (position.x * size.x) + vec3(0.0, position.y * size.y, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(place, 1.0);
}`;

// layeredNoise goes from 0 to 0.875.
const NOISE_GLSL = `
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float low = mix(hash(cell), hash(cell + vec2(1.0, 0.0)), f.x);
  float high = mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), f.x);
  return mix(low, high, f.y);
}
float layeredNoise(vec2 p) {
  float sum = 0.5 * noise(p);
  p = p * 2.03 + vec2(1.7, 9.2);
  sum += 0.25 * noise(p);
  p = p * 2.01 + vec2(8.3, 2.8);
  return sum + 0.125 * noise(p);
}`;

export const FLAME_FRAGMENT_SHADER = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vFlame;
${NOISE_GLSL}
void main() {
  float age = vFlame.x;
  float seed = vFlame.y;
  float hot = vFlame.z;
  float t = uTime * 1.7 + seed * 31.0;
  float x = (vUv.x - 0.5) * 2.0;
  float y = vUv.y;
  vec2 p = vec2(vUv.x * 2.4 + seed * 5.0, y * 1.7 - t);
  // the tongues sway and curl
  vec2 warp = vec2(layeredNoise(p + vec2(0.0, t * 0.35)), layeredNoise(p * 1.3 + vec2(5.2, 1.3)));
  float f = layeredNoise(p * 1.5 + (warp - 0.44) * 1.8 + vec2(0.0, -t * 0.6));
  float sway = y * (warp.x - 0.44) * 1.25 + y * y * 0.14;
  float column = abs(x + sway + (f - 0.44) * y * 0.58);
  float width = 0.85 - y * 0.68 + (warp.y - 0.44) * 0.36;
  float fuel = 1.0 - column / max(0.09, width) - y * 0.93 + (f - 0.44) * (1.2 + y);
  float foot = smoothstep(0.0, 0.09 + 0.11 * column, y);
  float edge = 1.0 - smoothstep(0.79, 1.0, max(abs(x), y));
  float fade = 1.0 - smoothstep(0.42, 1.0, age);
  float opacity = smoothstep(-0.14, 0.38, fuel) * foot * edge * fade;
  if (opacity < 0.01) discard;
  float heat = clamp(fuel * 0.87 + hot * 0.18 - age * 0.31 - y * 0.16, 0.0, 1.0);
  vec3 colour = mix(vec3(0.26, 0.006, 0.001), vec3(1.0, 0.083, 0.002), smoothstep(0.0, 0.41, heat));
  colour = mix(colour, vec3(1.25, 0.42, 0.012), smoothstep(0.4, 0.74, heat));
  colour = mix(colour, vec3(1.4, 0.92, 0.34), smoothstep(0.74, 1.0, heat));
  gl_FragColor = vec4(colour * opacity * 0.84, opacity * 0.72);
}`;
