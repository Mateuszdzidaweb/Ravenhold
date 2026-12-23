// Player accounts: a username and a password, and the characters that belong to it. In the database (server/db.js),
// table `accounts`: the username in lower case -> { user, salt, hash, rcSalt, rcHash, created, chars, email?, seen? }.
//   chars  [{ id, key }]: the key opens the character's save and stays on the server; the browser only sees the id
//   rc…    the recovery code: there is no email, so each account gets one, and using it makes a new one
//   seen   the character last played, for their friends: { name, cls, lv }
import crypto from 'node:crypto';
import { createFriendships } from './accounts/friendships.js';
import { createGuessLimit } from './accounts/guess-limit.js';
import { createRecoveryCode, hashPassword, isGoodPassword, isPassword, isRecoveryCode } from './accounts/secrets.js';
import { createSessions } from './accounts/sessions.js';

const USERNAME = /^[A-Za-z0-9_]{3,16}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LONGEST_EMAIL = 120;
const MAX_CHARS = 8;

const TOO_MANY = { error: 'Too many attempts. Try again in a few minutes.' };
const NAME_TAKEN = { error: 'That username is taken.' };
const WRONG_LOGIN = { error: 'Wrong username or password.' };
const WRONG_CODE = { error: "That username and recovery code don't match." };
const WRONG_CURRENT = { error: 'Your current password is wrong.' };
const CHANGED_ELSEWHERE = { error: 'Your account was changed a moment ago. Please try again.' };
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

  // Making a hash takes a moment, in which the account may have got a new character, or another password from another
  // window. So the new secrets go into the account as it is now, and only if its old ones are still the same.
  function changeSecrets(account, secrets) {
    const current = read(account.user);
    if (current.hash !== account.hash || current.rcHash !== account.rcHash) return false;
    write({ ...current, ...secrets });
    return true;
  }

  function failGuess(address, answer) {
    guesses.addFailure(address);
    return answer;
  }

  // `attempt` answers the browser: { user, token, … } or { error }.
  function guard(address, attempt) {
    return guesses.isBlocked(address) ? TOO_MANY : guesses.whileChecking(address, attempt);
  }

  const register = (user, password, address, typedEmail) =>
    guard(address, async () => {
      if (!USERNAME.test(user || '')) return { error: 'Username: 3–16 letters, numbers or _.' };
      if (!isGoodPassword(password)) return { error: 'Password: at least 8 characters.' };
      const email = typeof typedEmail === 'string' ? typedEmail.trim().slice(0, LONGEST_EMAIL) : '';
      if (email && !EMAIL.test(email)) return { error: "That email address doesn't look right." };
      if (read(user)) return failGuess(address, NAME_TAKEN);

      const passwordSecrets = await hashPassword(password);
      const { code, secrets: codeSecrets } = await createRecoveryCode();
      if (read(user)) return failGuess(address, NAME_TAKEN); // someone was quicker
      // the email is only kept, for account recovery later: nothing is sent to it
      write({ user, created: Date.now(), chars: [], ...(email && { email }), ...passwordSecrets, ...codeSecrets });
      return { user, token: sessions.start(user), recovery: code };
    });

  const login = (user, password, address) =>
    guard(address, async () => {
      const account = read(user);
      if (!(await isPassword(password, account))) return failGuess(address, WRONG_LOGIN);
      guesses.forget(address);
      return { user: account.user, token: sessions.start(account.user) };
    });

  // Logs out every other device.
  const changePassword = (account, oldPassword, password, address) =>
    guard(address, async () => {
      if (!(await isPassword(oldPassword, account))) return failGuess(address, WRONG_CURRENT);
      if (!isGoodPassword(password)) return BAD_NEW_PASSWORD;
      if (!changeSecrets(account, await hashPassword(password))) return CHANGED_ELSEWHERE;
      return startAgain(account);
    });

  // Forgotten password: a new one, and a new code.
  const reset = (user, code, password, address) =>
    guard(address, async () => {
      const account = read(user);
      if (!(await isRecoveryCode(code, account))) return failGuess(address, WRONG_CODE);
      if (!isGoodPassword(password)) return BAD_NEW_PASSWORD;
      guesses.forget(address);
      const passwordSecrets = await hashPassword(password);
      const { code: recovery, secrets: codeSecrets } = await createRecoveryCode();
      if (!changeSecrets(account, { ...passwordSecrets, ...codeSecrets })) return CHANGED_ELSEWHERE;
      return { ...startAgain(account), recovery };
    });

  // Replaces the recovery code: the old one stops working.
  const newRecovery = (account, password, address) =>
    guard(address, async () => {
      if (!(await isPassword(password, account))) return failGuess(address, { error: 'Your password is wrong.' });
      const { code, secrets } = await createRecoveryCode();
      return changeSecrets(account, secrets) ? { recovery: code } : CHANGED_ELSEWHERE;
    });

  // Logged out on every device, and in again here.
  function startAgain({ user }) {
    sessions.endAll(user);
    return { user, token: sessions.start(user) };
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
