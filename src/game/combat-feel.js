// Combat feel: arrows that stay stuck in creatures, and blood on the ground where creatures die.
// Client only; the server's fight is unchanged. Each effect has a fixed maximum and is one draw call.
// Hit-stop, killing blows, damage numbers and loot arcs live in events/hits.js, events/deaths.js, ui/float-text.js and
// loot.js.
import * as THREE from 'three';
import { bodyOf } from './entities/bodies.js';

const MAX_ARROWS = 64;
const ARROW_LIFETIME = 40; // seconds

const MAX_SPLATTERS = 48;
const SPLATTER_LIFETIME = 30; // seconds
const SPLATTER_FADE_TIME = 8; // the last seconds of its life
const NEVER = -10000; // a birth time long past, so the splatter is invisible

const FULL_CIRCLE = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const FULL_SIZE = new THREE.Vector3(1, 1, 1);

// Reused by every call, so that hits and frames allocate as little as possible.
const position = new THREE.Vector3();
const direction = new THREE.Vector3();
const scale = new THREE.Vector3();
const bonePosition = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const matrix = new THREE.Matrix4();

let game;

const randomBetween = (min, max) => min + Math.random() * (max - min);
const randomSpread = width => (Math.random() - 0.5) * width;

export function initCombatFeel(gameContext) {
  game = gameContext;
  arrowMesh = createArrowMesh();
  splatterMesh = createSplatterMesh();
  game.scene.add(arrowMesh, splatterMesh);

  // Splatters are a see-through overlay, so they stay out of the ambient-occlusion pass (PERFORMANCE.md).
  game.scene.userData.noAO ||= [];
  game.scene.userData.noAO.push(splatterMesh);
}

export function tickCombatFeel(deltaSeconds) {
  if (!arrowMesh) return;
  splatterClock.value = performance.now() / 1000;
  updateStuckArrows(deltaSeconds);
}

// ---------------------------------------------------------------- stuck arrows

const SHAFT_COLOUR = [0.26, 0.17, 0.1];
const STEEL_COLOUR = [0.45, 0.45, 0.48];
const FEATHER_COLOUR = [0.6, 0.55, 0.47];
const FEATHER_COUNT = 3;

const stuckArrows = [];
let arrowMesh = null;

// Sticks an arrow, shot from (fromX, fromZ), into a creature at the given height in metres.
export function stickArrow(creature, fromX, fromZ, height) {
  const root = creature?.c?.root;
  if (!arrowMesh || !root) return;

  placeArrowOnBody(creature, fromX, fromZ, height);
  root.updateWorldMatrix(true, true);

  // Attached to a bone, the arrow moves with the creature and falls with its body.
  const bone = nearestBone(creature, position);
  const offsetFromBone = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(matrix);

  if (stuckArrows.length >= MAX_ARROWS) stuckArrows.shift();
  stuckArrows.push({ creature, bone, offsetFromBone, age: 0, creatureWasAlive: creature.d.hp > 0 });
}

// Leaves the hit point in `position` and the arrow's world transform in `matrix`.
function placeArrowOnBody(creature, fromX, fromZ, height) {
  const distanceX = creature.x - fromX;
  const distanceZ = creature.z - fromZ;
  const distance = Math.hypot(distanceX, distanceZ) || 1;
  const flightX = distanceX / distance;
  const flightZ = distanceZ / distance;

  const [, bodyRadius] = bodyOf(creature.d.k);
  const depth = bodyRadius * 0.85; // slightly inside the body's edge
  const scatter = depth * 0.8;
  position.set(
    creature.x - flightX * depth + randomSpread(scatter),
    height * randomBetween(0.75, 1.15),
    creature.z - flightZ * depth + randomSpread(scatter),
  );

  // It points the way it flew, tilted slightly down and a little off true.
  direction.set(
    flightX + randomSpread(0.35),
    -0.15 + randomSpread(0.3),
    flightZ + randomSpread(0.35),
  ).normalize();
  rotation.setFromUnitVectors(FORWARD, direction);
  matrix.compose(position, rotation, FULL_SIZE);
}

// A creature without bones gets the arrow on its root instead.
function nearestBone(creature, point) {
  let nearest = creature.c.root;
  let nearestDistance = Infinity;
  for (const bone of bonesOf(creature)) {
    const distance = bone.getWorldPosition(bonePosition).distanceToSquared(point);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = bone;
    }
  }
  return nearest;
}

// Searching the model is slow, so each creature keeps its list of bones.
function bonesOf(creature) {
  if (!creature._bones) {
    creature._bones = [];
    creature.c.root.traverse(part => {
      if (part.isBone) creature._bones.push(part);
    });
  }
  return creature._bones;
}

