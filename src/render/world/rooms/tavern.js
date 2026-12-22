// The tavern: the room itself, its light and its walls. What stands in it is in tavern-furniture.js; where it stands is
// in the town map (PROPS with zone 'tavern').
import * as THREE from 'three';
import { PROPS, ZONES } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { textTexture } from '../../textures.js';
import { scanned } from '../materials.js';
import { addCandle } from './furniture.js';
import { createMapTexture } from './map-sheet.js';
import {
  addFlickeringLight,
  addFloor,
  addPosts,
  addWallBeam,
  addWalls,
  addWayOut,
  addWindow,
  createDaylight,
  createRoom,
  finishRoom,
  onBackWall,
  onLeftWall,
} from './room-shell.js';
import { addTavernFurniture } from './tavern-furniture.js';

const QUARTER_TURN = Math.PI / 2;
const isDark = THEME.id === 'dark';

const WALL_HEIGHT = 4.4;
const WALL_COLOUR = 0xe6dcc6;
const WINDOW = { width: 1.0, height: 1.3, y: 2.4, sillDepth: 0.25 };
const DOOR = {
  post: { width: 0.22, height: 2.7, depth: 0.34, offset: 0.8 },
  lintel: { width: 1.8, height: 0.24, depth: 0.36, y: 2.75 },
  leaf: { width: 1.3, height: 2.5, x: -0.45, z: 0.55 },
  clickArea: { width: 1.8, height: 2.8 },
};
const CHANDELIERS = [
  [194, 2],
  [200.5, 0],
];

export function buildTavern(site) {
  const room = createRoom(site, site.world.tavern, ZONES.tavern.room, WALL_HEIGHT);
  // a scan's planks at half this size read as parquet
  addFloor(room, createFloorMaterial(site.textures), isDark ? 3.5 : 2.2);
  addWalls(room, WALL_COLOUR);
  addPosts(room, { width: 0.22, depth: 0.1, everyX: 3.2, everyZ: 3.0 });
  addWallBeam(room, { height: 0.22, depth: 0.12, y: WALL_HEIGHT - 0.15 });
  addWallBeam(room, { height: 0.3, depth: 0.14, y: 0.15 });
  addCeilingBeams(room);
  addSunnyWindows(room);
  addWallDecorations(room);
  for (const prop of PROPS.filter(candidate => candidate.zone === 'tavern')) {
    addTavernFurniture(room, prop);
  }
  for (const [x, z] of CHANDELIERS) {
    addChandelier(room, x, z);
  }
  addWayOut(room, { portalId: 'tavern-out', label: 'Leave the tavern', door: DOOR, glow: createDoorGlow() });
  finishRoom(room);
}

// Dark fantasy: a scan of worn planks (Poly Haven's "Old Wooden Floor 02", CC0; tools/tavern_textures.py).
function createFloorMaterial({ wood }) {
  if (!isDark) {
    return new THREE.MeshStandardMaterial({
      map: wood.map,
      bumpMap: wood.bump,
      bumpScale: 1,
      color: 0x9a6a42,
      roughness: 0.7,
    });
  }
  const colours = loadFloorMap('c');
  colours.colorSpace = THREE.SRGBColorSpace;
  const scan = { map: colours, normal: loadFloorMap('n'), arm: loadFloorMap('arm') };
  return scanned(scan, { relief: 1, shade: 0.6, colour: [0.82, 0.72, 0.62] });
}

