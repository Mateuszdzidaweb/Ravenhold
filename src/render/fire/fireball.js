// A fireball: a lumpy, boiling ball that rises as it burns out from its edge.
import * as THREE from 'three';
import { easeOut } from '../easing.js';

const BALL = new THREE.IcosahedronGeometry(1, 3);

const VERTEX_SHADER = `
uniform float uAge;
varying vec3 vFacing, vToCamera;
varying float vNoise;
float hash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float noiseLayer(vec3 cell, vec2 f) {
  float low = mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x);
  float high = mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x);
  return mix(low, high, f.y);
}
float noise(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(noiseLayer(cell, f.xy), noiseLayer(cell + vec3(0, 0, 1), f.xy), f.z);
}
void main() {
  float lumps = noise(normal * 3.4 + vec3(0.0, -uAge * 5.0, uAge * 2.0));
  vNoise = lumps * 0.7 + noise(normal * 7.0 - vec3(uAge * 3.0)) * 0.3;
  vec4 place = modelViewMatrix * vec4(position * (1.0 + (vNoise - 0.5) * 0.8), 1.0);
  vToCamera = normalize(-place.xyz);
  vFacing = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * place;
}`;

const FRAGMENT_SHADER = `
uniform float uAge;
varying vec3 vFacing, vToCamera;
varying float vNoise;
void main() {
  float middle = clamp(dot(vFacing, vToCamera), 0.0, 1.0);
  float burn = vNoise * 1.35 + middle * 0.2 - 0.15 - uAge * 1.5;
  float opacity = smoothstep(0.0, 0.25, burn) * (1.0 - smoothstep(0.75, 1.0, uAge));
  if (opacity < 0.01) discard;
  vec3 colour = mix(vec3(0.45, 0.025, 0.0), vec3(1.0, 0.18, 0.015), smoothstep(0.2, 0.6, burn));
  colour = mix(colour, vec3(1.0, 0.55, 0.18), smoothstep(0.7, 1.0, burn) * (1.0 - uAge));
  gl_FragColor = vec4(colour * 1.1, opacity * 0.75);
}`;

export function swellFireball(fire, { x, z }, radius, seconds) {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uAge: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ball = new THREE.Mesh(BALL, material);
  ball.position.set(x, 0.3, z);
  ball.renderOrder = 6;
  const step = progress => {
    const size = radius * (0.25 + 0.75 * easeOut(Math.min(1, progress * 2.2)));
    ball.scale.set(size, size * 0.85, size);
    ball.position.y = 0.3 + progress * radius * 0.7;
    material.uniforms.uAge.value = progress;
  };
  fire._run(ball, seconds, step, [material]);
}
