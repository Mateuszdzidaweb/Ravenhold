// The game's database (docs/design/tech.md). One SQLite file, data/ravenhold.db, through Node's own SQLite
// (node:sqlite, Node 22.13+; nothing to install). Everything the server keeps lives here: accounts and their sessions,
// characters, stashes, friends and the market board. Only this file talks to SQLite (server/saves.js, stashes.js,
// accounts.js and market.js go through it), so moving to PostgreSQL later, for several servers on separate machines,
// stays in one place.
// - Characters keep their whole save as JSON (`data`), so new game features need no new columns; name, class, level and
//   account are columns as well, to look players up. They're keyed by a hash of the character's secret save key, as the
//   save files were (the key itself never reaches the database, except in its account's list of characters).
// - tx(fn): fn's writes land together or not at all. A market sale (the listing, the seller's takings, the buyer's
// save) and a trade (both players' saves) are each one transaction, so a crash halfway can't duplicate or lose an item.
//   Transactions nest (the inner ones join the outer).
// - WAL mode: reads don't wait for writes; `synchronous = NORMAL` keeps a write to about a tenth of a millisecond.
// - The first time, the JSON files of before (data/saves, data/stashes, data/accounts, data/sessions.json,
//   data/market.json) are copied in. They're left where they are, untouched, as a backup.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { rankColumns } from './rank-columns.js';

const SCHEMA = 2;

const TABLES = `
  CREATE TABLE IF NOT EXISTS characters (key_hash TEXT PRIMARY KEY, account TEXT, char_id TEXT, name TEXT, cls TEXT, level INTEGER, xp INTEGER, path TEXT, data TEXT NOT NULL, created INTEGER, updated INTEGER);
  CREATE INDEX IF NOT EXISTS characters_rank ON characters (level DESC, xp DESC, created);
  CREATE INDEX IF NOT EXISTS characters_name ON characters (name COLLATE NOCASE);
  CREATE INDEX IF NOT EXISTS characters_account ON characters (account);
  CREATE TABLE IF NOT EXISTS accounts (user_lc TEXT PRIMARY KEY, data TEXT NOT NULL, created INTEGER, updated INTEGER);
  CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_lc TEXT NOT NULL, exp INTEGER NOT NULL);
  CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_lc);
  CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, since INTEGER, PRIMARY KEY (a, b));
  CREATE TABLE IF NOT EXISTS stashes (owner_hash TEXT PRIMARY KEY, data TEXT NOT NULL, updated INTEGER);
  CREATE TABLE IF NOT EXISTS market_listings (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, who TEXT, price INTEGER NOT NULL, at INTEGER NOT NULL, item TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS market_owner ON market_listings (owner);
  CREATE TABLE IF NOT EXISTS market_owed (owner TEXT PRIMARY KEY, name TEXT, gold INTEGER NOT NULL DEFAULT 0, items TEXT NOT NULL DEFAULT '[]');
`;

export function openDb(
  dataDir,
  { file = path.join(dataDir, 'ravenhold.db'), saveDir = path.join(dataDir, 'saves') } = {},
) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const databaseSync = new DatabaseSync(file);
  databaseSync.exec(
    'PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON;',
  );
  const cache = new Map();
  const q = sql => {
    let s = cache.get(sql);
    if (!s) {
      s = databaseSync.prepare(sql);
      cache.set(sql, s);
    }
    return s;
  };
  let depth = 0;
  function tx(fn) {
    if (depth) {
      depth++;
      try {
        return fn();
      } finally {
        depth--;
      }
    }
    databaseSync.exec('BEGIN IMMEDIATE');
    depth = 1;
    try {
      const r = fn();
      databaseSync.exec('COMMIT');
      return r;
    } catch (error) {
      try {
        databaseSync.exec('ROLLBACK');
      } catch {}
      throw error;
    } finally {
      depth = 0;
    }
  }
  const version = databaseSync.prepare('PRAGMA user_version').get().user_version;
  if (version < SCHEMA) {
    tx(() => {
      if (version === 1) {
        databaseSync.exec('ALTER TABLE characters ADD COLUMN xp INTEGER; ALTER TABLE characters ADD COLUMN path TEXT');
      }
      databaseSync.exec(TABLES);
      if (version === 0) importFiles({ q, dataDir, saveDir });
      fillRankColumns(q);
      databaseSync.exec(`PRAGMA user_version = ${SCHEMA}`);
    });
  }
  return {
    q,
    tx,
    run: (sql, ...a) => q(sql).run(...a),
    get: (sql, ...a) => q(sql).get(...a),
    all: (sql, ...a) => q(sql).all(...a),
    close() {
      try {
        databaseSync.exec('PRAGMA wal_checkpoint(TRUNCATE)');
      } catch {}
      databaseSync.close();
    },
    file,
  };
}

