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

// a dungeon copy's zone in a message ("cave~3"), for the dungeons there are now (the map editor can add one while
// running)
let dgKeys = '';
let DG_RE;
let DG_ALL;

// private copies: each dungeon's, and each player's house
const dgRes = () => {
  const k = [...Object.keys(DUNGEONS), 'home'].join('|');
  if (k !== dgKeys) {
    dgKeys = k;
    DG_RE = new RegExp(`"(${k})~\\d+"`);
    DG_ALL = new RegExp(`"(${k})~\\d+"`, 'g');
  }
};

import crypto from 'node:crypto';
import { createSaveStore } from './server/saves.js';
import { openDb } from './server/db.js';
import { createAccounts } from './server/accounts.js';
import { createStashStore } from './server/stashes.js';
import { createPerfLog } from './server/perf-log.js';
import { createChannels, CHANNEL } from './server/channels.js';
import { createParties } from './server/parties.js';
import { createFriends } from './server/friends.js';
import { createLeaderboard } from './server/leaderboard.js';
import { createWhispers } from './server/whispers.js';
import { createMarket } from './server/market.js';
import {
  applyTownMap,
  applyDungeonZones,
  ZONES as WORLD_ZONES,
  PROPS as WORLD_PROPS,
  DECOR as WORLD_DECOR,
} from './shared/world.js';
import { applyDungeons } from './shared/dungeon.js';
import { insideDungeon } from './shared/dshape.js';
import { ENEMY } from './shared/sim.js';
import { CHEST } from './shared/chests.js';
import { formatMap, formatDungeons, formatAffixes } from './shared/maps/format.js';
import { validateMap, validateDungeons, validateAffixes } from './shared/maps/validate.js';
import { AFFIXES, AFFIX_TYPES, applyAffixPools, STASH_SIZE, STASH_TABS, cleanStash } from './shared/items.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 5173;
const PROD = process.env.NODE_ENV === 'production';

let vite = null;

if (!PROD) {
  const { createServer } = await import('vite');
  vite = await createServer({
    root: __dirname,
    server: { middlewareMode: true, hmr: { port: PORT + 1 } },
    appType: 'spa',
  });
}

const MIME = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.webm': 'video/webm',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.ogg': 'audio/ogg',
  '.wasm': 'application/wasm',
  '.hdr': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
};

const DATA = process.env.DATA_DIR || path.join(__dirname, 'data');
// the database (server/db.js, data/ravenhold.db): characters, accounts, sessions, friends, stashes, the market. The
// first time, the JSON files of before are copied in (and left as a backup).
const db = openDb(DATA, { ...(process.env.SAVE_DIR && { saveDir: process.env.SAVE_DIR }) });
const saves = createSaveStore(db);
// players' frame-rate reports (server/perf-log.js, tools/perf-report.mjs)
const perfLog = createPerfLog(path.join(DATA, 'perf'));
const accounts = createAccounts(db, saves);
const stashStore = createStashStore(db);

// the stash: an account's is shared by its characters; a guest character has its own
const stashOwner = (a, key) => {
  if (a) return 'a:' + a.user.toLowerCase();
  return key ? 'g:' + key : null;
};

function saveStash(owner) {
  const stash = channels.stashes.get(owner);
  if (stash && stash.saved !== stash.ver) {
    stashStore.save(owner, stash);
    stash.saved = stash.ver;
  }
}

// a guest character claimed into an account: what was in its stash moves into the account's, with as many tabs as the
// guest had bought (and a new tab, free, when there's still no room); anything that still doesn't fit stays in the
// guest stash
function mergeStash(from, to) {
  const live = channels.stashes.get(from);
  const src = live || (stashStore.load(from) && cleanStash(stashStore.load(from)));
  if (!src || !src.tabs.some(tab => tab.some(Boolean))) return;
  const dst = channels.stashes.get(to) || cleanStash(stashStore.load(to));
  // tabs the guest bought come along
  while (dst.tabs.length < Math.min(STASH_TABS, src.tabs.length)) {
    dst.tabs.push(new Array(STASH_SIZE).fill(null));
  }
  for (const tab of src.tabs) {
    for (let index = 0; index < tab.length; index++) {
      if (!tab[index]) continue;
      let t = dst.tabs.findIndex(x => x.includes(null));
      if (t < 0 && dst.tabs.length < STASH_TABS) {
        dst.tabs.push(new Array(STASH_SIZE).fill(null));
        t = dst.tabs.length - 1;
      }
      if (t < 0) break;
      dst.tabs[t][dst.tabs[t].indexOf(null)] = tab[index];
      tab[index] = null;
    }
  }
  // (both stashes together: server/db.js)
  dst.ver++;
  src.ver++;
  db.tx(() => {
    stashStore.save(to, dst);
    dst.saved = dst.ver;
    if (src.tabs.some(tab => tab.some(Boolean))) {
      stashStore.save(from, src);
      src.saved = src.ver;
    } else {
      stashStore.remove(from);
    }
  });
}

// ---- account API (JSON). Auth: "Authorization: Bearer <token>"
const charSummary = c => {
  const s = saves.load(c.key);
  return { id: c.id, name: s?.name || '?', cls: s?.cls || 'warrior', level: s?.level || 1, look: s?.look | 0 };
};

const meOf = a => ({
  user: a.user,
  maxChars: accounts.MAX_CHARS,
  hasRecovery: accounts.hasRecovery(a),
  chars: a.chars.map(charSummary),
});

