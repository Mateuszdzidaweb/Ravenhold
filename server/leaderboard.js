// The leaderboard: every character on this server, by level and then by experience towards the next one. Ties go to
// the older character. The top of the list is the same for everyone and is read from the database at most once every
// LIST_LIFETIME; each player also gets their own place, however far down it is.
import { keyHash } from './db.js';

const LIST_SIZE = 100;
const LIST_LIFETIME = 30_000; // milliseconds
const ASK_AGAIN_AFTER = 2_000; // milliseconds before the same player's next question is answered

// Counting must be answered by the index on (level, xp, created) alone: this runs on the game's own thread, and
// reading the rows themselves, with their whole saves, took 50 ms for 50,000 characters.
const COUNT_AHEAD = `SELECT
  (SELECT COUNT(*) FROM characters WHERE (level, xp) > (:level, :xp)) +
  (SELECT COUNT(*) FROM characters WHERE level = :level AND xp = :xp AND created < :created) AS ahead`;
const COLUMNS = 'key_hash, name, cls, level, xp, path, created';

export function createLeaderboard({ db, onlineKeys, now = Date.now }) {
  let top = { rows: [], total: 0, readAt: -Infinity };

  function readTop() {
    if (now() - top.readAt < LIST_LIFETIME) return top;
    const characters = db.all(
      `SELECT ${COLUMNS} FROM characters ORDER BY level DESC, xp DESC, created LIMIT ${LIST_SIZE}`,
    );
    const online = new Set([...onlineKeys()].map(keyHash));
    top = {
      rows: characters.map((character, index) => rowOf(character, index + 1, online.has(character.key_hash))),
      hashes: characters.map(character => character.key_hash),
      total: db.get('SELECT COUNT(*) AS total FROM characters').total,
      readAt: now(),
    };
    return top;
  }

  // A player in the list is shown as the list has them, so the two never disagree.
  function placeOf(saveKey) {
    if (!saveKey) return null;
    const hash = keyHash(saveKey);
    const { rows, hashes } = readTop();
    const index = hashes.indexOf(hash);
    if (index >= 0) return rows[index];

    const character = db.get(`SELECT ${COLUMNS} FROM characters WHERE key_hash = ?`, hash);
    if (!character) return null;
    const { level, xp, created } = character;
    const { ahead } = db.get(COUNT_AHEAD, { level, xp, created });
    return rowOf(character, ahead + 1, true);
  }

  return {
    handle(ws) {
      if (now() - (ws.askedRanksAt ?? -Infinity) < ASK_AGAIN_AFTER) return;
      ws.askedRanksAt = now();
      const { rows, total } = readTop();
      ws.send(JSON.stringify({ t: 'ranks', rows, total, mine: placeOf(ws.saveKey) }));
    },
  };
}

// Only what any player may see: never the save's key or its hash, nor the account it belongs to.
function rowOf(character, rank, isOnline) {
  const { name, cls, level, path } = character;
  return { rank, name, cls, level, paths: path ? path.split(',') : [], online: isOnline };
}
