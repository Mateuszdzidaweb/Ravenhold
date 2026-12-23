// From the front pages into the game, and back again.
import { startJourney } from '../journey.js';
import { getCharacters, getCurrent } from './roster.js';
import { callServer } from './server.js';
import { SESSION, loadGuestCharacters, makeKey, readStored, store, storeGuestCharacters } from './storage.js';

// 'guest', 'dash' or 'login', as plain text: index.html reads it too, to show the "returning" screen at once.
const AFTER_RELOAD = 'rh-after';
const GO_STRAIGHT_IN = 'rh-again';

export function playCurrent(landing) {
  const character = getCurrent(landing);
  if (!character || landing.isStarting) return;
  landing.isStarting = true;
  landing.render();
  hidePages(landing);
  const { name, cls, look, key, id } = character;
  landing.playingId = id;
  const who = landing.isGuest ? { key, guest: true } : { token: landing.session.token, char: id };
  landing.onPlay({ name, cls, look: look | 0, ...who });
}

// The server makes an account's character as it enters. A guest's is noted in this browser.
export function createAndPlay(landing) {
  if (landing.isStarting) return;
  landing.isStarting = true;
  const { name, cls, look } = landing.draft;
  hidePages(landing);
  if (landing.session && !landing.isGuest) {
    landing.onPlay({ name, cls, look, token: landing.session.token, create: { name, cls, look } });
    return;
  }
  const key = makeKey();
  landing.playingId = key;
  storeGuestCharacters([...loadGuestCharacters(), { key, name, cls, look, level: 1, last: Date.now() }]);
  landing.onPlay({ name, cls, look, key, guest: true });
}

function hidePages(landing) {
  landing.portrait.stop();
  landing.root.style.display = 'none';
}

// Out of the game: the page reloads (the server saves the character as the connection closes) and opens on the
// dashboard or, after a 'logout', on the log-in page.
export async function leaveGame(landing, destination) {
  const isLoggingOut = destination === 'logout';
  if (destination === 'dash') startJourney('leave');
  if (isLoggingOut) {
    if (landing.session) await callServer(landing, 'POST', '/api/logout').catch(() => {});
    store(SESSION, null);
    store(SESSION, null, sessionStorage);
  }
  noteWhereToOpen(landing, isLoggingOut);
  if (destination === 'dash') await nextPicture();
  location.reload();
}

// After a lost connection.
export function playAgain(landing) {
  noteWhereToOpen(landing, false);
  store(GO_STRAIGHT_IN, landing.playingId, sessionStorage);
  location.reload();
}

export function goStraightIn(landing) {
  const id = landing.goesStraightInAs;
  landing.goesStraightInAs = null;
  if (!getCharacters(landing).some(character => character.id === id)) return;
  landing.chosenId = id;
  playCurrent(landing);
}

function noteWhereToOpen({ isGuest }, isLoggingOut) {
  const signedIn = isGuest ? 'guest' : 'dash';
  try {
    sessionStorage.setItem(AFTER_RELOAD, isLoggingOut ? 'login' : signedIn);
  } catch {
    // it opens on the page a new visitor gets
  }
}

// Two frames on, the loading picture is on the screen.
function nextPicture() {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
}

export function openAfterGame(landing) {
  const after = takeWhereToOpen();
  if (after === 'guest') Object.assign(landing, { isGuest: true, session: null, view: 'dash' });
  else if (after === 'login' || (after === 'dash' && landing.session)) landing.view = after;
  landing.goesStraightInAs = readStored(GO_STRAIGHT_IN, sessionStorage);
  store(GO_STRAIGHT_IN, null, sessionStorage);
}

function takeWhereToOpen() {
  try {
    const after = sessionStorage.getItem(AFTER_RELOAD);
    sessionStorage.removeItem(AFTER_RELOAD);
    return after;
  } catch {
    return null;
  }
}
