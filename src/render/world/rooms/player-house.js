// The player's own house: a bed, a table and chair, a shelf, a rug and a hearth. The stash chest stands against the
// back wall. Where the furniture is: HOME_PROPS in shared/world.js.
import * as THREE from 'three';
import { HOME_PROPS, STASH, ZONES } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { randomBetween } from '../world-random.js';
import { scanned } from '../materials.js';
import { CORNERS, addBottle, addCandle, addPlate, addTableLegs } from './furniture.js';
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

const WALL_COLOUR = 0xd8ccb2;

const FURNITURE = {
  bed: addBed,
  table: addTable,
  chair: addChair,
  shelf: addShelf,
  hearth: addHearth,
};

export function buildPlayerHouse(site) {
  const group = site.world.home;
  const room = createRoom(site, group, ZONES.home.room, HOUSE_WALL_HEIGHT);
  room.hasLinen = THEME.id === 'dark' && !!site.textures.clothP;
  addFloor(room, createPlankFloor(site.textures, 0x8a5e3a), 2.2);
  addWalls(room, WALL_COLOUR);
  addPosts(room, { width: 0.2, depth: 0.1, everyX: 2.5, everyZ: 2.6 });
  addWallBeam(room, { height: 0.2, depth: 0.12, y: HOUSE_WALL_HEIGHT - 0.12 });
  addWallBeam(room, { height: 0.26, depth: 0.14, y: 0.13 });
  const daylight = createDaylight(1.3);
  addWindow(room, daylight, onBackWall(room, 228.6), HOUSE_WINDOW);
  addWindow(room, daylight, onLeftWall(room, 1.6), HOUSE_WINDOW);
  addRugByTheChest(room);
  for (const [type, ...place] of HOME_PROPS) {
    FURNITURE[type](room, place);
  }
  // over the room, so the chest and the bed read from the camera
  addFlickeringLight(room, {
    colour: 0xffc890,
    strength: 18,
    reach: 15,
    fade: 1.4,
    at: [226.6, 2.9, 1.0],
    soft: true,
  });
  // the candle on the table
  addFlickeringLight(room, { colour: 0xffb060, strength: 4, reach: 6, fade: 1.6, at: [223.9, 1.4, -0.3], soft: true });
  addWayOut(room, { portalId: 'home-out', label: 'Leave your house', door: HOUSE_DOOR });
  finishRoom(room);
  group.visible = false;
}

function addRugByTheChest(room) {
  const { x } = STASH;
  const z = STASH.z + 1.5;
  if (room.hasLinen) {
    addPaintedRug(room, { x, z, width: 2.6, depth: 1.6 });
    return;
  }
  const layers = [
    { colour: 0x6a2420, width: 2.6, height: 0.02, depth: 1.6, y: 0.011 },
    { colour: 0xc8a050, width: 2.3, height: 0.022, depth: 1.3, y: 0.012 },
    { colour: 0x5a1c18, width: 2.0, height: 0.024, depth: 1.0, y: 0.013 },
  ];
  for (const { colour, width, height, depth, y } of layers) {
    const material = new THREE.MeshStandardMaterial({ color: colour, roughness: 1 });
    room.batch.add(material, boxGeo(width, height, depth, 1), x, y, z);
  }
}

function addBed(room, [x, z, width, depth]) {
  const { batch, materials } = room;
  const weave = room.hasLinen ? 1.7 : 1; // metres of linen a repeat
  const head = z - depth / 2;
  const mattress = boxGeo(width - 0.15, 0.16, depth - 0.2, weave);
  const blanket = boxGeo(width - 0.05, 0.08, depth * 0.62, weave);
  const pillow = boxGeo(0.9, 0.12, 0.4, weave);
  batch.add(materials.woodDark, boxGeo(width, 0.4, depth, 1.5), x, 0.2, z);
  batch.add(materials.woodDark, boxGeo(width + 0.1, 1.0, 0.12), x, 0.5, head);
  batch.add(createBedding(room, 0xd8d0bc), mattress, x, 0.48, z + 0.05);
  batch.add(createBedding(room, 0x3a4a6a), blanket, x, 0.58, z + depth * 0.18);
  batch.add(createBedding(room, 0xece4d0), pillow, x, 0.6, head + 0.35);
}

// The stalls' linen without its grime, which reads as dark blotches on a bed. Brightened, as the linen itself is not
// quite white.
function createBedding(room, colour) {
  if (!room.hasLinen) return new THREE.MeshStandardMaterial({ color: colour, roughness: 1 });
  const brightened = new THREE.Color(colour).multiplyScalar(1.15);
  return scanned(room.textures.clothP, { relief: 1.5, shade: 0.6, colour: brightened });
}

function addTable(room, [x, z, width, depth]) {
  const { batch, materials } = room;
  batch.add(materials.wood, boxGeo(width, 0.08, depth, 1.5), x, 0.78, z);
  addTableLegs(room, {
    x,
    z,
    thickness: 0.08,
    height: 0.74,
    y: 0.37,
    halfWidth: width / 2 - 0.12,
    halfDepth: depth / 2 - 0.1,
  });
  addCandle(batch, x + 0.4, 0.82, z - 0.1);
  addPlate(batch, [0.15, 0.11], x - 0.3, z);
  const letter = new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 1 });
  batch.add(letter, boxGeo(0.45, 0.01, 0.32), x - 0.1, 0.83, z + 0.2, 0, 0.3);
}

function addChair({ batch, materials }, [x, z]) {
  batch.add(materials.wood, boxGeo(0.42, 0.06, 0.42), x, 0.46, z);
  batch.add(materials.woodDark, boxGeo(0.42, 0.5, 0.05), x, 0.72, z + 0.19);
  for (const [sideX, sideZ] of CORNERS) {
    batch.add(materials.woodDark, boxGeo(0.05, 0.46, 0.05), x + sideX * 0.17, 0.23, z + sideZ * 0.17);
  }
}

function addShelf({ batch, materials }, [x, z, width, depth]) {
  batch.add(materials.woodDark, boxGeo(width, 2.2, 0.06), x, 1.1, z - depth / 2 + 0.03);
  for (let board = 0; board < 3; board++) {
    batch.add(materials.wood, boxGeo(width, 0.05, depth), x, 0.6 + board * 0.6, z);
    for (let bottle = 0; bottle < 5; bottle++) {
      const height = randomBetween(0.2, 0.3);
      addBottle(batch, bottle + board, height, x - width / 2 + 0.25 + bottle * 0.38, 0.75 + board * 0.6, z);
    }
  }
}

function addHearth(room, place) {
  room.world.homeHearth = addHouseHearth(room, 'home', place);
}
