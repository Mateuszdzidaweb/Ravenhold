// What lies about in the streets: sacks, crates, barrels and firewood against the houses, and loose stones. Only for
// the eye, nothing stops at it.
import * as THREE from 'three';
import { BUILDINGS } from '../../../../shared/world.js';
import { addBarrel, addCrate } from '../barrels-and-crates.js';
import { isInBuilding } from '../ground/ground-area.js';
import { random, randomBetween } from '../world-random.js';

const SPACE = 3; // metres of wall for each thing
const FROM_WALL = 0.45;
const SACK = new THREE.SphereGeometry(0.32, 10, 8);

export function addStreetClutter(site) {
  const sackcloths = createSackcloths(site.textures);
  const rubble = new THREE.MeshStandardMaterial({ color: 0x55504a, roughness: 1, flatShading: true });
  for (const building of BUILDINGS) {
    // the two sides the camera sees
    addAlongWall({ ...site, sackcloths }, building, 's');
    addAlongWall({ ...site, sackcloths }, building, 'e');
  }
  addLooseStones(site.batch, rubble);
}

function createSackcloths({ sackP: jute }) {
  if (!jute) return [0x6e6048, 0x8a7656].map(color => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
  return [0xc4b8a6, 0xffffff].map(
    color =>
      new THREE.MeshStandardMaterial({
        map: jute.map,
        normalMap: jute.normal,
        normalScale: new THREE.Vector2(1.5, 1.5),
        aoMap: jute.arm,
        aoMapIntensity: 0.8,
        roughnessMap: jute.arm,
        roughness: 1,
        color,
      }),
  );
}

function addAlongWall(site, building, side) {
  const isSouth = side === 's';
  const length = isSouth ? building.w : building.d;
  const count = Math.floor(length / SPACE);
  for (let index = 0; index < count; index++) {
    if (random() < 0.35) continue;
    const along = -length / 2 + ((index + 0.5) * length) / count + randomBetween(-0.6, 0.6);
    const { door } = building;
    if (door && door.side === side && Math.abs(along - door.at) < 1.6) continue;
    const x = isSouth ? building.cx + along : building.cx + building.w / 2 + FROM_WALL;
    const z = isSouth ? building.cz + building.d / 2 + FROM_WALL : building.cz - along;
    if (isSouth && isOnMainStreet(building, x, z)) continue;
    addPile(site, x, z);
  }
}

function isOnMainStreet(building, x, z) {
  const front = building.cz + building.d / 2;
  return Math.abs(z) < 3.2 && Math.abs(x) < 36 && front > -3.5 && front < 3.5;
}

function addPile(site, x, z) {
  const { materials, batch } = site;
  const pick = random();
  if (pick < 0.35) addSacks(site, x, z);
  else if (pick < 0.6) addCrate(materials, batch, x, z, 0.8);
  else if (pick < 0.8) addBarrel(materials, batch, x, z);
  else addFirewood(site, x, z);
}

// One to three: the number is drawn again after each sack.
function addSacks({ batch, sackcloths }, x, z) {
  for (let index = 0; index < 1 + Math.floor(random() * 3); index++) {
    const sackX = x + randomBetween(-0.35, 0.35);
    const sackZ = z + randomBetween(-0.15, 0.15);
    const tip = randomBetween(-0.3, 0.3);
    batch.add(sackcloths[index % 2], SACK, sackX, 0.22, sackZ, tip, randomBetween(0, 6), 0, 1, 0.7, 1.3);
  }
}

// Two rows of three logs.
function addFirewood({ materials, batch }, x, z) {
  for (let index = 0; index < 6; index++) {
    const log = new THREE.CylinderGeometry(0.08, 0.08, 0.9, 6);
    const logY = 0.09 + Math.floor(index / 3) * 0.16;
    const logZ = z + (index % 3) * 0.17 - 0.17;
    batch.add(materials.bark, log, x + randomBetween(-0.1, 0.1), logY, logZ, 0, 0, Math.PI / 2);
  }
}

function addLooseStones(batch, rubble) {
  for (let index = 0; index < 160; index++) {
    const x = randomBetween(-34, 34);
    const z = randomBetween(-33, 33);
    if (isInBuilding(x, z, 0.2)) continue;
    const stone = new THREE.DodecahedronGeometry(randomBetween(0.04, 0.12), 0);
    batch.add(rubble, stone, x, 0.03, z, randomBetween(0, 3), randomBetween(0, 3), 0, 1, 0.6, 1);
  }
}
