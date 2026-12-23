// A dome of glassy ice swelling over a place, then shattering (Frost Nova).
import * as THREE from 'three';
import { easeOut } from '../easing.js';
import { flashCold } from './cold-light.js';
import { throwSplinters } from './splinters.js';

const SWELLING = 0.55; // the part of its time it takes to reach its size
const FADE = 0.3; // the last part of its time in which it fades

const VERTEX_SHADER = `
varying vec3 vFacing, vToCamera;
void main() {
  vFacing = normalize(normalMatrix * normal);
  vec4 place = modelViewMatrix * vec4(position, 1.0);
  vToCamera = -place.xyz;
  gl_Position = projectionMatrix * place;
}`;

// Brightest at its rim, see-through in the middle.
const FRAGMENT_SHADER = `
uniform float uOpacity;
varying vec3 vFacing, vToCamera;
void main() {
  float rim = pow(1.0 - abs(dot(normalize(vFacing), normalize(vToCamera))), 2.2);
  gl_FragColor = vec4(vec3(0.5, 0.78, 1.0) * (0.18 + 0.9 * rim), uOpacity * (0.08 + 0.8 * rim));
}`;

export function swellDome(frost, { x, z }, radius, seconds) {
  const geometry = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
  const material = createGlassMaterial();
  const dome = new THREE.Mesh(geometry, material);
  dome.position.set(x, 0.02, z);
  dome.renderOrder = 5;
  const step = progress => {
    const swollen = Math.min(1, progress / SWELLING);
    dome.scale.setScalar(0.15 + easeOut(swollen) * radius);
    material.uniforms.uOpacity.value = Math.min(1, (1 - progress) / FADE) * (0.7 + 0.3 * swollen);
  };
  frost._run(dome, seconds, step, [geometry, material]);
  const middle = new THREE.Vector3(x, 0.6, z);
  // just before it is gone
  setTimeout(() => shatter(frost, middle, radius), seconds * 880);
  flashCold(frost.fx, middle, 18);
}

function createGlassMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uOpacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function shatter(frost, middle, radius) {
  throwSplinters(frost, middle, [{ count: 20 + Math.round(radius * 4), reach: radius * 1.1 }]);
  flashCold(frost.fx, middle, 20);
}
