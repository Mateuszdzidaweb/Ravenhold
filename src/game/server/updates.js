// The server's regular update, several times a second: everything near you as it is now, and what happened since the
// last one. This file is the order things are brought up to date in; how is in the file of each subject.
import { handleEvent } from '../events.js';
import { syncChests, syncLoot } from '../loot.js';
import { updateTownPortals } from '../town-portals.js';
import { updateChannels } from './channels.js';
import { updateEntities } from './entities.js';
import { updateOwnCharacter } from './own-character.js';

let game; // src/main.js's shared state

export function initUpdates(sharedState) {
  game = sharedState;
}

// `update.me` holds what only you are told, and only what has changed.
export function onUpdate(update) {
  updateChannels(update);
  updateEntities(update.ents);
  if (update.me) updateOwnCharacter(update.me);
  syncLoot(update.loot || []);
  if (update.chests) syncChests(update.chests);
  if (update.dp != null) updateClock(update.dp);
  updateTownPortals(update.tps || [], update.me?.dg?.ho);
  for (const event of update.ev) {
    handleEvent(event);
  }
}

// `dayPart`: 0 to 1 through the day. src/game/lighting.js counts on from here.
function updateClock(dayPart) {
  game.dayP = dayPart;
  game.dayAt = performance.now();
}
