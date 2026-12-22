// What every room indoors is made of: a floor, the two back walls with their timber frame, the two front walls cut down
// so the camera sees in, windows, and the way out. Also the lights and the fire.
import * as THREE from 'three';
import { Batch, boxGeo } from '../../builder.js';
import { PORTALS } from '../../../../shared/world.js';
import { createRoomWall } from '../materials.js';

const QUARTER_TURN = Math.PI / 2;
const FRONT_WALL_HEIGHT = 0.9;

export const HOUSE_WALL_HEIGHT = 3.6;

export const HOUSE_DOOR = {
  post: { width: 0.2, height: 2.5, depth: 0.32, offset: 0.75 },
  lintel: { width: 1.7, height: 0.22, depth: 0.34, y: 2.55 },
  leaf: { width: 1.2, height: 2.3, x: -0.42, z: 0.5 },
  clickArea: { width: 1.7, height: 2.6 },
};

export const HOUSE_WINDOW = { width: 0.9, height: 1.1, y: 2.0, sillDepth: 0.22 };

// site: { textures, materials, world }. bounds: the room's { minX, maxX, minZ, maxZ }.
export function createRoom(site, group, bounds, wallHeight) {
  const batch = new Batch();
  batch.group = group;
  return {
    ...site,
    group,
    batch,
    bounds,
    wallHeight,
    centreX: (bounds.minX + bounds.maxX) / 2,
    centreZ: (bounds.minZ + bounds.maxZ) / 2,
    width: bounds.maxX - bounds.minX,
    depth: bounds.maxZ - bounds.minZ,
  };
}

export function addFloor(room, material, tileSize) {
  const { batch, centreX, centreZ, width, depth } = room;
  batch.add(material, boxGeo(width + 0.6, 0.3, depth + 0.6, tileSize), centreX, -0.15, centreZ);
}

export function createPlankFloor({ wood }, colour) {
  const relief = wood.photo
    ? { normalMap: wood.normal, roughnessMap: wood.arm, roughness: 1 }
    : { bumpMap: wood.bump, bumpScale: 1, roughness: 0.75 };
  return new THREE.MeshStandardMaterial({ map: wood.map, ...relief, color: colour });
}

export function addWalls(room, colour) {
  const { batch, bounds, materials, centreX, centreZ, width, depth, wallHeight } = room;
  const plaster = createRoomWall(room.textures, materials, colour);
  const { timber, woodDark } = materials;
  const middle = wallHeight / 2;
  const frontMiddle = FRONT_WALL_HEIGHT / 2;
  const railY = 0.95;
  batch.add(plaster, boxGeo(width + 0.6, wallHeight, 0.3, 3), centreX, middle, bounds.minZ - 0.15);
  batch.add(plaster, boxGeo(0.3, wallHeight, depth + 0.6, 3), bounds.minX - 0.15, middle, centreZ);
  batch.add(timber, boxGeo(width + 0.6, FRONT_WALL_HEIGHT, 0.3, 2), centreX, frontMiddle, bounds.maxZ + 0.15);
  batch.add(timber, boxGeo(0.3, FRONT_WALL_HEIGHT, depth + 0.6, 2), bounds.maxX + 0.15, frontMiddle, centreZ);
  batch.add(woodDark, boxGeo(width + 0.7, 0.12, 0.42), centreX, railY, bounds.maxZ + 0.15);
  batch.add(woodDark, boxGeo(0.42, 0.12, depth + 0.7), bounds.maxX + 0.15, railY, centreZ);
}

// The timbers on the back walls. post: { width, depth, everyX, everyZ }.
export function addPosts(room, post) {
  const { batch, bounds, materials, wallHeight } = room;
  for (let x = bounds.minX + 0.2; x <= bounds.maxX; x += post.everyX) {
    batch.add(materials.timber, boxGeo(post.width, wallHeight, post.depth), x, wallHeight / 2, bounds.minZ + 0.03);
  }
  for (let z = bounds.minZ + 0.2; z <= bounds.maxZ; z += post.everyZ) {
    batch.add(materials.timber, boxGeo(post.depth, wallHeight, post.width), bounds.minX + 0.03, wallHeight / 2, z);
  }
}