async function api(req, res) {
  const send = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(obj));
  };
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) return send(413, { error: 'Too large.' });
  }
  let b = {};
  if (body) {
    try {
      b = JSON.parse(body);
    } catch {
      return send(400, { error: 'Bad request.' });
    }
  }
  const remoteAddress = req.socket.remoteAddress;
  const url = req.url.split('?')[0];
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  // the log-in page shows how many are playing
  if (url === '/api/ping') return send(200, { ok: true, online: playing.size });
  if (req.method === 'POST' && url === '/api/register') {
    const r = await accounts.register(b.user, b.pass, remoteAddress, b.email);
    return send(r.error ? 400 : 200, r);
  }
  // the dashboard's view of one character: an account's (by id, with the token) or a guest's (by its secret key)
  if (req.method === 'POST' && url === '/api/summary') {
    let key = null;
    if (token) {
      const a = accounts.auth(token);
      if (!a) return send(401, { error: 'Please log in again.' });
      key = a.chars.find(x => x.id === b.char)?.key || null;
    } else if (saves.valid(b.key) && !accounts.isOwned(b.key)) key = b.key;
    const save = key && saves.load(key);
    if (!save) return send(404, { error: 'No such character.' });
    return send(200, { ...channels.list[0].sim.preview(save), online: playing.has(key) });
  }
  if (req.method === 'POST' && url === '/api/login') {
    const r = await accounts.login(b.user, b.pass, remoteAddress);
    return send(r.error ? 401 : 200, r);
  }
  if (req.method === 'POST' && url === '/api/logout') {
    accounts.logout(token);
    return send(200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/reset') {
    const r = await accounts.reset(b.user, b.code, b.pass, remoteAddress);
    return send(r.error ? 400 : 200, r);
  }
  const a = accounts.auth(token);
  if (!a) return send(401, { error: 'Please log in again.' });
  if (req.method === 'GET' && url === '/api/me') return send(200, meOf(a));
  if (req.method === 'POST' && url === '/api/password') {
    const r = await accounts.changePassword(a, b.old, b.pass, remoteAddress);
    return send(r.error ? 400 : 200, r);
  }
  if (req.method === 'POST' && url === '/api/recovery') {
    const recovery = await accounts.newRecovery(a, b.pass, remoteAddress);
    return send(recovery.error ? 400 : 200, recovery);
  }
  if (req.method === 'POST' && url === '/api/logout-all') {
    accounts.logoutAll(a);
    return send(200, { ok: true });
  }
  if (req.method === 'POST' && url === '/api/claim') {
    // move this browser's guest characters into the account
    const claimed = [];
    const gone = [];
    for (const key of Array.isArray(b.keys) ? b.keys.slice(0, 20) : []) {
      if (!saves.valid(key)) continue;
      // already someone's, or never saved: unusable as a guest anyway
      if (accounts.isOwned(key) || !saves.load(key)) {
        gone.push(key);
      } else if (accounts.addChar(a, key)) {
        claimed.push(key);
        mergeStash(stashOwner(null, key), stashOwner(a));
      }
    }
    return send(200, { claimed, gone, ...meOf(a) });
  }
  const del = req.method === 'DELETE' && url.match(/^\/api\/chars\/([0-9a-f]{12})$/);
  if (del) {
    const char = a.chars.find(x => x.id === del[1]);
    if (!char) return send(404, { error: 'No such character.' });
    if (playing.has(char.key)) return send(409, { error: 'That character is playing right now.' });
    accounts.removeChar(a, char.id);
    saves.remove(char.key);
    return send(200, meOf(a));
  }
  send(404, { error: 'Not found.' });
}

// ---- the map editor: /editor and its endpoints exist only on a dev server started with RAVENHOLD_DEV=1;
// otherwise every path of it is a 404. Saving writes only inside shared/maps (town.json, dungeons.json, affixes.json,
// and backups).
const DEV = process.env.RAVENHOLD_DEV === '1';
const MAPS = path.join(__dirname, 'shared', 'maps');
// Paths are compared decoded, lower-case and normalised: the Mac's file system ignores case and Vite decodes the URL,
// so /EDITOR, /editor%2ehtml, //src/editor/x.js and /@fs/<project>/editor.html would otherwise all reach the files.
const EDITOR_PATH = /(^|\/)editor(\.html)?(\/|$)|\/src\/editor\//;

const normPath = p => {
  let s = p;
  try {
    s = decodeURIComponent(p);
  } catch {}
  return path.posix.normalize(s.replace(/\\/g, '/').replace(/\/+/g, '/')).toLowerCase();
};

// what the editor may place: prop and decor types the game draws, creatures (not bosses, guardians or things), chests
const MODEL_PROPS = (() => {
  try {
    return Object.keys(
      JSON.parse(fs.readFileSync(path.join(__dirname, 'public/models/index.json'), 'utf8')).props || {},
    );
  } catch {
    return [];
  }
})();

