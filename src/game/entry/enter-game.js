// Entering the world with the character picked on the start screen: connecting, the server's welcome, and saying so
// when the connection is lost. first-view.js takes the loading picture away once there is something to see.
import { connect } from '../../net.js';
import { log } from '../../ui/chat.js';
import { enteringWorld, failEntry, startJourney } from '../../ui/journey.js';
import { touchChar } from '../../ui/landing.js';
import { noteCharacter } from '../../ui/start-screen.js';
import { onServerMessage } from '../server/messages.js';
import { onUpdate } from '../server/updates.js';
import { showLostConnection, showOpenedElsewhere } from './lost-connection.js';
import { removeTestVendors, runTestStart } from './test-start.js';

const CONNECTION_LABELS = {
  online: 'multiplayer',
  offline: 'offline (local sim)',
  elsewhere: 'opened in another window',
  refused: 'not allowed',
  disconnected: 'disconnected',
};

let game; // src/main.js's shared state
let guestKey = null; // names a guest's character, which this browser remembers; null with an account
let knownLevel = 1;

export function initEnterGame(sharedState) {
  game = sharedState;
}

// `choice`, from the start screen: { name, cls, look } with key (a guest), token and char, or token and create.
export function enterGame(choice) {
  startJourney('enter');
  if (choice.key) {
    guestKey = choice.key;
    touchChar(guestKey, { last: Date.now() });
  }
  game.net = connect({
    name: choice.name,
    look: choice.look | 0,
    cls: choice.cls,
    key: choice.key || null,
    token: choice.token || null,
    char: choice.char || null,
    create: choice.create || null,
    onWelcome,
    onSnap: onUpdate,
    onMsg: onServerMessage,
    onMode: onConnectionChange,
  });
}

// Keeps a guest's level right in the browser's list of characters.
export function rememberLevel(level) {
  if (level !== knownLevel && guestKey) touchChar(guestKey, { level });
  knownLevel = level;
}

// `character`: { charId, dev: a test server, loaded: played before, name, cls, level }
function onWelcome(id, character) {
  game.myId = id;
  noteCharacter(character?.charId);
  game.ui.state.dev = Boolean(character?.dev);
  if (!character?.dev) removeTestVendors();
  runTestStart(game);
  if (character?.loaded) welcomeBack(character);
  else welcomeNewcomer();
}

function welcomeBack({ name, cls, level }) {
  if (guestKey) touchChar(guestKey, { name, cls, level });
  log(`Welcome back, <b>${game.esc(name)}</b>.`, 'sys');
}

function welcomeNewcomer() {
  const news = game.FAN
    ? 'Strange green light flickers beyond the east gate…'
    : 'The harbourmaster is looking for a sellsword…';
  log(`Welcome to Ravenhold. ${news}`, 'sys');
}

function onConnectionChange(mode, reason) {
  const label = CONNECTION_LABELS[mode];
  document.getElementById('netmode').textContent = label;
  if (mode === 'refused') {
    alert(reason || 'Could not enter the game.');
    location.reload();
  }
  if (mode !== 'disconnected' && mode !== 'elsewhere') return;
  if (enteringWorld()) failEntry(label);
  else if (mode === 'disconnected') showLostConnection();
  else showOpenedElsewhere();
}
