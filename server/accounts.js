// Player accounts: username + password, sessions, and which characters belong to whom. In the database (server/db.js;
// before, data/accounts/<username>.json and data/sessions.json):
//   accounts  user_lc → data { user, salt, hash, created, chars: [{ id, key }], email?, seen? }
//   sessions  sha256(token) → user_lc, exp
//   friends   a row each way (a, b)
// Passwords are hashed with scrypt (random salt per account) and never stored or logged.
// Session tokens are random 32-byte values; only their hash is kept on disk.
// A character's save key stays on the server; the browser only sees the character's public id.
// Forgotten password: there is no email, so each account gets a one-time recovery code
// (shown once, stored only as a scrypt hash). Using it sets a new password and issues a new code.
import crypto from 'node:crypto';

const USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const SESSION_DAYS = 30;
const MAX_CHARS = 8;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (pass, salt) =>
  new Promise((res, rej) => crypto.scrypt(pass, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? rej(e) : res(k))));

export function createAccounts(db, saves) {
  const write = a => {
    const { friends, ...d } = a;
    db.run(
      'INSERT INTO accounts (user_lc, data, created, updated) VALUES (?, ?, ?, ?) ON CONFLICT (user_lc) DO UPDATE SET data = excluded.data, updated = excluded.updated',
      a.user.toLowerCase(),
      JSON.stringify(d),
      a.created || Date.now(),
      Date.now(),
    );
  };
  const read = user => {
    if (!USER_RE.test(user || '')) return null;
    const r = db.get('SELECT data FROM accounts WHERE user_lc = ?', user.toLowerCase());
    try {
      return r ? JSON.parse(r.data) : null;
    } catch {
      return null;
    }
  };

  // sessions survive restarts (the table); the expired go now and then
  const dropOld = () => db.run('DELETE FROM sessions WHERE exp < ?', Date.now());
  dropOld();
  setInterval(dropOld, 3600e3).unref?.();

  // which save keys are owned by an account (so a stolen guest key can't be used to play someone's character)
  const owned = new Set();
  for (const r of db.all('SELECT data FROM accounts')) {
    try {
      for (const char of JSON.parse(r.data).chars || []) {
        owned.add(char.key);
      }
    } catch {}
  }

  // slow down password guessing: 8 failures per IP per 10 minutes
  const fails = new Map();
  const limited = ip => {
    const fail = fails.get(ip);
    return fail && fail.n >= 8 && Date.now() - fail.t < 600000;
  };
  const fail = ip => {
    const fail = fails.get(ip);
    if (!fail || Date.now() - fail.t > 600000) fails.set(ip, { n: 1, t: Date.now() });
    else fail.n++;
  };

  // recovery codes: 20 characters from an alphabet without look-alikes, shown as 4 groups of 5
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => {
    const b = crypto.randomBytes(20);
    let c = '';
    for (let index = 0; index < 20; index++) {
      c += ALPHA[b[index] % 32];
    }
    return c.match(/.{5}/g).join('-');
  };
  const normCode = c =>
    typeof c === 'string'
      ? c
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 40)
      : '';
  async function setRecovery(a) {
    const code = newCode();
    a.rcSalt = crypto.randomBytes(16).toString('hex');
    a.rcHash = (await scrypt(normCode(code), a.rcSalt)).toString('hex');
    return code;
  }
  async function setPassword(a, pass) {
    a.salt = crypto.randomBytes(16).toString('hex');
    a.hash = (await scrypt(pass, a.salt)).toString('hex');
  }
  const badPass = p => typeof p !== 'string' || p.length < 8 || p.length > 200;
  async function checkPass(a, pass) {
    const k = await scrypt(typeof pass === 'string' ? pass.slice(0, 200) : '', a.salt);
    return crypto.timingSafeEqual(k, Buffer.from(a.hash, 'hex'));
  }
  function endSessions(user) {
    db.run('DELETE FROM sessions WHERE user_lc = ?', user.toLowerCase());
  }

  function newSession(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    db.run(
      'INSERT INTO sessions (token_hash, user_lc, exp) VALUES (?, ?, ?)',
      sha(token),
      user.toLowerCase(),
      Date.now() + SESSION_DAYS * 864e5,
    );
    return token;
  }

  return {
    USER_RE,
    MAX_CHARS,
    isOwned: key => owned.has(key),
    async register(user, pass, ip, email) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!USER_RE.test(user || '')) return { error: 'Username: 3–16 letters, numbers or _.' };
      if (badPass(pass)) return { error: 'Password: at least 8 characters.' };
      email = typeof email === 'string' ? email.trim().slice(0, 120) : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { error: "That email address doesn't look right." };
      }
      if (read(user)) {
        fail(ip);
        return { error: 'That username is taken.' };
      }
      // the email is only kept (optional), for account recovery later; nothing is sent
      const a = { user, created: Date.now(), chars: [], ...(email ? { email } : {}) };
      await setPassword(a, pass);
      const code = await setRecovery(a);
      write(a);
      return { user, token: newSession(user), recovery: code };
    },
    async login(user, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      const a = read(user);
      // hash even for unknown users so the response time doesn't reveal which usernames exist
      const k = await scrypt(typeof pass === 'string' ? pass.slice(0, 200) : '', a ? a.salt : 'x'.repeat(32));
      if (!a || !crypto.timingSafeEqual(k, Buffer.from(a.hash, 'hex'))) {
        fail(ip);
        return { error: 'Wrong username or password.' };
      }
      fails.delete(ip);
      return { user: a.user, token: newSession(a.user) };
    },
    // logged in: change password (needs the current one). Signs out every other device.
    async changePassword(a, old, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!(await checkPass(a, old))) {
        fail(ip);
        return { error: 'Your current password is wrong.' };
      }
      if (badPass(pass)) return { error: 'New password: at least 8 characters.' };
      await setPassword(a, pass);
      this.store(a);
      endSessions(a.user);
      return { user: a.user, token: newSession(a.user) };
    },
    // logged in: replace the recovery code (needs the password); the old code stops working
    async newRecovery(a, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!(await checkPass(a, pass))) {
        fail(ip);
        return { error: 'Your password is wrong.' };
      }
      const code = await setRecovery(a);
      this.store(a);
      return { recovery: code };
    },
    // forgot password: username + recovery code -> new password, a fresh recovery code, every device signed out
    async reset(user, code, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      const a = read(user);
      const c = normCode(code);
      const k = await scrypt(c, a?.rcSalt || 'x'.repeat(32));
      if (!a || !a.rcHash || c.length !== 20 || !crypto.timingSafeEqual(k, Buffer.from(a.rcHash, 'hex'))) {
        fail(ip);
        return { error: "That username and recovery code don't match." };
      }
      if (badPass(pass)) return { error: 'New password: at least 8 characters.' };
      fails.delete(ip);
      await setPassword(a, pass);
      const fresh = await setRecovery(a);
      this.store(a);
      endSessions(a.user);
      return { user: a.user, token: newSession(a.user), recovery: fresh };
    },
    logoutAll(a) {
      endSessions(a.user);
    },
    hasRecovery: a => !!a.rcHash,
    logout(token) {
      if (typeof token === 'string' && token.length <= 100) {
        db.run('DELETE FROM sessions WHERE token_hash = ?', sha(token));
      }
    },
    // token -> account (or null)
    auth(token) {
      if (typeof token !== 'string' || token.length > 100) return null;
      const s = db.get('SELECT user_lc, exp FROM sessions WHERE token_hash = ?', sha(token));
      if (!s || s.exp < Date.now()) return null;
      return read(s.user_lc);
    },
    store(a) {
      write(a);
    },
    addChar(a, key) {
      if (a.chars.length >= MAX_CHARS) return null;
      const id = crypto.randomBytes(6).toString('hex');
      db.tx(() => {
        a.chars.push({ id, key });
        this.store(a);
        saves.setAccount(key, a.user.toLowerCase(), id);
      });
      owned.add(key);
      return id;
    },
    // friends (server/friends.js): usernames (lower case), always both ways: a row each way in `friends`
    friendsOf(user) {
      return db.all('SELECT b FROM friends WHERE a = ? ORDER BY since', String(user).toLowerCase()).map(r => r.b);
    },
    seenAs(user) {
      return read(user)?.seen || null;
    }, // the character last played: { name, cls, lv }
    setSeen(user, seen) {
      const a = read(user);
      if (a) {
        a.seen = seen;
        this.store(a);
      }
    },
    befriend(u1, u2, max) {
      return db.tx(() => {
        const a = read(u1);
        const b = read(u2);
        if (!a || !b) return 'gone';
        const k1 = a.user.toLowerCase();
        const k2 = b.user.toLowerCase();
        const n = u => db.get('SELECT COUNT(*) AS n FROM friends WHERE a = ?', u).n;
        if (db.get('SELECT 1 AS x FROM friends WHERE a = ? AND b = ?', k1, k2)) return 'already';
        if (n(k1) >= max || n(k2) >= max) return 'full';
        const now = Date.now();
        db.run('INSERT INTO friends (a, b, since) VALUES (?, ?, ?), (?, ?, ?)', k1, k2, now, k2, k1, now);
        return null;
      });
    },
    unfriend(u1, u2) {
      const x = String(u1).toLowerCase();
      const y = String(u2).toLowerCase();
      db.run('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', x, y, y, x);
    },
    removeChar(a, id) {
      const char = a.chars.find(x => x.id === id);
      if (!char) return null;
      db.tx(() => {
        a.chars = a.chars.filter(x => x !== char);
        this.store(a);
        saves.setAccount(char.key, null, null);
      });
      owned.delete(char.key);
      return char.key;
    },
  };
}
