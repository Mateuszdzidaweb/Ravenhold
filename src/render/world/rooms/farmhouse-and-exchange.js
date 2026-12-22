// The Haldane farmhouse and the Exchange: the same kind of room as the player's house, shared by everyone. Where the
// furniture is: FARM_PROPS and MARKET_PROPS in shared/world.js.
import * as THREE from 'three';
import { FARM_PROPS, MARKET_PROPS, ZONES } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { addBarrel } from '../barrels-and-crates.js';
import { createCloth } from '../cloth.js';
import { addScan } from '../scans.js';
import { addCandle } from './furniture.js';
import { addHouseHearth } from './house-hearth.js';
import {
  HOUSE_DOOR,
  HOUSE_WALL_HEIGHT,
  HOUSE_WINDOW,
  addFlickeringLight,
  addFloor,
  addPosts,
  addWallBeam,
  addWalls,
  addWayOut,
  addWindow,
  createDaylight,
  createPlankFloor,
  createRoom,
  finishRoom,
  onBackWall,
  onLeftWall,
} from './room-shell.js';
import { addPaintedRug } from './rug.js';

const QUARTER_TURN = Math.PI / 2;
const FLOOR_COLOUR = 0x7a5434;
const SACK_COLOUR = 0xb0a07c;
const TABLE_SCAN_WIDTH = 2.41; // metres

const FARMHOUSE = {
  zone: 'farm',
  furniture: FARM_PROPS,
  exit: { portalId: 'farm-out', label: 'Leave the farmhouse', door: HOUSE_DOOR },
  wallColour: 0xc8b898,
  windows: { back: [245.0], left: [2.0] },
  rug: { x: 247.0, z: -0.9 },
  lamp: { at: [247.6, 2.9, 1.0], strength: 18, reach: 15 },
  candle: [247.5, 1.4, -1.2],
};

const EXCHANGE = {
  zone: 'market',
  furniture: MARKET_PROPS,
  exit: { portalId: 'market-out', label: 'Leave the Exchange', door: HOUSE_DOOR },
  wallColour: 0xb8b0a0,
  windows: { back: [267.0, 269.6], left: [1.6] },
  rug: { x: 268.0, z: 1.4 },
  // the bigger room needs a brighter lamp
  lamp: { at: [268.4, 3.0, 1.2], strength: 26, reach: 19 },
  candle: [268.0, 1.6, -1.9],
};

const FURNITURE = {
  counter: addCounter,
  crates: addCrates,
  table: addTable,
  chair: addChair,
  shelf: addShelf,
  barrels: addBarrels,
  sacks: addSacks,
  hearth: addHearth,
};

export const buildFarmhouse = site => buildSharedRoom(site, FARMHOUSE);
export const buildExchange = site => buildSharedRoom(site, EXCHANGE);

function buildSharedRoom(site, plan) {
  const { textures } = site;
  const group = site.world[plan.zone];
  const room = createRoom(site, group, ZONES[plan.zone].room, HOUSE_WALL_HEIGHT);
  room.zone = plan.zone;
  room.sackcloth = createSackcloth(textures);
  addFloor(room, createPlankFloor(textures, FLOOR_COLOUR), 2.2);
  addWalls(room, plan.wallColour);
  addPosts(room, { width: 0.22, depth: 0.12, everyX: 2.5, everyZ: 2.6 });
  addWallBeam(room, { height: 0.24, depth: 0.14, y: HOUSE_WALL_HEIGHT - 0.12 });
  addWindows(room, plan.windows);
  if (THEME.id === 'dark' && textures.clothP) addPaintedRug(room, { ...plan.rug, width: 3.2, depth: 2.0 });
  dimPaintedFurniture();
  for (const [type, ...place] of plan.furniture) {
    FURNITURE[type](room, place);
  }
  addFlickeringLight(room, { colour: 0xffc890, fade: 1.4, soft: true, ...plan.lamp });
  addFlickeringLight(room, { colour: 0xffb060, strength: 4, reach: 6, fade: 1.6, at: plan.candle, soft: true });
  addWayOut(room, plan.exit);
  finishRoom(room);
  group.visible = false;
}

const createSackcloth = textures =>
  textures.clothP
    ? createCloth(textures, new THREE.Color(SACK_COLOUR))
    : new THREE.MeshStandardMaterial({ color: SACK_COLOUR, roughness: 1 });

function addWindows(room, { back, left }) {
  const daylight = createDaylight(1.3);
  for (const x of back) {
    addWindow(room, daylight, onBackWall(room, x), HOUSE_WINDOW);
  }
  for (const z of left) {
    addWindow(room, daylight, onLeftWall(room, z), HOUSE_WINDOW);
  }
}

// The scans' paint is too bright for a dim room. Marked, as both rooms use them and the editor builds them again.
function dimPaintedFurniture() {
  for (const modelId of ['painted_wooden_table', 'painted_wooden_chair_01']) {
    for (const { mat: material } of MODELS.ph[modelId] || []) {
      if (material.userData.dim) continue;
      material.color.multiplyScalar(0.62);
      material.userData.dim = 1;
    }
  }
}

