// Where Titan's Fall will land: scorched ground with a molten edge and turning runes, and a ring that closes to the
// middle as the maul comes down, so that the timing reads at a glance.
import * as THREE from 'three';
import { skipSoftShadowsUntilRemoved } from '../scene.js';

const FADE_IN = 0.12; // seconds
const FADE_OUT = 0.15;

// uK: how far the ring has closed, 0 to 1. uT: seconds. uR: metres. uA: opacity. Colours here are linear: they show
// brighter on screen.
const FRAGMENT_SHADER = `
  uniform float uK, uT, uR, uA;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float d = length(p);
    if (d > 1.0) discard;
    float fromEdge = (1.0 - d) * uR;
    float fromMiddle = d * uR;

    float edge = smoothstep(0.09, 0.0, abs(fromEdge - 0.08));
    float glow = exp(-fromEdge * 2.2) * 0.55;
    float turn = atan(p.y, p.x) + uT * 0.35;
    float rune = step(0.82, fract(turn * 16.0 / 6.2832)) * smoothstep(0.05, 0.0, abs(fromEdge - 0.45));
    float closing = (1.0 - uK) * uR;
    float ring = smoothstep(0.12, 0.0, abs(fromMiddle - closing)) * smoothstep(0.0, 0.1, uK);
    float crossed = smoothstep(closing + 0.05, closing + 1.2, fromMiddle) * 0.06 * uK;
    float pulse = 0.85 + 0.15 * sin(uT * 9.0 + uK * 6.0);

    vec3 scorched = vec3(0.02, 0.006, 0.002), molten = vec3(0.85, 0.16, 0.02), gold = vec3(1.0, 0.5, 0.12);
    float lit = clamp(edge * pulse + glow * 0.35 + rune * (0.4 + 0.5 * uK) + ring + crossed, 0.0, 1.0);
    vec3 light = mix(molten, gold, clamp(edge * 0.5 + ring * 0.5, 0.0, 1.0));
    float alpha = max(0.42 + 0.18 * uK, lit) * uA;
    gl_FragColor = vec4(mix(scorched, light, lit), alpha);
  }`;

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

export const MARK_SHAPE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

export const MARK_MATERIAL = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { uK: { value: 0 }, uT: { value: 0 }, uR: { value: 5 }, uA: { value: 1 } },
  vertexShader: VERTEX_SHADER,
  fragmentShader: FRAGMENT_SHADER,
});

// `delay`: seconds until the blow lands.
export function markLanding(earth, place, radius, delay) {
  const material = MARK_MATERIAL.clone();
  const { uniforms } = material;
  uniforms.uR.value = radius;
  const mark = new THREE.Mesh(MARK_SHAPE, material);
  mark.position.set(place.x, 0.06, place.z);
  mark.scale.setScalar(radius);
  mark.renderOrder = 3;
  const duration = delay + FADE_OUT;
  const step = progress => {
    const age = progress * duration;
    const fadeIn = Math.min(1, age / FADE_IN);
    const fadeOut = age > delay ? 1 - (age - delay) / FADE_OUT : 1;
    uniforms.uK.value = Math.min(1, age / delay);
    uniforms.uT.value = age;
    uniforms.uA.value = fadeIn * fadeOut;
  };
  skipSoftShadowsUntilRemoved(earth.scene, mark);
  earth._run(mark, duration, step, [material]);
}
