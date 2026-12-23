// The walls round the town, their towers and the east gate. Dark fantasy's are of larger fortress stones than the
// houses' rubble.
import * as THREE from 'three';
import { TOWERS, WALLS, WALL_HEIGHT, WALL_THICK } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { Batch, boxGeo } from '../builder.js';
import { MODELS } from '../models.js';
import { createKitVariant } from '../models/building-kit/kit-variants.js';
import { addWeather } from '../models/building-kit/kit-weather.js';
import { addTownGate } from './town-gate.js';

const BATTLEMENT_SPACING = 1.2; // metres
const FULL_TURN = Math.PI * 2;
const ROOFED_TOWER_RADIUS = 2.4; // towers wider than this are taller, with a roof instead of battlements
const SLATE_TILE = 3; // metres to one repeat of the slate

export function addTownWalls(site) {
  const { materials, world } = site;
  const stone = materials.fort || materials.stone;
  // damp and moss at the foot, like the houses
  if (materials.fort) addWeather(materials.fort, 'stone');
  for (const wall of WALLS) {
    addWall(site, wall, stone);
  }
  const batch = new Batch();
  const roof = findTowerRoof(materials);
  for (const tower of TOWERS) {
    addTower({ batch, stone, roof, iron: materials.iron }, tower);
  }
  addTownGate(site, batch, stone);
  world.town.add(batch.build());
}

function addWall({ materials, world }, { x1, z1, x2, z2 }, stone) {
  const lengthX = Math.abs(x2 - x1);
  const lengthZ = Math.abs(z2 - z1);
  const middleX = (x1 + x2) / 2;
  const middleZ = (z1 + z2) / 2;
  const isAlongX = lengthX > lengthZ;
  const length = Math.max(lengthX, lengthZ);
  // a block of the wall, whichever way it runs
  const block = (along, height, across) =>
    isAlongX ? boxGeo(along, height, across, 3) : boxGeo(across, height, along, 3);
  const batch = new Batch();
  batch.add(stone, block(length, WALL_HEIGHT, WALL_THICK), middleX, WALL_HEIGHT / 2, middleZ);
  batch.add(materials.stoneDark, block(length, 0.6, WALL_THICK + 0.3), middleX, 0.3, middleZ);
  // battlements: on the outer edge of the north and south walls, down the middle of the others
  const outerEdge = middleZ > 0 ? 0.4 : -0.4;
  for (let index = 0; index < length / BATTLEMENT_SPACING; index++) {
    const along = -length / 2 + 0.4 + index * BATTLEMENT_SPACING;
    const x = isAlongX ? middleX + along : middleX;
    const z = isAlongX ? middleZ + outerEdge : middleZ + along;
    batch.add(stone, block(0.6, 0.7, WALL_THICK * 0.4), x, WALL_HEIGHT + 0.35, z);
  }
  const wall = batch.build();
  world.town.add(wall);
  world.fadeables.push({
    group: wall,
    box: new THREE.Box3().setFromObject(wall),
    mats: giveOwnMaterials(wall),
    opacity: 1,
    wall: true,
  });
}

// Each wall fades by itself when it hides the hero.
function giveOwnMaterials(wall) {
  return wall.children.map(part => {
    part.material = part.material.clone();
    return part.material;
  });
}

// The town tower's slate in Dark fantasy, as its textures are loaded already; the painted slate in the other themes.
function findTowerRoof(materials) {
  const slate = THEME.id === 'dark' && findKitSlate();
  const variant = slate && createKitVariant(slate, 'slate2');
  if (!variant) return { material: materials.slate, tileSize: null };
  return { material: variant, tileSize: SLATE_TILE * variant.map.repeat.x };
}

function findKitSlate() {
  let slate = null;
  MODELS.buildings.tower?.traverse(part => {
    if (part.material?.name === 'slate') slate ??= part.material;
  });
  return slate;
}

function addTower({ batch, stone, roof, iron }, { x, z, r: radius }) {
  const isRoofed = radius > ROOFED_TOWER_RADIUS;
  const height = isRoofed ? 7.5 : 6.2;
  const shaft = new THREE.CylinderGeometry(radius, radius * 1.08, height, 20);
  layInMetres(shaft, radius, height, 3);
  batch.add(stone, shaft, x, height / 2, z);
  batch.add(stone, new THREE.CylinderGeometry(radius + 0.25, radius + 0.2, 0.4, 20), x, height, z);
  if (isRoofed) {
    const cone = createConeRoof(radius + 0.45, radius * 1.9, roof.tileSize);
    batch.add(roof.material, cone, x, height + radius * 0.95 + 0.2, z);
  } else {
    addTowerBattlements(batch, stone, { x, z, radius, height });
  }
  for (let anchor = 0; anchor < 3; anchor++) {
    const angle = anchor * 2.1 + 0.5;
    const shape = boxGeo(0.12, 0.7, 0.12);
    batch.add(iron, shape, x + Math.cos(angle) * radius, height * 0.6, z + Math.sin(angle) * radius, 0, -angle);
  }
}

function addTowerBattlements(batch, stone, { x, z, radius, height }) {
  const reach = radius + 0.05;
  for (let block = 0; block < 10; block++) {
    const angle = (block / 10) * FULL_TURN;
    const shape = boxGeo(0.6, 0.7, 0.45, 3);
    batch.add(stone, shape, x + Math.cos(angle) * reach, height + 0.55, z + Math.sin(angle) * reach, 0, -angle);
  }
}

// Without a tile size it keeps the cone's own UVs, one repeat round the whole of it, which suits the painted slate.
function createConeRoof(radius, height, tileSize) {
  const cone = new THREE.ConeGeometry(radius, height, 20);
  if (tileSize) layInMetres(cone, radius, Math.hypot(radius, height), tileSize);
  return cone;
}

// Makes the UVs of something round run in metres, `tileSize` to a repeat.
function layInMetres(geometry, radius, height, tileSize) {
  const uv = geometry.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, (uv.getX(index) * radius * 6.28) / tileSize, (uv.getY(index) * height) / tileSize);
  }
}
