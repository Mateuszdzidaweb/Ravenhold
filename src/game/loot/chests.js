// Treasure chests on the ground. The server sends the whole list when it changes (shared/chests.js).
import { createChest } from '../../render/chests.js';

const REMOVAL_DELAY = 700; // ms, so that it is seen open for a moment

export const chestViews = new Map(); // by id

let game; // src/main.js's shared state

export function initChests(sharedState) {
  game = sharedState;
}

export function syncChests(chests) {
  const listed = new Set(chests.map(({ id }) => id));
  chests.forEach(syncChest);
  for (const [id, view] of chestViews) {
    if (!listed.has(id) && !view.gone) removeSoon(id, view);
  }
}

function syncChest(chest) {
  let view = chestViews.get(chest.id);
  if (!view) {
    view = createChest(chest);
    chestViews.set(chest.id, view);
    game.scene.add(view.g);
  } else if (chest.o && !view.open) {
    view.openNow();
  }
  view.zn = chest.zn;
}

function removeSoon(id, view) {
  view.gone = true;
  setTimeout(() => {
    game.scene.remove(view.g);
    view.dispose();
    // after a channel change the id may be another chest's
    if (chestViews.get(id) === view) chestViews.delete(id);
  }, REMOVAL_DELAY);
}

// A channel change: every chest goes at once, since the new channel's may have the same ids.
export function clearChests() {
  for (const view of chestViews.values()) {
    game.scene.remove(view.g);
    if (!view.gone) view.dispose();
  }
  chestViews.clear();
}