// A beam along both back walls. beam: { height, depth, y }.
export function addWallBeam(room, { height, depth, y }) {
  const { batch, bounds, materials, centreX, centreZ } = room;
  batch.add(materials.timber, boxGeo(room.width, height, depth), centreX, y, bounds.minZ + 0.05);
  batch.add(materials.timber, boxGeo(depth, height, room.depth), bounds.minX + 0.05, y, centreZ);
}

export function createDaylight(strength) {
  const daylight = new THREE.MeshStandardMaterial({
    color: 0xbfd8ff,
    emissive: 0xcfe0ff,
    emissiveIntensity: strength,
  });
  daylight.userData.noShadow = true;
  return daylight;
}

// Where a window goes: `along` metres along the back wall or the left one.
export const onBackWall = (room, along) => ({ x: along, z: room.bounds.minZ + 0.02, turn: 0 });
export const onLeftWall = (room, along) => ({ x: room.bounds.minX + 0.02, z: along, turn: QUARTER_TURN });

export function addWindow(room, daylight, { x, z, turn }, size) {
  const { batch, materials } = room;
  const { width, height, y } = size;
  const edge = height / 2 + 0.05;
  batch.add(daylight, boxGeo(width, height, 0.05), x, y, z, 0, turn);
  batch.add(materials.woodDark, boxGeo(width + 0.2, 0.1, 0.16), x, y + edge, z, 0, turn);
  batch.add(materials.woodDark, boxGeo(width + 0.2, 0.1, size.sillDepth), x, y - edge, z, 0, turn);
  batch.add(materials.woodDark, boxGeo(0.06, height, 0.1), x, y, z, 0, turn);
  batch.add(materials.woodDark, boxGeo(width, 0.06, 0.1), x, y, z, 0, turn);
}

// A light the game makes flicker. `soft`: a lamp or a candle, steadier than a fire.
export function addFlickeringLight(room, { colour, strength, reach, fade, at, soft }) {
  const light = new THREE.PointLight(colour, strength, reach, fade);
  light.position.set(...at);
  room.group.add(light);
  room.world.fireLights.push(soft ? { light, base: strength, soft } : { light, base: strength });
  return light;
}

export function castSoftShadow(light) {
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  light.shadow.bias = -0.004;
  light.shadow.radius = 4;
}

// The open door on the cut-down front wall. exit: { portalId, label, door, glow? }
export function addWayOut(room, { portalId, label, door, glow }) {
  const { materials, group } = room;
  const { post, lintel, leaf, clickArea } = door;
  const portal = PORTALS.find(candidate => candidate.id === portalId);
  const frame = new THREE.Group();
  frame.position.set(portal.x, 0, room.bounds.maxZ + 0.15);
  group.add(frame);

  for (const side of [-1, 1]) {
    const postMesh = new THREE.Mesh(boxGeo(post.width, post.height, post.depth), materials.timber);
    postMesh.position.set(side * post.offset, post.height / 2, 0);
    postMesh.castShadow = true;
    frame.add(postMesh);
  }
  const lintelMesh = new THREE.Mesh(boxGeo(lintel.width, lintel.height, lintel.depth), materials.timber);
  lintelMesh.position.y = lintel.y;
  frame.add(lintelMesh);

  const leafMesh = new THREE.Mesh(boxGeo(leaf.width, leaf.height, 0.07), materials.woodDark);
  leafMesh.position.set(leaf.x, leaf.height / 2, leaf.z);
  leafMesh.rotation.y = -1.2; // standing open
  leafMesh.castShadow = true;
  frame.add(leafMesh);
  if (glow) frame.add(glow);

  const clickMesh = new THREE.Mesh(
    new THREE.BoxGeometry(clickArea.width, clickArea.height, 1.6),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  clickMesh.position.set(0, clickArea.height / 2, -0.4);
  frame.add(clickMesh);
  room.world.pickables.push({ mesh: clickMesh, kind: 'portal', id: portalId, label, glow: leafMesh });
}

export function finishRoom(room) {
  room.group.add(room.batch.build());
}
