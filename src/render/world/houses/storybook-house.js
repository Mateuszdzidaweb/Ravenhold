// High fantasy's houses: crooked timber houses on fieldstone, each floor standing out over the one below, under a
// sagging roof of shingles or thatch.
import * as THREE from 'three';
import { boxGeo, gableGeo } from '../../builder.js';
import { textTexture } from '../../textures.js';
import { random, randomBetween } from '../world-random.js';
import { addChimneySmoke, pickQuietSmoke } from './chimney-smoke.js';
import { FLOOR_HEIGHT } from './house-sizes.js';
import { createSaggingSlab } from './sagging-slab.js';
import { addBeam, evenlyAlong, middlesBetween, placeFrom, wallsOf } from './wall-places.js';

const PLASTER_COLOURS = [0xeadfc4, 0xdcb97c, 0xbcc8a4, 0xdcb4a6, 0xb8c6d2, 0xe8d2a2];
const SHUTTER_COLOURS = [0x2f5a3a, 0x7a2a22, 0x2b4a7a, 0x5a4a2a, 0x3a6a6a];
const SHINGLE_COLOURS = [0x9a8a7a, 0x7a6a5e, 0x8a5a44, 0x6a6a70, 0x7a5a4a];
const SIGN_COLOURS = ['#c9a24a', '#8ab0c8', '#c86a4a'];
const FLOWERS = [0xd8384a, 0xf0c040, 0xf4f0e8, 0xb06ad8, 0xff8a3a].map(
  colour => new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7 }),
);

const JETTY = 0.3; // metres each floor stands out over the one below
const EAVES = 0.75;
const ROOF_STEEPNESS = 1.15; // the rise as a share of half the width
const WINDOW_SPACE = 2.4; // metres of wall for each window
const DOOR_SPACE = 1.4; // metres from the door in which no window fits

const BEAM = { depth: 0.08, z: 0.04, overlap: 0.4 };

const THATCH = { thickness: 0.5, scale: 2.5, sag: 0.18, ridgeRadius: 0.36, ridgeLift: 0.22, dormerThickness: 0.3 };
const SHINGLES = { thickness: 0.18, scale: 3, sag: 0.12, ridgeRadius: 0.13, ridgeLift: 0.14, dormerThickness: 0.12 };

const DOOR = createRoundTopDoor(1.2, 2.3);
const DOOR_FRAME = createRoundTopDoor(1.7, 2.6);

function createRoundTopDoor(width, height) {
  const half = width / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, height - half);
  shape.absarc(0, height - half, half, Math.PI, 0, true);
  shape.lineTo(half, 0);
  shape.lineTo(-half, 0);
  return new THREE.ShapeGeometry(shape, 10);
}

const pickFrom = list => list[Math.floor(random() * list.length)];

export function addStorybookHouse(house) {
  const { building, batch, world } = house;
  Object.assign(house, pickLook(house));
  world.windowMats.push(house.leadedGlass);
  batch.add(house.fieldstone, boxGeo(building.w + 0.35, 0.55, building.d + 0.35, 2.5), 0, 0.27, 0);
  addRoof(house, addFloors(house));
}

function pickLook({ textures, materials }) {
  materials.plaster.color.set(pickFrom(PLASTER_COLOURS));
  materials.shutter.color.set(pickFrom(SHUTTER_COLOURS));
  const { fieldstone, thatch, shingle, leaded } = textures;
  const isThatched = random() < 0.45;
  return {
    fieldstone: createRelief(fieldstone, 1.2, { roughness: 0.92 }),
    roofStyle: isThatched ? THATCH : SHINGLES,
    roofing: isThatched
      ? createRelief(thatch, 1.6, { roughness: 1, color: 0xd8c8a8 })
      : createRelief(shingle, 1.3, { roughness: 0.85, color: pickFrom(SHINGLE_COLOURS) }),
    leadedGlass: new THREE.MeshStandardMaterial({
      map: leaded,
      color: 0xb0b0a8,
      roughness: 0.2,
      metalness: 0.3,
      emissive: 0xffb060,
      emissiveMap: leaded,
      emissiveIntensity: 0,
    }),
  };
}

const createRelief = (texture, strength, options) =>
  new THREE.MeshStandardMaterial({
    map: texture.map,
    normalMap: texture.normal,
    normalScale: new THREE.Vector2(strength, strength),
    ...options,
  });

