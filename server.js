// Ravenhold game server: authoritative simulation over WebSocket (/ws).
// Dev:  node server.js            -> Vite middleware with HMR on the same port
// Prod: NODE_ENV=production node server.js (serves ./dist after `npm run build`)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Sim, TICK } from './shared/sim.js';
import { DUNGEONS, baseZone } from './shared/dungeon.js';
const DG_KEYS = Object.keys(DUNGEONS).join('|'), DG_RE = new RegExp(`"(${DG_KEYS})~\\d+"`), DG_ALL = new RegExp(`"(${DG_KEYS})~\\d+"`, 'g');   // a dungeon copy's zone in a message
import crypto from 'node:crypto';
import { createSaveStore } from './server/saves.js';
import { createAccounts } from './server/accounts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 5173;
const PROD = process.env.NODE_ENV === 'production';

let vite = null;
if (!PROD) {
  const { createServer } = await import('vite');
  vite = await createServer({ root: __dirname, server: { middlewareMode: true, hmr: { port: PORT + 1 } }, appType: 'spa' });
}

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
const saves = createSaveStore(process.env.SAVE_DIR || path.join(DATA, 'saves'));
const accounts = createAccounts(DATA);

// ---- account API (JSON). Auth: "Authorization: Bearer <token>"
const charSummary = c => { const s = saves.load(c.key); return { id: c.id, name: s?.name || '?', cls: s?.cls || 'warrior', level: s?.level || 1, look: s?.look | 0 }; };
const meOf = a => ({ user: a.user, maxChars: accounts.MAX_CHARS, hasRecovery: accounts.hasRecovery(a), chars: a.chars.map(charSummary) });
async function api(req, res) {
  const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); };
  let body = '';
  for await (const chunk of req) { body += chunk; if (body.length > 8192) return send(413, { error: 'Too large.' }); }
  let b = {}; if (body) { try { b = JSON.parse(body); } catch { return send(400, { error: 'Bad request.' }); } }
  const ip = req.socket.remoteAddress, url = req.url.split('?')[0];
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (url === '/api/ping') return send(200, { ok: true, online: playing.size });   // the log-in page shows how many are playing
  if (req.method === 'POST' && url === '/api/register') { const r = await accounts.register(b.user, b.pass, ip, b.email); return send(r.error ? 400 : 200, r); }
  // the dashboard's view of one character: an account's (by id, with the token) or a guest's (by its secret key)
  if (req.method === 'POST' && url === '/api/summary') {
    let key = null;
    if (token) { const a = accounts.auth(token); if (!a) return send(401, { error: 'Please log in again.' }); key = a.chars.find(x => x.id === b.char)?.key || null; }
    else if (saves.valid(b.key) && !accounts.isOwned(b.key)) key = b.key;
    const save = key && saves.load(key); if (!save) return send(404, { error: 'No such character.' });
    return send(200, { ...sim.preview(save), online: playing.has(key) });
  }
  if (req.method === 'POST' && url === '/api/login') { const r = await accounts.login(b.user, b.pass, ip); return send(r.error ? 401 : 200, r); }
  if (req.method === 'POST' && url === '/api/logout') { accounts.logout(token); return send(200, { ok: true }); }
  if (req.method === 'POST' && url === '/api/reset') { const r = await accounts.reset(b.user, b.code, b.pass, ip); return send(r.error ? 400 : 200, r); }
  const a = accounts.auth(token); if (!a) return send(401, { error: 'Please log in again.' });
  if (req.method === 'GET' && url === '/api/me') return send(200, meOf(a));
  if (req.method === 'POST' && url === '/api/password') { const r = await accounts.changePassword(a, b.old, b.pass, ip); return send(r.error ? 400 : 200, r); }
  if (req.method === 'POST' && url === '/api/recovery') { const r = await accounts.newRecovery(a, b.pass, ip); return send(r.error ? 400 : 200, r); }
  if (req.method === 'POST' && url === '/api/logout-all') { accounts.logoutAll(a); return send(200, { ok: true }); }
  if (req.method === 'POST' && url === '/api/claim') { // move this browser's guest characters into the account
    const claimed = [], gone = [];
    for (const key of Array.isArray(b.keys) ? b.keys.slice(0, 20) : []) {
      if (!saves.valid(key)) continue;
      if (accounts.isOwned(key) || !saves.load(key)) gone.push(key); // already someone's, or never saved: unusable as a guest anyway
      else if (accounts.addChar(a, key)) claimed.push(key);
    }
    return send(200, { claimed, gone, ...meOf(a) });
  }
  const del = req.method === 'DELETE' && url.match(/^\/api\/chars\/([0-9a-f]{12})$/);
  if (del) {
    const c = a.chars.find(x => x.id === del[1]); if (!c) return send(404, { error: 'No such character.' });
    if (playing.has(c.key)) return send(409, { error: 'That character is playing right now.' });
    accounts.removeChar(a, c.id); saves.remove(c.key); return send(200, meOf(a));
  }
  send(404, { error: 'Not found.' });
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/api/')) return void api(req, res).catch(e => { console.error('api error:', e.message); if (!res.headersSent) { res.writeHead(500); res.end('{}'); } });
  // /dashboard: the content review page (dashboard.html)
  const bare = req.url.split('?')[0];
  if (bare === '/dashboard' || bare === '/dashboard/') req.url = '/dashboard.html' + req.url.slice(bare.length);
  if (vite) return vite.middlewares(req, res);
  const dist = path.join(__dirname, 'dist');
  let file = path.join(dist, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(dist, 'index.html');
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

// ---- game
const sim = new Sim();
const wss = new WebSocketServer({ server, path: '/ws' });
let nextPlayer = 1;
const playing = new Map(); // save key -> ws

function saveOf(ws) {
  const p = ws.saveKey && sim.ents.get(ws.playerId);
  if (p) saves.save(ws.saveKey, sim.serialize(p));
}

wss.on('connection', ws => {
  const id = 'p' + nextPlayer++; ws.playerId = id;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'hello') {
      if (sim.ents.has(id)) return;
      let key = null, charId;
      const refuse = msg => { ws.send(JSON.stringify({ t: 'refused', msg })); ws.close(4003, 'refused'); };
      if (m.token) { // logged in: play one of the account's characters, or create one
        const a = accounts.auth(m.token); if (!a) return refuse('Your login has expired. Please log in again.');
        if (m.create) { key = crypto.randomBytes(20).toString('hex'); charId = accounts.addChar(a, key); if (!charId) return refuse(`You already have ${accounts.MAX_CHARS} characters.`); }
        else { const c = a.chars.find(x => x.id === m.char); if (!c) return refuse('That character was not found on your account.'); key = c.key; charId = c.id; }
        m = { ...m, ...(m.create || {}) };
      } else if (saves.valid(m.key)) { // guest: a character only this browser knows
        if (accounts.isOwned(m.key)) return refuse('This character now belongs to an account. Log in to play it.');
        key = m.key;
      }
      if (key && playing.has(key)) { // same character opened twice: keep the newest window
        const old = playing.get(key); saveOf(old); old.saveKey = null; old.close(4001, 'opened elsewhere');
      }
      const save = key ? saves.load(key) : null;
      const p = sim.addPlayer(id, m.name, m.look, m.cls, save);
      if (key) { ws.saveKey = key; playing.set(key, ws); if (!save) saveOf(ws); }
      ws.send(JSON.stringify({ t: 'welcome', id, loaded: !!save, name: p.name, cls: p.cls, level: p.level, charId }));
      console.log(`+ ${id} "${p.name}" ${save ? 'loaded (level ' + p.level + ')' : 'new'} (${wss.clients.size} online)`);
      return;
    }
    sim.handle(id, m);
  });
  ws.on('close', () => {
    saveOf(ws);
    if (ws.saveKey && playing.get(ws.saveKey) === ws) playing.delete(ws.saveKey);
    sim.removePlayer(id); console.log(`- ${id} left (${wss.clients.size} online)`);
  });
});

