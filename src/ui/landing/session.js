// Logging in and out, and what comes with it: the recovery code, and a guest's characters moving into the account.
import { callServer } from './server.js';
import { SESSION, loadGuestCharacters, readStored, store, storeGuestCharacters } from './storage.js';

// `remember` off: only for as long as this tab is open.
export async function signIn(landing, { user, token, recovery }, remember = true) {
  landing.session = { user, token };
  landing.isGuest = false;
  landing.accountCharacters = null;
  landing.summaries.clear();
  store(SESSION, remember ? landing.session : null);
  if (!remember) store(SESSION, landing.session, sessionStorage);
  if (recovery) await showRecoveryCode(landing, recovery); // a new account, or a reset password
  landing.view = 'dash';
  landing.render();
  await offerToMoveGuests(landing);
  await refreshAccount(landing);
}

export function changeSession(landing, { user, token }) {
  landing.session = { user, token };
  store(SESSION, landing.session);
}

export function restoreTabSession(landing) {
  if (landing.session) return;
  const session = readStored(SESSION, sessionStorage);
  if (!session?.token) return;
  landing.session = session;
  landing.view = 'dash';
}

export async function refreshAccount(landing) {
  if (!landing.session) return;
  try {
    const { chars: characters, hasRecovery } = await callServer(landing, 'GET', '/api/me');
    landing.accountCharacters = characters;
    landing.hasRecovery = hasRecovery;
  } catch {
    landing.accountCharacters ||= [];
  }
  landing.render();
}

export async function signOut(landing, url = '/api/logout') {
  await callServer(landing, 'POST', url).catch(() => {});
  landing.session = null;
  landing.accountCharacters = null;
  landing.isGuest = false;
  store(SESSION, null);
  landing.summaries.clear();
  landing.view = 'login';
  landing.render();
}

export async function signOutEverywhere(landing) {
  if (confirm('Log out on every device, including this one?')) await signOut(landing, '/api/logout-all');
}

export function playAsGuest(landing) {
  landing.isGuest = true;
  landing.session = null;
  landing.view = 'dash';
  landing.render();
}

// Shown once. Resolves when they say they have saved it.
export function showRecoveryCode(landing, code) {
  return new Promise(resolve => {
    landing.recovery = { code, resolve };
    landing.view = 'code';
    landing.render();
  });
}

async function offerToMoveGuests(landing) {
  const guests = loadGuestCharacters();
  if (!guests.length) return;
  const { user } = landing.session;
  const isOne = guests.length === 1;
  const isWanted = confirm(
    `Move your ${guests.length} guest character${isOne ? '' : 's'} from this browser into the account "${user}"? ` +
      `Then you can play ${isOne ? 'it' : 'them'} from any device.`,
  );
  if (!isWanted) return;
  try {
    await moveGuests(landing, guests);
  } catch (error) {
    alert(error.message);
  }
}

// `gone`: those the server no longer has.
async function moveGuests(landing, guests) {
  const keys = guests.map(({ key }) => key);
  const { claimed, gone, maxChars } = await callServer(landing, 'POST', '/api/claim', { keys });
  const done = new Set([...claimed, ...gone]);
  storeGuestCharacters(loadGuestCharacters().filter(({ key }) => !done.has(key)));
  if (claimed.length >= guests.length - gone.length) return;
  alert(
    `Some characters did not fit: an account holds at most ${maxChars}. They stay on this browser as guests.`,
  );
}
