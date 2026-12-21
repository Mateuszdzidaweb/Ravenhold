// Character saves (in the database, server/db.js; before, data/saves/<hash>.json). The client keeps a random secret key
// per character; the row is keyed by the key's hash, so the database never holds the keys. The whole save is JSON; its
// name, class and level are columns too, to look players up, and so is what the leaderboard needs.
import { keyHash } from './db.js';
import { rankColumns } from './rank-columns.js';

export function createSaveStore(db) {
  // key hash → [account, char id] for a character not saved yet (its row comes with its first save)
  const pending = new Map();
  const valid = key => typeof key === 'string' && /^[A-Za-z0-9-]{16,64}$/.test(key);
  return {
    valid,
    load(key) {
      if (!valid(key)) return null;
      const r = db.get('SELECT data FROM characters WHERE key_hash = ?', keyHash(key));
      try {
        return r ? JSON.parse(r.data) : null;
      } catch {
        return null;
      }
    },
    remove(key) {
      if (valid(key)) db.run('DELETE FROM characters WHERE key_hash = ?', keyHash(key));
    },
    save(key, data) {
      if (!valid(key) || !data) return;
      const now = Date.now();
      const h = keyHash(key);
      const [acc, cid] = pending.get(h) || [null, null];
      const { xp, path } = rankColumns(data);
      try {
        db.run(
          `INSERT INTO characters (key_hash, account, char_id, name, cls, level, xp, path, data, created, updated)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT (key_hash) DO UPDATE SET name = excluded.name, cls = excluded.cls, level = excluded.level,
            xp = excluded.xp, path = excluded.path, data = excluded.data, updated = excluded.updated`,
          h,
          acc,
          cid,
          data.name || null,
          data.cls || null,
          data.level | 0,
          xp,
          path,
          JSON.stringify(data),
          now,
          now,
        );
        pending.delete(h);
      } catch (error) {
        console.error('save failed:', error.message);
      }
    },
    // the account a character belongs to (server/accounts.js addChar / removeChar)
    setAccount(key, user, charId) {
      if (!valid(key)) return;
      const h = keyHash(key);
      if (
        !db.run('UPDATE characters SET account = ?, char_id = ? WHERE key_hash = ?', user, charId, h).changes &&
        user
      ) {
        pending.set(h, [user, charId]);
      } else {
        pending.delete(h);
      }
    },
  };
}