// The broker's counter: a boarded front, a top, her ledger, scales, a few coins and a candle.
function addCounter({ batch, materials }, [x, z, width, depth]) {
  const { wood, woodDark, timber, brass } = materials;
  const leather = new THREE.MeshStandardMaterial({ color: 0x5a1e16, roughness: 0.9 });
  const pages = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 1 });
  batch.add(woodDark, boxGeo(width, 0.95, depth - 0.1, 2), x, 0.475, z + 0.05);
  batch.add(wood, boxGeo(width + 0.15, 0.08, depth + 0.1, 2), x, 0.99, z);
  for (const board of [-1, 0, 1]) {
    batch.add(timber, boxGeo(0.12, 0.95, 0.06), x + board * width * 0.33, 0.475, z + depth / 2 + 0.01);
  }
  batch.add(leather, boxGeo(0.5, 0.06, 0.36), x - 0.7, 1.06, z, 0, 0.2);
  batch.add(pages, boxGeo(0.42, 0.02, 0.3), x - 0.7, 1.1, z, 0, 0.2);
  addScales(batch, brass, x + 0.8, z);
  for (let coin = 0; coin < 5; coin++) {
    const isOnTop = coin > 2;
    const y = 1.04 + (isOnTop ? 0.012 : 0) + coin * 0.004;
    batch.add(brass, new THREE.CylinderGeometry(0.035, 0.035, 0.012, 8), x + 0.25 + (coin % 3) * 0.05, y, z + 0.1);
  }
  addCandle(batch, x - 1.4, 1.03, z - 0.05);
}

function addScales(batch, brass, x, z) {
  batch.add(brass, new THREE.CylinderGeometry(0.02, 0.03, 0.4, 6), x, 1.23, z);
  batch.add(brass, boxGeo(0.5, 0.02, 0.02), x, 1.42, z);
  for (const side of [-1, 1]) {
    batch.add(brass, new THREE.CylinderGeometry(0.1, 0.06, 0.03, 10), x + side * 0.24, 1.3, z);
  }
}

function addCrates({ batch, materials }, [x, z]) {
  const stack = [
    { offsetX: -0.3, offsetZ: -0.25, y: 0, size: 0.7 },
    { offsetX: 0.32, offsetZ: 0.2, y: 0, size: 0.6 },
    { offsetX: -0.22, offsetZ: -0.2, y: 0.7, size: 0.55 },
  ];
  for (const { offsetX, offsetZ, y, size } of stack) {
    const turn = offsetX; // each at its own slight angle
    const band = boxGeo(size + 0.02, 0.07, size + 0.02);
    batch.add(materials.wood, boxGeo(size, size, size, 1.5), x + offsetX, y + size / 2, z + offsetZ, 0, turn);
    batch.add(materials.timber, band, x + offsetX, y + size * 0.85, z + offsetZ, 0, turn);
    batch.add(materials.timber, band, x + offsetX, y + size * 0.15, z + offsetZ, 0, turn);
  }
}

function addTable({ batch, materials }, [x, z, width, depth]) {
  if (!addScan(batch, 'painted_wooden_table', x, 0, z, 0, width / TABLE_SCAN_WIDTH)) {
    batch.add(materials.wood, boxGeo(width, 0.08, depth, 1.5), x, 0.78, z);
  }
  addCandle(batch, x + 0.5, 0.8, z - 0.15);
  addScan(batch, 'wooden_bowl_01', x - 0.4, 0.8, z + 0.05, 0, 1.2);
  addScan(batch, 'jug_01', x + 0.05, 0.8, z - 0.25, 0.5, 1);
}

function addChair({ batch, materials }, [x, z]) {
  if (!addScan(batch, 'painted_wooden_chair_01', x, 0, z, turnToTable(z), 1)) {
    batch.add(materials.wood, boxGeo(0.42, 0.06, 0.42), x, 0.46, z);
  }
}

// In front of the farmhouse's table, behind it, or at its end.
function turnToTable(z) {
  if (z > -1) return Math.PI;
  if (z < -2) return 0;
  return QUARTER_TURN;
}

function addShelf({ batch, materials }, [x, z, width, depth]) {
  if (!addScan(batch, 'wooden_bookshelf_worn', x, 0, z + 0.02, 0, 1)) {
    batch.add(materials.woodDark, boxGeo(width, 2.0, depth), x, 1.0, z);
  }
  addScan(batch, 'wooden_candlestick', x - 0.45, 2.06, z, 0, 1);
}

function addBarrels({ batch, materials }, [x, z]) {
  addBarrel(materials, batch, x - 0.25, z - 0.1);
  addBarrel(materials, batch, x + 0.35, z + 0.35);
  addScan(batch, 'wooden_bucket_01', x - 0.5, 0, z + 0.55, 0.3, 1);
}

function addSacks({ batch, sackcloth }, [x, z]) {
  for (let sack = 0; sack < 4; sack++) {
    const isOnTop = sack > 2;
    const y = 0.28 + (isOnTop ? 0.4 : 0);
    const offsetX = ((sack % 2) - 0.5) * 0.45;
    const shape = new THREE.IcosahedronGeometry(0.34, 1);
    batch.add(sackcloth, shape, x + offsetX, y, z - 0.55 + sack * 0.38, 0.2, sack, 0, 1, 1.25, 0.85);
  }
}

function addHearth(room, place) {
  const { batch, materials } = room;
  const [x, z] = place;
  addHouseHearth(room, room.zone, place);
  addScan(batch, 'hatchet', x + 0.7, 0, z + 1.25, 0.6, 1.4);
  for (let log = 0; log < 5; log++) {
    const isOnTop = log > 2;
    const y = 0.09 + (isOnTop ? 0.15 : 0);
    const shape = new THREE.CylinderGeometry(0.08, 0.08, 0.55, 7);
    batch.add(materials.bark, shape, x + 0.75, y, z + 1.6 + (log % 3) * 0.17, QUARTER_TURN, 0, 0);
  }
}
