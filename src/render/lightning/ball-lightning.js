// Ball Lightning: a swirling ball of plasma, a card turned to the camera, with tendrils and arcs to the ground.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { skipSoftShadowsUntilRemoved } from '../scene.js';
import { GROUND, placeRound } from './places.js';
import { PALE_SPARK, STRIKE_SPARK, throwSparks } from './sparks.js';

const TAU = Math.PI * 2;
const SIZE = 1.7; // metres across, with its halo
const FULL_GROWN = 0.8; // of its size, before arcs reach the ground
const CARD = new THREE.PlaneGeometry(1, 1);

const tendrilLook = { w: 0.022, life: 0.07, br: 0, rough: 0.3, every: 1 }; // its width follows the ball's size
const INTO_GROUND = { w: 0.03, life: 0.12, br: 1, rough: 0.2 };
const SHED_SPARK = { sideways: 1.2, rise: [-0.8, 1.2], life: [0.12, 0.25], size: 0.1, color: PALE_SPARK };
const POP_SPARKS = {
  sideways: 3,
  rise: [-1, 3],
  life: [0.15, 0.35],
  size: [0.06, 0.12],
  drag: 6,
  color: STRIKE_SPARK,
};

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// Two layers of bright threads turning opposite ways over a white core.
const FRAGMENT_SHADER = `
uniform float uTime;
varying vec2 vUv;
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
vec2 turned(vec2 p, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * p.x - s * p.y, s * p.x + c * p.y);
}
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  if (r > 1.0) discard;
  float core = smoothstep(0.38, 0.0, r);
  float shell = smoothstep(0.52, 0.36, r) * 0.5;
  float halo = pow(1.0 - r, 2.4) * 0.55;
  float threads = smoothstep(0.07, 0.0, abs(noise(turned(p, uTime * 1.9) * 2.8 + uTime) - 0.5));
  threads += smoothstep(0.06, 0.0, abs(noise(turned(p, -uTime * 1.3) * 3.6 + 5.0 - uTime * 0.7) - 0.5));
  threads *= smoothstep(0.9, 0.3, r);
  vec3 colour = vec3(0.42, 0.56, 1.0) * (halo + shell + threads * 1.5);
  colour += vec3(1.0) * core * (2.0 + 0.6 * sin(uTime * 31.0));
  gl_FragColor = vec4(colour, 1.0);
}`;

const center = new THREE.Vector3();
const end = new THREE.Vector3();

// Every ball shares it. `time`: a uniform, in seconds.
export function createPlasmaMaterial(time) {
  return new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uTime: time },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

// Its `userData.tick(age)` is called each frame.
export function createBallLightning(light) {
  const { fx } = light;
  const ball = new THREE.Mesh(CARD, light.plasmaMaterial);
  ball.scale.setScalar(SIZE);
  ball.renderOrder = 6;
  const group = new THREE.Group();
  group.add(ball);
  skipSoftShadowsUntilRemoved(light.scene, ball, group);
  let nextTendril = 0;
  let nextGroundArc = 0.2;
  group.userData.tick = age => {
    if (fx.camera) ball.quaternion.copy(fx.camera.quaternion);
    if (!group.visible) return;
    const size = group.scale.x;
    group.getWorldPosition(center);
    if (age > nextTendril) {
      nextTendril = age + randomBetween(0.03, 0.07);
      reachOut(light, size);
    }
    if (age > nextGroundArc && size > FULL_GROWN) {
      nextGroundArc = age + randomBetween(0.18, 0.4);
      reachGround(light);
    }
    if (Math.random() < 0.5) shedSpark(fx);
  };
  group.userData.dispose = () => {}; // its shape and material are shared
  return group;
}

function reachOut(light, size) {
  const angle = randomBetween(0, TAU);
  const rise = randomBetween(-0.8, 0.8);
  const length = randomBetween(0.45, 1.0) * size;
  tendrilLook.w = 0.022 * size;
  light.bolt(center, placeRound(end, center, angle, length, center.y + rise * length), tendrilLook);
}

function reachGround(light) {
  placeRound(end, center, randomBetween(0, TAU), randomBetween(0.3, 1.6), GROUND);
  light.bolt(center, end, INTO_GROUND);
  light.glow(end.x, end.z, 1.2, 0.2, 0.5);
}

function shedSpark(fx) {
  end.set(
    center.x + randomBetween(-0.2, 0.2),
    center.y + randomBetween(-0.2, 0.2),
    center.z + randomBetween(-0.2, 0.2),
  );
  throwSparks(fx, end, 1, SHED_SPARK);
}

// The end of one: it bursts.
export function popBallLightning(light, place) {
  for (let index = 0; index < 7; index++) {
    const angle = randomBetween(0, TAU);
    const rise = randomBetween(-0.7, 0.5);
    const length = randomBetween(0.8, 1.6);
    placeRound(end, place, angle, length, Math.max(GROUND, place.y + rise * length));
    const flash = index === 0 ? 22 : 0;
    light.bolt(place, end, { w: 0.03, life: randomBetween(0.1, 0.18), br: 1, rough: 0.22, flash });
  }
  throwSparks(light.fx, place, 18, POP_SPARKS);
  light.glow(place.x, place.z, 2, 0.3, 0.7);
}
