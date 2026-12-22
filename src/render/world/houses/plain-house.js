// The house built in code: Classic's, and Dark fantasy's when the building kit hasn't loaded. Walls of stone, plaster
// or timber framing, floor by floor, under a gabled roof.
import * as THREE from 'three';
import { boxGeo, gableGeo } from '../../builder.js';
import { random } from '../world-random.js';
import { addChimneySmoke, pickSmokeRate } from './chimney-smoke.js';
import { FLOOR_HEIGHT } from './house-sizes.js';
import { addBeam, evenlyAlong, middlesBetween, placeFrom, wallsOf } from './wall-places.js';

const JETTY = 0.25; // metres a timber house's upper floors stand out over the ground floor
const EAVES = 0.5;
const ROOF_STEEPNESS = 0.82; // the rise as a share of half the width
const WINDOW_SPACE = 2.7; // metres of wall for each window
const DOOR_SPACE = 1.5; // metres from the door in which no window fits
const FLOWER_COLOURS = [0xc0392b, 0xe8c547, 0xd35f9a];

const FRAME_BEAM = { depth: 0.07, z: 0.035, overlap: 0.5 };
const GABLE_BEAM = { thickness: 0.15, depth: 0.07, z: 0.04, overlap: 0 };

export function addPlainHouse(house) {
  const { building, batch, materials } = house;
  batch.add(materials.stone, boxGeo(building.w + 0.3, 0.5, building.d + 0.3, 3), 0, 0.25, 0);
  for (let floor = 0; floor < building.floors; floor++) {
    addFloor(house, floor);
  }
  addRoof(house);
}

function addFloor(house, floor) {
  const { building, batch, materials } = house;
  const isTimber = building.style === 'timber';
  const isStone = building.style === 'stone';
  const isGround = floor === 0;
  const jetty = isTimber && !isGround ? JETTY : 0;
  const width = building.w + 2 * jetty;
  const depth = building.d + 2 * jetty;
  const bottom = floor * FLOOR_HEIGHT;
  const wall = isStone || (isTimber && isGround) ? materials.stone : materials.plaster;
  batch.add(wall, boxGeo(width, FLOOR_HEIGHT, depth, 3), 0, bottom + FLOOR_HEIGHT / 2, 0);
  if (jetty) batch.add(materials.timber, boxGeo(width + 0.12, 0.24, depth + 0.12, 2), 0, bottom + 0.05, 0);
  if (isStone && !isGround) {
    batch.add(materials.stone, boxGeo(building.w + 0.14, 0.2, building.d + 0.14, 3), 0, bottom, 0);
  }
  const walls = wallsOf(width, depth);
  for (const side of ['s', 'n', 'e', 'w']) {
    addWallDetails(house, walls[side], { side, floor, bottom });
  }
}

// The framing or the corner stones, the windows, and the door if it is on this wall.
function addWallDetails(house, wall, { side, floor, bottom }) {
  const { building } = house;
  const isGround = floor === 0;
  const base = wall.at(0, bottom);
  const windowCount = Math.max(1, Math.floor((wall.length - 0.6) / WINDOW_SPACE));
  const windowPlaces = evenlyAlong(wall.length, windowCount);
  const door = isGround && building.door?.side === side ? building.door : null;
  if (building.style === 'timber' && !isGround) addTimberFrame(house, base, wall.length, windowPlaces);
  if (building.style === 'plaster' || building.style === 'stone') addCornerStones(house, base, wall.length);

  windowPlaces.forEach((along, index) => {
    if (door && Math.abs(along - door.at) < DOOR_SPACE) return;
    const place = wall.at(along, bottom + (isGround ? 1.55 : 1.7));
    addWindow(house, place);
    if (!isGround && building.id === 'tavern' && side === 's' && index === 1) addBalcony(house, place);
    if (!isGround && random() < 0.3) addFlowerBox(house, place);
  });
  if (door) addDoorway(house, wall.at(door.at, 0));
}

function addTimberFrame({ batch, materials }, base, length, windowPlaces) {
  const end = length / 2;
  const top = FLOOR_HEIGHT - 0.1;
  const thin = { ...FRAME_BEAM, thickness: 0.12 };
  const thinnest = { ...FRAME_BEAM, thickness: 0.1 };
  const add = (from, to, style = FRAME_BEAM) => addBeam(batch, materials.timber, base, from, to, style);
  add([-end, 0.12], [end, 0.12]);
  add([-end, top], [end, top]);
  add([-end, 0.95], [end, 0.95], thin);
  for (const along of [-end + 0.08, end - 0.08, ...middlesBetween(windowPlaces)]) {
    add([along, 0.1], [along, top]);
  }
  // a cross under each window
  for (const along of windowPlaces) {
    add([along - 0.7, 0.15], [along + 0.7, 0.92], thinnest);
    add([along - 0.7, 0.92], [along + 0.7, 0.15], thinnest);
  }
  add([-end + 0.1, 0.95], [-end + 0.9, FLOOR_HEIGHT - 0.15], thin);
  add([end - 0.1, 0.95], [end - 0.9, FLOOR_HEIGHT - 0.15], thin);
}