function updateStuckArrows(deltaSeconds) {
  let visibleCount = 0;

  // Backwards, so removing an arrow doesn't skip the next one.
  for (let index = stuckArrows.length - 1; index >= 0; index--) {
    const arrow = stuckArrows[index];
    const { creature } = arrow;
    arrow.age += deltaSeconds;

    if (shouldRemoveArrow(arrow)) {
      stuckArrows.splice(index, 1);
      continue;
    }
    if (creature.d.hp <= 0) arrow.creatureWasAlive = false;
    if (!creature.c.root.visible) continue;

    matrix.multiplyMatrices(arrow.bone.matrixWorld, arrow.offsetFromBone);
    arrowMesh.setMatrixAt(visibleCount, matrix);
    visibleCount++;
  }

  arrowMesh.count = visibleCount;
  if (visibleCount > 0) arrowMesh.instanceMatrix.needsUpdate = true;
}

function shouldRemoveArrow({ creature, age, creatureWasAlive }) {
  const isGone = !game.ents.has(creature.d.id);
  const hasRespawned = creature.d.hp > 0 && !creatureWasAlive;
  return age > ARROW_LIFETIME || isGone || hasRespawned;
}

function createArrowMesh() {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(createArrowGeometry(), material, MAX_ARROWS);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}

// The arrow points along +z. Its origin is where it entered the body: the head is buried, the rest trails behind.
// It is a little short and sunk deep, so a creature full of arrows doesn't look like a pincushion.
function createArrowGeometry() {
  const shaft = new THREE.CylinderGeometry(0.006, 0.006, 0.46, 5)
    .rotateX(Math.PI / 2)
    .translate(0, 0, -0.09);
  const head = new THREE.ConeGeometry(0.014, 0.05, 4)
    .rotateX(Math.PI / 2)
    .translate(0, 0, 0.16);

  const parts = [paint(shaft, SHAFT_COLOUR), paint(head, STEEL_COLOUR)];
  for (let index = 0; index < FEATHER_COUNT; index++) {
    const feather = new THREE.PlaneGeometry(0.028, 0.08)
      .translate(0.016, 0, 0)
      .rotateX(Math.PI / 2)
      .rotateZ((index * FULL_CIRCLE) / FEATHER_COUNT)
      .translate(0, 0, -0.27);
    parts.push(paint(feather, FEATHER_COLOUR));
  }
  return joinParts(parts);
}

function paint(geometry, colour) {
  const vertexCount = geometry.attributes.position.count;
  const colours = Array.from({ length: vertexCount }, () => colour).flat();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry.toNonIndexed();
}

function joinParts(parts) {
  const joined = new THREE.BufferGeometry();
  for (const name of ['position', 'color']) {
    const values = parts.flatMap(part => [...part.attributes[name].array]);
    joined.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  }
  joined.computeVertexNormals();
  return joined;
}

// ---------------------------------------------------------------- blood splatters

// Dark, because the ground's light is added on top: old blood on stone.
const SPLATTER_COLOURS = {
  blood: [0.07, 0.005, 0.004],
  ichor: [0.045, 0.055, 0.014],
};

// The splatter pictures share one texture, in a 2 × 2 grid.
const ATLAS_COLUMNS = 2;
const ATLAS_CELL = 128; // pixels
const SPLATTER_VARIANTS = ATLAS_COLUMNS ** 2;

const splatterClock = { value: 0 };
const bornAt = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPLATTERS).fill(NEVER), 1);
const variants = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPLATTERS), 1);
const tints = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SPLATTERS * 3), 3);

let splatterMesh = null;
let splatterCount = 0;
let splatterZone = null;

export function bloodAt(x, z, size, zone, kind = 'blood') {
  if (!splatterMesh) return;
  if (zone !== splatterZone) clearSplatters(zone);

  const slot = splatterCount % MAX_SPLATTERS; // once full, the oldest is replaced
  splatterCount++;

  const width = size * randomBetween(0.8, 1.3);
  const height = 0.025 + (slot % 7) * 0.0015; // slightly different heights, so overlapping ones don't flicker
  position.set(x, height, z);
  rotation.setFromAxisAngle(UP, Math.random() * FULL_CIRCLE);
  scale.set(width, 1, width);
  splatterMesh.setMatrixAt(slot, matrix.compose(position, rotation, scale));

  bornAt.setX(slot, performance.now() / 1000);
  variants.setX(slot, Math.floor(Math.random() * SPLATTER_VARIANTS));
  tints.setXYZ(slot, ...(SPLATTER_COLOURS[kind] || SPLATTER_COLOURS.blood));

  splatterMesh.count = Math.min(MAX_SPLATTERS, splatterCount);
  for (const attribute of [splatterMesh.instanceMatrix, bornAt, variants, tints]) {
    attribute.needsUpdate = true;
  }
}

