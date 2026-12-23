// What everything but gear looks like on the ground: gold, potions, materials, stones, gems, books and quest items.
// Every shape and material is made once and shared, so that nothing needs freeing when a thing is picked up.
import * as THREE from 'three';
import { SOCKETS } from '../../../shared/gems.js';
import { STONES } from '../../../shared/items.js';
import { createBeam, createLight } from './glow.js';
import { getGem } from './kinds.js';

const COINS = 5;
const SCRAPS = 4;
const SPREAD = 0.25; // metres a pile is wide
const BIG_POTION_LEVEL = 15;
const BIGGEST_POTION_LEVEL = 30;

const pebbleShape = new THREE.DodecahedronGeometry(0.11, 0);
const gemShape = new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.4, 1);
const crystalShape = new THREE.OctahedronGeometry(0.22, 0);
const boxShape = new THREE.BoxGeometry(1, 1, 1);
const scrapShape = new THREE.BoxGeometry(0.16, 0.06, 0.1);
const sackShape = new THREE.SphereGeometry(0.16, 10, 8);
const knotShape = new THREE.CylinderGeometry(0.05, 0.08, 0.1, 8);
const coinShape = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10);
const potionShape = new THREE.SphereGeometry(0.11, 10, 8);

const goldBeam = createLight({ color: 0xffd27a, opacity: 0.3 });
const runeBeam = createLight({ color: 0x7fd4ff, opacity: 0.35 });

const coinMaterial = createMaterial({ color: 0xe0b84a, metalness: 0.9, roughness: 0.3, emissive: 0x3a2a00 });
const scrapMaterial = createMaterial({ color: 0x8a847a, roughness: 0.6, metalness: 0.7 });
const pagesMaterial = createMaterial({ color: 0xd8c8a0, roughness: 0.9 });
const goldenStoneMaterial = createMaterial({
  color: 0xf2c84a,
  emissive: 0xb07a10,
  emissiveIntensity: 1.4,
  roughness: 0.25,
  flatShading: true,
});
const runeMaterial = createMaterial({
  color: 0xbff2ff,
  emissive: 0x40b8ff,
  emissiveIntensity: 2,
  roughness: 0.2,
  flatShading: true,
});
const coverMaterial = createMaterial({
  color: 0x5a1e16,
  roughness: 0.75,
  emissive: 0x3a1a04,
  emissiveIntensity: 0.5,
});
const clothMaterial = createMaterial({
  color: 0x8a6a3a,
  roughness: 0.9,
  emissive: 0x3a2400,
  emissiveIntensity: 0.4,
});
const potionMaterials = {
  hp_potion: createMaterial({ color: 0xc02020, emissive: 0x400000, roughness: 0.2 }),
  mp_potion: createMaterial({ color: 0x2040c0, emissive: 0x000840, roughness: 0.2 }),
};

// By base: its own and its beam's, made when the first one drops.
const materialsByBase = new Map();

function createMaterial(settings) {
  return new THREE.MeshStandardMaterial(settings);
}

function getMaterials(base, create) {
  if (!materialsByBase.has(base)) materialsByBase.set(base, create());
  return materialsByBase.get(base);
}

export const smallModels = {
  gold: createCoins,
  material: ({ m: material }) => (material === 'gstone' ? createGoldenStone() : createScrap()),
  quest: createSack,
  rune: createRune,
  stone: createStone,
  socket: createSocket,
  gem: createGem,
  book: createBook,
  potion: createPotion,
};

function createPart(shape, material, y) {
  const part = new THREE.Mesh(shape, material);
  part.position.y = y;
  part.castShadow = true;
  return part;
}

const gather = (...parts) => new THREE.Group().add(...parts);
const scatter = () => (Math.random() - 0.5) * SPREAD;

function createCoins() {
  const pile = new THREE.Group();
  for (let index = 0; index < COINS; index++) {
    const coin = new THREE.Mesh(coinShape, coinMaterial);
    coin.position.set(scatter(), 0.02 + index * 0.012, scatter());
    coin.rotation.set(Math.random() * 0.4, 0, Math.random() * 0.4);
    pile.add(coin);
  }
  return pile;
}

