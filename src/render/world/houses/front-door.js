// The door of a house the player can enter: it can be clicked, a lantern hangs by it, and some have a painted sign.
import * as THREE from 'three';
import { PORTALS } from '../../../../shared/world.js';
import { boxGeo } from '../../builder.js';
import { createLanternLight } from '../lantern-light.js';
import { createSignTexture } from './painted-sign.js';

// Where along its wall a door stands, and which way it faces, for each side of the house.
const DOOR_PLACES = {
  s: ({ door, d }) => ({ x: door.at, z: d / 2, turn: 0 }),
  n: ({ door, d }) => ({ x: -door.at, z: -d / 2, turn: Math.PI }),
  e: ({ door, w }) => ({ x: w / 2, z: -door.at, turn: Math.PI / 2 }),
  w: ({ door, w }) => ({ x: -w / 2, z: door.at, turn: -Math.PI / 2 }),
};

export function addFrontDoor(house) {
  const { building, group, materials, world } = house;
  const { x, z, turn } = DOOR_PLACES[building.door.side](building);
  const door = new THREE.Group();
  door.position.set(x, 0, z);
  door.rotation.y = turn;
  group.add(door);

  const leaf = addMesh(door, boxGeo(1.3, 2.55, 0.08), materials.wood, [0, 1.3, 0.03]);
  leaf.castShadow = true;
  for (const y of [0.5, 1.3, 2.1]) {
    addMesh(door, boxGeo(1.1, 0.06, 0.02), materials.iron, [-0.05, y, 0.08]);
  }
  addMesh(door, new THREE.TorusGeometry(0.08, 0.015, 6, 14), materials.brass, [0.42, 1.2, 0.09]);

  const invisible = new THREE.MeshBasicMaterial({ visible: false });
  const clickArea = addMesh(door, new THREE.BoxGeometry(1.8, 2.8, 1.4), invisible, [0, 1.4, 0.4]);
  const portal = PORTALS.find(candidate => candidate.zone === 'town' && candidate.to === building.portal);
  world.pickables.push({
    mesh: clickArea,
    kind: 'portal',
    id: portal.id,
    label: 'Enter ' + building.name,
    glow: leaf,
  });
  addLantern(house, door);
  if (building.sign) addSign(house, door);
}

function addMesh(parent, geometry, material, position) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

function addLantern({ building, materials, world }, door) {
  const lantern = new THREE.Group();
  lantern.position.set(1.15, 2.7, 0.35);
  door.add(lantern);
  addMesh(lantern, boxGeo(0.05, 0.05, 0.4), materials.iron, [0, 0.25, -0.15]);
  addMesh(lantern, new THREE.CylinderGeometry(0.12, 0.09, 0.3, 6), materials.lanternGlass, [0, 0, 0]);
  addMesh(lantern, new THREE.ConeGeometry(0.15, 0.15, 6), materials.iron, [0, 0.22, 0]);
  // only the tavern's lights the street: another light in town costs every frame
  if (building.portal !== 'tavern') return;
  const light = createLanternLight(0, 0, 0.1, 2, 9);
  lantern.add(light);
  world.lamps.push({ light, day: 1.2, night: 6 });
}

function addSign({ building, materials, world }, door) {
  const { wood, iron } = materials;
  const sign = new THREE.Group();
  sign.position.set(-1.6, 3.6, 0.95);
  door.add(sign);
  addMesh(sign, boxGeo(0.06, 0.06, 1.1), iron, [0, 0.1, -0.45]);
  // swung in the wind by the game (src/game/world-motion.js)
  const board = new THREE.Group();
  sign.add(board);
  world.swing.push(board);
  const painting = new THREE.MeshStandardMaterial({ map: createSignTexture(building), roughness: 0.7 });
  const sides = [wood, wood, wood, wood, painting, wood];
  const plank = addMesh(board, boxGeo(1.0, 0.5, 0.05), sides, [0, -0.3, 0]);
  plank.rotation.y = Math.PI / 2;
  plank.castShadow = true;
}