const editorKnown = () => ({
  props: [
    ...new Set([
      ...WORLD_PROPS.map(p => p.type),
      'well',
      'stall',
      'lamp',
      'barrel',
      'crate',
      'anvil',
      'cart',
      'bench',
      'tree',
      'cypress',
      'tent',
      'campfire',
      'rock',
      'field',
      'fence',
      'scarecrow',
      'logpile',
      'trough',
      'hay',
      'sawhorse',
      'ph',
      'water',
      'jetty',
      'boat',
      'ruin',
      'ford',
      'bridge',
      'sign',
      'milestone',
      'wayshrine',
      'gibbet',
      'bigtree',
      'patch',
      'mist',
    ]),
  ],
  decor: [...new Set([...WORLD_DECOR.map(d => d.type), ...MODEL_PROPS.filter(k => !/^chest_|rift_stone/.test(k))])],
  kinds: Object.entries(ENEMY)
    .filter(([, d]) => !d.boss && !d.mini && !d.still)
    .map(([k]) => k),
  chests: Object.keys(CHEST),
  bosses: Object.entries(ENEMY)
    .filter(([, d]) => d.boss)
    .map(([k]) => k),
});

async function editorApi(req, res, bare) {
  const send = (code, obj) => {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(obj));
  };
  if (bare === '/editor/api/meta') {
    return send(200, {
      known: editorKnown(),
      enemy: Object.fromEntries(
        Object.entries(ENEMY).map(([k, d]) => [
          k,
          {
            name: d.name,
            hp: d.hp,
            elite: !!d.elite,
            boss: !!d.boss,
            mini: !!d.mini,
            still: !!d.still,
            ranged: !!d.ranged,
          },
        ]),
      ),
      chest: CHEST,
    });
  }
  if (bare === '/editor/api/map') {
    return send(200, JSON.parse(fs.readFileSync(path.join(MAPS, 'town.json'), 'utf8')));
  }
  if (bare === '/editor/api/dungeons') {
    return send(200, JSON.parse(fs.readFileSync(path.join(MAPS, 'dungeons.json'), 'utf8')));
  }
  if (bare === '/editor/api/save-dungeons' && req.method === 'POST') {
    // phase 3: the dungeons file
    let body = '';
    for await (const c of req) {
      body += c;
      if (body.length > 4e6) return send(413, { errors: ['too big'] });
    }
    let file;
    try {
      file = JSON.parse(body);
    } catch {
      return send(400, { errors: ['not JSON'] });
    }
    const errors = validateDungeons(
      file,
      editorKnown(),
      WORLD_ZONES.town.bounds,
      { tavern: WORLD_ZONES.tavern.bounds },
      insideDungeon,
    );
    if (errors.length) return send(400, { errors: errors.slice(0, 50) });
    const out = path.join(MAPS, 'dungeons.json');
    const backups = path.join(MAPS, 'backups');
    if (!out.startsWith(MAPS + path.sep)) return send(500, { errors: ['bad path'] });
    fs.mkdirSync(backups, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
    fs.copyFileSync(out, path.join(backups, `dungeons-${stamp}.json`));
    fs.writeFileSync(out, formatDungeons(file));
    // the running game takes it: new runs use the new shapes
    applyDungeons(file);
    applyDungeonZones();
    for (const ch of channels.list) {
      ch.sim.reloadDungeons();
    }
    console.log(
      `editor: saved shared/maps/dungeons.json (${file.dungeons
        .map(dungeon => dungeon.key)
        .join(', ')}); backup dungeons-${stamp}.json`,
    );
    return send(200, { ok: true, backup: `dungeons-${stamp}.json` });
  }
  // the affix pools (/editor/affixes): which affixes each item type rolls; writes shared/maps/affixes.json
  if (bare === '/editor/api/affixes') {
    return send(200, JSON.parse(fs.readFileSync(path.join(MAPS, 'affixes.json'), 'utf8')));
  }
  if (bare === '/editor/api/save-affixes' && req.method === 'POST') {
    let body = '';
    for await (const c of req) {
      body += c;
      if (body.length > 2e5) return send(413, { errors: ['too big'] });
    }
    let file;
    try {
      file = JSON.parse(body);
    } catch {
      return send(400, { errors: ['not JSON'] });
    }
    const errors = validateAffixes(file, AFFIX_TYPES, Object.keys(AFFIXES));
    if (errors.length) return send(400, { errors: errors.slice(0, 50) });
    const out = path.join(MAPS, 'affixes.json');
    const backups = path.join(MAPS, 'backups');
    if (!out.startsWith(MAPS + path.sep)) return send(500, { errors: ['bad path'] });
    fs.mkdirSync(backups, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
    fs.copyFileSync(out, path.join(backups, `affixes-${stamp}.json`));
    const clean = {
      ...(typeof file.note === 'string' ? { note: file.note } : {}),
      pools: Object.fromEntries(
        AFFIX_TYPES.map(affixType => [
          affixType,
          Object.keys(AFFIXES).filter(key => file.pools[affixType].includes(key)),
        ]),
      ),
    };
    fs.writeFileSync(out, formatAffixes(clean));
    applyAffixPools(clean); // items dropped from now on use the new lists; items already found keep their affixes
    console.log(`editor: saved shared/maps/affixes.json; backup affixes-${stamp}.json`);
    return send(200, { ok: true, backup: `affixes-${stamp}.json` });
  }
  if (bare === '/editor/api/save' && req.method === 'POST') {
    let body = '';
    for await (const c of req) {
      body += c;
      if (body.length > 4e6) return send(413, { errors: ['too big'] });
    }
    let map;
    try {
      map = JSON.parse(body);
    } catch {
      return send(400, { errors: ['not JSON'] });
    }
    const errors = validateMap(
      map,
      editorKnown(),
      Object.fromEntries(Object.entries(WORLD_ZONES).map(([k, z]) => [k, z.bounds])),
    );
    if (errors.length) return send(400, { errors: errors.slice(0, 50) });
    const file = path.join(MAPS, 'town.json');
    const backups = path.join(MAPS, 'backups');
    if (!file.startsWith(MAPS + path.sep)) return send(500, { errors: ['bad path'] });
    fs.mkdirSync(backups, { recursive: true });
    // to the millisecond: two quick saves keep both copies
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
    fs.copyFileSync(file, path.join(backups, `town-${stamp}.json`));
    fs.writeFileSync(file, formatMap(map));
    // the running game takes it at once: grid, creatures, chests, Rift Stones
    applyTownMap(map);
    for (const ch of channels.list) {
      ch.sim.reloadTown();
    }
    console.log(
      `editor: saved shared/maps/town.json (${map.props.length} props, ${map.decor.length} decor, ${map.enemySpawns.length} spawns); backup town-${stamp}.json`,
    );
    return send(200, { ok: true, backup: `town-${stamp}.json` });
  }
  send(404, { error: 'Not found.' });
}

// ---- the built game's files (production; the dev server's Vite serves its own)
// Download size: models, scripts, styles and data go out compressed, brotli or gzip, whichever the browser takes (the
// models 92 -> about 66 MB, the scripts 1.6 -> 0.5 MB); each is compressed once, in the background after start, into a
// .br and a .gz beside it in dist/ (remade when the file is newer). Vite's hashed files (/assets/) are kept by browsers
// for a year; everything else is checked each visit (an ETag, answered 304 when unchanged), so a returning player
// downloads only what changed. Images, sounds and videos are already compressed and go out as they are.
const DIST = path.join(__dirname, 'dist');
const PACK = new Set(['.html', '.js', '.css', '.json', '.svg', '.glb', '.wasm', '.hdr']);

const packed = (file, ext) => {
  try {
    return fs.statSync(file + ext).mtimeMs >= fs.statSync(file).mtimeMs;
  } catch {
    return false;
  }
};

function serveFile(req, res, file) {
  const st = fs.statSync(file);
  const ext = path.extname(file);
  const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
  const head = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    ETag: tag,
    'Cache-Control': file.startsWith(path.join(DIST, 'assets') + path.sep)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  };
  if (req.headers['if-none-match'] === tag) {
    res.writeHead(304, head);
    return res.end();
  }
  let send = file;
  if (PACK.has(ext)) {
    head.Vary = 'Accept-Encoding';
    const acc = req.headers['accept-encoding'] || '';
    if (/\bbr\b/.test(acc) && packed(file, '.br')) {
      send = file + '.br';
      head['Content-Encoding'] = 'br';
    } else if (/\bgzip\b/.test(acc) && packed(file, '.gz')) {
      send = file + '.gz';
      head['Content-Encoding'] = 'gzip';
    }
  }
  head['Content-Length'] = send === file ? st.size : fs.statSync(send).size;
  res.writeHead(200, head);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(send).pipe(res);
}

