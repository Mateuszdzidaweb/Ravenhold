// Player accounts: a username and a password, and the characters that belong to it. In the database (server/db.js),
// table `accounts`: the username in lower case -> { user, salt, hash, rcSalt, rcHash, created, chars, email?, seen? }.
//   chars  [{ id, key }]: the key opens the character's save and stays on the server; the browser only sees the id
//   rc…    the recovery code: there is no email, so each account gets one, and using it makes a new one
//   seen   the character last played, for their friends: { name, cls, lv }
import crypto from 'node:crypto';
import { createFriendships } from './accounts/friendships.js';
import { createGuessLimit } from './accounts/guess-limit.js';
import { createRecoveryCode, hashSecret, isGoodPassword, isPassword, isRecoveryCode } from './accounts/secrets.js';
import { createSessions } from './accounts/sessions.js';

const USERNAME = /^[A-Za-z0-9_]{3,16}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LONGEST_EMAIL = 120;
const MAX_CHARS = 8;

const TOO_MANY = { error: 'Too many attempts. Try again in a few minutes.' };
const WRONG_LOGIN = { error: 'Wrong username or password.' };
const WRONG_CODE = { error: "That username and recovery code don't match." };
const BAD_NEW_PASSWORD = { error: 'New password: at least 8 characters.' };

const WRITE = `INSERT INTO accounts (user_lc, data, created, updated) VALUES (?, ?, ?, ?)
  ON CONFLICT (user_lc) DO UPDATE SET data = excluded.data, updated = excluded.updated`;

export function createAccounts(db, saves) {
  const sessions = createSessions(db);
  const guesses = createGuessLimit();
  const friendships = createFriendships(db);
  // the keys of characters on accounts, so that a stolen guest key can't be used to play someone's
  const ownedKeys = new Set(readAll().flatMap(({ chars }) => chars.map(({ key }) => key)));

  function readAll() {
    const accounts = db.all('SELECT data FROM accounts').map(({ data }) => parseAccount(data));
    return accounts.filter(account => account?.chars);
  }

  function read(user) {
    if (!USERNAME.test(user || '')) return null;
    const row = db.get('SELECT data FROM accounts WHERE user_lc = ?', user.toLowerCase());
    return row ? parseAccount(row.data) : null;
  }

  function write(account) {
    const now = Date.now();
    db.run(WRITE, account.user.toLowerCase(), JSON.stringify(account), account.created || now, now);
  }

  async function setPassword(account, password) {
    Object.assign(account, await hashSecret(password));
  }

  // Returns the code, to show once.
  async function setRecoveryCode(account) {
    const { code, salt, hash } = await createRecoveryCode();
    Object.assign(account, { rcSalt: salt, rcHash: hash });
    return code;
  }

  function failGuess(address, answer) {
    guesses.addFailure(address);
    return answer;
  }

  // The four below answer the browser: { user, token, … } or { error }.

  async function register(user, password, address, typedEmail) {
    if (guesses.isBlocked(address)) return TOO_MANY;
    if (!USERNAME.test(user || '')) return { error: 'Username: 3–16 letters, numbers or _.' };
    if (!isGoodPassword(password)) return { error: 'Password: at least 8 characters.' };
    const email = typeof typedEmail === 'string' ? typedEmail.trim().slice(0, LONGEST_EMAIL) : '';
    if (email && !EMAIL.test(email)) return { error: "That email address doesn't look right." };
    if (read(user)) return failGuess(address, { error: 'That username is taken.' });

    // the email is only kept, for account recovery later: nothing is sent to it
    const account = { user, created: Date.now(), chars: [], ...(email && { email }) };
    await setPassword(account, password);
    const recovery = await setRecoveryCode(account);
    write(account);
    return { user, token: sessions.start(user), recovery };
  }

  async function login(user, password, address) {
    if (guesses.isBlocked(address)) return TOO_MANY;
    const account = read(user);
    if (!(await isPassword(password, account))) return failGuess(address, WRONG_LOGIN);
    guesses.forget(address);
    return { user: account.user, token: sessions.start(account.user) };
  }

  // Logs out every other device.
  async function changePassword(account, oldPassword, password, address) {
    if (guesses.isBlocked(address)) return TOO_MANY;
    if (!(await isPassword(oldPassword, account))) {
      return failGuess(address, { error: 'Your current password is wrong.' });
    }
    if (!isGoodPassword(password)) return BAD_NEW_PASSWORD;
    await setPassword(account, password);
    write(account);
    sessions.endAll(account.user);
    return { user: account.user, token: sessions.start(account.user) };
  }

  // Forgotten password. Logs out every device.
  async function reset(user, code, password, address) {
    if (guesses.isBlocked(address)) return TOO_MANY;
    const account = read(user);
    if (!(await isRecoveryCode(code, account))) return failGuess(address, WRONG_CODE);
    if (!isGoodPassword(password)) return BAD_NEW_PASSWORD;
    guesses.forget(address);
    await setPassword(account, password);
    const recovery = await setRecoveryCode(account);
    write(account);
    sessions.endAll(account.user);
    return { user: account.user, token: sessions.start(account.user), recovery };
  }

  // Replaces the recovery code: the old one stops working. Returns { recovery } or { error }.
  async function newRecovery(account, password, address) {
    if (guesses.isBlocked(address)) return TOO_MANY;
    if (!(await isPassword(password, account))) return failGuess(address, { error: 'Your password is wrong.' });
    const recovery = await setRecoveryCode(account);
    write(account);
    return { recovery };
  }

  // Returns the new character's id, or null when the account is full.
  function addChar(account, key) {
    if (account.chars.length >= MAX_CHARS) return null;
    const id = crypto.randomBytes(6).toString('hex');
    db.tx(() => {
      account.chars.push({ id, key });
      write(account);
      saves.setAccount(key, account.user.toLowerCase(), id);
    });
    ownedKeys.add(key);
    return id;
  }

  function removeChar(account, id) {
    const character = account.chars.find(char => char.id === id);
    if (!character) return;
    db.tx(() => {
      account.chars = account.chars.filter(char => char !== character);
      write(account);
      saves.setAccount(character.key, null, null);
    });
    ownedKeys.delete(character.key);
  }

  function setSeen(user, seen) {
    const account = read(user);
    if (account) write({ ...account, seen });
  }

  return {
    MAX_CHARS,
    register,
    login,
    changePassword,
    reset,
    newRecovery,
    hasRecovery: account => !!account.rcHash,
    auth: token => read(sessions.getUser(token)), // the account a login belongs to, or null
    logout: sessions.end,
    logoutAll: account => sessions.endAll(account.user),
    addChar,
    removeChar,
    isOwned: key => ownedKeys.has(key),
    setSeen,
    seenAs: user => read(user)?.seen || null,
    friendsOf: friendships.listFriends,
    befriend: friendships.befriend,
    unfriend: friendships.unfriend,
  };
}

function parseAccount(data) {
  try {
    return JSON.parse(data);
  } catch {
    console.warn('accounts: one is unreadable, so nobody can log in to it');
    return null;
  }
}