// Long and short ones in turn, up both corners.
function addCornerStones({ batch, materials }, base, length) {
  for (let course = 0; course < 6; course++) {
    const isShort = course % 2 === 1;
    const inset = isShort ? 0.27 : 0.4;
    for (const side of [-1, 1]) {
      const stone = boxGeo(isShort ? 0.55 : 0.8, 0.45, 0.08, 3);
      batch.addMatrix(materials.stone, stone, placeFrom(base, side * (length / 2 - inset), 0.3 + course * 0.5, 0.03));
    }
  }
}

function addWindow({ batch, materials }, place) {
  const { frame, shutter } = materials;
  const glass = random() < 0.6 ? materials.glassLit : materials.glass;
  batch.addMatrix(glass, boxGeo(0.82, 1.2, 0.06), placeFrom(place, 0, 0, 0.02));
  batch.addMatrix(frame, boxGeo(0.98, 0.09, 0.1), placeFrom(place, 0, 0.63, 0.05));
  batch.addMatrix(frame, boxGeo(0.98, 0.09, 0.1), placeFrom(place, 0, -0.63, 0.05));
  batch.addMatrix(frame, boxGeo(0.09, 1.3, 0.1), placeFrom(place, -0.46, 0, 0.05));
  batch.addMatrix(frame, boxGeo(0.09, 1.3, 0.1), placeFrom(place, 0.46, 0, 0.05));
  batch.addMatrix(frame, boxGeo(0.05, 1.2, 0.06), placeFrom(place, 0, 0, 0.05));
  batch.addMatrix(frame, boxGeo(0.82, 0.05, 0.06), placeFrom(place, 0, 0.12, 0.05));
  batch.addMatrix(materials.stone, boxGeo(1.15, 0.1, 0.24, 3), placeFrom(place, 0, -0.72, 0.1));
  const isOpen = random() < 0.75;
  for (const side of [-1, 1]) {
    if (isOpen) {
      batch.addMatrix(shutter, boxGeo(0.46, 1.25, 0.05), placeFrom(place, side * 0.73, 0, 0.12, 0, side * -0.25));
    } else {
      batch.addMatrix(shutter, boxGeo(0.44, 1.22, 0.05), placeFrom(place, side * 0.22, 0, 0.09));
    }
  }
}

function addBalcony({ batch, materials: { timber } }, place) {
  batch.addMatrix(timber, boxGeo(1.8, 0.12, 0.8), placeFrom(place, 0, -0.75, 0.45));
  for (let post = 0; post < 7; post++) {
    batch.addMatrix(timber, boxGeo(0.05, 0.75, 0.05), placeFrom(place, -0.85 + post * 0.28, -0.35, 0.82));
  }
  batch.addMatrix(timber, boxGeo(1.8, 0.08, 0.08), placeFrom(place, 0, 0.03, 0.82));
  for (const side of [-1, 1]) {
    batch.addMatrix(timber, boxGeo(0.1, 0.6, 0.1), placeFrom(place, side * 0.7, -1.05, 0.4, 0.6));
  }
}

function addFlowerBox({ batch, materials }, place) {
  batch.addMatrix(materials.wood, boxGeo(0.9, 0.18, 0.2), placeFrom(place, 0, -0.8, 0.18));
  for (let flower = 0; flower < 4; flower++) {
    const colour = FLOWER_COLOURS[flower % FLOWER_COLOURS.length];
    const petals = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.8 });
    const shape = new THREE.IcosahedronGeometry(0.09, 0);
    batch.addMatrix(petals, shape, placeFrom(place, -0.3 + flower * 0.2, -0.66, 0.2));
  }
}

