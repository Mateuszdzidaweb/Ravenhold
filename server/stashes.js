// Stashes (in the database, server/db.js; before, data/stashes/<hash>.json), one per owner: an account ('a:<user>',
// shared by all its characters) or a guest character ('g:<save key>', its own). The row is keyed by a hash of the
// owner, so the database never reveals usernames or save keys.
import crypto from 'node:crypto';

export function createStashStore(db) {
  const h = owner => crypto.createHash('sha256').update(owner).digest('hex').slice(0, 40);
  return {
    load(owner) {
      const r = db.get('SELECT data FROM stashes WHERE owner_hash = ?', h(owner));
      try {
        return r ? JSON.parse(r.data) : null;
      } catch {
        return null;
      }
    },
    save(owner, st) {
      try {
        db.run(
          'INSERT INTO stashes (owner_hash, data, updated) VALUES (?, ?, ?) ON CONFLICT (owner_hash) DO UPDATE SET data = excluded.data, updated = excluded.updated',
          h(owner),
          JSON.stringify({ v: 1, tabs: st.tabs, savedAt: Date.now() }),
          Date.now(),
        );
      } catch (error) {
        console.error('stash save failed:', error.message);
      }
    },
    remove(owner) {
      db.run('DELETE FROM stashes WHERE owner_hash = ?', h(owner));
    },
  };
}
