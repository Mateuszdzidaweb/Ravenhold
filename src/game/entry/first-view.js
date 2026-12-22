// The loading picture stays up until your character is there with their gear on, and the dungeon round them is built.
import { equipmentReady } from '../../render/item-models.js';
import { enteringWorld, failEntry, finishJourney } from '../../ui/journey.js';
import { getDungeon } from '../places/where.js';

let game; // src/main.js's shared state

export function initFirstView(sharedState) {
  game = sharedState;
}

// With each update from the server: waits for the models of what you wear, and starts over if that has changed.
export function loadFirstGear(view) {
  if (!enteringWorld()) return;
  const { wp, wq, wl, sh, sq, ar } = view.d;
  const key = [wp, wq, wl, sh, sq, ar].join(':');
  if (view.entryGear?.key === key) return;

  const gear = { key, ready: false };
  view.entryGear = gear;
  equipmentReady(view.c, view.d)
    .catch(() => false)
    .then(isReady => {
      const isOutdated = game.ents.get(game.myId) !== view || view.entryGear !== gear;
      if (isOutdated || !enteringWorld()) return;
      gear.ready = isReady;
      if (!isReady) failEntry('Could not load your equipment. Please reload to try again.');
    });
}

// Every frame, once it is drawn. `view`: your character's, if the server has sent it.
export function showWorldWhenReady(view, isDungeonLoading) {
  if (!enteringWorld() || !view?.entryGear?.ready || isDungeonLoading) return;
  const isInDungeon = getDungeon(game.myZone);
  if (isInDungeon && !game.world.dg[game.myZone]?.visible) return;
  finishJourney('enter');
}
