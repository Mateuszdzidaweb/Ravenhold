// Grass as photographed tufts on cards. A clump is five cards leaning out like petals, as upright ones are thin crosses
// from the high camera, and one upright through the middle so that it has no hole in it. The picture has five tufts,
// green above and dried below (tools/grass_atlas.py).
import * as THREE from 'three';
import { ShapeBuilder } from './geometry.js';
import { GRASS_PUSH, PUSH_GLSL } from './grass-push.js';
import { createInSquares, createInstances, standAt } from './instances.js';
import { scatterClumps } from './scatter-grass.js';
import { random, randomBetween } from './sequence.js';

const TUFTS = 5;
const PETALS = 5;
const WIDTH = 0.8; // metres
const LENGTH = 0.5; // metres
const PETAL_LEAN = 0.62; // radians
const SWAY = 1.2; // metres
const LIT_FROM_ABOVE = [0, 1, 0];

const VERTEX_START = `
uniform float uTime;
attribute float aCell;
attribute float aDry;
varying float vHeight;
${PUSH_GLSL}
`;

const PICK_TUFT = `
#include <uv_vertex>
vMapUv = vec2((aCell + uv.x) / ${TUFTS.toFixed(1)}, (1.0 - aDry) * 0.5 + uv.y * 0.498);
vHeight = uv.y;`;

// Gusts roll across the meadow, all one way; walkers push it aside and press it down.
const MOVE = `
vec4 place = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float bend = uv.y * uv.y;
float gust = sin(uTime * 1.6 + root.x * 0.21 + root.z * 0.13) * 0.6;
gust += sin(uTime * 3.1 + root.x * 0.9 + root.z * 0.7) * 0.25 + 0.25;
place.x += gust * 0.085 * bend;
place.z += gust * 0.05 * bend;
vec3 push = pushAt(root.xz, 0.15, 0.85);
place.xz += push.xy * 0.15 * bend;
place.y -= push.z * 0.08 * uv.y * (place.y - root.y + 0.1);
vec4 mvPosition = viewMatrix * place;
gl_Position = projectionMatrix * mvPosition;`;

const DARKER_IN_ROOTS = `
#include <color_fragment>
diffuseColor.rgb *= mix(0.5, 1.08, smoothstep(0.0, 0.7, vHeight));`;

// From both sides.
const LIT_LIKE_GROUND = 'normal = normalize((viewMatrix * vec4(0.15, 1.0, 0.1, 0.0)).xyz);';

export function createCardGrass({ time, count, growthAt, area, square, tufts }) {
  const shape = createClumpShape();
  const material = createMaterial(tufts, time);
  const clumps = scatterClumps({ count, area, growthAt, thin: 0.6, lush: 0.7 }, createClump);
  const group = createInSquares(clumps, { size: square, sway: SWAY }, inSquare => {
    const geometry = shape.clone();
    geometry.setAttribute('aCell', createNumbers(inSquare.map(clump => clump.tuft)));
    geometry.setAttribute('aDry', createNumbers(inSquare.map(clump => (clump.isDry ? 1 : 0))));
    return createInstances(geometry, material, inSquare);
  });
  shape.dispose();
  return group;
}

// Each stretched and shaded its own way.
function createClump(x, z, meadow) {
  const size = randomBetween(0.7, 1.4) * (0.82 + meadow * 0.36);
  const isDry = random() < 0.05 + (1 - meadow) * 0.1;
  const tuft = Math.floor(random() * TUFTS);
  const turn = randomBetween(0, Math.PI * 2);
  const stretch = [
    size * randomBetween(0.8, 1.25),
    size * randomBetween(0.75, 1.2),
    size * randomBetween(0.8, 1.25),
  ];
  const brightness = (0.74 + meadow * 0.26) * (isDry ? 0.72 : 1);
  const tint = new THREE.Color(randomBetween(0.92, 1.05), 1, randomBetween(0.85, 1.0));
  const color = new THREE.Color().setHSL(0, 0, brightness).multiply(tint);
  return { x, z, matrix: standAt(x, z, turn, stretch), color, tuft, isDry };
}

function createClumpShape() {
  const shape = new ShapeBuilder();
  for (let index = 0; index < PETALS; index++) {
    addCard(shape, { angle: (index * Math.PI * 2) / PETALS + 0.3, lean: PETAL_LEAN, out: 0.02 });
  }
  addCard(shape, { angle: 0.9, lean: 0.05, out: 0 });
  return shape.build();
}

// `angle`: which way the card runs. `lean`: outward, in radians. `out`: how far from the middle it stands, in metres.
function addCard(shape, { angle, lean, out }) {
  const alongX = Math.cos(angle);
  const alongZ = Math.sin(angle);
  const first = shape.pointCount;
  for (const [u, v] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]) {
    const aside = (u - 0.5) * WIDTH;
    const outward = out + Math.sin(lean) * v * LENGTH;
    const height = Math.cos(lean) * v * LENGTH + v * 0.06;
    const point = [aside * alongX - alongZ * outward, height, aside * alongZ + alongX * outward];
    shape.addPoint(point, LIT_FROM_ABOVE, [u, v]);
  }
  shape.addQuad(first, first + 1, first + 2, first + 3);
}

function createMaterial(tufts, time) {
  const material = new THREE.MeshStandardMaterial({
    map: tufts,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.88,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.uniforms.uPush = GRASS_PUSH;
    shader.vertexShader =
      VERTEX_START +
      shader.vertexShader.replace('#include <uv_vertex>', PICK_TUFT).replace('#include <project_vertex>', MOVE);
    shader.fragmentShader =
      'varying float vHeight;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', DARKER_IN_ROOTS)
        .replace('#include <normal_fragment_maps>', LIT_LIKE_GROUND);
  };
  material.customProgramCacheKey = () => 'grass-cards';
  return material;
}

function createNumbers(values) {
  return new THREE.InstancedBufferAttribute(new Float32Array(values), 1);
}
