// The account endpoints (/api/...): JSON, with the login as "Authorization: Bearer <token>".
import { readBody, sendJson } from './json.js';

const MAX_BODY = 8192; // characters
const MAX_CLAIMED = 20; // guest characters in one request
const NO_STORE = { 'Cache-Control': 'no-store' };
const CHARACTER_URL = /^\/api\/chars\/([0-9a-f]{12})$/;

const LOGGED_OUT = [401, { error: 'Please log in again.' }];
const NO_CHARACTER = [404, { error: 'No such character.' }];
const NOT_FOUND = [404, { error: 'Not found.' }];

// `playing`: save key -> connection. Each endpoint returns [status, answer].
export function createAccountApi({ accounts, saves, stashes, channels, playing }) {
  const forEveryone = {
    // the log-in page shows how many are playing
    'GET /api/ping': () => [200, { ok: true, online: playing.size }],
    'POST /api/register': async ({ body, address }) =>
      orError(await accounts.register(body.user, body.pass, address, body.email)),
    'POST /api/login': async ({ body, address }) => orError(await accounts.login(body.user, body.pass, address), 401),
    'POST /api/reset': async ({ body, address }) =>
      orError(await accounts.reset(body.user, body.code, body.pass, address)),
    'POST /api/summary': summarise,
    'POST /api/logout': ({ token }) => {
      accounts.logout(token);
      return [200, { ok: true }];
    },
  };

  const forAccounts = {
    'GET /api/me': account => [200, describeAccount(account)],
    'POST /api/password': async (account, { body, address }) =>
      orError(await accounts.changePassword(account, body.old, body.pass, address)),
    'POST /api/recovery': async (account, { body, address }) =>
      orError(await accounts.newRecovery(account, body.pass, address)),
    'POST /api/logout-all': account => {
      accounts.logoutAll(account);
      return [200, { ok: true }];
    },
    'POST /api/claim': claimGuests,
  };

  return async function handleAccountApi(req, res) {
    const send = ([status, answer]) => sendJson(res, status, answer, NO_STORE);
    const text = await readBody(req, MAX_BODY, () => send([413, { error: 'Too large.' }]));
    if (text === null) return;
    let body = {};
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        return send([400, { error: 'Bad request.' }]);
      }
    }
    send(await answer(req, body));
  };

  async function answer(req, body) {
    const url = req.url.split('?')[0];
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    const request = { body, token, address: req.socket.remoteAddress };
    if (url === '/api/ping') return forEveryone['GET /api/ping'](); // whatever the method
    const endpoint = `${req.method} ${url}`;
    if (Object.hasOwn(forEveryone, endpoint)) return forEveryone[endpoint](request);
    const account = accounts.auth(token);
    if (!account) return LOGGED_OUT;
    if (Object.hasOwn(forAccounts, endpoint)) return forAccounts[endpoint](account, request);
    const characterUrl = req.method === 'DELETE' && url.match(CHARACTER_URL);
    return characterUrl ? deleteCharacter(account, characterUrl[1]) : NOT_FOUND;
  }

  // The dashboard's view of one character: an account's (by id, with the token) or a guest's (by its secret key).
  function summarise({ body, token }) {
    let key = null;
    if (token) {
      const account = accounts.auth(token);
      if (!account) return LOGGED_OUT;
      key = account.chars.find(char => char.id === body.char)?.key || null;
    } else if (saves.valid(body.key) && !accounts.isOwned(body.key)) {
      key = body.key;
    }
    const save = key && saves.load(key);
    if (!save) return NO_CHARACTER;
    return [200, { ...channels.list[0].sim.preview(save), online: playing.has(key) }];
  }

  // Moves this browser's guest characters into the account, with what is in their stashes.
  function claimGuests(account, { body }) {
    const claimed = [];
    const gone = [];
    for (const key of Array.isArray(body.keys) ? body.keys.slice(0, MAX_CLAIMED) : []) {
      if (!saves.valid(key)) continue;
      // already someone's, or never saved: of no use as a guest either
      if (accounts.isOwned(key) || !saves.load(key)) {
        gone.push(key);
      } else if (accounts.addChar(account, key)) {
        claimed.push(key);
        stashes.move(stashes.ownerOf(null, key), stashes.ownerOf(account));
      }
    }
    return [200, { claimed, gone, ...describeAccount(account) }];
  }

  function deleteCharacter(account, id) {
    const character = account.chars.find(char => char.id === id);
    if (!character) return NO_CHARACTER;
    if (playing.has(character.key)) return [409, { error: 'That character is playing right now.' }];
    accounts.removeChar(account, character.id);
    saves.remove(character.key);
    return [200, describeAccount(account)];
  }

  function describeAccount(account) {
    return {
      user: account.user,
      maxChars: accounts.MAX_CHARS,
      hasRecovery: accounts.hasRecovery(account),
      chars: account.chars.map(describeCharacter),
    };
  }

  function describeCharacter({ id, key }) {
    const save = saves.load(key);
    return {
      id,
      name: save?.name || '?',
      cls: save?.cls || 'warrior',
      level: save?.level || 1,
      look: save?.look | 0,
    };
  }
}

function orError(result, errorStatus = 400) {
  return [result.error ? errorStatus : 200, result];
}
