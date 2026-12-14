// Player accounts: username + password, sessions, and which characters belong to whom.
//   data/accounts/<username>.json  { user, salt, hash, created, chars: [{ id, key }] }
//   data/sessions.json             { <sha256(token)>: { user, exp } }
// Passwords are hashed with scrypt (random salt per account) and never stored or logged.
// Session tokens are random 32-byte values; only their hash is kept on disk.
// A character's save key stays on the server; the browser only sees the character's public id.
// Forgotten password: there is no email, so each account gets a one-time recovery code
// (shown once, stored only as a scrypt hash). Using it sets a new password and issues a new code.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const SESSION_DAYS = 30, MAX_CHARS = 8;
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
const scrypt = (pass, salt) => new Promise((res, rej) => crypto.scrypt(pass, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => e ? rej(e) : res(k)));

export function createAccounts(dir) {
  const accDir = path.join(dir, 'accounts'), sessFile = path.join(dir, 'sessions.json');
  fs.mkdirSync(accDir, { recursive: true });
  const write = (f, data) => { const tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(data)); fs.renameSync(tmp, f); };
  const accFile = user => path.join(accDir, user.toLowerCase() + '.json');
  const read = user => { if (!USER_RE.test(user || '')) return null; try { return JSON.parse(fs.readFileSync(accFile(user), 'utf8')); } catch { return null; } };

  // sessions survive restarts
  let sessions = {}; try { sessions = JSON.parse(fs.readFileSync(sessFile, 'utf8')); } catch {}
  const saveSessions = () => { const now = Date.now(); for (const k in sessions) if (sessions[k].exp < now) delete sessions[k]; write(sessFile, sessions); };

  // which save keys are owned by an account (so a stolen guest key can't be used to play someone's character)
  const owned = new Set();
  for (const f of fs.readdirSync(accDir)) if (f.endsWith('.json')) { try { for (const c of JSON.parse(fs.readFileSync(path.join(accDir, f), 'utf8')).chars || []) owned.add(c.key); } catch {} }

  // slow down password guessing: 8 failures per IP per 10 minutes
  const fails = new Map();
  const limited = ip => { const f = fails.get(ip); return f && f.n >= 8 && Date.now() - f.t < 600000; };
  const fail = ip => { const f = fails.get(ip); if (!f || Date.now() - f.t > 600000) fails.set(ip, { n: 1, t: Date.now() }); else f.n++; };

  // recovery codes: 20 characters from an alphabet without look-alikes, shown as 4 groups of 5
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const newCode = () => { const b = crypto.randomBytes(20); let c = ''; for (let i = 0; i < 20; i++) c += ALPHA[b[i] % 32]; return c.match(/.{5}/g).join('-'); };
  const normCode = c => typeof c === 'string' ? c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 40) : '';
  async function setRecovery(a) { const code = newCode(); a.rcSalt = crypto.randomBytes(16).toString('hex'); a.rcHash = (await scrypt(normCode(code), a.rcSalt)).toString('hex'); return code; }
  async function setPassword(a, pass) { a.salt = crypto.randomBytes(16).toString('hex'); a.hash = (await scrypt(pass, a.salt)).toString('hex'); }
  const badPass = p => typeof p !== 'string' || p.length < 8 || p.length > 200;
  async function checkPass(a, pass) { const k = await scrypt(typeof pass === 'string' ? pass.slice(0, 200) : '', a.salt); return crypto.timingSafeEqual(k, Buffer.from(a.hash, 'hex')); }
  function endSessions(user) { user = user.toLowerCase(); for (const k in sessions) if (sessions[k].user === user) delete sessions[k]; saveSessions(); }

  function newSession(user) {
    const token = crypto.randomBytes(32).toString('base64url');
    sessions[sha(token)] = { user: user.toLowerCase(), exp: Date.now() + SESSION_DAYS * 864e5 }; saveSessions();
    return token;
  }

  return {
    USER_RE, MAX_CHARS,
    isOwned: key => owned.has(key),
    async register(user, pass, ip, email) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!USER_RE.test(user || '')) return { error: 'Username: 3–16 letters, numbers or _.' };
      if (badPass(pass)) return { error: 'Password: at least 8 characters.' };
      email = typeof email === 'string' ? email.trim().slice(0, 120) : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'That email address doesn\'t look right.' };
      if (read(user)) { fail(ip); return { error: 'That username is taken.' }; }
      const a = { user, created: Date.now(), chars: [], ...(email ? { email } : {}) };   // the email is only kept (optional), for account recovery later; nothing is sent
      await setPassword(a, pass); const code = await setRecovery(a);
      write(accFile(user), a);
      return { user, token: newSession(user), recovery: code };
    },
    async login(user, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      const a = read(user);
      // hash even for unknown users so the response time doesn't reveal which usernames exist
      const k = await scrypt(typeof pass === 'string' ? pass.slice(0, 200) : '', a ? a.salt : 'x'.repeat(32));
      if (!a || !crypto.timingSafeEqual(k, Buffer.from(a.hash, 'hex'))) { fail(ip); return { error: 'Wrong username or password.' }; }
      fails.delete(ip);
      return { user: a.user, token: newSession(a.user) };
    },
    // logged in: change password (needs the current one). Signs out every other device.
    async changePassword(a, old, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!await checkPass(a, old)) { fail(ip); return { error: 'Your current password is wrong.' }; }
      if (badPass(pass)) return { error: 'New password: at least 8 characters.' };
      await setPassword(a, pass); this.store(a); endSessions(a.user);
      return { user: a.user, token: newSession(a.user) };
    },
    // logged in: replace the recovery code (needs the password); the old code stops working
    async newRecovery(a, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      if (!await checkPass(a, pass)) { fail(ip); return { error: 'Your password is wrong.' }; }
      const code = await setRecovery(a); this.store(a); return { recovery: code };
    },
    // forgot password: username + recovery code -> new password, a fresh recovery code, every device signed out
    async reset(user, code, pass, ip) {
      if (limited(ip)) return { error: 'Too many attempts. Try again in a few minutes.' };
      const a = read(user), c = normCode(code);
      const k = await scrypt(c, a?.rcSalt || 'x'.repeat(32));
      if (!a || !a.rcHash || c.length !== 20 || !crypto.timingSafeEqual(k, Buffer.from(a.rcHash, 'hex'))) { fail(ip); return { error: 'That username and recovery code don\'t match.' }; }
      if (badPass(pass)) return { error: 'New password: at least 8 characters.' };
      fails.delete(ip);
      await setPassword(a, pass); const fresh = await setRecovery(a); this.store(a); endSessions(a.user);
      return { user: a.user, token: newSession(a.user), recovery: fresh };
    },
    logoutAll(a) { endSessions(a.user); },
    hasRecovery: a => !!a.rcHash,
    logout(token) { if (typeof token === 'string' && sessions[sha(token)]) { delete sessions[sha(token)]; saveSessions(); } },
    // token -> account (or null)
    auth(token) {
      if (typeof token !== 'string' || token.length > 100) return null;
      const s = sessions[sha(token)]; if (!s || s.exp < Date.now()) return null;
      return read(s.user);
    },
    store(a) { write(accFile(a.user), a); },
    addChar(a, key) {
      if (a.chars.length >= MAX_CHARS) return null;
      const id = crypto.randomBytes(6).toString('hex');
      a.chars.push({ id, key }); owned.add(key); this.store(a); return id;
    },
    // friends (14 Dec 2026, server/friends.js): a list of usernames (lower case) on each account, always both ways.
    // Read fresh and written at once, so a change can't be lost to an older copy of the account held elsewhere.
    friendsOf(user) { return read(user)?.friends || []; },
    seenAs(user) { return read(user)?.seen || null; },   // the character last played: { name, cls, lv }
    setSeen(user, seen) { const a = read(user); if (a) { a.seen = seen; this.store(a); } },
    befriend(u1, u2, max) {
      const a = read(u1), b = read(u2); if (!a || !b) return 'gone';
      a.friends ||= []; b.friends ||= []; const k1 = a.user.toLowerCase(), k2 = b.user.toLowerCase();
      if (a.friends.includes(k2)) return 'already';
      if (a.friends.length >= max || b.friends.length >= max) return 'full';
      a.friends.push(k2); b.friends.push(k1); this.store(a); this.store(b); return null;
    },
    unfriend(u1, u2) {
      for (const [x, y] of [[u1, u2], [u2, u1]]) { const a = read(x); if (a?.friends?.includes(y)) { a.friends = a.friends.filter(f => f !== y); this.store(a); } }
    },
    removeChar(a, id) {
      const c = a.chars.find(x => x.id === id); if (!c) return null;
      a.chars = a.chars.filter(x => x !== c); owned.delete(c.key); this.store(a); return c.key;
    },
  };
}
