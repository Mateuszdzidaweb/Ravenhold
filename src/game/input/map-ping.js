// Pointing out a spot (Alt-click the ground or the world map): the mark shows here at once, and to your party.
// src/game/pings.js draws it.
import { addPing } from '../pings.js';

let game; // src/main.js's shared state
let hasExplained = false;

export function initMapPing(sharedState) {
  game = sharedState;
}

export function pingSpot(x, z) {
  const myName = game.ents.get(game.myId)?.d.n || '';
  addPing(x, z, game.myZone, myName, true);
  game.snd.ui('click', { gain: 0.5, rate: 2.2 });
  if (game.party) {
    game.net?.send({ t: 'ping', x, z });
  } else if (!hasExplained) {
    hasExplained = true;
    game.notice('Only you see your pings until you join a party');
  }
}
