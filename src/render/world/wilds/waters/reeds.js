// Reeds along the shores, in the shallows and just up the bank, with gaps between them. One instanced mesh; they sway in
// their shader.
import * as THREE from 'three';
import { createReedClump } from './reed-clump.js';
import { FULL_TURN, getLakeKind, getLakePoint, isBog, listBanks, STREAM } from './shores.js';

const SPACING = 1.15; // metres of a lake's shore to each group of clumps

const SWAY = `#include <begin_vertex>
{
  vec2 o = instanceMatrix[3].xz;
  float k = position.y * position.y;
  float w = sin(uTime * 1.3 + o.x * 0.35 + o.y * 0.22) + 0.35 * sin(uTime * 2.9 + o.x * 1.7);
  transformed.x += w * 0.05 * k;
  transformed.z += w * 0.03 * k;
}`;

// `canGrowAt(x, z)`: whether nothing stands in the way there.
export function createReeds({ lakes, streams, time, canGrowAt, random, randomBetween }) {
  const chance = { random, randomBetween };
  const clumps = [
    ...streams.flatMap(stream => placeAlongStream(stream, canGrowAt, chance)),
    ...lakes.flatMap(lake => placeRoundLake(lake, canGrowAt, chance)),
  ];
  const mesh = new THREE.InstancedMesh(createReedClump(), createReedMaterial(time), clumps.length);
  const holder = new THREE.Object3D();
  clumps.forEach(({ x, z, size, isDry }, index) => {
    holder.position.set(x, 0, z);
    holder.rotation.set(0, random() * FULL_TURN, 0);
    holder.scale.set(size, size * randomBetween(0.85, 1.15), size);
    holder.updateMatrix();
    mesh.setMatrixAt(index, holder.matrix);
    mesh.setColorAt(index, pickTint(isDry, chance));
  });
  mesh.receiveShadow = true;
  return mesh;
}

function placeAlongStream(stream, canGrowAt, { random, randomBetween }) {
  const clumps = [];
  for (const { x, z, sideX, sideZ, halfWidth, distance } of listBanks(stream)) {
    const isGap = Math.sin(distance * 0.31 + stream.pts[0][1]) < 0.15;
    if (isGap || random() > 1.1 * STREAM.reeds) continue;
    const side = random() < 0.5 ? -1 : 1;
    const out = (halfWidth + randomBetween(-0.25, 0.6)) * side;
    const clumpX = x + sideX * out + randomBetween(-0.2, 0.2);
    const clumpZ = z + sideZ * out + randomBetween(-0.2, 0.2);
    if (canGrowAt(clumpX, clumpZ)) clumps.push({ x: clumpX, z: clumpZ, size: randomBetween(0.6, 1), isDry: false });
  }
  return clumps;
}

function placeRoundLake(lake, canGrowAt, { random, randomBetween }) {
  const clumps = [];
  const shoreLength = (Math.PI * (lake.w + lake.d)) / 2;
  const groups = Math.round((shoreLength / SPACING) * getLakeKind(lake).reeds);
  for (let group = 0; group < groups; group++) {
    const angle = random() * FULL_TURN;
    const isGap = Math.sin(angle * 2.3 + lake.x) < -0.55;
    if (isGap) continue;
    const count = 1 + Math.floor(random() * 3);
    for (let clump = 0; clump < count; clump++) {
      const clumpAngle = angle + randomBetween(-0.05, 0.05);
      const [x, z] = getLakePoint(lake, clumpAngle, randomBetween(0.9, 1.03), randomBetween(-0.3, 0.5));
      if (canGrowAt(x, z)) clumps.push({ x, z, size: randomBetween(0.7, 1.15), isDry: isBog(lake) });
    }
  }
  return clumps;
}

function pickTint(isDry, { randomBetween }) {
  if (isDry) {
    return new THREE.Color(randomBetween(0.85, 1.05), randomBetween(0.72, 0.85), randomBetween(0.5, 0.65));
  }
  return new THREE.Color(randomBetween(0.85, 1.1), randomBetween(0.9, 1.1), randomBetween(0.85, 1));
}

function createReedMaterial(time) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    const vertex = shader.vertexShader.replace('#include <begin_vertex>', SWAY);
    shader.vertexShader = `uniform float uTime;\n${vertex}`;
  };
  material.customProgramCacheKey = () => 'reeds';
  return material;
}
