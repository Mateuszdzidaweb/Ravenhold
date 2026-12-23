// Frost Ward: a coat of ice over his whole body, and ice crystals turning slowly round him. The coat is his body's own
// skinned mesh drawn again, pushed out a little, glassy and brightest at the edges.
import * as THREE from 'three';
import { scaleWithin } from '../meshy/body.js';

const THICKNESS = 0.018; // metres
const FORMING_RATE = 6; // per second
const LEAST_SHOWN = 0.01;
const CRYSTALS = 6;
const CRYSTAL_SIZE = new THREE.Vector3(0.055, 0.24, 0.105); // metres
const CRYSTAL_SWELL = new THREE.Vector3(0, 0.16, 0.1); // as he is hit
const CRYSTAL_LEAN = -0.16; // radians
const CIRCLE = 0.72; // metres
const CRYSTAL = new THREE.OctahedronGeometry(1);
const TURN_SPEED = 1.15; // radians a second

const PUSH_OUT = `#include <skinning_vertex>
transformed += normalize(objectNormal) * uPush;`;
const GLAZE = `float fr = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);
outgoingLight += vec3(0.55, 0.8, 1.0) * fr * 0.9;
diffuseColor.a = uA * (0.18 + 0.7 * fr);
#include <opaque_fragment>`;

export function createFrostCoat({ root, body, bones }) {
  const opacity = { value: 0 };
  let isOn = false;
  let clock = 0;
  let coat = null; // { shells, crystals }, made the first time it is needed

  function set(next) {
    isOn = Boolean(next);
    if (isOn) coat ??= { shells: addShells(), crystals: addCrystals(root) };
  }

  function addShells() {
    // the model is in centimetres, under bones a hundredth in scale
    const material = createIce(opacity, THICKNESS / scaleWithin(bones.Hips, body));
    const ownMeshes = [];
    body.traverse(part => {
      if (part.isSkinnedMesh && !part.name.startsWith('archer_')) ownMeshes.push(part); // not the armour he wears
    });
    return ownMeshes.map(part => {
      const shell = new THREE.SkinnedMesh(part.geometry, material);
      shell.bind(part.skeleton, part.bindMatrix);
      shell.frustumCulled = false;
      shell.renderOrder = 6;
      part.parent.add(shell);
      return shell;
    });
  }

  // `hit`: 1 as he is hit, down to 0.
  function update(seconds, hit) {
    clock += seconds;
    opacity.value += (Number(isOn) - opacity.value) * Math.min(1, seconds * FORMING_RATE);
    if (!coat) return;
    const isShown = opacity.value > LEAST_SHOWN;
    for (const shell of coat.shells) shell.visible = isShown;
    coat.crystals.visible = isShown;
    if (isShown) moveCrystals(coat.crystals, { formed: opacity.value, pulse: hit ** 2, clock });
  }

  return { set, update };
}

function createIce(opacity, push) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xd4ecf8,
    roughness: 0.06,
    metalness: 0.1,
    emissive: 0x2a5a78,
    emissiveIntensity: 0.6,
    transparent: true,
    depthWrite: false,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uA = opacity;
    shader.uniforms.uPush = { value: push };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPush;')
      .replace('#include <skinning_vertex>', PUSH_OUT);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uA;')
      .replace('#include <opaque_fragment>', GLAZE);
  };
  material.customProgramCacheKey = () => 'frostward';
  return material;
}

function addCrystals(root) {
  const material = new THREE.MeshStandardMaterial({
    color: 0xd8f0ff,
    roughness: 0.05,
    emissive: 0x4a88b0,
    transparent: true,
    depthWrite: false,
    flatShading: true,
  });
  const crystals = new THREE.Group();
  for (let index = 0; index < CRYSTALS; index++) crystals.add(new THREE.Mesh(CRYSTAL, material));
  root.add(crystals);
  return crystals;
}

// `formed`: 0 to 1. `pulse`: how much a hit makes them flare, 1 at first.
function moveCrystals({ children }, { formed, pulse, clock }) {
  const { material } = children[0];
  material.emissiveIntensity = 0.65 + 1.8 * pulse;
  material.opacity = formed * (0.72 + 0.25 * pulse);
  const radius = CIRCLE + (1 - formed) * 0.32 + pulse * 0.18;
  children.forEach((crystal, index) => {
    const angle = (index * Math.PI * 2) / CRYSTALS + clock * TURN_SPEED;
    const height = 1.03 + Math.sin(angle * 3 + clock) * 0.23;
    crystal.position.set(Math.cos(angle) * radius, height * formed, Math.sin(angle) * radius);
    crystal.rotation.set(0, -angle, CRYSTAL_LEAN);
    crystal.scale.copy(CRYSTAL_SIZE).addScaledVector(CRYSTAL_SWELL, pulse).multiplyScalar(formed);
  });
}
