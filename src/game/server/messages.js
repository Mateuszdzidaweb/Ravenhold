// What the server sends besides its regular updates (updates.js): news of channels, parties, friends, the market ...
// Each file named below exports a table: the message's type, and the function that answers it.
import { boardMessages } from './boards.js';
import { channelMessages, initChannels } from './channels.js';
import { initEntities } from './entities.js';
import { initOwnCharacter } from './own-character.js';
import { initSocial, socialMessages } from './social.js';
import { initUpdates } from './updates.js';

let handlers;

// `game`: src/main.js's shared state. Call this before connecting.
export function initServerMessages(game) {
  initChannels(game);
  initEntities(game);
  initSocial(game);
  initOwnCharacter(game);
  initUpdates(game);
  handlers = { ...channelMessages, ...socialMessages, ...boardMessages(game) };
}

export function onServerMessage(message) {
  if (Object.hasOwn(handlers, message.t)) handlers[message.t](message);
}