function clearSplatters(newZone) {
  splatterZone = newZone;
  splatterCount = 0;
  bornAt.array.fill(NEVER);
}

function createSplatterMesh() {
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geometry.setAttribute('aBornAt', bornAt);
  geometry.setAttribute('aVariant', variants);
  geometry.setAttribute('aTint', tints);

  const mesh = new THREE.InstancedMesh(geometry, createSplatterMaterial(), MAX_SPLATTERS);
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return mesh;
}

// A lit material, so blood darkens at night and takes torchlight like the ground under it.
// The shader additions pick the picture, tint it, spread it quickly at first and fade it at the end.
function createSplatterMaterial() {
  const material = new THREE.MeshLambertMaterial({
    map: createSplatterAtlas(),
    transparent: true,
    depthWrite: false,
    alphaTest: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const fadeStart = (SPLATTER_LIFETIME - SPLATTER_FADE_TIME).toFixed(1);
  const fadeEnd = SPLATTER_LIFETIME.toFixed(1);

  material.onBeforeCompile = shader => {
    shader.uniforms.uNow = splatterClock;

    shader.vertexShader = insertAfter(shader.vertexShader, '#include <common>', `
      attribute float aBornAt;
      attribute float aVariant;
      attribute vec3 aTint;
      uniform float uNow;
      varying float vFade;
      varying vec3 vTint;
    `);
    shader.vertexShader = insertAfter(shader.vertexShader, '#include <uv_vertex>', `
      vec2 atlasCell = vec2(mod(aVariant, 2.0), floor(aVariant / 2.0));
      vMapUv = uv * 0.5 + atlasCell * 0.5;
      vTint = aTint;
    `);
    shader.vertexShader = insertAfter(shader.vertexShader, '#include <begin_vertex>', `
      float age = uNow - aBornAt;
      vFade = (1.0 - smoothstep(${fadeStart}, ${fadeEnd}, age)) * step(0.0, age);
      transformed *= 0.55 + 0.45 * smoothstep(0.0, 0.5, age);
    `);

    shader.fragmentShader = insertAfter(shader.fragmentShader, '#include <common>', `
      varying float vFade;
      varying vec3 vTint;
    `);
    shader.fragmentShader = insertAfter(shader.fragmentShader, '#include <map_fragment>', `
      diffuseColor.rgb *= vTint;
      diffuseColor.a *= vFade * 0.9;
    `);
  };
  material.customProgramCacheKey = () => 'blood';
  return material;
}

function insertAfter(shaderCode, marker, addition) {
  return shaderCode.replace(marker, `${marker}\n${addition}`);
}

function createSplatterAtlas() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = ATLAS_CELL * ATLAS_COLUMNS;
  const context = canvas.getContext('2d');

  for (let variant = 0; variant < SPLATTER_VARIANTS; variant++) {
    const column = variant % ATLAS_COLUMNS;
    const row = Math.floor(variant / ATLAS_COLUMNS);
    drawSplatter(context, (column + 0.5) * ATLAS_CELL, (row + 0.5) * ATLAS_CELL);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}

// Overlapping soft pools in the middle, with small droplets thrown out around them.
// Drawn in white: the shader adds the colour.
function drawSplatter(context, centreX, centreY) {
  const POOLS = 9;
  const DROPLETS = 26;

  for (let index = 0; index < POOLS; index++) {
    const [x, y] = randomPointAround(centreX, centreY, 0, 18);
    const radius = randomBetween(12, 30);
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.7, 'rgba(255,255,255,0.8)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    fillCircle(context, x, y, radius, gradient);
  }

  for (let index = 0; index < DROPLETS; index++) {
    const [x, y] = randomPointAround(centreX, centreY, 26, 56);
    fillCircle(context, x, y, randomBetween(1, 4.5), 'rgba(255,255,255,0.85)');
  }
}

function randomPointAround(centreX, centreY, minDistance, maxDistance) {
  const angle = Math.random() * FULL_CIRCLE;
  const distance = randomBetween(minDistance, maxDistance);
  return [centreX + Math.cos(angle) * distance, centreY + Math.sin(angle) * distance];
}

function fillCircle(context, x, y, radius, fill) {
  context.fillStyle = fill;
  context.beginPath();
  context.arc(x, y, radius, 0, FULL_CIRCLE);
  context.fill();
}
