// Quest items lying in the world, for the collect steps under way: a glowing crate, herb or book. Click one to walk
// there and pick it up.
import * as THREE from 'three';
import { stepOf } from '../../shared/quests.js';

const PICKUP_DISTANCE = 1.6; // metres; the server checks it too
const CLICK_COLOR = 0xffd27a;
const HERB_STALKS = 6;

const MATERIALS = {
  crate: new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 }),
  herb: new THREE.MeshStandardMaterial({ color: 0xc8d8d0, emissive: 0x405a55, roughness: 0.4 }),
  book: new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.6 }),
};

// "quest id:spot number" -> { g: group, ring, hit: click box, x, z, item, zn: zone, q: quest id, i: spot number }
export const gatherViews = new Map();

let game; // src/main.js's shared state
let walkingTo = null; // the key of the item you clicked

export function initGathering(sharedState) {
  game = sharedState;
}

export function walkToQuestItem(key) {
  const view = gatherViews.get(key);
  if (!view) return;
  walkingTo = key;
  game.net.send({ t: 'move', x: view.x, z: view.z });
  game.fx.clickAt(view.x, view.z, CLICK_COLOR);
}

export function forgetQuestItemWalk() {
  walkingTo = null;
}

// Shows the items your quests still ask for and takes away the others.
export function syncGather() {
  const player = game.meQ();
  const wanted = new Set();
  for (const questId of Object.keys(player.qstate || {})) {
    const step = stepOf(player, questId);
    if (step?.type !== 'collect') continue;
    step.spots.forEach((spot, index) => {
      if (player.qstate[questId].got.includes(index)) return;
      const key = questId + ':' + index;
      wanted.add(key);
      if (!gatherViews.has(key)) gatherViews.set(key, createSpotView(questId, step, index));
    });
  }
  for (const [key, view] of gatherViews) {
    if (wanted.has(key)) continue;
    view.g.parent?.remove(view.g);
    gatherViews.delete(key);
  }
}

export function updateGathering(time) {
  pickUpOnArrival();
  for (const view of gatherViews.values()) {
    view.ring.material.opacity = 0.35 + Math.sin(time * 3 + view.x) * 0.2;
    view.ring.scale.setScalar(1 + Math.sin(time * 2 + view.z) * 0.08);
  }
}

function pickUpOnArrival() {
  const { me } = game;
  if (!walkingTo || !me) return;
  const view = gatherViews.get(walkingTo);
  if (!view) {
    walkingTo = null;
  } else if (Math.hypot(me.x - view.x, me.z - view.z) < PICKUP_DISTANCE) {
    game.net.send({ t: 'gather', q: view.q, i: view.i });
    walkingTo = null;
  }
}

function createSpotView(questId, step, index) {
  const [x, z] = step.spots[index];
  const zone = step.zone || 'town';
  const group = createItemModel(step.item);
  const ring = createGlowRing();
  const hit = createClickBox();
  hit.userData.gather = questId + ':' + index;
  group.add(ring, hit);
  group.position.set(x, 0, z);
  // 'home' is inside your house (Marsh's letter)
  const parent = zone === 'home' ? game.world.home : game.world.town;
  parent.add(group);
  return { g: group, ring, hit, x, z, item: step.item, zn: zone, q: questId, i: index };
}

function createItemModel(itemName) {
  if (/moonwort/i.test(itemName)) return createHerb();
  if (/ledger|letter/i.test(itemName)) return createBook();
  return createCrate();
}

function createCrate() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), MATERIALS.crate);
  mesh.position.y = 0.2;
  mesh.rotation.y = 0.5;
  mesh.castShadow = true;
  return new THREE.Group().add(mesh);
}

function createHerb() {
  const group = new THREE.Group();
  for (let index = 0; index < HERB_STALKS; index++) {
    const stalk = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 5), MATERIALS.herb);
    const angle = (index / HERB_STALKS) * 6.28;
    stalk.position.set(Math.cos(angle) * 0.08, 0.22, Math.sin(angle) * 0.08);
    stalk.rotation.set(Math.sin(angle) * 0.4, 0, Math.cos(angle) * 0.4);
    group.add(stalk);
  }
  return group;
}

function createBook() {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), MATERIALS.book);
  mesh.position.y = 0.05;
  mesh.rotation.y = 0.3;
  return new THREE.Group().add(mesh);
}

function createGlowRing() {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.6, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: CLICK_COLOR,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.position.y = 0.04;
  return ring;
}

function createClickBox() {
  const box = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  box.position.y = 0.6;
  return box;
}
