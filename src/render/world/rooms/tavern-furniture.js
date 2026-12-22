// What stands in the tavern: tables with their mugs and candles, the bar, the shelves of bottles and the fireplace.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { addBarrel, addCrate } from '../barrels-and-crates.js';
import { addScan, tonedMaterial } from '../scans.js';
import { randomBetween } from '../world-random.js';
import { CORNERS, addBottle, addCandle, addPlate, addTableLegs } from './furniture.js';
import { addFlickeringLight, castSoftShadow } from './room-shell.js';

const QUARTER_TURN = Math.PI / 2;
const isDark = THEME.id === 'dark';
const TABLE_TOP = 0.82; // metres
const BAR_TOP = 1.13;

const FURNITURE = {
  table: addTable,
  rtable: addRoundTable,
  bar: addBar,
  shelf: addShelf,
  fireplace: addFireplace,
  barrel: ({ materials, batch }, { x, z }) => addBarrel(materials, batch, x, z),
  crate: ({ materials, batch }, { x, z }) => addCrate(materials, batch, x, z, 0.9),
};

export function addTavernFurniture(room, prop) {
  FURNITURE[prop.type]?.(room, prop);
}

function addTable(room, prop) {
  const { batch } = room;
  const { x, z } = prop;
  addTableTop(room, prop);
  addBenches(room, prop);
  addMug(room, x - 0.5, TABLE_TOP, z + 0.2);
  addMug(room, x + 0.4, TABLE_TOP, z - 0.25);
  addMug(room, x + 0.7, TABLE_TOP, z + 0.15);
  addTableCandle(batch, x, z);
  addScan(batch, 'jug_01', x - 0.85, 0.825, z - 0.2, 0.8);
  if (!isDark || !addScan(batch, 'wooden_bowl_01', x - 0.15, TABLE_TOP, z - 0.15, 0.7, 1.1)) {
    addPlate(batch, [0.16, 0.12], x - 0.15, z - 0.15);
  }
}

function addTableTop(room, { x, z, w: width, d: depth }) {
  const scan = isDark && MODELS.ph.WoodenTable_01;
  if (scan) {
    // stretched to the space the table takes up in the game's rules
    for (const { mat, geo, size } of scan) {
      const scale = [width / size.x, TABLE_TOP / size.y, depth / size.z];
      room.batch.add(tonedMaterial(mat), geo, x, 0, z, 0, 0, 0, ...scale);
    }
    return;
  }
  room.batch.add(room.materials.wood, boxGeo(width, 0.09, depth, 1.5), x, 0.78, z);
  addTableLegs(room, {
    x,
    z,
    thickness: 0.09,
    height: 0.75,
    y: 0.37,
    halfWidth: width / 2 - 0.15,
    halfDepth: depth / 2 - 0.12,
  });
}

// One along each side of the table.
function addBenches({ batch, materials }, { x, z, w: width, d: depth }) {
  for (const side of [-1, 1]) {
    const benchZ = z + side * (depth / 2 + 0.3);
    batch.add(materials.wood, boxGeo(width, 0.07, 0.34, 1.5), x, 0.46, benchZ);
    for (const end of [-1, 1]) {
      batch.add(materials.woodDark, boxGeo(0.07, 0.44, 0.3), x + end * (width / 2 - 0.2), 0.22, benchZ);
    }
  }
}

function addRoundTable(room, prop) {
  const { batch } = room;
  const { x, z } = prop;
  addRoundTableTop(room, prop);
  for (let seat = 0; seat < 3; seat++) {
    const angle = (seat / 3) * Math.PI * 2 + 0.4;
    addChair(room, x + Math.cos(angle), z + Math.sin(angle), QUARTER_TURN - angle);
  }
  addMug(room, x + 0.2, TABLE_TOP, z);
  addTableCandle(batch, x - 0.15, z + 0.1);
  const greenGlass = new THREE.MeshStandardMaterial({ color: 0x2f5a2a, roughness: 0.2, metalness: 0.2 });
  batch.add(greenGlass, new THREE.CylinderGeometry(0.06, 0.07, 0.3, 10), x - 0.1, 0.97, z - 0.25);
}

function addRoundTableTop({ batch, materials }, { x, z, r: radius }) {
  const scan = isDark && MODELS.ph.round_wooden_table_01;
  if (scan) {
    for (const { mat, geo, size } of scan) {
      const scale = [(2 * radius) / size.x, TABLE_TOP / size.y, (2 * radius) / size.z];
      batch.add(lightenedVarnish(mat), geo, x, 0, z, 0, 0.5, 0, ...scale);
    }
    return;
  }
  batch.add(materials.wood, new THREE.CylinderGeometry(radius, radius, 0.08, 18), x, 0.78, z);
  batch.add(materials.woodDark, new THREE.CylinderGeometry(0.08, 0.1, 0.74, 8), x, 0.37, z);
  batch.add(materials.woodDark, new THREE.CylinderGeometry(0.4, 0.45, 0.05, 12), x, 0.03, z);
}

// The round table's scan has a varnish so dark it reads as black. One copy for each of its materials.
const lightened = new Map();

function lightenedVarnish(source) {
  if (!lightened.has(source)) {
    const material = tonedMaterial(source).clone();
    material.color.multiplyScalar(1.8);
    material.envMapIntensity = 0.3;
    lightened.set(source, material);
  }
  return lightened.get(source);
}

