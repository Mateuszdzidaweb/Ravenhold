// npm run check:leaderboard — the leaderboard (server/leaderboard.js): its order, ties, a player's own place in and
// outside the list, what it must never send, how often it asks the database, and an older database being brought up
// to date (server/db.js). Works in a temporary folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { openDb, keyHash } from '../server/db.js';
import { createLeaderboard } from '../server/leaderboard.js';
import { createSaveStore } from '../server/saves.js';
import { mainPaths } from '../shared/skills.js';

const folders = [];
let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

function newFolder() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ravenhold-ranks-'));
  folders.push(folder);
  return folder;
}

const keyOf = name => `key-of-${name}`.padEnd(24, '-');
const saveOf = (name, level, xp, extra = {}) => ({ name, cls: 'archer', level, xp, ...extra });

// A server's worth of characters, a leaderboard over them and a clock that only moves when told to.
function newBoard(characters, onlineNames = []) {
  const db = openDb(newFolder());
  const saves = createSaveStore(db);
  for (const [name, level, xp, extra] of characters) {
    saves.save(keyOf(name), saveOf(name, level, xp, extra));
  }

  const clock = { time: 1_000_000 };
  const board = createLeaderboard({ db, onlineKeys: () => onlineNames.map(keyOf), now: () => clock.time });
  return { db, saves, board, clock };
}

function newPlayer(name) {
  const sent = [];
  return { saveKey: name && keyOf(name), send: text => sent.push(text), sent, last: () => JSON.parse(sent.at(-1)) };
}

function ask(board, player) {
  board.handle(player);
  return player.last();
}

function checkOrder() {
  const { db, board } = newBoard(
    [
      ['Low', 3, 900],
      ['High', 12, 5],
      ['Ahead', 8, 700],
      ['Behind', 8, 10],
    ],
    ['Low'],
  );
  const player = newPlayer('Low');
  const { rows, total, mine } = ask(board, player);

  check(
    rows.map(row => row.name).join() === 'High,Ahead,Behind,Low',
    'by level, then by experience',
    rows.map(row => row.name),
  );
  check(rows.map(row => row.rank).join() === '1,2,3,4' && total === 4, 'ranks count from 1');
  check(mine.rank === 4 && mine.name === 'Low', 'a player gets their own place');
  check(rows[3].online === true && rows[0].online === false, 'who is online shows');
  db.close();
}

function checkTies() {
  const { db, board } = newBoard([
    ['Older', 5, 50],
    ['Newer', 5, 50],
    ['Newest', 5, 50],
  ]);
  db.run('UPDATE characters SET created = 1 WHERE name = ?', 'Older');
  db.run('UPDATE characters SET created = 2 WHERE name = ?', 'Newer');
  db.run('UPDATE characters SET created = 3 WHERE name = ?', 'Newest');
  const { rows } = ask(board, newPlayer('Older'));
  check(rows.map(row => row.name).join() === 'Older,Newer,Newest', 'on a tie the older character is ahead');
  db.close();
}

function checkOutsideTheList() {
  const crowd = Array.from({ length: 130 }, (_, i) => [`Hero${i}`, 40, i]);
  const { db, board } = newBoard([...crowd, ['Newcomer', 2, 0]]);
  const { rows, total, mine } = ask(board, newPlayer('Newcomer'));
  check(rows.length === 100 && total === 131, 'the list stops at 100 and tells how many there are');
  check(mine.rank === 131 && mine.level === 2, 'a player below it still gets their place', mine.rank);
  const { mine: middle } = ask(board, newPlayer('Hero20'));
  check(middle.rank === 110, 'counted exactly', middle.rank);
  db.close();
}

function checkPrivacy() {
  const { db, saves, board } = newBoard([['Someone', 9, 1]]);
  saves.setAccount(keyOf('Someone'), 'secret-account', 'abc');
  const player = newPlayer('Someone');
  ask(board, player);
  const text = player.sent[0];
  const isLeaking = [keyOf('Someone'), keyHash(keyOf('Someone')), 'secret-account', 'key_hash'].some(secret =>
    text.includes(secret),
  );
  check(!isLeaking, 'neither keys nor accounts are sent');
  db.close();
}

function checkStrangers() {
  const { db, board } = newBoard([['Someone', 9, 1]]);
  check(ask(board, newPlayer(null)).mine === null, 'a connection without a character has no place');
  check(ask(board, newPlayer('Unsaved')).mine === null, 'nor has one that was never saved');
  db.close();

  const empty = newBoard([]);
  const { rows, total } = ask(empty.board, newPlayer(null));
  check(rows.length === 0 && total === 0, 'an empty server has an empty list');
  empty.db.close();
}

