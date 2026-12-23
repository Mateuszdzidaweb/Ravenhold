// The way into the glacier on the main map: a mound of snowy rock in the side of Frostfang Ridge, with ice bursting out
// of it and an arch of ice spears over a dark blue opening that faces west. Every dungeon with the 'ice' theme has one.
import * as THREE from 'three';
import { GLACIER } from '../../../shared/glacier.js';
import { FULL_TURN } from '../angles.js';
import { randomBetween } from '../random.js';
import { createCopies } from './copies.js';
import { createIce } from './glacier/ice-materials.js';
import { SHARD } from './glacier/shapes.js';
import { createSnowyRockMaterial, SNOWY_ROCK } from './glacier/snowy-rock.js';
import { leanAtRandom } from './scatter.js';

const MOUND_X = 1.2; // metres east of the opening
const SNOW_RATE = 10; // flakes a second

// `out`: { emitters, pickables, tex }, which the door adds to; it leaves `noAO` there.
export function buildGlacierMouth(out, dungeon = GLACIER) {
  const { mouth } = dungeon;
  const group = new THREE.Group();
  group.name = 'glacier-mouth';
  group.position.set(mouth.x, 0, mouth.z);
  addMound(group, out.tex?.rockP);
  addOpening(group);
  addArch(group);
  const snow = addSnow(group);
  (out.noAO ||= []).push(snow);
  out.emitters.push({
    type: 'snow',
    zone: 'town',
    pos: new THREE.Vector3(mouth.x, 0, mouth.z),
    rate: SNOW_RATE,
    r: 9,
  });
  out.pickables.push(createDoor(group, dungeon));
  return group;
}

function addMound(group, rockScan) {
  const rocks = [...placeFootRocks(), ...placeTopRocks()];
  const shards = placeShards();
  group.add(createCopies(SNOWY_ROCK, createSnowyRockMaterial(rockScan), rocks));
  group.add(createCopies(SHARD, createIce(0x9fd8f0), shards));
}

// Round the back and the sides, open to the west.
function placeFootRocks() {
  const count = 12;
  return Array.from({ length: count }, (_, index) => {
    const angle = Math.PI * 1.24 * (index / (count - 1) - 0.5);
    const distance = randomBetween(3.2, 4.2);
    return {
      x: Math.cos(angle) * distance + MOUND_X,
      y: randomBetween(0.7, 1.4),
      z: Math.sin(angle) * distance,
      sx: randomBetween(1.3, 2),
      sy: randomBetween(1.4, 2.6),
      sz: randomBetween(1.2, 1.8),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}

function placeTopRocks() {
  return Array.from({ length: 6 }, (_, index) => {
    const angle = -0.7 + index * 0.28;
    return {
      x: Math.cos(angle) * 2.6 + MOUND_X,
      y: randomBetween(3, 3.6),
      z: Math.sin(angle) * 2.2,
      sx: randomBetween(1.1, 1.5),
      sy: randomBetween(0.9, 1.2),
      sz: randomBetween(1, 1.4),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}

function placeShards() {
  return Array.from({ length: 14 }, () => {
    const angle = randomBetween(-1.4, 1.4);
    const distance = randomBetween(2.6, 5);
    return {
      x: Math.cos(angle) * distance + MOUND_X,
      y: randomBetween(0, 0.6),
      z: Math.sin(angle) * distance,
      s: randomBetween(0.9, 1.9),
      ...leanAtRandom(0.5),
    };
  });
}

// Deep blue and soft at the edge: upright in the arch, and on the ground before it.
function addOpening(group) {
  const material = new THREE.MeshBasicMaterial({
    map: createOpeningTexture(),
    transparent: true,
    depthWrite: false,
  });
  const upright = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), material);
  upright.rotation.y = -Math.PI / 2;
  upright.position.set(0.2, 1.5, 0);
  const onGround = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 28).scale(1, 0.8, 1).rotateX(-Math.PI / 2),
    material.clone(),
  );
  onGround.position.set(0.6, 0.06, 0);
  group.add(upright, onGround);
}

function createOpeningTexture() {
  const { canvas, context } = createCanvas(64);
  const gradient = context.createRadialGradient(32, 40, 2, 32, 40, 32);
  gradient.addColorStop(0, 'rgba(2,10,20,1)');
  gradient.addColorStop(0.6, 'rgba(8,30,48,0.95)');
  gradient.addColorStop(1, 'rgba(20,60,90,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return createColourTexture(canvas);
}

// Two rows of ice spears that meet overhead.
function addArch(group) {
  const spears = [-1, 1].flatMap(side =>
    Array.from({ length: 4 }, (_, index) => ({
      x: -0.6 + index * 0.35,
      y: 0,
      z: side * randomBetween(1.7, 2.2),
      s: randomBetween(1.4, 1.8),
      rx: -side * randomBetween(0.38, 0.55),
      ry: randomBetween(0, FULL_TURN),
      rz: randomBetween(-0.1, 0.1),
    })),
  );
  group.add(createCopies(SHARD, createIce(0x7fd0f2, { emissive: 0x1c6a96, emissiveIntensity: 0.9 }), spears));
}

// Lying round it, thinning out towards the edge.
function addSnow(group) {
  const snow = new THREE.Mesh(
    new THREE.PlaneGeometry(15, 15).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      map: createSnowTexture(),
      color: 0xb4c2cc,
      roughness: 0.95,
      transparent: true,
      depthWrite: false,
    }),
  );
  snow.position.set(0.5, 0.035, 0);
  group.add(snow);
  return snow;
}

function createSnowTexture() {
  const size = 128;
  const { canvas, context } = createCanvas(size);
  const gradient = context.createRadialGradient(64, 64, 10, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,255,255,0.85)');
  gradient.addColorStop(0.55, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  for (let speck = 0; speck < 400; speck++) {
    context.fillStyle = `rgba(160,180,195,${randomBetween(0.05, 0.2)})`;
    context.fillRect(randomBetween(0, size), randomBetween(0, size), randomBetween(1, 4), randomBetween(1, 2));
  }
  return createColourTexture(canvas);
}

function createCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, context: canvas.getContext('2d') };
}

function createColourTexture(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// What you click to go in, and the ground that lights up when you point at it.
function createDoor(group, { key, name, minLevel }) {
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.6, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({
      color: 0x9fc4dc,
      emissive: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    }),
  );
  glow.position.set(-1.4, 0.05, 0);
  const hitBox = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.4, 4), new THREE.MeshBasicMaterial({ visible: false }));
  hitBox.position.set(-0.4, 1.6, 0);
  group.add(glow, hitBox);
  return {
    mesh: hitBox,
    kind: 'portal',
    id: `${key}-in`,
    label: `Enter ${name} (dungeon, level ${minLevel}+)`,
    glow,
  };
}
