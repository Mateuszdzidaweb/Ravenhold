// Burnt ground: a dark scorch with embers in it that glow, then cool.
import * as THREE from 'three';
import { paintOnce } from '../effects/paint-once.js';
import { randomBetween } from '../random.js';
import { GROUND_SQUARE, PICTURE_VERTEX_SHADER } from './ground-shapes.js';

const TAU = Math.PI * 2;
const SIZE = 256; // pixels
const MIDDLE = SIZE / 2;
const BLOTS = 60;
const EMBERS = 170;
const APPEARING = 0.12; // seconds
const FADING = 0.8; // seconds

// In the picture, red is the scorch and green the embers.
const FRAGMENT_SHADER = `
uniform sampler2D uTex;
uniform float uGlow, uFade, uTime;
varying vec2 vUv;
void main() {
  vec4 burnt = texture2D(uTex, vUv);
  float flicker = 0.8 + 0.2 * sin(uTime * 7.0 + vUv.x * 13.0 + vUv.y * 9.0);
  float ember = burnt.g * uGlow * flicker;
  vec3 colour = mix(vec3(0.03, 0.022, 0.018), vec3(1.0, 0.11, 0.008) * 1.4, clamp(ember, 0.0, 1.0));
  float opacity = max(burnt.r * 0.82, ember) * uFade;
  if (opacity < 0.01) discard;
  gl_FragColor = vec4(colour, opacity);
}`;

const getPicture = paintOnce(SIZE, context => {
  context.fillStyle = '#000';
  context.fillRect(0, 0, SIZE, SIZE);
  context.globalCompositeOperation = 'lighter';
  for (let count = 0; count < BLOTS; count++) {
    const angle = Math.random() * TAU;
    const distance = Math.sqrt(Math.random()) * SIZE * 0.3;
    paintSpot(context, { angle, distance, radius: randomBetween(18, 52) }, 'rgba(70,0,0,1)');
  }
  // clustered towards the middle
  for (let count = 0; count < EMBERS; count++) {
    const angle = Math.random() * TAU;
    const distance = Math.random() ** 1.4 * SIZE * 0.36;
    const radius = randomBetween(2, 7);
    paintSpot(context, { angle, distance, radius }, `rgba(0,${Math.round(randomBetween(90, 200))},0,1)`);
  }
  paintSpot(context, { angle: 0, distance: 0, radius: SIZE * 0.22 }, 'rgba(0,90,0,1)');
  fadeToEdge(context);
});

// `radius`: metres. `glow`: how bright its embers start. Gone after `seconds`.
export function scorchGround(fire, { x, z }, { radius, seconds, glow }) {
  const material = new THREE.ShaderMaterial({
    vertexShader: PICTURE_VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    uniforms: { uTex: { value: getPicture() }, uGlow: { value: glow }, uFade: { value: 0 }, uTime: fire.uTime },
  });
  const mesh = new THREE.Mesh(GROUND_SQUARE, material);
  mesh.scale.set(2 * radius, 1, 2 * radius);
  // each at its own height, so that two that overlap don't flicker
  mesh.position.set(x, 0.032 + Math.random() * 0.005, z);
  mesh.rotation.y = Math.random() * TAU;
  mesh.renderOrder = 2;
  const { uFade, uGlow } = material.uniforms;
  const step = progress => {
    uFade.value = Math.min(1, (progress * seconds) / APPEARING, ((1 - progress) * seconds) / FADING);
    uGlow.value = glow * Math.max(0, 1 - progress * 1.6) ** 1.5;
  };
  fire._run(mesh, seconds, step, [material]);
}

function paintSpot(context, { angle, distance, radius }, colour) {
  const x = MIDDLE + Math.cos(angle) * distance;
  const y = MIDDLE + Math.sin(angle) * distance;
  const spot = context.createRadialGradient(x, y, 0, x, y, radius);
  spot.addColorStop(0, colour);
  spot.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = spot;
  context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
}

function fadeToEdge(context) {
  const fade = context.createRadialGradient(MIDDLE, MIDDLE, SIZE * 0.18, MIDDLE, MIDDLE, SIZE * 0.5);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = fade;
  context.fillRect(0, 0, SIZE, SIZE);
  context.globalCompositeOperation = 'destination-over';
  context.fillStyle = '#000';
  context.fillRect(0, 0, SIZE, SIZE);
}
