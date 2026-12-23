// A frozen creature: a rough block of ice with crystals jutting out of it, sized to its body, and the ice breaking off
// it when it thaws or dies.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { flashCold } from './cold-light.js';
import { pointAlong } from './crystals.js';
import { CRYSTAL, createIceMaterial } from './ice.js';
import { throwSplinters } from './splinters.js';

const TAU = Math.PI * 2;
const BLOCK_RADIUS = 0.7; // metres
const CRYSTALS = 6;

// Every frozen creature's.
const BLOCK = createJaggedBlock();
const SHELL = createShellMaterial();
const CRYSTAL_ICE = createIceMaterial(0.9);

// `radius` and `height`: the body's, in metres. Returns a group, with `userData.dispose()`.
export function createIceShell(radius, height) {
  const block = new THREE.Mesh(BLOCK, SHELL);
  const width = (radius * 1.25) / BLOCK_RADIUS;
  block.scale.set(width, (height * 0.58) / BLOCK_RADIUS, width);
  block.position.y = height * 0.5;
  const crystals = createCrystals(radius, height);
  const group = new THREE.Group();
  group.add(block, crystals);
  group.userData.dispose = () => crystals.dispose();
  return group;
}

export function breakIceShell(frost, { x, y, z }, radius, height) {
  const middle = new THREE.Vector3(x, height * 0.5, z);
  throwSplinters(frost, middle, [{ count: 14, reach: 1.2 + radius }]);
  flashCold(frost.fx, { x, y, z }, 10);
}

function createCrystals(radius, height) {
  const mesh = new THREE.InstancedMesh(CRYSTAL, CRYSTAL_ICE, CRYSTALS);
  const matrix = new THREE.Matrix4();
  for (let index = 0; index < CRYSTALS; index++) {
    const angle = (index / CRYSTALS) * TAU + randomBetween(-0.3, 0.3);
    const lean = new THREE.Vector3(
      Math.cos(angle) * randomBetween(0.7, 1.2),
      1,
      Math.sin(angle) * randomBetween(0.7, 1.2),
    );
    const size = randomBetween(0.35, 0.6) * Math.min(1.4, height * 0.6);
    const place = new THREE.Vector3(
      Math.cos(angle) * radius * 0.7,
      height * randomBetween(0.15, 0.6),
      Math.sin(angle) * radius * 0.7,
    );
    matrix.compose(place, pointAlong(lean.normalize()), new THREE.Vector3(size * 0.45, size, size * 0.45));
    mesh.setMatrixAt(index, matrix);
  }
  return mesh;
}

// Each corner pushed in or out a little, the same for every face that shares it, so that it stays closed.
function createJaggedBlock() {
  const geometry = new THREE.IcosahedronGeometry(BLOCK_RADIUS, 1);
  const { position } = geometry.attributes;
  const corner = new THREE.Vector3();
  const pushes = new Map();
  for (let index = 0; index < position.count; index++) {
    corner.fromBufferAttribute(position, index);
    const key = corner.toArray().map(value => value.toFixed(3)).join();
    if (!pushes.has(key)) pushes.set(key, randomBetween(0.84, 1.16));
    corner.multiplyScalar(pushes.get(key));
    position.setXYZ(index, corner.x, corner.y, corner.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Clear in the middle, its edges glowing a cold blue: without them it reads as a pale blob, not ice.
function createShellMaterial() {
  const material = new THREE.MeshStandardMaterial({
    color: 0xb4ccd8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.06,
    metalness: 0,
    emissive: 0x1c3a4c,
    emissiveIntensity: 0.5,
    flatShading: true,
    depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);
      totalEmissiveRadiance += vec3(0.5, 0.78, 1.0) * rim * 0.9;
      diffuseColor.a = min(1.0, diffuseColor.a + rim * 0.5);`,
    );
  };
  material.customProgramCacheKey = () => 'iceshell';
  return material;
}
