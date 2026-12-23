// Who is logged in. The browser keeps a random token; the database only its hash (the `sessions` table), so sessions
// outlive a restart of the server.
import crypto from 'node:crypto';

const DAY = 86400000; // milliseconds
const LIFETIME = 30 * DAY;
const CLEAN_EVERY = 3600_000; // milliseconds
const LONGEST_TOKEN = 100;

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
const isToken = token => typeof token === 'string' && token.length <= LONGEST_TOKEN;

export function createSessions(db) {
  const dropExpired = () => db.run('DELETE FROM sessions WHERE exp < ?', Date.now());
  dropExpired();
  setInterval(dropExpired, CLEAN_EVERY).unref?.();

  return {
    // Returns the new session's token.
    start(user) {
      const token = crypto.randomBytes(32).toString('base64url');
      const expiresAt = Date.now() + LIFETIME;
      db.run(
        'INSERT INTO sessions (token_hash, user_lc, exp) VALUES (?, ?, ?)',
        hashToken(token),
        user.toLowerCase(),
        expiresAt,
      );
      return token;
    },
    // The username, in lower case, or null.
    getUser(token) {
      if (!isToken(token)) return null;
      const session = db.get('SELECT user_lc, exp FROM sessions WHERE token_hash = ?', hashToken(token));
      return session && session.exp >= Date.now() ? session.user_lc : null;
    },
    end(token) {
      if (isToken(token)) db.run('DELETE FROM sessions WHERE token_hash = ?', hashToken(token));
    },
    endAll(user) {
      db.run('DELETE FROM sessions WHERE user_lc = ?', user.toLowerCase());
    },
  };
}
