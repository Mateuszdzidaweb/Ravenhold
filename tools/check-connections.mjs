// npm run check:connections — players' connections (server/players/), against a real server on an empty data folder: one
// character is never in the world twice, one address can't flood the server, silent connections go, and nobody passes
// for one of the townspeople.
import { spawn } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';

const ROOT = path.dirname(import.meta.dirname);
const PORT = 5290;
const MOST_FROM_ONE_ADDRESS = 12;

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

async function startServer() {
  const dataFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'ravenhold-check-'));
  const env = { ...process.env, PORT, DATA_DIR: dataFolder, NODE_ENV: 'production', RAVENHOLD_DEV: '' };
  const server = spawn('node', ['server.js'], { cwd: ROOT, env, stdio: 'ignore' });
  for (let tries = 0; tries < 100; tries++) {
    const isUp = await fetch(`http://localhost:${PORT}/api/ping`).then(
      () => true,
      () => false,
    );
    if (isUp) return { server, dataFolder };
    await wait(100);
  }
  throw new Error('the server did not start');
}

// `address`: where they seem to come from, as a web server in front of the game would say. `isStubborn`: a changed
// client, which goes on after the server has told it to close.
async function connect(hello, { address, isStubborn } = {}) {
  const headers = address ? { 'x-forwarded-for': address } : {};
  const ws = new WebSocket(`ws://localhost:${PORT}/ws`, { headers });
  const player = { ws, me: {}, seen: new Set(), refusal: null };
  ws.on('error', () => {});
  ws.on('message', data => {
    const message = JSON.parse(data);
    if (message.t === 'welcome') player.id = message.id;
    if (message.t === 'refused') player.refusal = message.msg;
    if (message.t !== 'snap') return;
    player.seen = new Set(message.ents.map(({ id }) => id));
    Object.assign(player.me, message.me);
  });
  player.send = (t, details = {}) => ws.readyState === ws.OPEN && ws.send(JSON.stringify({ t, ...details }));
  await new Promise(resolve => ws.once('open', resolve));
  if (isStubborn) ws._receiver.removeAllListeners('conclude');
  player.send('hello', { cls: 'archer', ...hello });
  await wait(400);
  return player;
}

async function checkSameCharacterTwice() {
  const key = 'a-character-opened-twice';
  const older = await connect({ key, name: 'Twice' }, { isStubborn: true });
  const friend = await connect({ key: 'the-friend-of-the-character', name: 'Friend' });
  older.send('trade', { op: 'ask', id: friend.id });
  await wait(200);
  friend.send('trade', { op: 'accept' });
  await wait(200);
  older.send('trade', { op: 'gold', n: 50 });
  await wait(2300);
  older.send('trade', { op: 'ok' }); // a trade under way, too
  const newer = await connect({ key, name: 'Twice' });
  friend.send('trade', { op: 'ok' });
  older.send('trade', { op: 'ok' });
  await wait(400);
  check(friend.me.gold === 50 && newer.me.gold === 50, 'the older window can give nothing away', friend.me.gold);
  check(!friend.seen.has(older.id) && friend.seen.has(newer.id), 'and is out of the world at once');
  [older, friend, newer].forEach(({ ws }) => ws.terminate());
}

async function checkFlood() {
  const address = '203.0.113.7';
  const arrivals = Array.from({ length: 20 }, () => connect({ name: 'Bot' }, { address }));
  const bots = await Promise.all(arrivals);
  const welcome = bots.filter(({ id }) => id);
  check(welcome.length === MOST_FROM_ONE_ADDRESS, 'one address gets so many players in', welcome.length);
  const other = await connect({ name: 'Elsewhere' }, { address: '203.0.113.8' });
  check(!!other.id, 'and others still come in');
  welcome[0].ws.close();
  await wait(200);
  const next = await connect({ name: 'Next' }, { address });
  check(!!next.id, 'one leaving makes room for the next', next.refusal);
  [...bots, other, next].forEach(({ ws }) => ws.terminate());
}

async function checkNames() {
  const impostor = await connect({ key: 'someone-who-is-not-the-smith', name: 'O s w i n' });
  check(!impostor.id && !!impostor.refusal, "a townsperson's name is refused");
  impostor.ws.terminate();
}

// These two are tried by themselves: they take longer, or a busier computer, than a check should.

async function checkTimeLimit() {
  const { createAddressLimits } = await import('../server/players/address-limits.js');
  let now = 0;
  const limits = createAddressLimits(() => now);
  limits.enter('busy');
  limits.enter('calm');
  limits.spend('busy', 1000);
  check(!limits.hasTime('busy'), 'an address that takes too much of the server’s time has to wait');
  check(limits.hasTime('calm'), 'and the others don’t');
  now += 5000;
  check(limits.hasTime('busy'), 'a few seconds later it goes on');
}

async function checkSilence() {
  const { startHeartbeat } = await import('../server/players/heartbeat.js');
  const makeConnection = answers => {
    const ws = Object.assign(new EventEmitter(), { isGone: false });
    ws.ping = () => answers && ws.emit('pong');
    ws.terminate = () => (ws.isGone = true);
    return ws;
  };
  const [there, silent] = [makeConnection(true), makeConnection(false)];
  const sockets = Object.assign(new EventEmitter(), { clients: new Set([there, silent]) });
  startHeartbeat(sockets, 20);
  sockets.emit('connection', there);
  sockets.emit('connection', silent);
  await wait(120);
  check(silent.isGone, 'a connection that has gone silent is closed');
  check(!there.isGone, 'and one that answers stays');
}

const { server, dataFolder } = await startServer();
try {
  await Promise.all([checkSameCharacterTwice(), checkFlood(), checkNames()]);
  await checkTimeLimit();
  await checkSilence();
} catch (error) {
  check(false, 'the check runs to its end', error.message);
} finally {
  server.kill();
  await once(server, 'exit');
  fs.rmSync(dataFolder, { recursive: true });
}
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