function checkFreshness() {
  const { db, saves, board, clock } = newBoard([
    ['One', 5, 0],
    ['Two', 4, 0],
  ]);
  const player = newPlayer('Two');
  ask(board, player);
  board.handle(player);
  check(player.sent.length === 1, 'the same player asking again at once gets no second answer');

  saves.save(keyOf('Two'), saveOf('Two', 9, 0));
  clock.time += 5_000;
  check(ask(board, player).rows[0].name === 'One', 'the list is kept for a while');
  clock.time += 30_000;
  const { rows, mine } = ask(board, player);
  check(rows[0].name === 'Two' && mine.rank === 1, 'and then read again');
  db.close();
}

function checkPaths() {
  const cases = [
    [{}, ''],
    [{ 2: 'frost' }, 'frost'],
    [{ 2: 'fire', 5: 'frost' }, 'fire'],
    [{ 2: 'fire', 5: 'frost', 8: 'frost' }, 'frost'],
    [{ 2: 'fire', 5: 'fire', 8: 'frost', 11: 'frost', 15: 'frost' }, 'frost,fire'],
    [{ 2: 'fury', 5: 'fury', 8: 'bulwark', 11: 'bulwark' }, 'fury,bulwark'],
  ];
  for (const [paths, expected] of cases) {
    const found = mainPaths({ paths }).join();
    check(
      found === expected,
      `picks ${JSON.stringify(Object.values(paths))} are known as "${expected || 'nothing'}"`,
      found,
    );
  }
  check(
    mainPaths({}).length === 0 && mainPaths({ paths: { 2: 7 } }).length === 0,
    'a save without usable picks has no path',
  );

  const { db, board } = newBoard([['Mage', 12, 0, { paths: { 2: 'fire', 5: 'fire', 8: 'frost' } }]]);
  const [row] = ask(board, newPlayer('Mage')).rows;
  check(row.paths.join() === 'fire' && row.cls === 'archer', 'the list shows class and path');
  db.close();
}

// The database as it was before the leaderboard, with one good, one unreadable and one pathless character.
function checkOlderDatabase() {
  const folder = newFolder();
  const file = path.join(folder, 'ravenhold.db');
  const old = new DatabaseSync(file);
  old.exec(`CREATE TABLE characters (key_hash TEXT PRIMARY KEY, account TEXT, char_id TEXT, name TEXT, cls TEXT,
    level INTEGER, data TEXT NOT NULL, created INTEGER, updated INTEGER); PRAGMA user_version = 1;`);
  const insert = old.prepare(
    'INSERT INTO characters (key_hash, name, cls, level, data, created) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const veteran = JSON.stringify(saveOf('Veteran', 9, 432.7, { paths: { 2: 'frost', 5: 'frost' } }));
  insert.run(keyHash(keyOf('Veteran')), 'Veteran', 'archer', 9, veteran, 1);
  insert.run(keyHash(keyOf('Broken')), 'Broken', 'warrior', 9, '{oops', 2);
  insert.run(keyHash(keyOf('Fresh')), 'Fresh', 'warrior', 1, JSON.stringify(saveOf('Fresh', 1, 0)), 3);
  old.close();

  const db = openDb(folder);
  const board = createLeaderboard({ db, onlineKeys: () => [] });
  const { rows } = ask(board, newPlayer('Veteran'));
  check(
    rows.map(row => row.name).join() === 'Veteran,Broken,Fresh',
    'an older database is ranked',
    rows.map(row => row.name),
  );
  check(rows[0].paths.join() === 'frost' && rows[2].paths.length === 0, 'with the paths taken from the saves');
  check(
    db.get('SELECT data FROM characters WHERE name = ?', 'Veteran').data === veteran,
    'and the saves themselves untouched',
  );
  db.close();

  const again = openDb(folder);
  check(again.get('PRAGMA user_version').user_version === 2, 'opening it again changes nothing');
  again.close();
}

try {
  checkOrder();
  checkTies();
  checkOutsideTheList();
  checkPrivacy();
  checkStrangers();
  checkFreshness();
  checkPaths();
  checkOlderDatabase();
} finally {
  for (const folder of folders) {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

console.log(failedCount === 0 ? 'the leaderboard is fine' : `${failedCount} failed`);
if (failedCount > 0) process.exitCode = 1;