function createScrap() {
  const pile = new THREE.Group();
  for (let index = 0; index < SCRAPS; index++) {
    const isOnTop = index === SCRAPS - 1;
    const scrap = createPart(scrapShape, scrapMaterial, 0);
    scrap.position.set(scatter(), isOnTop ? 0.08 : 0.03, scatter());
    scrap.rotation.y = Math.random() * 3;
    pile.add(scrap);
  }
  return pile;
}

function createGoldenStone() {
  const crystal = new THREE.Mesh(crystalShape, goldenStoneMaterial);
  crystal.scale.set(0.8, 1.3, 0.8);
  crystal.position.y = 0.3;
  return gather(crystal, createBeam(goldBeam));
}

function createRune() {
  const crystal = new THREE.Mesh(crystalShape, runeMaterial);
  crystal.scale.y = 1.5;
  crystal.position.y = 0.45;
  return gather(crystal, createBeam(runeBeam));
}

// A pelt, a sample, a letter: a small sack.
function createSack() {
  const sack = createPart(sackShape, clothMaterial, 0.13);
  sack.scale.y = 0.8;
  const knot = new THREE.Mesh(knotShape, clothMaterial);
  knot.position.y = 0.28;
  return gather(sack, knot, createBeam(goldBeam));
}

// A dark pebble glowing in its stone's colour.
function createStone({ b: base }) {
  const { col, glow } = STONES[base];
  const { own, beam } = getMaterials(base, () => ({
    own: createMaterial({
      color: 0x3a3644,
      emissive: glow,
      emissiveIntensity: 0.6,
      roughness: 0.7,
      flatShading: true,
    }),
    beam: createLight({ color: col, opacity: 0.3 }),
  }));
  const pebble = createPart(pebbleShape, own, 0.08);
  pebble.scale.set(1.2, 0.75, 1);
  return gather(pebble, createBeam(beam));
}

function createSocket({ b: base }) {
  const { col, glow } = SOCKETS[base];
  const { own, beam } = getMaterials(base, () => ({
    own: createMaterial({
      color: 0x4a4a52,
      emissive: glow,
      emissiveIntensity: 0.35,
      roughness: 0.6,
      flatShading: true,
    }),
    beam: createLight({ color: col, opacity: 0.22 }),
  }));
  const pebble = createPart(pebbleShape, own, 0.08);
  pebble.scale.set(1.1, 0.7, 1.1);
  return gather(pebble, createBeam(beam));
}

function createGem({ b: base }) {
  const { col, glow } = getGem(base);
  const { own, beam } = getMaterials(base, () => ({
    own: createMaterial({
      color: new THREE.Color(col).multiplyScalar(0.7),
      emissive: glow,
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.1,
      flatShading: true,
    }),
    beam: createLight({ color: col, opacity: 0.3 }),
  }));
  const gem = createPart(gemShape, own, 0.22);
  gem.rotation.y = Math.random() * 3;
  return gather(gem, createBeam(beam));
}

function createBook() {
  const cover = createPart(boxShape, coverMaterial, 0.07);
  cover.scale.set(0.34, 0.1, 0.44);
  const pages = new THREE.Mesh(boxShape, pagesMaterial);
  pages.scale.set(0.32, 0.07, 0.42);
  pages.position.set(0.02, 0.07, 0.015);
  const book = gather(cover, pages, createBeam(goldBeam));
  book.rotation.y = Math.random() * 6;
  return book;
}

function createPotion({ b: base, lv: level }) {
  const size = getPotionSize(level);
  const bottle = new THREE.Mesh(potionShape, potionMaterials[base]);
  bottle.scale.setScalar(size);
  bottle.position.y = 0.11 * size;
  return gather(bottle);
}

function getPotionSize(level) {
  if (level >= BIGGEST_POTION_LEVEL) return 1.45;
  return level >= BIG_POTION_LEVEL ? 1.2 : 1;
}