async function packDist() {
  const { promisify } = await import('node:util');
  const zlib = await import('node:zlib');
  const br = promisify(zlib.brotliCompress);
  const gz = promisify(zlib.gzip);
  const files = [];
  const walk = d => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) {
        walk(p);
      } else if (PACK.has(path.extname(p))) files.push(p);
    }
  };
  walk(DIST);
  let n = 0;
  let raw = 0;
  let out = 0;
  const now = Date.now();
  for (const file of files) {
    if (packed(file, '.br') && packed(file, '.gz')) continue;
    const b = await fs.promises.readFile(file);
    const [x, y] = await Promise.all([
      br(b, {
        params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: b.length },
      }),
      gz(b, { level: 9 }),
    ]);
    await fs.promises.writeFile(file + '.br', x);
    await fs.promises.writeFile(file + '.gz', y);
    n++;
    raw += b.length;
    out += x.length;
  }
  if (n) {
    console.log(
      `compressed ${n} files in dist/: ${(raw / 1048576).toFixed(1)} -> ${(out / 1048576).toFixed(1)} MB (brotli), ${(
        (Date.now() - now) /
        1000
      ).toFixed(0)} s`,
    );
  }
}

if (!vite && fs.existsSync(DIST)) {
  packDist().catch(error => console.error('compressing dist/ failed:', error.message));
}

const server = http.createServer((req, res) => {
  {
    const bare0 = normPath(req.url.split('?')[0]);
    if (EDITOR_PATH.test(bare0)) {
      if (!DEV) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        return res.end('Not found');
      }
      if (bare0.startsWith('/editor/api/')) {
        editorApi(req, res, bare0).catch(error => {
          console.error('editor api error:', error.message);
          if (!res.headersSent) {
            res.writeHead(500);
            res.end('{}');
          }
        });
        return;
      }
      if (bare0 === '/editor/affixes' || bare0 === '/editor/affixes/') {
        req.url = '/src/editor/affixes.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '');
      }
      if (bare0 === '/editor' || bare0 === '/editor/') {
        req.url = '/editor.html' + (req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '');
      }
    }
  }
  if (req.url.startsWith('/api/')) {
    api(req, res).catch(error => {
      console.error('api error:', error.message);
      if (!res.headersSent) {
        res.writeHead(500);
        res.end('{}');
      }
    });
    return;
  }
  // /dashboard: the content review page (dashboard.html)
  const bare = req.url.split('?')[0];
  const page = bare.match(/^\/(how-to-play|the-world)(?:\.html|\/)?$/);
  if (page) {
    const canonical = '/' + page[1];
    const query = req.url.slice(bare.length);
    if (bare !== canonical) {
      res.writeHead(308, { Location: canonical + query });
      return res.end();
    }
    req.url = canonical + '.html' + query;
  }
  if (bare === '/dashboard' || bare === '/dashboard/') {
    req.url = '/dashboard.html' + req.url.slice(bare.length);
  }
  // the players' item guide (guide.html)
  if (bare === '/guide' || bare === '/guide/') {
    req.url = '/guide.html' + req.url.slice(bare.length);
  }
  if (vite) return vite.middlewares(req, res);
  let file = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST, 'index.html');
  }
  serveFile(req, res, file);
});

