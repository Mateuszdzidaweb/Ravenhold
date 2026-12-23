// Private copies (a dungeon's, a player's house) are zones like 'cave~3' on the server. A player is told only its name
// ('cave') when it is the copy they are in, and 'away' for anyone else's.
import { baseZone, DUNGEONS } from '../../shared/dungeon.js';

let dungeonNames = '';
let anyCopy; // finds every copy's zone in a message

// The map editor can add a dungeon while the server runs.
function findCopies() {
  const names = [...Object.keys(DUNGEONS), 'home'].join('|');
  if (names !== dungeonNames) {
    dungeonNames = names;
    anyCopy = new RegExp(`"(?:${names})~\\d+"`, 'g');
  }
  return anyCopy;
}

export function hidePrivateZones(message, ownZone) {
  return message.replace(findCopies(), zone => (zone === `"${ownZone}"` ? `"${baseZone(ownZone)}"` : '"away"'));
}
