// Your own boot prints in the snow behind you, left and right of the way you walk, fading away. None on the ice.
import * as THREE from 'three';
import { inPoly } from '../../../../shared/dshape.js';
import { getIceHalls, getLake } from './places.js';

const MOST_PRINTS = 48;
const LIFETIME = 14; // seconds
const FADE_INTERVAL = 0.25; // seconds between colour updates, each of which is sent to the graphics card
const STEP = 0.5; // metres between prints
const STEP_AFTER_JUMP = 0.3; // metres to the first one
const JUMP = 3; // metres in one frame: a jump or a journey, not a step
const FOOT_FROM_MIDDLE = 0.12; // metres

const NEVER = -1e9;

// Returns the update for each frame: (seconds since the last, your own character).
export function addFootprints({ dungeon, group }) {
  const prints = createPrints();
  group.add(prints.mesh);
  const isOnIce = createIceTest(dungeon);
  const findStep = createStepFinder();
  return (dt, hero) => {
    prints.advance(dt);
    const step = hero?.d.hp > 0 ? findStep(hero) : null;
    if (step && !isOnIce(step.x, step.z)) prints.lay(step);
    prints.fade();
  };
}

function createIceTest(dungeon) {
  const lake = getLake(dungeon);
  const halls = getIceHalls(dungeon).map(({ room }) => room);
  return (x, z) => {
    if (lake && inPoly(lake.pts, x, z)) return true;
    return halls.some(hall => Math.hypot(x - hall.x, z - hall.z) < hall.r * 0.8);
  };
}

// Follows the hero, and says where a foot comes down, if one does this frame.
function createStepFinder() {
  let last = null;
  let untilStep = 0; // metres
  let side = 1;
  return ({ x, z, d: state }) => {
    last ??= { x, z };
    const dx = x - last.x;
    const dz = z - last.z;
    const distance = Math.hypot(dx, dz);
    const isWalking = distance <= JUMP && state.st !== 'roll';
    if (isWalking && distance <= 0.001) return null;
    last.x = x;
    last.z = z;
    if (!isWalking) {
      untilStep = STEP_AFTER_JUMP;
      return null;
    }
    untilStep -= distance;
    if (untilStep > 0) return null;
    untilStep = STEP;
    side = -side;
    const aheadX = dx / distance;
    const aheadZ = dz / distance;
    const fromMiddle = FOOT_FROM_MIDDLE * side;
    return { x: x - aheadZ * fromMiddle, z: z + aheadX * fromMiddle, facing: Math.atan2(aheadX, aheadZ) + Math.PI };
  };
}

// All prints are one instanced mesh, the oldest used again when they run out. A print's colour is its age: 1 is new,
// 0 is gone.
function createPrints() {
  const geometry = new THREE.PlaneGeometry(0.22, 0.42).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(geometry, createPrintMaterial(), MOST_PRINTS);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.count = 0;
  const laidAt = new Float32Array(MOST_PRINTS).fill(NEVER);
  const placer = new THREE.Object3D();
  const colour = new THREE.Color();
  for (let index = 0; index < MOST_PRINTS; index++) {
    mesh.setColorAt(index, colour.setScalar(0));
  }
  let time = 0; // seconds
  let next = 0;
  let untilFade = 0; // seconds

  function advance(dt) {
    time += dt;
    untilFade -= dt;
  }

  function lay({ x, z, facing }) {
    placer.position.set(x, 0.025, z);
    placer.rotation.set(0, facing, 0);
    placer.updateMatrix();
    mesh.setMatrixAt(next, placer.matrix);
    mesh.setColorAt(next, colour.setScalar(1));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    laidAt[next] = time;
    next = (next + 1) % MOST_PRINTS;
    mesh.count = Math.min(MOST_PRINTS, mesh.count + 1);
  }

  function fade() {
    if (untilFade > 0 || mesh.count === 0) return;
    untilFade = FADE_INTERVAL;
    let areAllGone = true;
    for (let index = 0; index < mesh.count; index++) {
      const age = Math.min(1, (time - laidAt[index]) / LIFETIME);
      mesh.setColorAt(index, colour.setScalar(1 - age * age));
      if (age < 1) areAllGone = false;
    }
    mesh.instanceColor.needsUpdate = true;
    if (areAllGone) {
      next = 0;
      mesh.count = 0;
    }
  }

  return { mesh, advance, lay, fade };
}

// Multiplies the snow by a dent that goes from blue-grey to white, which changes nothing: no sorting and no alpha.
function createPrintMaterial() {
  const material = new THREE.MeshBasicMaterial({
    map: createPrintTexture(),
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `float dent = clamp((1.0 - diffuseColor.g) * 2.2 * vColor.r, 0.0, 1.0);
      diffuseColor.rgb = mix(vec3(1.0), vec3(0.55, 0.62, 0.74), dent);`,
    );
  };
  material.customProgramCacheKey = () => 'footprint';
  return material;
}

// The sole and the heel, soft-edged.
function createPrintTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, 32, 64);
  drawDent(context, { y: 23, halfWidth: 13, halfLength: 22 });
  drawDent(context, { y: 50, halfWidth: 11, halfLength: 13 });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

function drawDent(context, { y, halfWidth, halfLength }) {
  const gradient = context.createRadialGradient(16, y, 0, 16, y, halfLength);
  gradient.addColorStop(0, 'rgb(110,110,110)');
  gradient.addColorStop(0.6, 'rgb(150,150,150)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.save();
  context.translate(16, y);
  context.scale(halfWidth / halfLength, 1);
  context.translate(-16, -y);
  context.fillStyle = gradient;
  context.fillRect(0, y - halfLength, 32, halfLength * 2);
  context.restore();
}