// ---- game
// test commands (DEV, RAVENHOLD_DEV=1: shared/sim.js devCmd) are never on on a real server
if (DEV) console.log('RAVENHOLD_DEV: test commands are on');

// server/channels.js; partyOf: shared/sim/party.js
const channels = createChannels(Sim, sim => {
  sim.dev = DEV;
  sim.partyOf = id => parties.partyOf(id);
});

// can this player change channel now? In the town or the wilds, alive, and no creature fighting them within 30 m
// (one far off that still has them marked, walking back to its spot, doesn't count). Why not, or null.
function moveBlock(ws) {
  const sim = ws.ch?.sim;
  const entity = sim?.ents.get(ws.playerId);
  if (!entity) return 'Not now';
  if (entity.zone !== 'town' || entity.dg) {
    return 'You can change channel only in Ravenhold or the wilds';
  }
  if (entity.hp <= 0) return 'Not while you are dead';
  for (const e of sim.ents.values()) {
    if (
      e.aggro === ws.playerId &&
      e.hp > 0 &&
      e.zone === entity.zone &&
      Math.hypot(e.x - entity.x, e.z - entity.z) < 30
    ) {
      return 'Not in the middle of a fight';
    }
  }
  return null;
}

const canMove = ws => !moveBlock(ws);
const parties = createParties({ channels, moveToChannel: (ws, to) => moveToChannel(ws, to), canMove });

// to another channel (the Social window's Join, a friend's Join): in the town or the wilds, alive, out of any fight,
// once every CHANNEL.switchCd s. A party goes together: room for all of them, past the cap to the ceiling; so does
// joining a friend (past: true). Why not, or null once moved.
function switchChannel(ws, to, past = false) {
  if (!to || to === ws.ch) return null;
  const block = moveBlock(ws);
  if (block) return block;
  if (Date.now() - (ws.chAt || 0) < CHANNEL.switchCd * 1000) {
    return 'You changed channel a moment ago';
  }
  const party = parties.partyOf(ws.playerId)?.length || 1;
  if (party > 1 || past ? to.clients.size + party > CHANNEL.hard : !channels.room(to)) {
    return `Channel ${to.n} is full`;
  }
  ws.chAt = Date.now();
  moveToChannel(ws, to);
  parties.moved(ws);
  return null;
}

const whispers = createWhispers({ channels }); // private messages (server/whispers.js)
// the market board in the Exchange (server/market.js; its tables in server/db.js)
const market = createMarket({ channels, db, save: ws => saveOf(ws) });
const leaderboard = createLeaderboard({ db, onlineKeys: () => playing.keys() });
const friends = createFriends({ accounts, channels, switchChannel }); // server/friends.js   // server/parties.js

// a stash leaves memory once no character of its owner is on in any channel (each Sim only sees its own players)
const releaseStash = owner => {
  if (!channels.list.some(ch => [...ch.clients].some(client => client.stashOwner === owner))) {
    channels.stashes.delete(owner);
  }
};

// A player's message can never take the server down: one malformed message used to throw out of the handler and stop
// the whole process, kicking everyone. Messages are capped in size (MSG.bytes; the biggest real one is well under 1 KB)
// and in rate (a bucket of MSG.burst that refills at MSG.perSec; holding the mouse to walk sends ~7 a second); anything
// over is dropped. A message that still throws is dropped and logged (once per kind of error).
const MSG = { bytes: 16 * 1024, burst: 80, perSec: 40 };
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: MSG.bytes });
let nextPlayer = 1;
const playing = new Map(); // save key -> ws
const seenErr = new Map(); // 'where: message' -> how many times

function logErr(where, err, extra = '') {
  const k = `${where}: ${err?.message || err}`;
  const n = (seenErr.get(k) || 0) + 1;
  seenErr.set(k, n);
  if (n === 1 || n % 1000 === 0) {
    console.error(
      `! ${k}${n > 1 ? ` (×${n})` : ''}${extra ? ' ' + extra : ''}\n${
        err?.stack?.split('\n').slice(1, 3).join('\n') || ''
      }`,
    );
  }
}

function saveOf(ws) {
  const sim = ws.ch?.sim;
  const p = ws.saveKey && sim?.ents.get(ws.playerId);
  if (p) saves.save(ws.saveKey, sim.serialize(p));
}

