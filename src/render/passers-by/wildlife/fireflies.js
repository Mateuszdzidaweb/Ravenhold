// Fireflies at night, drifting over the waters' banks and the woods' edges: one draw of points that blink in their
// shader.
import * as THREE from 'three';
import { PROPS, streamPath } from '../../../../shared/world.js';
import { createSequence } from '../../random.js';

const PER_STREAM = 70;
const PER_METRE_OF_LAKE = 2.2; // of its width and depth

const WOODS = [
  { minX: -30, maxX: 34, minZ: -94, maxZ: -40, count: 60 },
  { minX: -30, maxX: 34, minZ: 40, maxZ: 94, count: 50 },
  { minX: 100, maxX: 148, minZ: -94, maxZ: -60, count: 40 },
  { minX: 96, maxX: 150, minZ: 50, maxZ: 94, count: 40 },
];

const VERTEX_SHADER = `
uniform float uTime;
uniform float uNight;
attribute float aPh;
varying float vA;
void main() {
  vec3 drift = vec3(
    sin(uTime * 0.35 + aPh) * 0.9,
    sin(uTime * 0.6 + aPh * 1.3) * 0.35,
    cos(uTime * 0.3 + aPh * 0.7) * 0.9);
  vec4 mv = modelViewMatrix * vec4(position + drift, 1.0);
  gl_Position = projectionMatrix * mv;
  float blink = sin(uTime * 1.7 + aPh * 3.1);
  vA = uNight * smoothstep(0.2, 0.9, blink);
  gl_PointSize = 7.0 * (30.0 / -mv.z);
}`;

const FRAGMENT_SHADER = `
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vec3(0.85, 1.0, 0.45) * a * vA, 1.0);
}`;

export function createFireflies({ group, time, canStand }) {
  const night = { value: 0 }; // 0 by day to 1 at night
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uNight: night },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
  });
  const points = new THREE.Points(createSwarm(canStand), material);
  points.frustumCulled = false;
  group.add(points);
  return {
    points,
    update(hour) {
      night.value = getDarkness(hour);
      points.visible = night.value > 0;
    },
  };
}

function getDarkness(hour) {
  if (hour < 5 || hour > 21) return 1;
  if (hour < 6) return 6 - hour;
  return Math.max(0, hour - 20);
}

function createSwarm(canStand) {
  const random = createSequence(3301);
  const waters = PROPS.filter(prop => prop.zone === 'town' && prop.type === 'water');
  const flies = [
    ...waters.flatMap(water => (water.pts ? placeAlongStream(water, random) : placeRoundLake(water, random))),
    ...WOODS.flatMap(woods => placeInWoods(woods, random, canStand)),
  ];
  const positions = flies.flatMap(({ x, y, z }) => [x, y, z]);
  const phases = flies.map(({ phase }) => phase);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aPh', new THREE.Float32BufferAttribute(phases, 1));
  return geometry;
}

function placeAlongStream(stream, random) {
  const course = streamPath(stream);
  return Array.from({ length: PER_STREAM }, () => {
    const [x, z, , halfWidth] = course[Math.floor(random() * course.length)];
    const angle = random() * Math.PI * 2;
    const distance = halfWidth + 0.3 + random() * 2.5;
    return createFly(random, x + Math.cos(angle) * distance, z + Math.sin(angle) * distance);
  });
}

function placeRoundLake({ x, z, w: width, d: depth }, random) {
  return Array.from({ length: Math.round((width + depth) * PER_METRE_OF_LAKE) }, () => {
    const angle = random() * Math.PI * 2;
    const out = 1 + random() * 0.35;
    return createFly(random, x + ((Math.cos(angle) * width) / 2) * out, z + ((Math.sin(angle) * depth) / 2) * out);
  });
}

const createFly = (random, x, z) => ({ x, y: 0.4 + random() * 1.4, z, phase: random() * 100 });

function placeInWoods({ minX, maxX, minZ, maxZ, count }, random, canStand) {
  const flies = [];
  for (let index = 0; index < count; index++) {
    const x = minX + random() * (maxX - minX);
    const z = minZ + random() * (maxZ - minZ);
    if (canStand(x, z)) flies.push({ x, y: 0.5 + random() * 1.5, z, phase: random() * 100 });
  }
  return flies;
}