// Characters saved before the leaderboard: their experience and skill path, taken from the save itself.
function fillRankColumns(q) {
  const update = q('UPDATE characters SET xp = ?, path = ? WHERE key_hash = ?');
  const hashes = q('SELECT key_hash FROM characters WHERE xp IS NULL').all();
  for (const { key_hash: hash } of hashes) {
    const { data } = q('SELECT data FROM characters WHERE key_hash = ?').get(hash);
    let save = null;
    try {
      save = JSON.parse(data);
    } catch {
      console.warn(`db: the save of character ${hash.slice(0, 8)}… is unreadable, so it ranks without experience`);
    }
    const { xp, path } = rankColumns(save);
    update.run(xp, path, hash);
  }
}

// the JSON files of before → the tables (once, when the database is new). Bad files are skipped and named in the log.
function importFiles({ q, dataDir, saveDir }) {
  const json = f => {
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      console.warn(`db import: skipped ${path.basename(f)} (unreadable)`);
      return null;
    }
  };
  const files = dir => {
    try {
      return fs.readdirSync(dir).filter(f => f.endsWith('.json'));
    } catch {
      return [];
    }
  };
  const n = { characters: 0, accounts: 0, sessions: 0, friends: 0, stashes: 0, listings: 0, owed: 0 };
  for (const f of files(saveDir)) {
    const d = json(path.join(saveDir, f));
    if (!d) continue;
    const t = fs.statSync(path.join(saveDir, f)).mtimeMs | 0;
    q(
      'INSERT OR IGNORE INTO characters (key_hash, name, cls, level, data, created, updated) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(f.slice(0, -5), d.name || null, d.cls || null, d.level | 0, JSON.stringify(d), t, t);
    n.characters++;
  }
  const stDir = path.join(dataDir, 'stashes');
  for (const f of files(stDir)) {
    const d = json(path.join(stDir, f));
    if (!d) continue;
    q('INSERT OR IGNORE INTO stashes (owner_hash, data, updated) VALUES (?, ?, ?)').run(
      f.slice(0, -5),
      JSON.stringify({ v: 1, tabs: d.tabs || [] }),
      d.savedAt || Date.now(),
    );
    n.stashes++;
  }
  const accDir = path.join(dataDir, 'accounts');
  for (const f of files(accDir)) {
    const a = json(path.join(accDir, f));
    if (!a?.user) continue;
    const u = a.user.toLowerCase();
    for (const friend of a.friends || []) {
      q('INSERT OR IGNORE INTO friends (a, b, since) VALUES (?, ?, ?)').run(u, friend, Date.now());
      n.friends++;
    }
    delete a.friends;
    q('INSERT OR IGNORE INTO accounts (user_lc, data, created, updated) VALUES (?, ?, ?, ?)').run(
      u,
      JSON.stringify(a),
      a.created || Date.now(),
      Date.now(),
    );
    n.accounts++;
    for (const char of a.chars || []) {
      q('UPDATE characters SET account = ?, char_id = ? WHERE key_hash = ?').run(u, char.id, keyHash(char.key));
    }
  }
  const sess = (fs.existsSync(path.join(dataDir, 'sessions.json')) && json(path.join(dataDir, 'sessions.json'))) || {};
  for (const [key, value] of Object.entries(sess)) {
    if (value?.user && value.exp > Date.now()) {
      q('INSERT OR IGNORE INTO sessions (token_hash, user_lc, exp) VALUES (?, ?, ?)').run(key, value.user, value.exp);
      n.sessions++;
    }
  }
  const mk = fs.existsSync(path.join(dataDir, 'market.json')) ? json(path.join(dataDir, 'market.json')) : null;
  for (const l of mk?.list || []) {
    q('INSERT OR IGNORE INTO market_listings (id, owner, who, price, at, item) VALUES (?, ?, ?, ?, ?, ?)').run(
      l.id,
      l.own,
      l.who,
      l.price,
      l.at,
      JSON.stringify(l.item),
    );
    n.listings++;
  }
  for (const [key, value] of Object.entries(mk?.owed || {})) {
    q('INSERT OR IGNORE INTO market_owed (owner, name, gold, items) VALUES (?, ?, ?, ?)').run(
      key,
      value.name,
      value.gold | 0,
      JSON.stringify(value.items || []),
    );
    n.owed++;
  }
  if (Object.values(n).some(Boolean)) {
    console.log(
      `db: copied the JSON files into the database (they stay as a backup): ${Object.entries(n)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ')}`,
    );
  }
}

// a character's row key: the hash its save file was named by (server/saves.js before the database)
export const keyHash = key => crypto.createHash('sha256').update(key).digest('hex').slice(0, 40);