// moving a player to another channel: saved, out of this world, into the other at the same spot (a bounty's hunted
// creature and an escort start again there, as after a reconnect); the client clears what it had behind a loading
// screen
function moveToChannel(ws, to) {
  const from = ws.ch;
  const id = ws.playerId;
  const entity = from?.sim.ents.get(id);
  if (!entity || from === to) return false;
  const save = from.sim.serialize(entity);
  from.sim.removePlayer(id);
  from.clients.delete(ws);
  // the new world's creatures, players and chests all come fresh
  ws.nearSent = ws.gearSent = ws.slowSent = null;
  ws.chestVer = null;
  ws.ch = to;
  to.clients.add(ws);
  const q = to.sim.addPlayer(id, entity.name, entity.look, entity.cls, save);
  // already in the shared Map
  if (ws.stashOwner) to.sim.attachStash(q, ws.stashOwner, null);
  ws.send(JSON.stringify({ t: 'channel', n: to.n }));
  console.log(`~ ${id} "${entity.name}" channel ${from.n} -> ${to.n}`);
  return true;
}

wss.on('connection', ws => {
  const id = 'p' + nextPlayer++;
  ws.playerId = id;
  const bucket = { n: MSG.burst, at: Date.now() };
  // e.g. a message over MSG.bytes: ws closes that connection (1009); without a listener the error would stop the
  // server
  ws.on('error', err => logErr('socket', err));
  ws.on('message', raw => {
    const now = Date.now();
    bucket.n = Math.min(MSG.burst, bucket.n + ((now - bucket.at) / 1000) * MSG.perSec);
    bucket.at = now;
    if (bucket.n < 1) return;
    bucket.n--;
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return;
    try {
      onMessage(m);
    } catch (err) {
      logErr(`message '${m.t.slice(0, 20)}'`, err, `from ${id}`);
    }
  });
  function onMessage(m) {
    if (m.t === 'hello') {
      if (ws.ch) return;
      let key = null;
      let charId;
      let acc = null;
      const refuse = msg => {
        ws.send(JSON.stringify({ t: 'refused', msg }));
        ws.close(4003, 'refused');
      };
      if (m.token) {
        // logged in: play one of the account's characters, or create one
        const a = accounts.auth(m.token);
        if (!a) return refuse('Your login has expired. Please log in again.');
        acc = a;
        if (m.create) {
          key = crypto.randomBytes(20).toString('hex');
          charId = accounts.addChar(a, key);
          if (!charId) return refuse(`You already have ${accounts.MAX_CHARS} characters.`);
        } else {
          const char = a.chars.find(x => x.id === m.char);
          if (!char) return refuse('That character was not found on your account.');
          key = char.key;
          charId = char.id;
        }
        m = { ...m, ...(m.create || {}) };
      } else if (saves.valid(m.key)) {
        // guest: a character only this browser knows
        if (accounts.isOwned(m.key)) {
          return refuse('This character now belongs to an account. Log in to play it.');
        }
        key = m.key;
      }
      if (key && playing.has(key)) {
        // same character opened twice: keep the newest window
        const old = playing.get(key);
        saveOf(old);
        old.saveKey = null;
        old.close(4001, 'opened elsewhere');
      }
      const save = key ? saves.load(key) : null;
      ws.saveKey = key || null; // (also who a party member is, for a reconnect)
      ws.account = acc ? acc.user.toLowerCase() : null; // (whose friends list: server/friends.js)
      const ch = (ws.ch = parties.channelFor(ws) || channels.pick());
      ch.clients.add(ws);
      const sim = ch.sim;
      const p = sim.addPlayer(id, m.name, m.look, m.cls, save);
      const owner = stashOwner(acc, key);
      if (owner) {
        sim.attachStash(p, owner, channels.stashes.has(owner) ? null : stashStore.load(owner));
        ws.stashOwner = owner;
      }
      if (key) {
        ws.saveKey = key;
        playing.set(key, ws);
        if (!save) saveOf(ws);
      }
      ws.send(
        JSON.stringify({
          t: 'welcome',
          id,
          loaded: !!save,
          name: p.name,
          cls: p.cls,
          level: p.level,
          charId,
          ch: ch.n,
          ...(sim.dev && { dev: 1 }),
        }),
      ); // dev: Mira's test stock is shown (shared/gems.js)
      console.log(
        `+ ${id} "${p.name}" ${save ? 'loaded (level ' + p.level + ')' : 'new'} in channel ${ch.n} (${
          wss.clients.size
        } online)`,
      );
      parties.joined(ws); // a member back within two minutes: into their party again (server/parties.js)
      friends.joined(ws);
      return;
    }
    if (!ws.ch) return;
    const sim = ws.ch.sim;
    // never reaches the game
    if (m.t === 'perf') {
      const entity = sim.ents.get(id);
      if (entity) {
        perfLog.record(
          ws,
          { owner: ws.stashOwner, key: ws.saveKey, cls: entity.cls, level: entity.level, ch: ws.ch.n },
          m,
        );
      }
      return;
    }
    // server/parties.js
    if (m.t === 'party' || m.t === 'pchat' || m.t === 'ping') return parties.handle(ws, m);
    if (m.t === 'channel') {
      const why = switchChannel(ws, channels.get(+m.to));
      if (why) ws.send(JSON.stringify({ t: 'chdeny', msg: why }));
      return;
    }
    // server/friends.js
    if (m.t === 'friend') return friends.handle(ws, m);
    if (m.t === 'ranks') return leaderboard.handle(ws);
    // a private message (server/whispers.js)
    if (m.t === 'whisper') return whispers.handle(ws, m);
    // the market board (server/market.js)
    if (m.t === 'market') return market.handle(ws, m);
    sim.handle(id, m);
  }
  ws.on('close', () => {
    saveOf(ws);
    market.left(ws);
    if (ws.saveKey && playing.get(ws.saveKey) === ws) playing.delete(ws.saveKey);
    friends.left(ws); // (while the character is still there: what friends see of them while away)
    if (ws.ch) {
      ws.ch.sim.removePlayer(id);
      ws.ch.clients.delete(ws);
    }
    parties.left(ws);
    // out of memory once nobody of that owner is on console.log(`- ${id} left (${wss.clients.size} online)`);
    if (ws.stashOwner) {
      saveStash(ws.stashOwner);
      releaseStash(ws.stashOwner);
    }
  });
});