function addChair({ batch, materials }, x, z, turn) {
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  batch.add(materials.wood, boxGeo(0.42, 0.06, 0.42), x, 0.46, z, 0, turn);
  for (const [sideX, sideZ] of CORNERS) {
    const legX = x + cos * sideX * 0.17 + sin * sideZ * 0.17;
    const legZ = z - sin * sideX * 0.17 + cos * sideZ * 0.17;
    batch.add(materials.woodDark, boxGeo(0.05, 0.46, 0.05), legX, 0.23, legZ);
  }
}

function addMug({ batch, materials }, x, y, z) {
  const ale = new THREE.MeshStandardMaterial({ color: 0xe8d9a8, roughness: 0.6 });
  batch.add(materials.woodDark, new THREE.CylinderGeometry(0.06, 0.055, 0.14, 10), x, y + 0.07, z);
  batch.add(ale, new THREE.CylinderGeometry(0.055, 0.055, 0.02, 10), x, y + 0.14, z);
}

// In a scanned wooden candlestick in Dark fantasy.
function addTableCandle(batch, x, z) {
  const candlestick = isDark && MODELS.ph.wooden_candlestick;
  if (!candlestick) {
    addCandle(batch, x, TABLE_TOP, z);
    return;
  }
  const scale = 1.3;
  addScan(batch, 'wooden_candlestick', x, TABLE_TOP, z, 0, scale);
  addCandle(batch, x, TABLE_TOP + candlestick[0].size.y * scale - 0.03, z);
}

function addBar(room, { x, z, w: width, d: depth }) {
  const { batch, materials } = room;
  batch.add(materials.woodDark, boxGeo(width, 1.05, depth, 1.5), x, 0.525, z);
  batch.add(materials.wood, boxGeo(width + 0.2, 0.08, depth + 0.2, 1.5), x, 1.09, z);
  for (let board = 0; board < 7; board++) {
    const boardX = x - width / 2 + 0.5 + (board * (width - 1)) / 6;
    batch.add(materials.timber, boxGeo(0.08, 1.0, 0.04), boardX, 0.5, z + depth / 2 + 0.01);
  }
  for (let mug = 0; mug < 5; mug++) {
    addMug(room, x - 2.5 + mug * 1.2 + randomBetween(-0.2, 0.2), BAR_TOP, z + randomBetween(-0.2, 0.2));
  }
  addBarrel(materials, batch, x + width / 2 - 0.3, z - 0.95, BAR_TOP, QUARTER_TURN);
  addScan(batch, 'vintage_oil_lamp', x - width / 2 + 0.55, BAR_TOP, z, 0.4);
  addScan(batch, 'jug_01', x + 1.1, BAR_TOP, z + 0.1, 2.2);
  addScan(batch, 'wicker_basket_02', x - width / 2 - 0.35, 0, z + 0.2, 0.6);
}

function addShelf({ batch, materials }, { x, z, w: width, d: depth }) {
  batch.add(materials.woodDark, boxGeo(width, 2.6, 0.08), x, 1.3, z - 0.2);
  for (let board = 0; board < 4; board++) {
    batch.add(materials.wood, boxGeo(width, 0.06, depth), x, 0.6 + board * 0.6, z);
    for (let bottle = 0; bottle < 10; bottle++) {
      const height = randomBetween(0.22, 0.32);
      const bottleX = x - width / 2 + 0.3 + bottle * 0.55 + randomBetween(-0.1, 0.1);
      const bottleZ = z + randomBetween(-0.05, 0.1);
      addBottle(batch, bottle + board, height, bottleX, 0.78 + board * 0.6, bottleZ);
    }
  }
}

function addFireplace(room, { x, z, w: width, d: depth }) {
  const { batch, materials, world } = room;
  const { stone, bark, iron } = materials;
  const soot = new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 1 });
  addScan(batch, 'ceramic_pot', x + width / 2 + 0.55, 0, z + 0.55, 0.5);
  batch.add(stone, boxGeo(width, 0.3, depth + 0.3, 2), x, 0.15, z + 0.1);
  batch.add(stone, boxGeo(0.5, 1.4, depth, 2), x - width / 2 + 0.25, 0.85, z);
  batch.add(stone, boxGeo(0.5, 1.4, depth, 2), x + width / 2 - 0.25, 0.85, z);
  batch.add(stone, boxGeo(width + 0.3, 0.25, depth + 0.15, 2), x, 1.6, z + 0.05);
  batch.add(stone, boxGeo(width - 0.4, 2.8, depth * 0.7, 2), x, 3.0, z - 0.15);
  batch.add(soot, boxGeo(width - 1, 1.2, 0.1), x, 0.9, z - depth / 2 + 0.15);
  for (let log = 0; log < 3; log++) {
    const shape = new THREE.CylinderGeometry(0.08, 0.08, 0.8, 6);
    batch.add(bark, shape, x + (log - 1) * 0.12, 0.42, z - 0.05 + log * 0.05, 0, 0.3 * (log - 1), QUARTER_TURN);
  }
  const light = addFlickeringLight(room, {
    colour: 0xff7a30,
    strength: 14,
    reach: 16,
    fade: 1.6,
    at: [x, 1.0, z + 0.9],
  });
  castSoftShadow(light);
  world.fireplaceLight = light;
  world.emitters.push({ type: 'fire', zone: 'tavern', pos: new THREE.Vector3(x, 0.38, z), rate: 50, scale: 0.9 });
  for (let poker = 0; poker < 4; poker++) {
    const shape = new THREE.CylinderGeometry(0.02, 0.02, 1, 4);
    batch.add(iron, shape, x + 1.5, 0.5, z + 0.5 + poker * 0.05, 0.1 * poker, 0, 0.1);
  }
}