// Each floor a little wider, turned and shifted from the one below. Returns the top floor.
function addFloors(house) {
  const { building } = house;
  let jetty = 0;
  let turn = 0;
  let shiftX = 0;
  let shiftZ = 0;
  let top;
  for (let floor = 0; floor < building.floors; floor++) {
    if (floor > 0) {
      jetty += JETTY;
      turn += randomBetween(-0.035, 0.035);
      shiftX += randomBetween(-0.07, 0.07);
      shiftZ += randomBetween(-0.07, 0.07);
    }
    top = {
      frame: new THREE.Matrix4().makeRotationY(turn).setPosition(shiftX, floor * FLOOR_HEIGHT, shiftZ),
      width: building.w + 2 * jetty,
      depth: building.d + 2 * jetty,
    };
    addFloor(house, floor, top);
  }
  return top;
}

function addFloor(house, floor, { frame, width, depth }) {
  const { batch, materials } = house;
  const isGround = floor === 0;
  const wallMaterial = isGround ? house.fieldstone : materials.plaster;
  const body = boxGeo(width, FLOOR_HEIGHT, depth, isGround ? 2.5 : 3);
  batch.addMatrix(wallMaterial, body, placeFrom(frame, 0, FLOOR_HEIGHT / 2, 0));
  if (!isGround) addJettyBeams(house, { frame, width, depth });
  const walls = wallsOf(width, depth);
  for (const side of ['s', 'n', 'e', 'w']) {
    addWallDetails(house, walls[side], { side, isGround, frame });
  }
}

// The beam round the foot of an upper floor, and the ends of the floor's own beams under it in front.
function addJettyBeams({ batch, materials }, { frame, width, depth }) {
  batch.addMatrix(materials.timber, boxGeo(width + 0.16, 0.3, depth + 0.16, 2), placeFrom(frame, 0, 0.05, 0));
  for (let x = -width / 2 + 0.3; x < width / 2; x += 0.65) {
    batch.addMatrix(materials.timber, boxGeo(0.14, 0.14, 0.4), placeFrom(frame, x, -0.16, depth / 2 - 0.12));
  }
}

function addWallDetails(house, wall, { side, isGround, frame }) {
  const { building } = house;
  const placeOnWall = (along, y) => frame.clone().multiply(wall.at(along, y));
  const windowCount = Math.max(1, Math.floor((wall.length - 0.8) / WINDOW_SPACE));
  const windowPlaces = evenlyAlong(wall.length, windowCount).map(along => along + randomBetween(-0.15, 0.15));
  const door = isGround && building.door?.side === side ? building.door : null;
  if (!isGround) addTimberFrame(house, placeOnWall(0, 0), wall.length, windowPlaces);
  for (const along of windowPlaces) {
    if (door && Math.abs(along - door.at) < DOOR_SPACE) continue;
    addWindow(house, placeOnWall(along, isGround ? 1.55 : 1.65), isGround);
  }
  if (door) addDoorway(house, placeOnWall(door.at, 0));
}

function addTimberFrame({ batch, materials }, base, length, windowPlaces) {
  const end = length / 2;
  const top = FLOOR_HEIGHT - 0.12;
  const add = (from, to, thickness) => addBeam(batch, materials.timber, base, from, to, { ...BEAM, thickness });
  add([-end, 0.14], [end, 0.14]);
  add([-end, top], [end, top]);
  add([-end, 0.9], [end, 0.9], 0.12);
  for (const along of [-end + 0.09, end - 0.09, ...middlesBetween(windowPlaces)]) {
    const lean = along < 0 ? 0.55 : -0.55;
    add([along, 0.12], [along, top]);
    add([along, 0.95], [along + lean, FLOOR_HEIGHT - 0.15], 0.11);
  }
}

function addWindow(house, place, hasLintel) {
  const { batch, materials } = house;
  const { timber, shutter } = materials;
  batch.addMatrix(house.leadedGlass, new THREE.PlaneGeometry(0.72, 0.98), placeFrom(place, 0, 0, 0.03));
  batch.addMatrix(timber, boxGeo(0.92, 0.12, 0.16, 2), placeFrom(place, 0, 0.55, 0.07));
  batch.addMatrix(timber, boxGeo(0.92, 0.12, 0.2, 2), placeFrom(place, 0, -0.55, 0.09));
  batch.addMatrix(timber, boxGeo(0.11, 1.2, 0.16, 2), placeFrom(place, -0.42, 0, 0.07));
  batch.addMatrix(timber, boxGeo(0.11, 1.2, 0.16, 2), placeFrom(place, 0.42, 0, 0.07));
  batch.addMatrix(timber, boxGeo(0.05, 1.0, 0.08), placeFrom(place, 0, 0, 0.05));
  if (hasLintel) batch.addMatrix(house.fieldstone, boxGeo(1.1, 0.2, 0.25, 2), placeFrom(place, 0, 0.7, 0.08));
  if (random() < 0.55) {
    for (const side of [-1, 1]) {
      batch.addMatrix(shutter, boxGeo(0.42, 1.08, 0.05), placeFrom(place, side * 0.68, 0, 0.16, 0, side * -0.35));
    }
  }
  if (random() < 0.45) addFlowerBox(house, place);
}

