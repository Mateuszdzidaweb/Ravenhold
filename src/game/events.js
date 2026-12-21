// The client's side of the server's events: hits, deaths, skills, loot, quests, dungeons, chat... each turned into
// sound, effects, log lines and screens. The handlers are in events/, one file per subject. Each file exports a table:
// the event's name, and the function that answers it.
import { setGame, game, isHere } from './events/shared.js';
import { attackEvents } from './events/attacks.js';
import { bountyEvents } from './events/bounties.js';
import { chargeEvents } from './events/charges.js';
import { chatEvents } from './events/chat.js';
import { craftingEvents } from './events/crafting.js';
import { creatureEvents } from './events/creatures.js';
import { creatureShotEvents } from './events/creature-shots.js';
import { creatureBlowEvents } from './events/creature-blows.js';
import { deathEvents } from './events/deaths.js';
import { dungeonEvents } from './events/dungeons.js';
import { explosionEvents } from './events/explosions.js';
import { gemEvents } from './events/gems.js';
import { glacierEvents } from './events/glacier.js';
import { hitEvents } from './events/hits.js';
import { landingEvents } from './events/landings.js';
import { lootEvents } from './events/loot.js';
import { progressEvents } from './events/progress.js';
import { pullEvents } from './events/pulls.js';
import { quakeEvents } from './events/quakes.js';
import { questEvents } from './events/quests.js';
import { reactionEvents } from './events/reactions.js';
import { statusEvents } from './events/statuses.js';
import { travelEvents } from './events/travel.js';
import { turretEvents } from './events/turret.js';
import { zoneEvents } from './events/zones.js';

export { ELEMENT_COLORS } from './events/shared.js';

const HANDLERS = {
  ...attackEvents,
  ...bountyEvents,
  ...chargeEvents,
  ...chatEvents,
  ...craftingEvents,
  ...creatureEvents,
  ...creatureShotEvents,
  ...creatureBlowEvents,
  ...deathEvents,
  ...dungeonEvents,
  ...explosionEvents,
  ...gemEvents,
  ...glacierEvents,
  ...hitEvents,
  ...landingEvents,
  ...lootEvents,
  ...progressEvents,
  ...pullEvents,
  ...quakeEvents,
  ...questEvents,
  ...reactionEvents,
  ...statusEvents,
  ...travelEvents,
  ...turretEvents,
  ...zoneEvents,
};

const BIG_ATTACKS = new Set(['tele', 'candles', 'summon']);

// `sharedState`: src/main.js's `game` object. Call this before any event arrives.
export function initEvents(sharedState) {
  setGame(sharedState);
}

export function handleEvent(event) {
  const entity = game.ents.get(event.id);
  if (game.DARK && isHere(entity) && isBigAttack(event)) entity.c.prepareAttack?.(event);
  HANDLERS[event.e]?.(event, entity, event.id === game.myId);
}

// (a charge with a delay `d` is a Charge gem, not a creature's charge)
function isBigAttack(event) {
  return BIG_ATTACKS.has(event.e) || (event.e === 'charge' && event.d == null);
}