// autosave every 15 s, plus on level-up, disconnect and shutdown
setInterval(() => { for (const ws of playing.values()) saveOf(ws); }, 15000);
let shuttingDown = false;
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => {
  if (shuttingDown) return; shuttingDown = true;
  for (const ws of playing.values()) saveOf(ws);
  console.log(`saved ${playing.size} character(s), bye`); process.exit(0);
});

setInterval(() => {
  sim.tick(TICK);
  for (const e of sim.events) if (e.e === 'lvl' || e.e === 'questdone') for (const ws of playing.values()) if (ws.playerId === e.id) saveOf(ws);
  const shared = sim.snapshot(), online = wss.clients.size;
  // Each player is sent only the creatures near them (PERFORMANCE.md): every creature on the map to every player
  // 20 times a second was ~215 KB/s per player and grew with every enemy added. Players and escorts always go
  // (the world map shows them). Once sent, a creature stays until it's NEAR.far away, so it doesn't flicker at the edge.
  const parts = shared.ents.map(o => JSON.stringify(o));   // each entity encoded once, shared by every player
  // a creature's kind, name and zone never change: a player who already has it gets it without them (about half the bytes);
  // everything is sent in full now and then anyway, in case a client missed it
  const slim = shared.ents.map(o => o.k === 'player' || o.k === 'escort' ? null : JSON.stringify({ ...o, k: undefined, n: undefined, zn: undefined }));
  tickNo++;
  const head = JSON.stringify({ t: shared.t, time: shared.time, dp: shared.dp, loot: shared.loot, tps: shared.tps, ev: shared.ev, online }).slice(0, -1);
  // treasure chests: the whole list, only to a player who hasn't seen this version of it yet
  let chestHead = null;   // built only if someone needs it this tick
  for (const c of wss.clients) {
    if (c.readyState !== 1) continue;
    const me = sim.ents.get(c.playerId), sent = c.nearSent || (c.nearSent = new Set()), pick = [];
    for (let i = 0; i < parts.length; i++) {
      const o = shared.ents[i], always = !me || o.k === 'player' || o.k === 'escort';
      let keep = always;
      if (!keep && o.zn === me.zone) { const d = Math.hypot(o.x - me.x, o.z - me.z); keep = d < NEAR.in || (d < NEAR.far && sent.has(o.id)); }
      if (keep) { pick.push(slim[i] && sent.has(o.id) && (tickNo + i) % 100 ? slim[i] : parts[i]); if (!always) sent.add(o.id); } else sent.delete(o.id);
    }
    const withChests = c.chestVer !== shared.chestVer; c.chestVer = shared.chestVer;
    let msg = (withChests ? (chestHead ||= head + ',"chests":' + JSON.stringify(sim.chestList())) : head) + ',"ents":[' + pick.join(',') + '],"me":' + JSON.stringify(sim.privateFor(c.playerId) || null) + '}';
    // dungeon copies: your own is just its dungeon's name to you ('cave', 'glacier'); anyone else's is somewhere you can't see ('away')
    if (DG_RE.test(msg)) { if (me?.zone?.includes('~')) msg = msg.split(`"${me.zone}"`).join(`"${baseZone(me.zone)}"`); msg = msg.replace(DG_ALL, '"away"'); }
    c.send(msg);
  }
}, TICK * 1000);
let tickNo = 0;
const NEAR = { in: 34, far: 40 };
sim.dev = process.env.RAVENHOLD_DEV === '1';   // test commands (shared/sim.js devCmd); never set this on a real server
if (sim.dev) console.log('RAVENHOLD_DEV: test commands are on');   // metres: the screen shows up to ~25 m from the hero (its corners, fully zoomed out), the minimap ~16 m

server.listen(PORT, () => console.log(`Ravenhold running on http://localhost:${PORT}  (${PROD ? 'production' : 'dev'})`));
