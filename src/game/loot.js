// Loot on the ground: a small model and a label you can click for each thing the server lists. It is moved, shown and
// hidden in loot-motion.js; what each kind looks like is in loot/.
import * as THREE from 'three';
import { createGearModel } from './loot/gear-models.js';
import { createBeacon, createGroundGlow, createRarityBeam } from './loot/glow.js';
import { getColour, getKind, getLabelClass, getLabelText } from './loot/kinds.js';
import { smallModels } from './loot/small-models.js';

const UNIQUE = 2;
const LEGENDARY = 3;
const LABEL_HEIGHT = 0.55; // metres
const BURST_RANGE = 3.5; // metres from the body a drop came from
const BURST_START_HEIGHT = 0.3;

export const lootViews = new Map(); // by id

let game; // src/main.js's shared state
let isFirstSync = true; // what already lies there when you arrive doesn't burst out of a body

export function initLoot(sharedState) {
  game = sharedState;
}

export function syncLoot(drops) {
  const listed = new Set();
  for (const drop of drops) {
    const isForSomeoneElse = drop.qi && drop.o !== game.myId;
    if (isForSomeoneElse) continue;
    listed.add(drop.id);
    if (!lootViews.has(drop.id)) lootViews.set(drop.id, createView(drop));
  }
  for (const [id, view] of lootViews) {
    if (!listed.has(id)) removeView(id, view);
  }
  isFirstSync = false;
}

function removeView(id, view) {
  game.scene.remove(view.mesh);
  view.el.remove();
  lootViews.delete(id);
}

function createView(drop) {
  const { x, z, zn, r: rarity = 0 } = drop;
  const kind = getKind(drop);
  const isGear = kind === 'gear';
  const colour = getColour(kind, drop);
  const view = {
    mesh: isGear ? createGearModel(drop) : smallModels[kind](drop),
    el: createLabel(drop, colour),
    pos: new THREE.Vector3(x, 0, z),
    lab: new THREE.Vector3(x, LABEL_HEIGHT, z), // where its label sits
    vis: null, // whether the label shows (loot-motion.js)
    zn,
    isGear,
    r: rarity,
  };
  view.mesh.position.copy(view.pos);
  if (game.DARK && (drop.qi || rarity >= 1 || kind === 'gem')) view.mesh.add(createGroundGlow(colour));
  if (!isFirstSync && !drop.qi && zn === game.myZone) burstOut(view);
  if (isGear && rarity >= UNIQUE) markTreasure(view);
  game.scene.add(view.mesh);
  return view;
}

function createLabel(drop, colour) {
  const label = document.createElement('div');
  label.className = getLabelClass(drop);
  label.style.color = colour;
  label.textContent = getLabelText(drop);
  label.onclick = event => {
    event.stopPropagation();
    game.net?.send({ t: 'pickup', id: drop.id });
  };
  label.onpointerdown = event => event.stopPropagation();
  game.$('labels').appendChild(label);
  return label;
}

function markTreasure(view) {
  if (!game.DARK) {
    view.mesh.add(createRarityBeam(view.r));
    return;
  }
  view.el.classList.add('treasure');
  view.el.dataset.tier = view.r >= LEGENDARY ? 'Legendary' : 'Unique';
  view.beacon = createBeacon(view.r);
  view.mesh.add(view.beacon);
}

// A fresh drop flies up out of the body it came from and over to where it lies (loot-motion.js); its label shows once
// it lands.
function burstOut(view) {
  const body = findNearestBody(view);
  if (!body) return;
  const { x, z } = body.c.root.position;
  view.arc = { t: 0, sx: x, sz: z, h: 0.9 + Math.random() * 0.6 };
  view.mesh.position.set(x, BURST_START_HEIGHT, z);
}

function findNearestBody({ pos, zn }) {
  let nearest = null;
  let nearestDistance = BURST_RANGE;
  for (const entity of game.ents.values()) {
    if (entity.d.hp > 0 || entity.d.k === 'player' || entity.zone !== zn) continue;
    const { x, z } = entity.c.root.position;
    const distance = Math.hypot(x - pos.x, z - pos.z);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = entity;
    }
  }
  return nearest;
}
