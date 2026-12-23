// The haze of light that rises out of an open chest: a flaring tube that glows most where it faces the camera, least at
// its outline, and fades from the rim upwards.
import * as THREE from 'three';

const SHAPE = new THREE.CylinderGeometry(0.7, 0.42, 1, 20, 1, true).translate(0, 0.5, 0);
const HEIGHT = 1.15; // metres
const WIDTH_SHARE = 0.62; // of the chest's width and depth
const RISE_TIME = 0.6; // seconds
const OUT_OF_SIGHT = -50; // metres

const VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vN, vV;
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT_SHADER = `
uniform float uA, uT;
varying vec2 vUv;
varying vec3 vN, vV;
void main() {
  float face = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
  float up = pow(1.0 - vUv.y, 2.2);
  float shimmer = 0.85 + 0.15 * sin(vUv.x * 37.0 + uT * 2.3) * sin(vUv.y * 9.0 - uT * 1.7);
  gl_FragColor = vec4(vec3(1.0, 0.74, 0.4) * shimmer, clamp(uA * face * up * 1.6, 0.0, 1.0));
}`;

export function createHaze({ width, depth }, height) {
  const haze = new THREE.Mesh(SHAPE, createMaterial());
  haze.position.y = height;
  haze.scale.set(width * WIDTH_SHARE, HEIGHT, depth * WIDTH_SHARE);
  haze.renderOrder = 4;
  return haze;
}

// `time`: seconds, for its shimmer; `sinceOpened`: seconds.
export function updateHaze(haze, { strength, time, sinceOpened }) {
  const { uA, uT } = haze.material.uniforms;
  uA.value = 0.55 * strength;
  uT.value = time;
  haze.scale.y = HEIGHT * (0.75 + 0.25 * Math.min(1, sinceOpened / RISE_TIME));
}

// One to compile the shader with while the game loads, so that the first chest opened doesn't stall it.
export function createHazeWarmUp() {
  const mesh = new THREE.Mesh(SHAPE, createMaterial());
  mesh.position.y = OUT_OF_SIGHT;
  mesh.frustumCulled = false;
  mesh.userData.dispose = () => mesh.material.dispose();
  return mesh;
}

function createMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uT: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });
}
