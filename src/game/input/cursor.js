// What is under the mouse cursor: an enemy, a shopkeeper, a chest, a portal ... or a spot on the ground.
import * as THREE from 'three';
import { PORTALS } from '../../../shared/world.js';
import { chestViews } from '../loot/chests.js';
import { gatherViews } from '../gathering.js';
import { camera } from '../picture/camera.js';
import { questGivers } from '../townspeople/quest-givers.js';
import { services, zoneOf } from '../townspeople/services.js';

// Where things overlap, the first of these to find something wins.
const FINDERS = [
  findEnemy,
  findPlayer,
  findVendor,
  findQuestGiver,
  findQuestItem,
  findTownPortal,
  findChest,
  findBrazier,
  findPortal,
  findGround,
];

const position = new THREE.Vector2(); // -1 to 1 across the picture, as the raycaster wants it
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

let game; // src/main.js's shared state
let hasMoved = false;

export function initCursor(sharedState) {
  game = sharedState;
  game.canvas.addEventListener('pointermove', event => {
    moveCursorTo(event);
    hasMoved = true;
  });
}

export function moveCursorTo(event) {
  position.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
}

export function isCursorOnPage() {
  return hasMoved;
}

// { kind, ... } with what each kind carries set by its finder below, or null (the cursor is on the sky).
export function thingUnderCursor() {
  raycaster.setFromCamera(position, camera);
  for (const find of FINDERS) {
    const thing = find();
    if (thing) return thing;
  }
  return null;
}

// The spot on the ground under the cursor, whatever stands in front of it, or null.
export function groundUnderCursor() {
  raycaster.setFromCamera(position, camera);
  return raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
}

function findEnemy() {
  const enemies = entitiesInView(entity => isCreature(entity) || isPvpFoe(entity));
  const hit = nearestHit(enemies.map(entity => entity.hit));
  return hit && { kind: 'enemy', view: hit.userData.view };
}

// Another player who is not a foe: a click shows them in the bar at the top.
function findPlayer() {
  const players = entitiesInView(entity => isOtherPlayer(entity) && !isPvpFoe(entity));
  const hit = nearestHit(players.map(entity => entity.hit));
  return hit && { kind: 'player', view: hit.userData.view };
}

// The shopkeepers, and what opens a window like theirs: the stash, the bounty board, the waystones.
function findVendor() {
  const nearby = services.filter(({ vendor }) => zoneOf(vendor) === game.myZone);
  const hit = nearestHit(nearby.map(({ target }) => target));
  return hit && { kind: 'vendor', vendor: hit.userData.vendor };
}

function findQuestGiver() {
  if (game.myZone !== 'town') return null;
  const hit = nearestHit(questGivers.map(({ target }) => target));
  return hit && { kind: 'npc', npc: hit.userData.npc };
}

function findQuestItem() {
  const items = [...gatherViews.values()].filter(item => item.zn === game.myZone);
  const hit = nearestHit(items.map(item => item.hit));
  return hit && { kind: 'gather', key: hit.userData.gather };
}

function findTownPortal() {
  const hit = nearestHit(game.townPortals.pickMeshes());
  return hit && { kind: 'tp', portal: hit.userData.tp };
}

function findChest() {
  const chests = [...chestViews.values()].filter(chest => {
    return chest.zn === game.myZone && !chest.open && chest.g.visible;
  });
  const hit = nearestHit(chests.map(chest => chest.hit));
  return hit && { kind: 'chest', chest: hit.userData.chest };
}

function findBrazier() {
  const glacier = game.world.glacierObj;
  if (game.myZone !== 'glacier' || !glacier) return null;
  const unlit = glacier.braziers.filter(brazier => !brazier.lit);
  const hit = nearestHit(unlit.map(brazier => brazier.pick));
  return hit && { kind: 'brazier', index: hit.userData.brazier };
}

// A doorway between zones.
function findPortal() {
  const doorways = game.world.pickables.filter(({ id }) => {
    return PORTALS.find(portal => portal.id === id)?.zone === game.myZone;
  });
  const hit = nearestHit(doorways.map(doorway => doorway.mesh));
  return hit && { kind: 'portal', pickable: doorways.find(doorway => doorway.mesh === hit) };
}

function findGround() {
  const point = raycaster.ray.intersectPlane(groundPlane, new THREE.Vector3());
  return point && { kind: 'ground', point };
}

function nearestHit(meshes) {
  if (!meshes.length) return null;
  return raycaster.intersectObjects(meshes, false)[0]?.object ?? null;
}

// Living, in your zone and drawn: a hidden model keeps an old position (see `actors` in src/main.js).
function entitiesInView(isWanted) {
  const found = [];
  for (const entity of game.ents.values()) {
    const isInView = entity.zone === game.myZone && entity.d.hp > 0 && entity.c.root.visible;
    if (isInView && isWanted(entity)) found.push(entity);
  }
  return found;
}

function isCreature(entity) {
  return entity.d.k !== 'player' && entity.d.k !== 'escort';
}

function isOtherPlayer(entity) {
  return entity.d.k === 'player' && entity.d.id !== game.myId;
}

// Players fight each other only when both have PvP on.
function isPvpFoe(entity) {
  return Boolean(isOtherPlayer(entity) && entity.d.pvp && game.ui.state.me?.pvp);
}