function addFlowerBox({ batch, materials }, place) {
  batch.addMatrix(materials.wood, boxGeo(0.95, 0.2, 0.24), placeFrom(place, 0, -0.72, 0.18));
  for (let flower = 0; flower < 7; flower++) {
    const petals = pickFrom(FLOWERS);
    const shape = new THREE.IcosahedronGeometry(randomBetween(0.06, 0.1), 0);
    const y = -0.56 + randomBetween(0, 0.08);
    const z = 0.2 + randomBetween(-0.05, 0.05);
    batch.addMatrix(petals, shape, placeFrom(place, -0.38 + flower * 0.125, y, z));
  }
  for (let leaf = 0; leaf < 3; leaf++) {
    const green = new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.9 });
    const shape = new THREE.IcosahedronGeometry(0.09, 0);
    batch.addMatrix(green, shape, placeFrom(place, -0.3 + leaf * 0.3, -0.66, 0.26));
  }
}

function addDoorway(house, place) {
  const { building, batch, materials, fieldstone } = house;
  batch.addMatrix(fieldstone, DOOR_FRAME, placeFrom(place, 0, 0, 0.04));
  // a house the player can enter has a door they can click (front-door.js)
  if (!building.portal) {
    batch.addMatrix(materials.wood, DOOR, placeFrom(place, 0, 0, 0.08));
    for (const y of [0.5, 1.6]) {
      batch.addMatrix(materials.iron, boxGeo(0.9, 0.05, 0.02), placeFrom(place, -0.1, y, 0.1));
    }
    batch.addMatrix(materials.brass, new THREE.SphereGeometry(0.05, 8, 6), placeFrom(place, 0.4, 1.1, 0.12));
  }
  batch.addMatrix(fieldstone, boxGeo(1.9, 0.18, 0.7, 2), placeFrom(place, 0, 0.09, 0.35));
  addShopSign(house, place);
}

// The player's house and the Exchange draw their numbers too, though they hang no such sign: without that every house
// after them would look different.
function addShopSign({ building, batch, materials }, place) {
  const drawsNumbers = !building.portal || building.portal === 'home' || building.portal === 'market';
  if (!drawsNumbers || building.door.side !== 's') return;
  if (random() >= 0.6) return;
  const colour = pickFrom(SIGN_COLOURS);
  if (building.portal) return;
  const painting = textTexture((context, width, height) => paintSign(context, width, height, colour), 256, 160);
  const board = new THREE.MeshStandardMaterial({ map: painting, roughness: 0.7 });
  batch.addMatrix(materials.iron, boxGeo(0.05, 0.05, 0.9), placeFrom(place, -1.2, 2.9, 0.45));
  batch.addMatrix(board, boxGeo(0.06, 0.5, 0.8), placeFrom(place, -1.2, 2.5, 0.75));
}

function paintSign(context, width, height, colour) {
  context.fillStyle = '#4a3020';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = colour;
  context.lineWidth = 12;
  context.strokeRect(10, 10, width - 20, height - 20);
  context.fillStyle = colour;
  context.beginPath();
  context.arc(width / 2, height / 2, height * 0.28, 0, 7);
  context.fill();
}

function addRoof(house, topFloor) {
  const { batch, materials, roofing, roofStyle } = house;
  const isAlongX = topFloor.width >= topFloor.depth;
  const length = Math.max(topFloor.width, topFloor.depth);
  const span = Math.min(topFloor.width, topFloor.depth);
  const roof = {
    frame: topFloor.frame.clone().multiply(new THREE.Matrix4().makeRotationY(isAlongX ? 0 : Math.PI / 2)),
    length,
    span,
    rise: (span / 2) * ROOF_STEEPNESS,
  };
  addRoofSlopes(house, roof);
  const { ridgeRadius, ridgeLift } = roofStyle;
  const ridge = new THREE.CylinderGeometry(ridgeRadius, ridgeRadius, length + 2 * EAVES, 10);
  ridge.rotateZ(Math.PI / 2);
  const ridgePlace = placeFrom(roof.frame, 0, FLOOR_HEIGHT + roof.rise + ridgeLift, 0);
  batch.addMatrix(roofStyle === THATCH ? roofing : materials.timber, ridge, ridgePlace);
  for (const side of [1, -1]) {
    addGable(house, roof, side);
  }
  addDormers(house, roof);
  addChimney(house, roof);
}