// autosave every 15 s, plus on level-up, disconnect and shutdown
// (one transaction: one write to disk)
setInterval(
  () =>
    db.tx(() => {
      for (const ws of playing.values()) {
        saveOf(ws);
      }
      for (const o of channels.stashes.keys()) {
        saveStash(o);
      }
    }),
  15000,
);

let shuttingDown = false;

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    if (shuttingDown) return;
    shuttingDown = true;
    db.tx(() => {
      for (const ws of playing.values()) {
        saveOf(ws);
      }
      for (const o of channels.stashes.keys()) {
        saveStash(o);
      }
    });
    db.close();
    console.log(`saved ${playing.size} character(s), bye`);
    process.exit(0);
  });
}

// anything that still slips through: save everyone first, then stop (a process in an unknown state shouldn't keep
// running)
process.on('uncaughtException', err => {
  console.error('! uncaught:', err);
  if (!shuttingDown) {
    shuttingDown = true;
    try {
      db.tx(() => {
        for (const ws of playing.values()) {
          saveOf(ws);
        }
        for (const o of channels.stashes.keys()) {
          saveStash(o);
        }
      });
      db.close();
      console.log(`saved ${playing.size} character(s) before stopping`);
    } catch (error) {
      console.error('! saving failed:', error.message);
    }
  }
  process.exit(1);
});

// one game tick: a bug in it is logged and the next tick goes on, rather than stopping the server for everyone
// every channel's world ticks; a bug in one is logged and the next tick goes on
setInterval(() => {
  tickNo++;
  for (const ch of channels.list) {
    try {
      gameTick(ch);
    } catch (err) {
      ch.sim.events.length = 0;
      logErr('tick', err);
    }
  }
}, TICK * 1000);

// empty channels close (server/channels.js); invitations lapse, parties gather (server/parties.js)
setInterval(() => {
  channels.sweep(1);
  parties.tick();
  friends.tick();
}, 1000);