function addDoorway({ building, batch, materials }, place) {
  const { stone, wood, iron } = materials;
  batch.addMatrix(stone, boxGeo(0.3, 2.75, 0.32, 3), placeFrom(place, -0.8, 1.38, 0.08));
  batch.addMatrix(stone, boxGeo(0.3, 2.75, 0.32, 3), placeFrom(place, 0.8, 1.38, 0.08));
  batch.addMatrix(stone, boxGeo(1.95, 0.36, 0.34, 3), placeFrom(place, 0, 2.82, 0.08));
  batch.addMatrix(stone, boxGeo(1.9, 0.12, 0.6, 3), placeFrom(place, 0, 0.06, 0.3));
  if (building.portal) return; // its door is one the player can click (front-door.js)
  batch.addMatrix(wood, boxGeo(1.3, 2.55, 0.08), placeFrom(place, 0, 1.3, 0.02));
  batch.addMatrix(iron, new THREE.SphereGeometry(0.05, 8, 6), placeFrom(place, 0.45, 1.2, 0.08));
}

// Along the longer side of the house, its ridge on the x axis of `roof.frame`.
function addRoof(house) {
  const { building, batch, materials } = house;
  const jetty = building.style === 'timber' ? JETTY : 0;
  const isAlongX = building.w >= building.d;
  const length = Math.max(building.w, building.d) + 2 * jetty;
  const span = Math.min(building.w, building.d) + 2 * jetty;
  const rise = (span / 2) * ROOF_STEEPNESS;
  const roof = {
    frame: new THREE.Matrix4().makeRotationY(isAlongX ? 0 : Math.PI / 2),
    length,
    span,
    rise,
    eavesY: building.floors * FLOOR_HEIGHT,
  };
  addRoofSlopes(house, roof);
  const ridge = new THREE.CylinderGeometry(0.13, 0.13, length + 2 * EAVES, 8);
  ridge.rotateZ(Math.PI / 2);
  batch.addMatrix(materials.roof, ridge, placeFrom(roof.frame, 0, roof.eavesY + rise + 0.12, 0));
  for (const side of [1, -1]) {
    addGable(house, roof, side);
  }
  addChimney(house, roof);
}

function addRoofSlopes({ batch, materials }, { frame, length, span, rise, eavesY }) {
  const angle = Math.atan2(rise, span / 2);
  const slope = Math.hypot(span / 2, rise) + EAVES;
  const top = eavesY + rise;
  for (const side of [1, -1]) {
    const y = top - (Math.sin(angle) * slope) / 2 + Math.cos(angle) * 0.08;
    const z = side * ((Math.cos(angle) * slope) / 2 + Math.sin(angle) * 0.08);
    const slab = boxGeo(length + 2 * EAVES, 0.16, slope, 3.6);
    batch.addMatrix(materials.roof, slab, placeFrom(frame, 0, y, z, side * angle));
    // the board under the eaves
    const board = boxGeo(length + 2 * EAVES, 0.18, 0.12, 2);
    const boardY = top - Math.sin(angle) * slope - 0.02;
    batch.addMatrix(materials.timber, board, placeFrom(frame, 0, boardY, side * Math.cos(angle) * slope));
  }
}

function addGable({ building, batch, materials }, { frame, length, span, rise, eavesY }, side) {
  const turn = (side * Math.PI) / 2;
  const triangle = gableGeo(span, rise, 3);
  triangle.rotateY(turn);
  const wall = building.style === 'stone' ? materials.stone : materials.plaster;
  batch.addMatrix(wall, triangle, placeFrom(frame, (side * length) / 2, eavesY, 0));
  if (building.style !== 'timber') return;

  const base = frame
    .clone()
    .multiply(new THREE.Matrix4().makeRotationY(turn).setPosition((side * length) / 2, eavesY, 0));
  const add = (from, to) => addBeam(batch, materials.timber, base, from, to, GABLE_BEAM);
  const quarter = span / 4;
  add([-span / 2, 0.1], [span / 2, 0.1]);
  add([0, 0.1], [0, rise - 0.15]);
  add([-quarter, 0.1], [-quarter, rise / 2]);
  add([quarter, 0.1], [quarter, rise / 2]);
  add([-quarter, rise / 2], [0, rise * 0.85]);
  add([quarter, rise / 2], [0, rise * 0.85]);
  batch.addMatrix(materials.glassLit, boxGeo(0.6, 0.8, 0.06), placeFrom(base, 0, rise * 0.42, 0.02));
}

function addChimney({ building, batch, materials, world }, { frame, length, span, rise, eavesY }) {
  const height = rise + 1.4;
  const x = length * 0.28;
  const z = span * 0.18;
  batch.addMatrix(materials.stone, boxGeo(0.75, height, 0.75, 3), placeFrom(frame, x, eavesY + height / 2, z));
  batch.addMatrix(materials.stone, boxGeo(0.9, 0.16, 0.9, 3), placeFrom(frame, x, eavesY + height, z));
  const top = new THREE.Vector3(x, eavesY + height + 0.2, z).applyMatrix4(frame);
  addChimneySmoke(world, building, top, pickSmokeRate(building));
}