function loadFloorMap(name) {
  const texture = new THREE.TextureLoader().load(`/img/tavern/floor_${name}.webp`);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Only their ends, at the back wall: whole beams would hide the room from the camera.
function addCeilingBeams({ batch, bounds, materials }) {
  for (let x = bounds.minX + 1.8; x < bounds.maxX; x += 3.2) {
    batch.add(materials.timber, boxGeo(0.25, 0.3, 1.2), x, WALL_HEIGHT - 0.3, bounds.minZ + 0.6);
  }
}

function addSunnyWindows(room) {
  const daylight = createDaylight(1.6);
  const sunbeam = createSunbeamMaterial();
  for (const place of [onBackWall(room, 199.8), onLeftWall(room, -1.5), onLeftWall(room, 3.2)]) {
    addWindow(room, daylight, place, WINDOW);
    addSunbeam(room, sunbeam, place);
  }
}

// A slanting sheet of light, from the window down to the floor.
function addSunbeam({ batch }, material, { x, z, turn }) {
  const sheet = new THREE.PlaneGeometry(1.1, 4.6);
  sheet.translate(0, -2.3, 0);
  if (turn) batch.add(material, sheet, x + 0.9, 3.0, z, 0, QUARTER_TURN, 0.7);
  else batch.add(material, sheet, x, 3.0, z + 0.9, -0.7, 0, 0);
}

function createSunbeamMaterial() {
  const material = new THREE.MeshBasicMaterial({
    color: 0xffe6b8,
    map: textTexture(paintSunbeam, 64, 256),
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  material.userData.noShadow = true;
  return material;
}

// Brightest near the window, fading out towards the floor and the sides.
function paintSunbeam(context, width, height) {
  const fall = context.createLinearGradient(0, 0, 0, height);
  fall.addColorStop(0, '#000');
  fall.addColorStop(0.08, '#fff');
  fall.addColorStop(1, '#000');
  context.fillStyle = fall;
  context.fillRect(0, 0, width, height);
  const sides = context.createLinearGradient(0, 0, width, 0);
  sides.addColorStop(0, 'rgba(0,0,0,1)');
  sides.addColorStop(0.25, 'rgba(0,0,0,0)');
  sides.addColorStop(0.75, 'rgba(0,0,0,0)');
  sides.addColorStop(1, 'rgba(0,0,0,1)');
  context.fillStyle = sides;
  context.fillRect(0, 0, width, height);
}

// An anchor and crossed oars on the left wall, a map on the back wall.
function addWallDecorations({ batch, bounds, materials }) {
  const leftWallX = bounds.minX + 0.12;
  const anchorArms = new THREE.TorusGeometry(0.35, 0.06, 6, 12, Math.PI);
  batch.add(materials.iron, anchorArms, leftWallX, 2.0, 1.2, 0, QUARTER_TURN, Math.PI);
  batch.add(materials.iron, boxGeo(0.06, 1.1, 0.08), leftWallX, 2.35, 1.2);
  for (const tilt of [-0.6, 0.6]) {
    batch.add(materials.wood, boxGeo(0.06, 2.6, 0.12), leftWallX, 2.6, 4.8, tilt);
  }
  const mapZ = bounds.minZ + 0.06;
  if (isDark) {
    // between the window and the chimney, which would hide it
    const chart = new THREE.MeshStandardMaterial({ map: createMapTexture(), roughness: 0.95 });
    batch.add(chart, new THREE.BoxGeometry(1.4, 0.9, 0.03), 201.05, 2.6, mapZ);
  } else {
    const parchment = new THREE.MeshStandardMaterial({ color: 0xd8c08a, roughness: 1 });
    batch.add(parchment, boxGeo(1.4, 0.9, 0.03), 201.5, 2.6, mapZ);
  }
}

// A wagon wheel hung on three rods, with six candles.
function addChandelier(room, x, z) {
  const { batch, materials } = room;
  const y = 3.0;
  const radius = 0.55;
  batch.add(materials.woodDark, new THREE.TorusGeometry(radius, 0.05, 6, 20), x, y, z, QUARTER_TURN);
  for (let spoke = 0; spoke < 4; spoke++) {
    batch.add(materials.woodDark, boxGeo(1.1, 0.04, 0.04), x, y, z, 0, (spoke * Math.PI) / 4);
  }
  for (let candle = 0; candle < 6; candle++) {
    const angle = (candle / 6) * Math.PI * 2;
    addCandle(batch, x + Math.cos(angle) * radius, y + 0.03, z + Math.sin(angle) * radius);
  }
  for (let rod = 0; rod < 3; rod++) {
    const angle = (rod / 3) * Math.PI * 2;
    const alongX = Math.cos(angle);
    const alongZ = Math.sin(angle);
    const shape = new THREE.CylinderGeometry(0.008, 0.008, 1.5, 3);
    batch.add(materials.iron, shape, x + alongX * 0.25, 3.75, z + alongZ * 0.25, alongZ * 0.17, 0, -alongX * 0.17);
  }
  addFlickeringLight(room, { colour: 0xffb060, strength: 11, reach: 12, fade: 1.5, at: [x, 2.8, z], soft: true });
}

function createDoorGlow() {
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 2.6),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.06, depthWrite: false }),
  );
  glow.position.set(0, 1.3, 0.05);
  return glow;
}