function gameTick(ch) {
  const sim = ch.sim;
  const clients = ch.clients;
  sim.tick(TICK);
  // saved at once, in one transaction (server/db.js): both sides of a trade, and a character with its stash, land
  // together or not at all, so an item can't be lost or end up in two places after a crash
  if (
    sim.events.some(
      event => event.e === 'lvl' || event.e === 'questdone' || event.e === 'stash' || event.e === 'traded',
    )
  ) {
    db.tx(() => {
      for (const event of sim.events) {
        if (event.e === 'lvl' || event.e === 'questdone' || event.e === 'stash' || event.e === 'traded') {
          for (const ws of playing.values()) {
            if (ws.playerId === event.id) saveOf(ws);
          }
        }
      }
      for (const event of sim.events) {
        if (event.e === 'stash') {
          const stashOwner = sim.ents.get(event.id)?.stashOwner;
          if (stashOwner) saveStash(stashOwner);
        }
      }
    });
  }
  // nobody in this channel: the world goes on, but there's no snapshot to build or send
  if (!clients.size) {
    sim.events.length = 0;
    return;
  }
  const shared = sim.snapshot();
  const online = clients.size;
  // Each player is sent only the creatures near them (PERFORMANCE.md): every creature on the map to every player 20
  // times a second was ~215 KB/s per player and grew with every enemy added. Players and escorts always go (the world
  // map shows them). Once sent, a creature stays until it's NEAR.far away, so it doesn't flicker at the edge.
  const parts = shared.ents.map(entity => JSON.stringify(entity)); // each entity encoded once, shared by every player
  // a creature's kind, name and zone never change: a player who already has it gets it without them (about half the
  // bytes); everything is sent in full now and then anyway, in case a client missed it
  const slim = shared.ents.map(entity =>
    entity.k === 'player' || entity.k === 'escort'
      ? null
      : JSON.stringify({ ...entity, k: undefined, n: undefined, zn: undefined }),
  );
  // Other players (load test in PERFORMANCE.md): every player used to get every other player's full entry (286 bytes)
  // 20 times a second wherever they were, 29 KB of each update at 100 players. Now a player near you comes with what
  // changes every moment (position, health, state, target), its level, buffs and zone, and its look and gear, only when
  // they changed since you last had them;
  // one far away (or in another zone) is a dot for the world map, 4 times a second; xp, mana and cooldowns only to its
  // owner.
  const pl = shared.ents.map(entity =>
    entity.k !== 'player'
      ? null
      : (() => {
          const {
            xp,
            xpn,
            mp,
            mmp,
            cd,
            k,
            n,
            lk,
            cls,
            wp,
            sh,
            wq,
            wl,
            sq,
            ar,
            pvp,
            zn,
            mhp,
            lv: level,
            bf,
            dt,
            ...fast
          } = entity;
          const gear = { k, n, lk, cls, wp, sh, wq, wl: wl ?? null, sq, ar, pvp };
          const slow = { zn, mhp, lv: level, bf, dt };
          // slow: changes now and then (buffs, level, a death's countdown)
          const sj = JSON.stringify(slow).slice(1, -1);
          const fj = JSON.stringify(fast).slice(0, -1);
          return {
            fast: fj + '}',
            withSlow: fj + ',' + sj + '}',
            slow: sj,
            gear: JSON.stringify(gear),
            full: JSON.stringify({ ...fast, ...slow, ...gear }),
            farFull: JSON.stringify({ ...fast, ...slow, ...gear, f: 1 }),
            far: JSON.stringify({ id: entity.id, f: 1, zn, x: entity.x, z: entity.z, hp: entity.hp }),
          };
        })(),
  );
  // loot: only what's near you (it was the whole list, ~2 KB, to everyone)
  const lootParts = shared.loot.map(l => JSON.stringify(l));
  // online: in this channel; ch: which; chs: every open channel and how many are in it (once a second)
  const head = JSON.stringify({
    t: shared.t,
    time: shared.time,
    dp: shared.dp,
    tps: shared.tps,
    ev: shared.ev,
    online,
    ch: ch.n,
    ...(tickNo % 20 === 0 && { chs: channels.summary(), cap: CHANNEL.cap }),
  }).slice(0, -1);
  // treasure chests: the whole list, only to a player who hasn't seen this version of it yet
  let chestHead = null; // built only if someone needs it this tick
  for (const client of clients) {
    if (client.readyState !== 1) continue;
    const entity = sim.ents.get(client.playerId);
    const sent = client.nearSent || (client.nearSent = new Set());
    const pick = [];
    const gearSent = client.gearSent || (client.gearSent = new Map());
    const slowSent = client.slowSent || (client.slowSent = new Map());
    for (let index = 0; index < parts.length; index++) {
      const o = shared.ents[index];
      if (pl[index] && entity && o.id !== entity.id) {
        // another player: near (with the creatures' in/far edge), or a dot
        const P = pl[index];
        const d = o.zn === entity.zone ? Math.hypot(o.x - entity.x, o.z - entity.z) : 1e9;
        const near = d < NEAR.in || (d < NEAR.far && sent.has(o.id));
        if (near) {
          const fresh = gearSent.get(o.id) !== P.gear || (tickNo + index) % 100 === 0;
          pick.push(fresh ? P.full : slowSent.get(o.id) !== P.slow ? P.withSlow : P.fast);
          gearSent.set(o.id, P.gear);
          slowSent.set(o.id, P.slow);
          sent.add(o.id);
        } else {
          slowSent.delete(o.id);
          if (sent.delete(o.id) || !gearSent.has(o.id) || (tickNo + index) % 5 === 0) {
            pick.push(gearSent.has(o.id) ? P.far : P.farFull);
          }
          gearSent.set(o.id, gearSent.get(o.id) ?? P.gear);
        }
        continue;
      }
      const always = !entity || o.k === 'player' || o.k === 'escort';
      let keep = always;
      if (!keep && o.zn === entity.zone) {
        const distance = Math.hypot(o.x - entity.x, o.z - entity.z);
        keep = distance < NEAR.in || (distance < NEAR.far && sent.has(o.id));
      }
      if (keep) {
        pick.push(slim[index] && sent.has(o.id) && (tickNo + index) % 100 ? slim[index] : parts[index]);
        if (!always) sent.add(o.id);
      } else {
        sent.delete(o.id);
      }
    }
    // players who left
    if (gearSent.size > pick.length + 50) {
      for (const id of gearSent.keys()) {
        if (!sim.ents.has(id)) {
          gearSent.delete(id);
          slowSent.delete(id);
        }
      }
    }
    const withChests = client.chestVer !== shared.chestVer;
    client.chestVer = shared.chestVer;
    let loot = '';
    for (let index = 0; index < lootParts.length; index++) {
      const l = shared.loot[index];
      if (
        entity &&
        (!l.ow || l.ow === entity.id) &&
        l.zn === entity.zone &&
        Math.hypot(l.x - entity.x, l.z - entity.z) < NEAR.far
      ) {
        loot += (loot ? ',' : '') + lootParts[index];
      }
    }
    let msg =
      (withChests ? (chestHead ||= head + ',"chests":' + JSON.stringify(sim.chestList())) : head) +
      ',"loot":[' +
      loot +
      '],"ents":[' +
      pick.join(',') +
      '],"me":' +
      JSON.stringify(sim.privateFor(client.playerId) || null) +
      '}';
    // dungeon copies: your own is just its dungeon's name to you ('cave', 'glacier'); anyone else's is somewhere you
    // can't see ('away')
    dgRes();
    if (DG_RE.test(msg)) {
      if (entity?.zone?.includes('~')) {
        msg = msg.split(`"${entity.zone}"`).join(`"${baseZone(entity.zone)}"`);
      }
      msg = msg.replace(DG_ALL, '"away"');
    }
    client.send(msg);
  }
}

let tickNo = 0;
const NEAR = { in: 34, far: 40 };
// metres: the screen shows up to ~25 m from the hero (its corners, fully zoomed out), the minimap ~16 m

server.listen(PORT, () =>
  console.log(`Ravenhold running on http://localhost:${PORT}  (${PROD ? 'production' : 'dev'})`),
);
