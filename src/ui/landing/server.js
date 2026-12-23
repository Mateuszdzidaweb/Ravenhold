// Asking the game's server about the account.
import { SESSION, store } from './storage.js';

// Throws an error with the server's own words if it says no.
export async function callServer(landing, method, url, body) {
  const { session } = landing;
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(session && { Authorization: `Bearer ${session.token}` }) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const answer = await response.json().catch(() => ({}));
  if (response.status === 401 && landing.session && !url.endsWith('/login')) forgetSession(landing);
  if (!response.ok) throw new Error(answer.error || 'Something went wrong.');
  return answer;
}

// It ran out, or was ended on another device.
function forgetSession(landing) {
  landing.session = null;
  store(SESSION, null);
  landing.view = 'login';
}

// Hosted without a server there are only guests, whose characters live in this browser.
export async function checkForServer(landing) {
  try {
    const response = await fetch('/api/ping');
    if ((response.headers.get('content-type') || '').includes('json')) return;
  } catch {
    // nothing there
  }
  Object.assign(landing, { hasServer: false, session: null, isGuest: true, view: 'dash' });
  landing.render();
}