function addRoofSlopes({ batch, roofing, roofStyle }, { frame, length, span, rise }) {
  const { thickness, scale, sag } = roofStyle;
  const angle = Math.atan2(rise, span / 2);
  const slope = Math.hypot(span / 2, rise) + EAVES;
  for (const side of [1, -1]) {
    const y = FLOOR_HEIGHT + rise - (Math.sin(angle) * slope) / 2 + (Math.cos(angle) * thickness) / 2;
    const z = side * ((Math.cos(angle) * slope) / 2 + (Math.sin(angle) * thickness) / 2);
    const slab = createSaggingSlab({ length: length + 2 * EAVES, thickness, slope, scale, sag });
    batch.addMatrix(roofing, slab, placeFrom(frame, 0, y, z, side * angle));
  }
}

function addGable(house, { frame, length, span, rise }, side) {
  const { batch, materials } = house;
  const turn = (side * Math.PI) / 2;
  const triangle = gableGeo(span, rise, 3);
  triangle.rotateY(turn);
  batch.addMatrix(materials.plaster, triangle, placeFrom(frame, (side * length) / 2, FLOOR_HEIGHT, 0));
  const base = frame
    .clone()
    .multiply(new THREE.Matrix4().makeRotationY(turn).setPosition((side * length) / 2, FLOOR_HEIGHT, 0));
  const add = (from, to) => addBeam(batch, materials.timber, base, from, to, BEAM);
  const quarter = span / 4;
  add([-span / 2, 0.12], [span / 2, 0.12]);
  add([0, 0.12], [0, rise - 0.2]);
  add([-quarter, 0.12], [-quarter, rise / 2]);
  add([quarter, 0.12], [quarter, rise / 2]);
  // the boards along the edge of the roof
  const edge = placeFrom(base, 0, 0, 0.35);
  for (const end of [-1, 1]) {
    const foot = [end * (span / 2 + 0.5), -0.35];
    addBeam(batch, materials.timber, edge, foot, [0, rise + 0.1], { ...BEAM, thickness: 0.2 });
  }
  addWindow(house, placeFrom(base, 0, rise * 0.45, 0), false);
}

// Small windowed gables on the slope that faces the camera.
function addDormers(house, { frame, length, span, rise }) {
  const { batch, materials, roofing, roofStyle } = house;
  const count = countDormers(length);
  const z = (span / 2) * 0.62;
  const steepness = Math.tan(Math.atan2(rise, span / 2));
  for (const x of evenlyAlong(length, count)) {
    const base = placeFrom(frame, x, FLOOR_HEIGHT + rise - steepness * z, z);
    batch.addMatrix(materials.plaster, boxGeo(1.5, 1.6, 2.0, 3), placeFrom(base, 0, 0.5, -0.9));
    addWindow(house, placeFrom(base, 0, 0.65, 0.12), false);
    for (const side of [1, -1]) {
      const slab = boxGeo(1.15, roofStyle.dormerThickness, 2.3, 2.5);
      batch.addMatrix(roofing, slab, placeFrom(base, side * 0.42, 1.55, -0.85, 0, 0, -side * 0.72));
    }
  }
}

function countDormers(roofLength) {
  if (roofLength >= 10) return 2;
  return roofLength >= 7 ? 1 : 0;
}

// Leaning a little, with two clay pots.
function addChimney({ building, batch, fieldstone, world }, { frame, length, span, rise }) {
  const height = rise + 1.6;
  const x = length * 0.3 * (random() < 0.5 ? 1 : -1);
  const leanX = randomBetween(-0.04, 0.04);
  const leanZ = randomBetween(-0.05, 0.05);
  const middle = placeFrom(frame, x, FLOOR_HEIGHT + height / 2, -span * 0.18, leanX, 0, leanZ);
  batch.addMatrix(fieldstone, boxGeo(0.85, height, 0.85, 2.5), middle);
  batch.addMatrix(fieldstone, boxGeo(1.0, 0.18, 1.0, 2.5), placeFrom(middle, 0, height / 2, 0));
  for (const potX of [-0.2, 0.2]) {
    const clay = new THREE.MeshStandardMaterial({ color: 0x9a5a3a, roughness: 0.8 });
    const pot = new THREE.CylinderGeometry(0.11, 0.14, 0.4, 8);
    batch.addMatrix(clay, pot, placeFrom(middle, potX, height / 2 + 0.28, 0));
  }
  const top = new THREE.Vector3(0, height / 2 + 0.6, 0).applyMatrix4(middle);
  addChimneySmoke(world, building, top, pickQuietSmoke(0.6));
}
