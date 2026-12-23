// Grass as drawn blades: a clump is nine curved, tapering ones, darker at the root. Wildflowers grow where it is lush.
import * as THREE from 'three';
import { ShapeBuilder } from './geometry.js';
import { createInSquares, createInstances, standAt } from './instances.js';
import { smoothNoise } from './noise.js';
import { scatterClumps } from './scatter-grass.js';
import { random, randomBetween } from './sequence.js';
import { createWildflowers } from './wildflowers.js';

const BLADES = 9;
const BENDS = 4; // of a blade
const SWAY = 0.6; // metres

// [hue, saturation, lightness] at the root and the tip.
const LUSH = { root: [0.25, 0.6, 0.1], tip: [0.23, 0.55, 0.36] };
const PALETTES = {
  lush: LUSH,
  dry: { root: [0.2, 0.45, 0.05], tip: [0.18, 0.36, 0.16] }, // olive, like the photographed meadow
  fae: { root: [0.27, 0.6, 0.1], tip: [0.25, 0.55, 0.36] },
};

const WARM = new THREE.Color(1.0, 0.95, 0.75);
const STRAW = new THREE.Color(1.25, 1.0, 0.55);
const GREENER = new THREE.Color(0.74, 1.0, 0.7);

const SWAY_IN_WIND = `
#include <begin_vertex>
float bend = uv.y * uv.y;
vec4 root = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
float gust = sin(uTime * 1.7 + root.x * 0.25 + root.z * 0.18) * 0.65;
gust += sin(uTime * 3.3 + root.x * 1.1 + root.z * 0.9) * 0.3;
transformed.x += gust * 0.11 * bend;
transformed.z += gust * 0.06 * bend;`;

export function createBladeGrass({ time, count, growthAt, area, palette, square }) {
  const shape = createClumpShape(palette);
  const material = createMaterial(time);
  const shade = palette === 'dry' ? shadeDry : shadeLush;
  const flowers = []; // [x, z]
  const clumps = scatterClumps({ count, area, growthAt, thin: 0.35, lush: 0.9 }, (x, z, meadow) => {
    const clump = createClump(x, z, meadow, shade);
    if (meadow > 0.55 && random() < 0.07) flowers.push([x + randomBetween(-0.3, 0.3), z + randomBetween(-0.3, 0.3)]);
    return clump;
  });
  const createMesh = plants => createInstances(shape, material, plants);
  const group = square
    ? createInSquares(clumps, { size: square, sway: SWAY }, createMesh)
    : new THREE.Group().add(neverSkipped(createMesh(clumps)));
  if (flowers.length) group.add(neverSkipped(createWildflowers(flowers, palette)));
  return group;
}

// It lies all round the hero, so it is always on the screen.
function neverSkipped(mesh) {
  mesh.frustumCulled = false;
  return mesh;
}

function createClump(x, z, meadow, shade) {
  const size = randomBetween(0.8, 1.15) * (0.8 + meadow * 0.4);
  const turn = randomBetween(0, Math.PI * 2);
  const matrix = standAt(x, z, turn, [size, size * randomBetween(0.8, 1.3), size]);
  return { x, z, matrix, color: shade(x, z, meadow) };
}

function shadeLush(x, z, meadow) {
  return new THREE.Color().setHSL(0, 0, 0.72 + meadow * 0.3).lerp(WARM, (1 - meadow) * 0.12);
}

// Dried to straw by patches about a dozen metres across, not clump by clump, with greener hollows between.
function shadeDry(x, z, meadow) {
  const patch = smoothNoise(x * 0.075 + 41, z * 0.075 - 17) * 0.7 + smoothNoise(x * 0.21 - 5, z * 0.21 + 23) * 0.3;
  const dryness = THREE.MathUtils.smoothstep(patch, 0.45, 0.62);
  const greenness = 1 - THREE.MathUtils.smoothstep(patch, 0.3, 0.44);
  const color = new THREE.Color().setHSL(0, 0, 0.62 + meadow * 0.3 - greenness * 0.12);
  const isStraw = random() < 0.04 + dryness * 0.85 + (1 - meadow) * 0.1;
  if (isStraw) return color.multiply(STRAW);
  return color.lerp(color.clone().multiply(GREENER), greenness);
}

function createClumpShape(palette) {
  const { root, tip } = PALETTES[palette] ?? LUSH;
  const rootColor = new THREE.Color().setHSL(...root);
  const tipColor = new THREE.Color().setHSL(...tip);
  // lit less from straight above in the dry meadow, so that the blades don't glare white
  const upward = palette === 'dry' ? 0.55 : 1;
  const shape = new ShapeBuilder();
  for (let count = 0; count < BLADES; count++) {
    addBlade(shape, rootColor, tipColor, upward);
  }
  const geometry = shape.build();
  geometry.normalizeNormals();
  return geometry;
}

function addBlade(shape, rootColor, tipColor, upward) {
  const x = randomBetween(-0.18, 0.18);
  const z = randomBetween(-0.18, 0.18);
  const height = randomBetween(0.16, 0.42);
  const width = randomBetween(0.025, 0.045);
  const lean = randomBetween(0, Math.PI * 2);
  const curve = randomBetween(0.15, 0.5) * height;
  const facing = randomBetween(0, Math.PI);
  const leanX = Math.cos(lean);
  const leanZ = Math.sin(lean);
  const ownTip = tipColor.clone().offsetHSL(randomBetween(-0.02, 0.03), 0, randomBetween(-0.06, 0.08));
  const normal = [leanX * 0.25, upward, leanZ * 0.25];
  const first = shape.pointCount;
  for (let bend = 0; bend <= BENDS; bend++) {
    const share = bend / BENDS; // of the way up
    const out = curve * share * share;
    const half = width * (1 - share * 0.92);
    const color = rootColor.clone().lerp(ownTip, share ** 0.8);
    for (const side of [-1, 1]) {
      const aside = side * half;
      const point = [
        x + leanX * out + aside * Math.cos(facing),
        height * share,
        z + leanZ * out + aside * Math.sin(facing),
      ];
      shape.addPoint(point, normal, [side === 1 ? 1 : 0, share], color);
    }
  }
  for (let bend = 0; bend < BENDS; bend++) {
    const at = first + bend * 2;
    shape.triangles.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
  }
}

function createMaterial(time) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    shader.vertexShader =
      'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', SWAY_IN_WIND);
  };
  material.customProgramCacheKey = () => 'grass-blades';
  return material;
}
