// What a click in the world does: attack, talk, open, travel or walk. The server decides whether it is allowed.
import * as THREE from 'three';
import { GLACIER } from '../../../shared/dungeon.js';
import { forgetQuestItemWalk, walkToQuestItem } from '../gathering.js';
import { showPlayerBar } from '../server/social.js';
import { reportControlUsed } from '../tutorial.js';
import { castSlot } from './casting.js';
import { groundUnderCursor, moveCursorTo, thingUnderCursor } from './cursor.js';
import { pingSpot } from './map-ping.js';
import { setTarget } from './selection.js';
import { forgetTalk, walkToQuestGiver, walkToVendor } from './talk-on-arrival.js';

const LEFT_BUTTON = 0;
const RIGHT_BUTTON = 2;
const HELD_WALK_INTERVAL = 140; // ms between walk orders while the button is held
const HELD_LONG_ENOUGH = 900; // ms of holding that count as having learnt it, for the tutorial

const COLORS = {
  attack: 0xff6a4a,
  player: 0x8ad0ff,
  chest: 0xffd27a,
  dungeonExit: 0xffc060,
  townPortal: 0x6ab0ff,
  brazier: 0xff9a4a,
};

// One for each kind of thing cursor.js finds.
const ACTIONS = {
  enemy: ({ view }) => attack(view),
  player: ({ view }) => showPlayer(view),
  vendor: ({ vendor }) => walkToVendor(vendor),
  npc: ({ npc }) => walkToQuestGiver(npc),
  gather: ({ key }) => walkToQuestItem(key),
  tp: ({ portal }) => useTownPortal(portal),
  chest: ({ chest }) => openChest(chest),
  brazier: ({ index }) => lightBrazier(index),
  portal: ({ pickable }) => useDoorway(pickable),
  ground: ({ point }) => startWalking(point),
};

let game; // src/main.js's shared state
let isHeld = false;
let heldSince = 0; // performance.now, in ms
let lastWalkOrder = 0; // the same

export function initClicks(sharedState) {
  game = sharedState;
  game.canvas.addEventListener('contextmenu', event => event.preventDefault());
  game.canvas.addEventListener('pointerdown', onPointerDown);
  addEventListener('pointerup', () => {
    isHeld = false;
  });
}

// Walks after the cursor while the button is held on the ground.
export function keepWalkingWhileHeld(thing) {
  const now = performance.now();
  if (!isHeld || thing?.kind !== 'ground' || now - lastWalkOrder <= HELD_WALK_INTERVAL) return;
  sendWalk(thing.point);
  lastWalkOrder = now;
  if (now - heldSince > HELD_LONG_ENOUGH) reportControlUsed('hold');
}

function onPointerDown(event) {
  if (!game.net || !game.me) return;
  moveCursorTo(event);
  if (event.altKey && event.button === LEFT_BUTTON) {
    const spot = groundUnderCursor();
    if (spot) pingSpot(spot.x, spot.z);
    return;
  }
  const thing = thingUnderCursor();
  if (!thing) return;
  if (event.button === RIGHT_BUTTON) castSlot('rmb', thing);
  if (event.button !== LEFT_BUTTON) return;
  forgetTalk();
  forgetQuestItemWalk();
  ACTIONS[thing.kind](thing);
}

function attack(view) {
  game.net.send({ t: 'attack', id: view.d.id });
  setTarget(view.d.id);
  game.fx.clickAt(view.x, view.z, COLORS.attack);
}

// Their bar at the top: party, friend, trade (src/ui/social.js).
function showPlayer(view) {
  showPlayerBar(view.d.id);
  game.fx.clickAt(view.x, view.z, COLORS.player);
}

function useTownPortal(portal) {
  if (portal.dg) {
    goThrough('dg-home', portal, COLORS.dungeonExit);
  } else if (portal.owner !== game.myId) {
    game.notice(`${portal.name}'s portal`);
  } else {
    goThrough(portal.home ? 'tp-back' : 'tp-home', portal, COLORS.townPortal);
  }
}

function goThrough(id, spot, color) {
  game.net.send({ t: 'portal', id });
  game.fx.clickAt(spot.x, spot.z, color);
}

function openChest(chest) {
  game.net.send({ t: 'chest', id: chest.id });
  game.fx.clickAt(chest.x, chest.z, COLORS.chest);
}

function lightBrazier(index) {
  game.net.send({ t: 'brazier', i: index });
  const { x, z } = GLACIER.braziers[index];
  game.fx.clickAt(x, z, COLORS.brazier);
}

function useDoorway(pickable) {
  goThrough(pickable.id, pickable.mesh.getWorldPosition(new THREE.Vector3()));
}

function startWalking(point) {
  sendWalk(point);
  game.fx.clickAt(point.x, point.z);
  setTarget(null);
  isHeld = true;
  heldSince = performance.now();
  lastWalkOrder = heldSince;
}

function sendWalk(point) {
  game.net.send({ t: 'move', x: point.x, z: point.z });
}
