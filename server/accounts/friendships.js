// Which accounts are friends (the `friends` table): always both ways, a row each way, by username in lower case.
const toKey = user => String(user).toLowerCase();

export function createFriendships(db) {
  const countFriends = user => db.get('SELECT COUNT(*) AS count FROM friends WHERE a = ?', user).count;
  const areFriends = (user, other) => !!db.get('SELECT 1 AS found FROM friends WHERE a = ? AND b = ?', user, other);

  return {
    listFriends(user) {
      return db.all('SELECT b AS friend FROM friends WHERE a = ? ORDER BY since', toKey(user)).map(row => row.friend);
    },
    // Two accounts that exist. Returns why not ('already' or 'full'), or null.
    befriend(user, other, mostFriends) {
      const a = toKey(user);
      const b = toKey(other);
      return db.tx(() => {
        if (areFriends(a, b)) return 'already';
        if (countFriends(a) >= mostFriends || countFriends(b) >= mostFriends) return 'full';
        const now = Date.now();
        db.run('INSERT INTO friends (a, b, since) VALUES (?, ?, ?), (?, ?, ?)', a, b, now, b, a, now);
        return null;
      });
    },
    unfriend(user, other) {
      const a = toKey(user);
      const b = toKey(other);
      db.run('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', a, b, b, a);
    },
  };
}
