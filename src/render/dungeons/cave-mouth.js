// The way into a cave on the main map: a mound of rock with a dark opening to the south, between two torches. Every
// dungeon with the 'cave' theme has one.
import * as THREE from 'three';
import { CAVE } from '../../../shared/dungeon.js';
import { FULL_TURN } from '../angles.js';
import { propInstance } from '../models.js';
import { randomBetween } from '../random.js';
import { createBoulders } from './cave/boulders.js';

const TORCH_X = 3.6; // metres to either side
const TORCH_Z = 1.9;
const FLAME_HEIGHT = 1.85;

// `out`: { emitters, pickables }, which the door adds to.
export function buildCaveMouth(out, dungeon = CAVE) {
  const { mouth } = dungeon;
  const group = new THREE.Group();
  group.name = 'cave-mouth';
  group.position.set(mouth.x, 0, mouth.z);
  addRocks(group);
  addOpening(group);
  for (const x of [-TORCH_X, TORCH_X]) {
    group.add(createTorchPost(x));
    out.emitters.push({
      type: 'fire',
      zone: 'town',
      pos: new THREE.Vector3(mouth.x + x, FLAME_HEIGHT, mouth.z + TORCH_Z),
      rate: 26,
      scale: 0.55,
    });
  }
  out.pickables.push(createDoor(group, dungeon));
  return group;
}

// Dark fantasy has the Meshy wolf den, made huge: a mound with an opening. The other themes have an arch of boulders.
function addRocks(group) {
  const den = propInstance('wolf_den', 0, -1.2, 0, 2.3);
  den?.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
  });
  if (den) group.add(den);
  const arch = den ? [] : [...placeArch(), ...placeLintel()];
  const material = new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 0.95, flatShading: true });
  group.add(createBoulders([...arch, ...placeScree()], material));
}

// Round the north side.
function placeArch() {
  const count = 13;
  return Array.from({ length: count }, (_, index) => {
    const angle = Math.PI * (1 + index / (count - 1));
    const distance = 3.2 + randomBetween(-0.3, 0.4);
    return {
      x: Math.cos(angle) * distance,
      y: randomBetween(0.6, 1.3),
      z: Math.sin(angle) * distance * 0.8 - 0.6,
      sx: randomBetween(1.3, 1.9),
      sy: randomBetween(1.6, 2.6),
      sz: randomBetween(1.2, 1.7),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}

function placeLintel() {
  const count = 6;
  return Array.from({ length: count }, (_, index) => {
    const angle = Math.PI * (1.1 + (index / (count - 1)) * 0.8);
    return {
      x: Math.cos(angle) * 2.2,
      y: randomBetween(3, 3.6),
      z: Math.sin(angle) * 1.8 - 1.2,
      sx: randomBetween(1.2, 1.6),
      sy: randomBetween(0.9, 1.3),
      sz: randomBetween(1.1, 1.5),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}

function placeScree() {
  return Array.from({ length: 10 }, () => {
    const angle = randomBetween(0, FULL_TURN);
    const distance = randomBetween(4.5, 7);
    return {
      x: Math.cos(angle) * distance,
      y: 0.2,
      z: Math.sin(angle) * distance - 1,
      sx: randomBetween(0.3, 0.7),
      sy: randomBetween(0.25, 0.5),
      sz: randomBetween(0.3, 0.7),
      ry: randomBetween(0, FULL_TURN),
    };
  });
}

// Dark: on the ground, and upright behind it.
function addOpening(group) {
  const onGround = new THREE.Mesh(
    new THREE.CircleGeometry(2.1, 32).scale(1, 0.8, 1).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x020202 }),
  );
  onGround.position.set(0, 0.04, -1.4);
  const upright = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 3.4),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.92 }),
  );
  upright.position.set(0, 1.6, -2.3);
  group.add(onGround, upright);
}

// Its fire is an emitter.
function createTorchPost(x) {
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.8, 6),
    new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: 0.9 }),
  );
  post.position.set(x, 0.9, TORCH_Z);
  post.castShadow = true;
  return post;
}

// What you click to go in, and the ground that lights up when you point at it.
function createDoor(group, { key, name, minLevel }) {
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.9, 24).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x000000, transparent: true, opacity: 0.5 }),
  );
  glow.position.set(0, 0.05, -0.6);
  const hitBox = new THREE.Mesh(new THREE.BoxGeometry(4, 3.2, 3), new THREE.MeshBasicMaterial({ visible: false }));
  hitBox.position.set(0, 1.5, -0.8);
  group.add(glow, hitBox);
  const levelNote = minLevel > 1 ? `, level ${minLevel}+` : '';
  return { mesh: hitBox, kind: 'portal', id: `${key}-in`, label: `Enter ${name} (dungeon${levelNote})`, glow };
}
