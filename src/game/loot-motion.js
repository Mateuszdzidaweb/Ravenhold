// Loot and chests on the ground, every frame: which show, loot bursting out of a body, turning, beams and labels.
import { lootViews } from './loot.js';
import { chestViews } from './loot/chests.js';
import { lootShown } from './loot/filter.js';
import { camera, isInView, toScreen } from './picture/camera.js';

const FLIGHT_TIME = 0.5; // seconds
const FLIGHT_TURN = 9; // radians a second
const TURN = 0.6;
const CHEST_MARGIN = 0.5;

let game; // src/main.js's shared state

export function initLootMotion(sharedState) {
  game = sharedState;
}

export function updateChests(dt) {
  for (const chest of chestViews.values()) {
    const isHere = chest.zn === game.myZone;
    chest.g.visible = isHere;
    if (isHere && isInView(chest.x, chest.z, CHEST_MARGIN)) chest.update(dt);
  }
}

// `now`: performance.now, in ms.
export function updateLoot(dt, now) {
  for (const view of lootViews.values()) {
    if (view.arc) fly(view, dt);
    const isShown = view.zn === game.myZone && lootShown(view);
    const hasLanded = isShown && !view.arc;
    view.mesh.visible = isShown;
    showLabel(view, hasLanded);
    if (view.beacon) updateBeacon(view, hasLanded, dt, now);
    view.mesh.rotation.y += dt * TURN;
  }
}

// Out of the body it came from and over to where it lies (src/game/loot.js gives it the arc).
function fly(view, dt) {
  const { arc, mesh, pos } = view;
  arc.t = Math.min(1, arc.t + dt / FLIGHT_TIME);
  const height = arc.h * 4 * arc.t * (1 - arc.t);
  mesh.position.set(arc.sx + (pos.x - arc.sx) * arc.t, height, arc.sz + (pos.z - arc.sz) * arc.t);
  mesh.rotation.y += dt * FLIGHT_TURN;
  if (arc.t >= 1) land(view);
}

function land(view) {
  view.arc = null;
  view.mesh.position.copy(view.pos);
  if (view.zn !== game.myZone) return;
  game.fx.dust(view.pos);
  game.fx.dust(view.pos);
}

function showLabel(view, isShown) {
  const { style } = view.el;
  if (isShown !== view.vis) {
    view.vis = isShown;
    style.display = isShown ? 'block' : 'none';
  }
  if (!isShown) return;
  const [x, y] = toScreen(view.lab);
  style.left = `${x}px`;
  style.top = `${y}px`;
}

// The beam over a Unique or Legendary: flat, so it turns to face the camera, against its item's own turning.
function updateBeacon({ beacon, mesh, pos }, isShown, dt, now) {
  beacon.visible = isShown;
  if (!isShown) return;
  const toCamera = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z);
  beacon.rotation.y = toCamera - mesh.rotation.y - dt * TURN;
  beacon.scale.x = 1.1 + Math.sin(now * 0.004) * 0.28;
}
