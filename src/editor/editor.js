// The map editor (/editor, dev servers only: RAVENHOLD_DEV=1), 15 Nov 2026. Phase 1: placing things on the town map;
// phase 2: roads and regions. It edits shared/maps/town.json: buildings (move only), props, decoration, chest spots,
// creature spawns, streets and dirt paths (polylines with a width, shared/roads.js) and regions (circles with a name,
// level range and creature kind), with the walls and the people drawn for reference. Save writes the file (server.js /editor/api/save,
// validated, with a backup) and the running server takes it at once (Sim.reloadTown); game pages reload by themselves.
// Top-down, north up; 1 unit = 1 metre, like the game.
import { ZONES, WALLS, WALL_THICK, TOWERS, PORTALS, NPCS, VENDORS, QUAY_X, PIER, CELL, buildGrid, applyTownMap } from '../../shared/world.js';
import { validateMap } from '../../shared/maps/validate.js';
import { roadPath, onRoad } from '../../shared/roads.js';
import { validateDungeons } from '../../shared/maps/validate.js';
import { insideDungeon } from '../../shared/dshape.js';
import { createDungeonEditor } from './dungeon.js';
import { createView3D } from './view3d.js';
// saving rewrites shared/maps/town.json, which world.js imports: take the change here without reloading the editor
if (import.meta.hot) import.meta.hot.accept(['../../shared/world.js', '../../shared/dungeon.js', '../../shared/glacier.js'], () => {});   // (and dungeons.json, through dungeon.js)

const $ = s => document.querySelector(s), cv = $('#map'), g = cv.getContext('2d');
const B = ZONES.town.bounds, SPAWN = ZONES.town.spawn;
const LISTS = ['buildings', 'props', 'decor', 'chestSpots', 'enemySpawns'];   // things at a spot (box-select picks these)
const ALL = [...LISTS, 'streets', 'dirtPaths', 'regions'];   // everything that can be selected
const isRoad = L => L === 'streets' || L === 'dirtPaths', layerOn = L => isRoad(L) ? layers.paths : layers[L];
const ROAD = { streets: { name: 'Street', w: 6 }, dirtPaths: { name: 'Dirt path', w: 4.4 } }, REGION_KINDS = { wolf: 'Wolves', bear: 'Bears', raider: 'Raiders' };
const clone = o => JSON.parse(JSON.stringify(o)), newId = p => p + '_' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
const LAYER = { buildings: 'Buildings', props: 'Props', decor: 'Decoration', chestSpots: 'Chests', enemySpawns: 'Creatures', paths: 'Roads & paths', regions: 'Regions', fixed: 'Walls & people', grid: 'Walkable grid' };
const LCOL = { buildings: '#9a7a52', props: '#d8b060', decor: '#7cae5a', chestSpots: '#f0c040', enemySpawns: '#e0483a', paths: '#6a5a44', regions: '#6a8ac0', fixed: '#a8a8b8', grid: '#c04040' };
// rough sizes of decoration on the ground (metres, before its own size `s`), for drawing and picking
const DECOR_R = { tent: 2.2, campfire: 0.9, barrel: 0.45, crate: 0.5, cart: 1.4, wolf_den: 2.2, deer_carcass: 1.1, claw_tree: 1.6, fallen_log: 1.8, anvil: 0.5, bench: 0.8, berry_bush: 1.0 };
const PREVIEW = new Set(['anvil', 'barrel', 'bench', 'campfire', 'cart', 'crate', 'tent', 'claw_tree', 'deer_carcass', 'fallen_log', 'wolf_den']);
const kindPic = k => /wolf/.test(k) ? 'wolf_0_idle' : /bear/.test(k) ? 'bear_0_idle' : /pale_cultist|pale_herald/.test(k) ? 'pale_cultist' : /rime_caster/.test(k) ? 'rime_caster' : /warlord|cultist|brute|zombie|skeleton_archer/.test(k) ? k.match(/warlord|cultist|brute|zombie|skeleton_archer/)[0] : /bandit|captain/.test(k) ? 'bandit' : /golem|colossus/.test(k) ? 'ice_golem' : /goblin/.test(k) ? 'goblin' : /skeleton_knight/.test(k) ? 'skeleton_knight' : /skeleton/.test(k) ? 'skeleton' : /wraith/.test(k) ? 'wraith' : null;
const hue = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const r1 = v => Math.round(v * 10) / 10;

let META, map, sel = [], hist = [], fut = [], dirty = false, place = null, warns = [], hover = null, gridImg = null, perfInfo = null;
const layers = Object.fromEntries(Object.keys(LAYER).map(k => [k, k !== 'grid']));
const view = { x: 40, z: 0, k: 5 };
const pack = { size: 4, lo: 1, hi: 3 };
let search = '';

// ---------------------------------------------------------------- loading
// the editor's data comes from the dev server (server.js, RAVENHOLD_DEV=1). A server started before the editor existed, or
// without dev mode, doesn't have it: say so instead of leaving a blank page
const [meta, m0, d0] = await Promise.all(['/editor/api/meta', '/editor/api/map', '/editor/api/dungeons'].map(u => fetch(u).then(r => r.json()))).catch(() => {
  document.querySelector('.ed').innerHTML = `<div style="grid-column:1/-1;display:grid;place-items:center;padding:40px;text-align:center"><div style="max-width:620px"><h3>The map editor can't reach its server</h3>
    <p style="color:var(--dim)">It needs a server started with the current code and <b>RAVENHOLD_DEV=1</b>, for example:<br><code>RAVENHOLD_DEV=1 PORT=5280 DATA_DIR=&lt;scratch folder&gt; node server.js</code><br>then open <b>/editor</b> on that port. A server started before the editor existed (15 Nov 2026) has to be restarted first.</p></div></div>`;
  throw new Error('editor API not available');
});
META = meta; map = m0;
// which map is being edited: the town ('town') or a dungeon ('dungeon', DGE.key); each file has its own unsaved state
let mode = 'town', dirtyDg = false, doorFor = null;
const DGE = createDungeonEditor({ view, toS: (x, z) => toS(x, z), toW: (a, b) => toW(a, b), W: () => W(), H: () => H(), r1, hue, kindPic, META, $,
  snapshot: () => snapshot(), changed: () => { dirtyDg = true; status(); v3.changed(true); refresh(); }, refresh: () => refresh(), draw: () => draw(), status: (m, c) => status(m, c),
  mouseW: () => mouse && toW(mouse.x, mouse.y), pickDoor: d => { doorFor = d.key; setMode('town'); place = { door: d.key }; refresh(); } });
DGE.file = d0;
const validateDg = () => validateDungeons(DGE.file, META.known, ZONES.town.bounds, { tavern: ZONES.tavern.bounds }, insideDungeon);
const SAVED = new Set(ALL.flatMap(L => map[L].map(o => L + JSON.stringify(o))));   // entries as loaded: warnings about these are older than this edit
let savedPerf = null, showOld = false;

// ---------------------------------------------------------------- helpers on entries
const posOf = (L, o) => L === 'buildings' ? { x: o.cx, z: o.cz } : isRoad(L) ? (p => ({ x: p[0], z: p[1] }))(o.pts[o.pts.length >> 1]) : { x: o.x, z: o.z };
const setPos = (L, o, x, z) => { if (L === 'buildings') { o.cx = r1(x); o.cz = r1(z); } else { o.x = r1(x); o.z = r1(z); } };
const radiusOf = (L, o) => L === 'decor' ? (DECOR_R[o.type] || 1) * (o.s || 1) : L === 'chestSpots' ? 0.6 : L === 'enemySpawns' ? 0.55 : L === 'props' && o.shape === 'c' ? o.r : 0;
// move a selection by (dx, dz) from where it was (snap: a copy of it then); a road point, a whole road, or a thing
function moveBy(s, snap, dx, dz) { const { L, o } = s;
  if (s.pt != null) o.pts[s.pt] = [r1(snap.pts[s.pt][0] + dx), r1(snap.pts[s.pt][1] + dz)];
  else if (isRoad(L)) o.pts = snap.pts.map(([x, z]) => [r1(x + dx), r1(z + dz)]);
  else { const p = posOf(L, snap); setPos(L, o, p.x + dx, p.z + dz); } }
function hit(L, o, x, z) {
  if (isRoad(L)) return onRoad(o, x, z, Math.max(0.3, 4 / view.k));
  if (L === 'regions') { const d = Math.hypot(x - o.x, z - o.z); return d < Math.max(1.5, 9 / view.k) || Math.abs(d - o.r) < 6 / view.k; }   // its middle or its rim
  if (L === 'buildings') return Math.abs(x - o.cx) <= o.w / 2 && Math.abs(z - o.cz) <= o.d / 2;
  if (L === 'props' && o.shape === 'r') return Math.abs(x - o.x) <= o.w / 2 + 0.1 && Math.abs(z - o.z) <= o.d / 2 + 0.1;
  return Math.hypot(x - o.x, z - o.z) <= Math.max(0.45, radiusOf(L, o));
}
function under(x, z) {   // topmost first: creatures, chests, props, decor, buildings, regions (middle or rim), roads
  for (const L of ['enemySpawns', 'chestSpots', 'props', 'decor', 'buildings', 'regions', 'streets', 'dirtPaths']) { if (!layerOn(L)) continue;
    const list = map[L]; for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if ((L !== 'props' || (o.zone || 'town') === 'town') && hit(L, o, x, z)) return { L, o }; } }
  return null;
}
const isSel = (L, o) => sel.some(s => s.o === o);
const label = (L, o) => isRoad(L) ? `${ROAD[L].name}${o.id ? ' ' + o.id : ''} (${o.w} m, ${o.pts.length} points)` : L === 'regions' ? `Region: ${o.name} · ${REGION_KINDS[o.kind] || o.kind} ${o.lvl[0]}–${o.lvl[1]}` : L === 'buildings' ? `Building: ${o.name || o.id}` : L === 'props' ? `Prop: ${o.type}` : L === 'decor' ? `Decoration: ${o.type}` : L === 'chestSpots' ? `Chest spot (${o.kind})` : `${META.enemy[o.kind]?.name || o.kind} (pack ${o.pack || '–'})`;
const matches = (L, o) => !search || [o.type, o.kind, o.pack, o.id, o.name, isRoad(L) && ROAD[L].name].some(v => v && String(v).toLowerCase().includes(search));

// ---------------------------------------------------------------- history
// the history holds both files (the town map and the dungeons), so undo works the same in either mode
const state = () => JSON.stringify({ m: map, d: DGE.file, k: DGE.key });
function restore(j) { const o = JSON.parse(j); map = o.m; DGE.file = o.d; if (o.k !== DGE.key) DGE.key = o.k; sel = []; }
function snapshot() { hist.push(state()); if (hist.length > 200) hist.shift(); fut = []; }
function changed() { if (mode === 'town') dirty = true; else dirtyDg = true; status(); v3.changed(true); refresh(); }
function undo() { if (!hist.length) return; fut.push(state()); restore(hist.pop()); dirty = true; dirtyDg = true; status(); v3.changed(true); refresh(); }
function redo() { if (!fut.length) return; hist.push(state()); restore(fut.pop()); dirty = true; dirtyDg = true; status(); v3.changed(true); refresh(); }

// ---------------------------------------------------------------- view
const W = () => cv.clientWidth, H = () => cv.clientHeight;
const toS = (x, z) => [(x - view.x) * view.k + W() / 2, (z - view.z) * view.k + H() / 2];
const toW = (sx, sy) => [(sx - W() / 2) / view.k + view.x, (sy - H() / 2) / view.k + view.z];
function resize() { const d = devicePixelRatio || 1; cv.width = W() * d; cv.height = H() * d; g.setTransform(d, 0, 0, d, 0, 0); draw(); }
addEventListener('resize', resize);

// ---------------------------------------------------------------- drawing
// the handles of what's selected, in screen space: road points, + between them, region rims
function handles() {
  const out = [];
  for (const s of sel) { if (s.L === 'regions') out.push({ rim: s.o, sx: toS(s.o.x + s.o.r, s.o.z) });
    else if (isRoad(s.L) && !out.some(h => h.o === s.o)) { const P = s.o.pts;
      P.forEach((p, i) => out.push({ L: s.L, o: s.o, pt: i, sx: toS(p[0], p[1]) }));
      for (let i = 0; i < P.length - 1; i++) out.push({ L: s.L, o: s.o, ins: i, sx: toS((P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2) }); } }
  return out;
}
const handleAt = (sx, sy) => handles().find(h => Math.hypot(h.sx[0] - sx, h.sx[1] - sy) <= 7);
function draw() {
  const w = W(), h = H(); g.fillStyle = '#0a0806'; g.fillRect(0, 0, w, h);
  if (mode === 'dungeon') { DGE.draw(g); if (DGE.place && mouse && !DGE.place.pts) { g.strokeStyle = '#ecd49a'; g.beginPath(); g.arc(mouse.x, mouse.y, 8, 0, Math.PI * 2); g.stroke(); }
    if (place?.play && mouse) { g.strokeStyle = '#7ad07a'; g.beginPath(); g.arc(mouse.x, mouse.y, 9, 0, Math.PI * 2); g.stroke(); } return; }
  const k = view.k, rect = (x0, z0, x1, z1) => { const [a, b] = toS(x0, z0), [c, d] = toS(x1, z1); return [a, b, c - a, d - b]; };
  // the zone: ground, water west of the quay, the pier
  g.fillStyle = '#1c1a14'; g.fillRect(...rect(B.minX, B.minZ, B.maxX, B.maxZ));
  g.fillStyle = '#10202c'; g.fillRect(...rect(B.minX, B.minZ, QUAY_X, B.maxZ)); g.fillStyle = '#4a3a28'; g.fillRect(...rect(PIER.minX, PIER.minZ, PIER.maxX, PIER.maxZ));
  if (layers.grid && gridImg) { g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 0.35; const [a, b] = toS(gridImg.minX, gridImg.minZ); g.drawImage(gridImg.c, a, b, gridImg.c.width * CELL * k, gridImg.c.height * CELL * k); g.restore(); }
  const dim = (L, o) => search && !matches(L, o);
  // regions: a circle, its name and levels; the selected one with its middle and a handle on the rim
  if (layers.regions) for (const R of map.regions) { const [x, y] = toS(R.x, R.z), on = isSel('regions', R); g.globalAlpha = dim('regions', R) ? 0.3 : 1;
    g.beginPath(); g.arc(x, y, R.r * k, 0, Math.PI * 2); g.fillStyle = on ? '#6a8ac030' : '#6a8ac014'; g.fill(); g.strokeStyle = on ? '#bcd0f4' : '#6a8ac066'; g.lineWidth = on ? 2 : 1; g.setLineDash(on ? [] : [6, 6]); g.stroke(); g.setLineDash([]);
    g.beginPath(); g.arc(x, y, on ? 4 : 2.5, 0, Math.PI * 2); g.fillStyle = on ? '#bcd0f4' : '#6a8ac0aa'; g.fill();
    if (k > 1.6) { g.fillStyle = '#9ab4e0'; g.font = `600 ${Math.min(16, 6 + k * 1.2)}px Cinzel`; g.textAlign = 'center'; g.fillText(`${R.name} · ${R.lvl[0]}–${R.lvl[1]}`, x, y - R.r * k - 4); } }
  g.globalAlpha = 1;
  // streets and dirt paths, as the game lays them (shared/roads.js)
  if (layers.paths) for (const L of ['dirtPaths', 'streets']) for (const o of map[L]) { const on = isSel(L, o); g.globalAlpha = dim(L, o) ? 0.3 : 1;
    g.beginPath(); roadPath(g, o, toS, k); g.fillStyle = L === 'streets' ? (on ? '#7a6a50' : '#4a4134') : (on ? '#6a5636' : '#3a3024'); g.fill();
    if (on) { g.strokeStyle = '#ffe7a0aa'; g.lineWidth = 1.2; g.stroke(); } }
  g.globalAlpha = 1;
  // walls, towers
  if (layers.fixed) { g.fillStyle = '#5a5248'; for (const wl of WALLS) g.fillRect(...rect(Math.min(wl.x1, wl.x2) - WALL_THICK / 2, Math.min(wl.z1, wl.z2) - WALL_THICK / 2, Math.max(wl.x1, wl.x2) + WALL_THICK / 2, Math.max(wl.z1, wl.z2) + WALL_THICK / 2));
    for (const t of TOWERS) { const [x, y] = toS(t.x, t.z); g.beginPath(); g.arc(x, y, t.r * k, 0, Math.PI * 2); g.fillStyle = '#6a6258'; g.fill(); } }
  // buildings
  if (layers.buildings) for (const o of map.buildings) { const [x, y, bw, bh] = rect(o.cx - o.w / 2, o.cz - o.d / 2, o.cx + o.w / 2, o.cz + o.d / 2);
    g.fillStyle = '#3a2c1e'; g.fillRect(x, y, bw, bh); g.strokeStyle = isSel('buildings', o) ? '#ffe7a0' : '#9a7a52'; g.lineWidth = isSel('buildings', o) ? 3 : 1.5; g.strokeRect(x, y, bw, bh);
    if (k > 2.5) { g.fillStyle = '#d8c09a'; g.font = `600 ${Math.min(14, 4 + k)}px Cinzel`; g.textAlign = 'center'; g.fillText(o.name || o.id, x + bw / 2, y + bh / 2 + 4); } }
  // props: their collision shapes
  if (layers.props) for (const o of map.props) { if ((o.zone || 'town') !== 'town') continue; const s = isSel('props', o); g.globalAlpha = dim('props', o) ? 0.2 : 1;
    g.fillStyle = s ? '#ffe7a088' : '#d8b06055'; g.strokeStyle = s ? '#ffe7a0' : '#d8b060'; g.lineWidth = s ? 2.5 : 1.2;
    if (o.shape === 'c') { const [x, y] = toS(o.x, o.z); g.beginPath(); g.arc(x, y, Math.max(2, o.r * k), 0, Math.PI * 2); g.fill(); g.stroke(); }
    else { const r = rect(o.x - o.w / 2, o.z - o.d / 2, o.x + o.w / 2, o.z + o.d / 2); g.fillRect(...r); g.strokeRect(...r); }
    if (k > 7) { const [x, y] = toS(o.x, o.z); g.fillStyle = '#f0dcb0'; g.font = '11px Alegreya Sans'; g.textAlign = 'center'; g.fillText(o.type, x, y + 3); } }
  // decoration
  if (layers.decor) for (const o of map.decor) { const [x, y] = toS(o.x, o.z), r = Math.max(2.5, radiusOf('decor', o) * k), s = isSel('decor', o); g.globalAlpha = dim('decor', o) ? 0.2 : 1;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = s ? '#c8f0a088' : '#7cae5a44'; g.fill(); g.strokeStyle = s ? '#e8ffc8' : '#7cae5a'; g.lineWidth = s ? 2.5 : 1; g.stroke();
    const a = o.rot || 0; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * r, y + Math.cos(a) * r); g.stroke();
    if (k > 7) { g.fillStyle = '#d0e8b8'; g.font = '11px Alegreya Sans'; g.textAlign = 'center'; g.fillText(o.type, x, y - r - 3); } }
  // chest spots
  if (layers.chestSpots) for (const o of map.chestSpots) { const [x, y] = toS(o.x, o.z), s = Math.max(5, 0.9 * k), on = isSel('chestSpots', o); g.globalAlpha = dim('chestSpots', o) ? 0.2 : 1;
    g.fillStyle = o.kind === 'iron' ? '#8a8a96' : '#b08040'; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = on ? '#fff' : '#f0c040'; g.lineWidth = on ? 3 : 1.5; g.strokeRect(x - s / 2, y - s / 2, s, s); }
  // creatures: a dot each, coloured by kind; the selected ones' packs joined to their middle
  if (layers.enemySpawns) {
    const selPacks = new Set(sel.filter(s => s.L === 'enemySpawns').map(s => s.o.pack));
    for (const pk of selPacks) { const mem = map.enemySpawns.filter(e => e.pack === pk); if (mem.length < 2) continue; const cx = mem.reduce((a, e) => a + e.x, 0) / mem.length, cz = mem.reduce((a, e) => a + e.z, 0) / mem.length, [px, py] = toS(cx, cz);
      g.strokeStyle = '#ffffff55'; g.lineWidth = 1; for (const e of mem) { const [x, y] = toS(e.x, e.z); g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); } }
    const selR = sel.filter(s => s.L === 'regions').map(s => s.o), inSel = o => selR.some(R => Math.hypot(o.x - R.x, o.z - R.z) < R.r);
    for (const o of map.enemySpawns) { const [x, y] = toS(o.x, o.z), r = Math.max(2.5, 0.55 * k), on = isSel('enemySpawns', o), E = META.enemy[o.kind]; g.globalAlpha = dim('enemySpawns', o) ? 0.15 : 1;
      if (selR.length && inSel(o)) { g.beginPath(); g.arc(x, y, r + 3, 0, Math.PI * 2); g.strokeStyle = '#bcd0f4'; g.lineWidth = 1.5; g.stroke(); }
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = `hsl(${hue(o.kind)} 65% ${E?.elite ? 62 : 48}%)`; g.fill(); g.strokeStyle = on ? '#fff' : '#000'; g.lineWidth = on ? 2.5 : 1; g.stroke(); }
  }
  g.globalAlpha = 1;
  // the people, portals and the town spawn (reference, not editable here)
  if (layers.fixed) {
    for (const p of PORTALS) if (p.zone === 'town') { const [x, y] = toS(p.x, p.z); g.fillStyle = '#5ab0ff'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.fill(); }
    for (const n of NPCS) if (n.zone === 'town') { const [x, y] = toS(n.x, n.z); g.fillStyle = '#e8e0f0'; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
    for (const D of DGE.file.dungeons) { const [x, y] = toS(D.mouth.x, D.mouth.z), ice = D.theme === 'ice'; g.fillStyle = ice ? '#bfe6ff' : '#d8a060'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x, y - 9); g.lineTo(x + 8, y); g.lineTo(x, y + 9); g.lineTo(x - 8, y); g.closePath(); g.fill(); g.stroke();
      if (view.k > 1.6) { g.fillStyle = ice ? '#c8e4f8' : '#f3c8a4'; g.font = `600 ${Math.min(14, 6 + view.k)}px Cinzel`; g.textAlign = 'center'; g.fillText(D.name, x, y - 13); } }
    const [sx, sy] = toS(SPAWN.x, SPAWN.z); g.strokeStyle = '#7ad07a'; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.stroke();
  }
  // handles: the selected roads' points (and a + between each two, to add one), the selected regions' rims
  for (const hd of handles()) { const [x, y] = hd.sx; g.lineWidth = 1.5;
    if (hd.rim) { g.fillStyle = '#bcd0f4'; g.strokeStyle = '#000'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); g.stroke(); }
    else if (hd.ins != null) { g.fillStyle = '#0a0806cc'; g.strokeStyle = '#ecd49a'; g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); }
    else { const on = sel.some(s => s.o === hd.o && s.pt === hd.pt); g.fillStyle = on ? '#ffe7a0' : '#2a1f12'; g.strokeStyle = '#ffe7a0'; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); } }
  if (place?.cat === 'road' && place.pts.length) { const pts = [...place.pts, ...(mouse ? [toW(mouse.x, mouse.y)] : [])];
    g.beginPath(); roadPath(g, { w: ROAD[place.type].w, pts }, toS, k); g.fillStyle = '#ecd49a44'; g.fill();
    g.strokeStyle = '#ecd49a'; g.lineWidth = 1.5; g.beginPath(); pts.forEach((p, i) => { const [x, y] = toS(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    for (const p of place.pts) { const [x, y] = toS(p[0], p[1]); g.fillStyle = '#ecd49a'; g.fillRect(x - 4, y - 4, 8, 8); } }
  // hover and the box being dragged
  if (hover) { const { L, o } = hover, p = posOf(L, o), [x, y] = toS(p.x, p.z); g.fillStyle = '#fff'; g.font = '12px Alegreya Sans'; g.textAlign = 'left'; g.fillText(label(L, o), x + 10, y - 8); }
  if (drag?.box) { const { x0, y0, x1, y1 } = drag.box; g.strokeStyle = '#ecd49a'; g.setLineDash([4, 4]); g.strokeRect(x0, y0, x1 - x0, y1 - y0); g.setLineDash([]); }
  if (place && mouse) { const [x, y] = toS(...toW(mouse.x, mouse.y)); g.strokeStyle = '#ecd49a'; g.beginPath(); g.arc(x, y, 8, 0, Math.PI * 2); g.stroke(); }
}

// ---------------------------------------------------------------- mouse
let drag = null, mouse = null, space = false;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId); const [x, z] = toW(e.offsetX, e.offsetY);
  if (e.button === 2 || e.button === 1 || space) { drag = { pan: true, sx: e.offsetX, sy: e.offsetY, vx: view.x, vz: view.z }; cv.classList.add('pan'); return; }
  if (place?.play) return playAt(x, z);
  if (mode === 'dungeon') { DGE.down(e, x, z); return; }
  if (place?.door) return setDoor(x, z);
  if (place) { if (place.cat === 'road') return roadPoint(x, z); doPlace(x, z); return; }
  const hd = handleAt(e.offsetX, e.offsetY);
  if (hd?.rim) { drag = { rim: hd.rim, moved: false }; return; }
  if (hd && hd.ins != null) { snapshot(); hd.o.pts.splice(hd.ins + 1, 0, [r1(x), r1(z)]); sel = [{ L: hd.L, o: hd.o, pt: hd.ins + 1 }];   // a new point, dragged at once
    drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: true }; changed(); return; }
  if (hd) { sel = [{ L: hd.L, o: hd.o, pt: hd.pt }]; drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: false }; refresh(); return; }
  const h = under(x, z);
  if (h) { if (!isSel(h.L, h.o)) { if (!e.shiftKey) sel = []; sel.push(h); }
    else if (e.shiftKey) { sel = sel.filter(s => s.o !== h.o); refresh(); return; }
    else sel = sel.map(s => s.o === h.o ? h : s).filter((s, i, a) => a.findIndex(t => t.o === s.o) === i);   // a road's point selected: the whole road again
    drag = { move: true, x0: x, z0: z, start: sel.map(s => ({ s, snap: clone(s.o) })), moved: false }; refresh(); return; }
  if (!e.shiftKey) sel = []; drag = { box: { x0: e.offsetX, y0: e.offsetY, x1: e.offsetX, y1: e.offsetY } }; refresh();
});
cv.addEventListener('pointermove', e => {
  mouse = { x: e.offsetX, y: e.offsetY }; const [x, z] = toW(e.offsetX, e.offsetY); $('#coords').textContent = `x ${x.toFixed(1)}  z ${z.toFixed(1)}`;
  if (mode === 'dungeon' && !drag?.pan) { if (!DGE.move(e, x, z)) draw(); return; }
  if (!drag) { const h = under(x, z); if ((h?.o || null) !== (hover?.o || null)) hover = h; draw(); return; }
  if (drag.pan) { view.x = drag.vx - (e.offsetX - drag.sx) / view.k; view.z = drag.vz - (e.offsetY - drag.sy) / view.k; draw(); if (vmode === 'split') v3.focus(view.x, view.z); return; }
  if (drag.move) { const dx = x - drag.x0, dz = z - drag.z0; if (!drag.moved && Math.hypot(dx, dz) * view.k < 3) return;
    if (!drag.moved) { snapshot(); drag.moved = true; } for (const st of drag.start) moveBy(st.s, st.snap, dx, dz); draw(); return; }
  if (drag.rim) { if (!drag.moved) { snapshot(); drag.moved = true; } drag.rim.r = r1(Math.max(2, Math.hypot(x - drag.rim.x, z - drag.rim.z))); draw(); return; }
  if (drag.box) { drag.box.x1 = e.offsetX; drag.box.y1 = e.offsetY; draw(); }
});
cv.addEventListener('pointerup', e => {
  cv.classList.remove('pan');
  if (mode === 'dungeon' && !drag?.pan) { DGE.up(e); drag = null; refresh(); return; }
  if (drag?.box) { const b = drag.box, [ax, az] = toW(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), [bx, bz] = toW(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
    if (Math.abs(b.x1 - b.x0) > 3) for (const L of LISTS) { if (!layers[L]) continue; for (const o of map[L]) { if (L === 'props' && (o.zone || 'town') !== 'town') continue; const p = posOf(L, o); if (p.x >= ax && p.x <= bx && p.z >= az && p.z <= bz && !isSel(L, o)) sel.push({ L, o }); } } }
  if ((drag?.move || drag?.rim) && drag.moved) changed();
  drag = null; refresh();
});
cv.addEventListener('dblclick', e => { if (mode === 'dungeon') { const [x, z] = toW(e.offsetX, e.offsetY); return DGE.dbl(e, x, z); } if (place?.cat === 'road') return finishRoad(); const [x, z] = toW(e.offsetX, e.offsetY), h = under(x, z); if (h?.L === 'enemySpawns' && h.o.pack) { sel = map.enemySpawns.filter(o => o.pack === h.o.pack).map(o => ({ L: 'enemySpawns', o })); refresh(); } });
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = toW(e.offsetX, e.offsetY); view.k = Math.max(0.8, Math.min(60, view.k * Math.exp(-e.deltaY * 0.0015)));
  const [x2, z2] = toW(e.offsetX, e.offsetY); view.x += x - x2; view.z += z - z2; draw(); }, { passive: false });

// ---------------------------------------------------------------- keys
addEventListener('keydown', e => {
  if (e.target.matches?.('input, select, textarea')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === ' ') { space = true; e.preventDefault(); return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); saveAll(); return; }
  if (mode === 'dungeon') { if (e.key === 'Escape' && place?.play) { place = null; refresh(); return; } DGE.keyDown(e); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
  if (e.key === 'Enter' && place?.cat === 'road') { finishRoad(); return; }
  if (e.key === 'Escape') { if (place?.cat === 'road' && place.pts.length >= 2) return finishRoad(); place = null; sel = []; refresh(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return; }
  if (e.key === 'r' || e.key === 'R') return rotate(e.shiftKey ? -1 : 1);
  if (e.key === '[' || e.key === ']') return scale(e.key === ']' ? 1.1 : 1 / 1.1);
  const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (nudge && sel.length) { e.preventDefault(); snapshot(); const st = e.shiftKey ? 2 : 0.5; for (const s of sel) moveBy(s, clone(s.o), nudge[0] * st, nudge[1] * st); changed(); }
});
addEventListener('keyup', e => { if (e.key === ' ') space = false; });

// ---------------------------------------------------------------- edits
function remove() {
  const pts = sel.filter(s => s.pt != null);
  if (pts.length) {   // road points: a road keeps at least two
    if (pts.some(s => s.o.pts.length - pts.filter(t => t.o === s.o).length < 2)) { status('A road needs two points. To remove the road, click it and press Delete.', 'err'); return; }
    snapshot(); for (const s of pts.sort((a, b) => b.pt - a.pt)) s.o.pts.splice(s.pt, 1); sel = [...new Set(pts.map(s => s.o))].map(o => ({ L: pts.find(s => s.o === o).L, o })); changed(); return; }
  const del = sel.filter(s => s.L !== 'buildings'); if (!del.length) return; snapshot();
  for (const s of del) { const i = map[s.L].indexOf(s.o); if (i >= 0) map[s.L].splice(i, 1); }
  sel = sel.filter(s => s.L === 'buildings'); changed();
}
function duplicate() {
  const dup = sel.filter((s, i, a) => s.L !== 'buildings' && a.findIndex(t => t.o === s.o) === i); if (!dup.length) return; snapshot(); const packs = new Map();
  sel = dup.map(s => { const o = clone(s.o);
    if (isRoad(s.L)) { o.pts = o.pts.map(([x, z]) => [r1(x + 3), r1(z + 3)]); if (o.id) o.id = newId('st'); map[s.L].push(o); return { L: s.L, o }; }
    if (s.L === 'regions') { o.x = r1(o.x + 5); o.z = r1(o.z + 5); o.id = newId('r'); o.name += ' (copy)'; delete o.lx; delete o.lz; map.regions.push(o); return { L: s.L, o }; }
    o.x = r1(o.x + 1.5); o.z = r1(o.z + 1.5);
    if (s.L === 'enemySpawns' && o.pack) { if (!packs.has(o.pack)) packs.set(o.pack, newPack()); o.pack = packs.get(o.pack); delete o.grown; }
    map[s.L].push(o); return { L: s.L, o }; });
  changed();
}
function rotate(dir) { const r = sel.filter(s => s.L === 'decor'); if (!r.length) return; snapshot(); for (const s of r) s.o.rot = +(((s.o.rot || 0) + dir * Math.PI / 12) % (Math.PI * 2)).toFixed(3); changed(); }
function scale(f) { const r = sel.filter(s => s.L === 'decor' || (s.L === 'props' && s.o.shape === 'c')); if (!r.length) return; snapshot();
  for (const s of r) { if (s.L === 'decor') s.o.s = +Math.max(0.3, Math.min(3, (s.o.s || 1) * f)).toFixed(2); else s.o.r = +Math.max(0.1, Math.min(5, s.o.r * f)).toFixed(2); } changed(); }
// drawing a new road: each click adds a point; Enter, a double-click or Esc finishes it (two points or more)
function roadPoint(x, z) { const p = [r1(x), r1(z)], last = place.pts.at(-1); if (!last || Math.hypot(last[0] - p[0], last[1] - p[1]) > 0.3) place.pts.push(p); refresh(); }
function finishRoad() {
  const P = place; place = null; if (!P || P.pts.length < 2) { refresh(); return; }
  snapshot(); const o = { ...(P.type === 'streets' ? { id: newId('st') } : {}), w: ROAD[P.type].w, pts: P.pts }; map[P.type].push(o); sel = [{ L: P.type, o }]; changed();
}
const newPack = () => 'ed_' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
function doPlace(x, z) {
  snapshot(); const P = place; let added = [];
  if (P.cat === 'props') { const t = map.props.find(p => p.type === P.type && (p.zone || 'town') === 'town') || map.props.find(p => p.type === P.type);
    const o = { ...(t ? JSON.parse(JSON.stringify(t)) : { shape: 'c', r: 0.5 }), type: P.type, zone: 'town', x: r1(x), z: r1(z) }; delete o.light; map.props.push(o); added = [{ L: 'props', o }]; }   // (a lamp's light is a real PointLight: off unless asked for)
  else if (P.cat === 'decor') { const o = { type: P.type, x: r1(x), z: r1(z), rot: 0 }; map.decor.push(o); added = [{ L: 'decor', o }]; }
  else if (P.cat === 'region') { const o = { id: newId('r'), kind: 'wolf', name: 'New region', x: r1(x), z: r1(z), r: 12, lvl: [pack.lo, Math.max(pack.lo, pack.hi)] }; map.regions.push(o); added = [{ L: 'regions', o }]; place = null; }
  else if (P.cat === 'chests') { const o = { kind: P.type, x: r1(x), z: r1(z), pack: 'editor' }; map.chestSpots.push(o); added = [{ L: 'chestSpots', o }]; }
  else if (P.cat === 'kinds') { const id = newPack(), n = Math.max(1, Math.min(12, pack.size | 0)), lo = Math.max(1, pack.lo | 0), hi = Math.max(lo, pack.hi | 0);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, d = n === 1 ? 0 : 1.2 + 0.55 * Math.sqrt(i); const o = { kind: P.type, x: r1(x + Math.cos(a) * d), z: r1(z + Math.sin(a) * d), lvl: [lo, hi], pack: id }; map.enemySpawns.push(o); added.push({ L: 'enemySpawns', o }); } }
  sel = added; changed();
}

// ---------------------------------------------------------------- palette
function buildPalette() {
  if (mode === 'dungeon') { DGE.palette($('#palette')); return; }
  const pic = (cat, t) => { const f = cat === 'kinds' ? kindPic(t) : PREVIEW.has(t) ? t : null;
    return f ? `<img src="/assets/previews/${f}.png" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'sw'}))">` : `<i class="sw" style="background:${cat === 'kinds' ? `hsl(${hue(t)} 65% 48%)` : cat === 'chests' ? (t === 'iron' ? '#8a8a96' : '#b08040') : LCOL[cat === 'props' ? 'props' : 'decor']}"></i>`; };
  const sec = (title, cat, list, name = t => t.replace(/_/g, ' ')) => `<h4>${title}</h4><div class="grid">${list.map(t => `<div class="it" data-cat="${cat}" data-t="${t}" title="${name(t)}"><span class="ic">${pic(cat, t)}</span>${name(t)}</div>`).join('')}</div>`;
  const kinds = META.known.kinds.slice().sort((a, b) => (META.enemy[a].hp - META.enemy[b].hp));
  $('#palette').innerHTML = `<p>Click a type, then click the map to place it (Esc to stop). Buildings can be moved, not added.</p>`
    + sec('Props (they block movement)', 'props', META.known.props.filter(t => map.props.some(p => p.type === t && (p.zone || 'town') === 'town') || ['well', 'lamp', 'barrel', 'crate', 'bench', 'cart', 'anvil', 'tree', 'rock', 'tent', 'campfire', 'stall'].includes(t)))
    + sec('Decoration (no collision)', 'decor', META.known.decor)
    + sec('Chest spots', 'chests', META.known.chests)
    + `<h4>Roads and regions</h4><div class="grid">${[['road', 'streets', 'Street', '#7a6a50'], ['road', 'dirtPaths', 'Dirt path', '#6a5636'], ['region', 'region', 'Region', '#6a8ac0']].map(([c, t, n, col]) => `<div class="it" data-cat="${c}" data-t="${t}" title="${n}"><span class="ic"><i class="sw" style="background:${col}"></i></span>${n}</div>`).join('')}</div>`
    + `<h4>Creature packs</h4><div class="pack"><span>Pack size</span><input id="pk-n" type="number" min="1" max="12" value="${pack.size}"><span>Levels</span><span><input id="pk-lo" type="number" min="1" value="${pack.lo}"> – <input id="pk-hi" type="number" min="1" value="${pack.hi}"></span></div>`
    + sec('', 'kinds', kinds, t => META.enemy[t].name).replace('<h4></h4>', '');
  for (const [id, k] of [['pk-n', 'size'], ['pk-lo', 'lo'], ['pk-hi', 'hi']]) $('#' + id).onchange = e => { pack[k] = +e.target.value; };
  document.querySelectorAll('.pal .it').forEach(d => d.onclick = () => { const on = place && place.type === d.dataset.t && place.cat === d.dataset.cat; place = on ? null : { cat: d.dataset.cat, type: d.dataset.t, ...(d.dataset.cat === 'road' ? { pts: [] } : {}) }; refresh(); });
}

// ---------------------------------------------------------------- the selection panel
function propsPanel() {
  const el = $('#props');
  if (mode === 'dungeon') { DGE.panel(el); return; }
  if (!sel.length) { el.innerHTML = `<div class="none">Nothing selected. Click something on the map, or drag a box.</div>`; return; }
  const one = sel.length === 1 ? sel[0] : null, Ls = new Set(sel.map(s => s.L)), field = (k, v, attrs = '') => `<input data-k="${k}" value="${v ?? ''}" ${attrs}>`;
  let h = `<div class="ttl">${one ? label(one.L, one.o) : `${sel.length} selected`}</div>`;
  if (one && one.pt != null) { const q = one.o.pts[one.pt];   // one point of a road
    h = `<div class="ttl">${ROAD[one.L].name}: point ${one.pt + 1} of ${one.o.pts.length}</div><div class="row"><span>x</span>${field('px', q[0], 'type="number" step="0.1"')}</div><div class="row"><span>z</span>${field('pz', q[1], 'type="number" step="0.1"')}</div>`; }
  else if (one && isRoad(one.L)) { const { L, o } = one;   // a road
    h += `<div class="row"><span>kind</span><select data-k="roadkind">${Object.entries(ROAD).map(([k, R]) => `<option value="${k}" ${k === L ? 'selected' : ''}>${R.name}</option>`).join('')}</select></div>`
      + `<div class="row"><span>width (m)</span>${field('w', o.w, 'type="number" step="0.2" min="0.5" max="30"')}</div>` + (L === 'streets' ? `<div class="row"><span>id</span>${field('id', o.id || '', '')}</div>` : '')
      + `<div class="row"><span>points</span><span>${o.pts.length} · drag a square to move it, a + to add one; click a square and press Delete to remove it</span></div>`; }
  else if (one && one.L === 'regions') { const { o } = one, inside = map.enemySpawns.filter(e => Math.hypot(e.x - o.x, e.z - o.z) < o.r), kinds = {};
    for (const e of inside) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
    const lv = inside.length ? [Math.min(...inside.map(e => e.lvl[0])), Math.max(...inside.map(e => e.lvl[1]))] : null;
    h += `<div class="row"><span>name</span>${field('name', o.name, '')}</div><div class="row"><span>id</span>${field('id', o.id, '')}</div>`
      + `<div class="row"><span>creatures</span><select data-k="kind">${Object.entries(REGION_KINDS).map(([k, n]) => `<option value="${k}" ${k === o.kind ? 'selected' : ''}>${n}</option>`).join('')}</select></div>`
      + `<div class="row"><span>levels</span><span>${field('lo', o.lvl[0], 'type="number" min="1"')} – ${field('hi', o.lvl[1], 'type="number" min="1"')}</span></div>`
      + `<div class="row"><span>x</span>${field('x', o.x, 'type="number" step="0.5"')}</div><div class="row"><span>z</span>${field('z', o.z, 'type="number" step="0.5"')}</div><div class="row"><span>radius</span>${field('r', o.r, 'type="number" step="0.5" min="2"')}</div>`
      + `<div class="inside"><b>${inside.length}</b> creature spawn${inside.length === 1 ? '' : 's'} inside${lv ? `, levels ${lv[0]}–${lv[1]}` : ''}${inside.length ? ': ' + Object.entries(kinds).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${META.enemy[k]?.name || k} ${n}`).join(', ') : ''}`
      + `${lv && (lv[0] < o.lvl[0] - 2 || lv[1] > o.lvl[1] + 2) ? `<div class="note">The region says ${o.lvl[0]}–${o.lvl[1]}; its creatures are ${lv[0]}–${lv[1]}.</div>` : ''}`
      + `<div class="note">The world map shows the name and levels; quests point at the region nearest their creatures. The map's painted ground for the starting regions (fields, hills, ridge, glade, warcamp, den, meadow, hollow, wolfwood) goes by id.</div></div>`; }
  else if (one) { const { L, o } = one, p = posOf(L, o);
    h += `<div class="row"><span>x</span>${field('x', p.x, 'type="number" step="0.1"')}</div><div class="row"><span>z</span>${field('z', p.z, 'type="number" step="0.1"')}</div>`;
    if (L === 'props') { h += `<div class="row"><span>type</span><select data-k="type">${META.known.props.map(t => `<option ${t === o.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
      if (o.type === 'lamp') h += `<div class="row"><span>light</span><label class="chk"><input type="checkbox" data-k="light" ${o.light ? 'checked' : ''}> casts light <small>(a real light: costly, see the counter)</small></label></div>`;
      h += o.shape === 'c' ? `<div class="row"><span>radius</span>${field('r', o.r, 'type="number" step="0.05" min="0.1"')}</div>` : `<div class="row"><span>width</span>${field('w', o.w, 'type="number" step="0.1" min="0.1"')}</div><div class="row"><span>depth</span>${field('d', o.d, 'type="number" step="0.1" min="0.1"')}</div>`; }
    if (L === 'decor') h += `<div class="row"><span>type</span><select data-k="type">${META.known.decor.map(t => `<option ${t === o.type ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div class="row"><span>rotation°</span>${field('rotd', Math.round((o.rot || 0) * 180 / Math.PI), 'type="number" step="15"')}</div><div class="row"><span>size</span>${field('s', o.s ?? 1, 'type="number" step="0.1" min="0.3" max="3"')}</div>`;
    if (L === 'chestSpots') h += `<div class="row"><span>kind</span><select data-k="kind">${META.known.chests.map(t => `<option ${t === o.kind ? 'selected' : ''}>${t}</option>`).join('')}</select></div>`;
    if (L === 'buildings') h += `<div class="row"><span>size</span><span>${o.w} × ${o.d} m (baked)</span></div>`; }
  if (Ls.size === 1 && Ls.has('enemySpawns')) { const o = sel[0].o, same = k => sel.every(s => JSON.stringify(s.o[k]) === JSON.stringify(o[k]));
    h += `<div class="row"><span>creature</span><select data-k="kind">${same('kind') ? '' : '<option selected>(mixed)</option>'}${META.known.kinds.map(t => `<option value="${t}" ${same('kind') && t === o.kind ? 'selected' : ''}>${META.enemy[t].name}</option>`).join('')}</select></div>`
      + `<div class="row"><span>levels</span><span>${field('lo', same('lvl') ? o.lvl[0] : '', 'type="number" min="1"')} – ${field('hi', same('lvl') ? o.lvl[1] : '', 'type="number" min="1"')}</span></div>`
      + `<div class="row"><span>pack</span>${field('pack', same('pack') ? o.pack || '' : '', '')}</div>`; }
  h += `<div class="btns">${Ls.has('enemySpawns') ? '<button data-a="pack">Whole pack</button>' : ''}${Ls.has('regions') ? '<button data-a="inside">Creatures inside</button>' : ''}${one?.pt != null ? '<button data-a="del">Delete point</button><button data-a="go">Show</button></div>' : ''}${one?.pt != null ? '' : '<button data-a="dup">Duplicate</button><button data-a="del">Delete</button><button data-a="go">Show</button></div>'}`;
  el.innerHTML = h;
  el.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { const k = inp.dataset.k, v = inp.value; snapshot();
    for (const s of sel) { const o = s.o;
      if (k === 'px' || k === 'pz') { const q = o.pts[s.pt]; o.pts[s.pt] = k === 'px' ? [+v, q[1]] : [q[0], +v]; }
      else if (k === 'roadkind') { if (v !== s.L) { map[s.L].splice(map[s.L].indexOf(o), 1); if (v === 'streets' && !o.id) o.id = newId('st'); if (v === 'dirtPaths') delete o.id; map[v].push(o); s.L = v; } }
      else if (k === 'id' && isRoad(s.L) && !v) delete o.id;
      else if (k === 'x' || k === 'z') { const p = posOf(s.L, o); setPos(s.L, o, k === 'x' ? +v : p.x, k === 'z' ? +v : p.z); }
      else if (k === 'light') { if (inp.checked) o.light = true; else delete o.light; }
      else if (k === 'rotd') o.rot = +(+v * Math.PI / 180).toFixed(3);
      else if (k === 'lo' && v !== '') o.lvl = [+v, Math.max(+v, o.lvl[1])]; else if (k === 'hi' && v !== '') o.lvl = [Math.min(o.lvl[0], +v), +v];
      else if (k === 'kind' && v === '(mixed)') continue;
      else if (['r', 'w', 'd', 's'].includes(k)) o[k] = +v;
      else if (k === 'type' && s.L === 'props') { const t = map.props.find(p => p.type === v && p !== o); Object.assign(o, t ? { shape: t.shape, r: t.r, w: t.w, d: t.d } : {}, { type: v }); for (const kk of ['r', 'w', 'd']) if (o[kk] == null) delete o[kk]; }
      else o[k] = v; }
    changed(); });
  el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a;
    if (a === 'del') remove(); else if (a === 'dup') duplicate();
    else if (a === 'inside') { const R = sel.filter(s => s.L === 'regions').map(s => s.o); sel = map.enemySpawns.filter(e => R.some(o => Math.hypot(e.x - o.x, e.z - o.z) < o.r)).map(o => ({ L: 'enemySpawns', o })); refresh(); }
    else if (a === 'pack') { const pk = new Set(sel.map(s => s.o.pack).filter(Boolean)); sel = map.enemySpawns.filter(o => pk.has(o.pack)).map(o => ({ L: 'enemySpawns', o })); refresh(); }
    else if (a === 'go') { const p = posOf(sel[0].L, sel[0].o); view.x = p.x; view.z = p.z; view.k = Math.max(view.k, 10); draw(); } });
}

// ---------------------------------------------------------------- layers
function buildLayers() {
  if (mode === 'dungeon') { $('#layers').innerHTML = DGE.layersHtml(); document.querySelectorAll('#layers input').forEach(c => c.onchange = () => { DGE.setLayer(c.dataset.dl, c.checked); refresh(); }); return; }
  $('#layers').innerHTML = Object.entries(LAYER).map(([k, n]) => `<label><input type="checkbox" data-l="${k}" ${layers[k] ? 'checked' : ''}><i style="background:${LCOL[k]}"></i>${n}</label>`).join('');
  document.querySelectorAll('#layers input').forEach(c => c.onchange = () => { layers[c.dataset.l] = c.checked; if (c.dataset.l === 'grid' && c.checked) computeGrid(); refresh(); });
}

// ---------------------------------------------------------------- the walkable grid, reachability and warnings
// the game's own buildGrid on the edited map (world.js's lists are changed in place in this page only)
function computeGrid() {
  applyTownMap(JSON.parse(JSON.stringify(map))); const G = buildGrid('town');
  const c = document.createElement('canvas'); c.width = G.cols; c.height = G.rows; const x = c.getContext('2d'), img = x.createImageData(G.cols, G.rows);
  // reachable from the town spawn (4 directions)
  const reach = new Uint8Array(G.cols * G.rows), start = Math.floor((SPAWN.z - G.minZ) / CELL) * G.cols + Math.floor((SPAWN.x - G.minX) / CELL), q = [start]; reach[start] = 1;
  while (q.length) { const i = q.pop(), cc = i % G.cols, rr = (i / G.cols) | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c2 = cc + dc, r2 = rr + dr; if (c2 < 0 || r2 < 0 || c2 >= G.cols || r2 >= G.rows) continue; const j = r2 * G.cols + c2; if (!reach[j] && !G.blocked[j]) { reach[j] = 1; q.push(j); } } }
  for (let i = 0; i < G.blocked.length; i++) if (G.blocked[i]) { img.data[i * 4] = 200; img.data[i * 4 + 1] = 50; img.data[i * 4 + 2] = 50; img.data[i * 4 + 3] = 255; }
    else if (!reach[i]) { img.data[i * 4] = 220; img.data[i * 4 + 1] = 160; img.data[i * 4 + 2] = 40; img.data[i * 4 + 3] = 200; }
  x.putImageData(img, 0, 0); gridImg = { c, minX: G.minX, minZ: G.minZ, G, reach };
}
const cellOf = (x, z) => { const G = gridImg.G, c = Math.floor((x - G.minX) / CELL), r = Math.floor((z - G.minZ) / CELL); return c >= 0 && r >= 0 && c < G.cols && r < G.rows ? r * G.cols + c : -1; };
const overlap = (a, b) => { // two collision shapes (props: circles 'c', rectangles 'r'; buildings as rectangles)
  const box = o => o.shape === 'c' ? null : { x0: o.x - o.w / 2, x1: o.x + o.w / 2, z0: o.z - o.d / 2, z1: o.z + o.d / 2 };
  const A = box(a), Bx = box(b);
  if (!A && !Bx) return Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 0.05;
  if (A && Bx) return A.x0 < Bx.x1 - 0.05 && A.x1 > Bx.x0 + 0.05 && A.z0 < Bx.z1 - 0.05 && A.z1 > Bx.z0 + 0.05;
  const c = A ? b : a, R = A || Bx, nx = Math.max(R.x0, Math.min(c.x, R.x1)), nz = Math.max(R.z0, Math.min(c.z, R.z1)); return Math.hypot(c.x - nx, c.z - nz) < c.r - 0.05; };
function computeWarnings() {
  if (mode === 'dungeon') { warns = DGE.checkAll(validateDg).map(w => ({ ...w, old: false }));
    const d = DGE.D(), near = map.enemySpawns.filter(e => Math.hypot(e.x - d.mouth.x, e.z - d.mouth.z) < 10).length;   // its door on the main map
    if (!walkableTown(d.mouth.x, d.mouth.z) || !walkableTown(d.outside.x, d.outside.z)) warns.unshift({ bad: true, t: 'Its door on the main map is blocked or can\'t be reached (Pick on the main map)', old: false });
    if (near) warns.push({ bad: false, t: `${near} wild creature${near === 1 ? '' : 's'} spawn within 10 m of its door on the main map: you'd come out into a fight`, old: false });
    showWarnings(); return; }
  computeGrid(); const out = [], G = gridImg.G;
  const props = map.props.filter(p => (p.zone || 'town') === 'town'), bld = map.buildings.map(b => ({ x: b.cx, z: b.cz, w: b.w, d: b.d, shape: 'r', id: b.id }));
  for (let i = 0; i < props.length; i++) { const a = props[i];
    for (let j = i + 1; j < props.length; j++) if (overlap(a, props[j])) out.push({ bad: false, t: `${a.type} overlaps a ${props[j].type}`, L: 'props', o: a });
    for (const b of bld) if (overlap(a, b)) out.push({ bad: true, t: `${a.type} stands inside ${b.id}`, L: 'props', o: a });
    for (const r of [...map.streets, ...map.dirtPaths]) if (onRoad(r, a.x, a.z, a.shape === 'c' ? a.r : Math.max(a.w, a.d) / 2)) { out.push({ bad: false, t: `${a.type} is on a road or path`, L: 'props', o: a }); break; } }
  const check = (L, o, what) => { const i = cellOf(o.x, o.z); if (i < 0) out.push({ bad: true, t: `${what} is off the map`, L, o }); else if (G.blocked[i]) out.push({ bad: true, t: `${what} stands on a blocked spot`, L, o }); else if (!gridImg.reach[i]) out.push({ bad: true, t: `${what} can't be reached from the town`, L, o }); };
  for (const o of map.enemySpawns) check('enemySpawns', o, META.enemy[o.kind]?.name || o.kind);
  for (const o of map.chestSpots) check('chestSpots', o, 'Chest spot');
  for (const n of [...NPCS.filter(n => n.zone === 'town'), ...VENDORS]) { const i = cellOf(n.x, n.z); if (i >= 0 && !gridImg.reach[i] && !G.blocked[i]) out.push({ bad: true, t: `${n.name || n.look || n.id} can't be reached`, L: null }); }
  for (const p of PORTALS) if (p.zone === 'town') { const i = cellOf(p.x, p.z); if (i >= 0 && !gridImg.reach[i]) out.push({ bad: true, t: `The way to ${p.to} is cut off`, L: null }); }
  for (const R of map.regions) if (!map.enemySpawns.some(e => Math.hypot(e.x - R.x, e.z - R.z) < R.r)) out.push({ bad: false, t: `${R.name} has no creatures in it`, L: 'regions', o: R });
  const errs = validateMap(map, META.known, Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.bounds])));
  for (const t of errs) out.unshift({ bad: true, t: 'Can\'t save: ' + t, L: null });
  for (const w of out) w.old = !!w.L && SAVED.has(w.L + JSON.stringify(w.o));
  warns = out.sort((a, b) => a.old - b.old); showWarnings();
}
function showWarnings() {
  const el = $('#warns'), now = warns.filter(w => !w.old), old = warns.length - now.length; $('#wcount').textContent = `(${now.length} new${old ? `, ${old} already in the saved map` : ''})`;
  el.innerHTML = (now.length ? '' : '<div class="ok">No problems with your changes.</div>')
    + warns.map((w, i) => w.old && !showOld ? '' : `<div class="${w.bad ? 'bad' : ''} ${w.old ? 'old' : ''}" data-i="${i}">${w.t}</div>`).join('')
    + (old ? `<button class="more" id="w-old">${showOld ? 'Hide' : 'Show'} the ${old} in the saved map</button>` : '');
  if (old) $('#w-old').onclick = () => { showOld = !showOld; showWarnings(); };
  el.querySelectorAll('[data-i]').forEach(d => d.onclick = () => { const w = warns[+d.dataset.i]; if (mode === 'dungeon') { DGE.focus(w); refresh(); return; } if (!w.L) return; sel = [{ L: w.L, o: w.o }]; const p = posOf(w.L, w.o); view.x = p.x; view.z = p.z; view.k = Math.max(view.k, 12); refresh(); });
}

// ---------------------------------------------------------------- performance estimate (PERFORMANCE.md budgets)
// Finds the busiest spot and estimates its draw calls and creatures on screen. The costs were fitted to the game's own
// draw calls measured at 18 spots in the town and the wilds (15 Nov 2026, the test browser; mean error about 28 calls):
// everything within about 24 m east-west and 20 m north-south of the hero counts (the shadow camera reaches past the
// screen), a base of ~70 calls, a building ~43, a prop ~6, a decoration ~2.5, a creature ~1.7. Creatures on screen: a
// 34 × 26 m window, about 0.02 ms of frame each (PERFORMANCE.md).
const COST = { base: 70, building: 43, prop: 6, decor: 2.5, chest: 3, creature: 1.7, budget: 600, creatureMs: 0.02 };
function busiest() {
  const VW = 48, VH = 40, SW = 34, SH = 26, step = 4, items = [...map.buildings.map(b => [b.cx, b.cz, COST.building, 0]), ...map.props.filter(p => (p.zone || 'town') === 'town').map(p => [p.x, p.z, COST.prop, 0]), ...map.decor.map(d => [d.x, d.z, COST.decor, 0]), ...map.chestSpots.map(c => [c.x, c.z, COST.chest, 0]), ...map.enemySpawns.map(e => [e.x, e.z, COST.creature, 1])];
  let best = { calls: 0, cre: 0 }, bestCre = { cre: 0 };
  for (let x = B.minX; x < B.maxX; x += step) for (let z = B.minZ; z < B.maxZ; z += step) { let calls = COST.base, cre = 0;
    for (const [ix, iz, c, isC] of items) { const dx = Math.abs(ix - x), dz = Math.abs(iz - z); if (dx < VW / 2 && dz < VH / 2) calls += c; if (isC && dx < SW / 2 && dz < SH / 2) cre++; }
    calls = Math.round(calls); if (calls > best.calls) best = { calls, x, z }; if (cre > bestCre.cre) bestCre = { cre, x, z }; }
  return { best, bestCre };
}
function computePerf() {
  if (mode === 'dungeon') { $('#perf').innerHTML = DGE.perfHtml(); return; }
  const { best, bestCre } = busiest(); const lights = map.props.filter(p => p.light).length; savedPerf ??= { best, bestCre, lights }; perfInfo = { best, bestCre, lights, saved: savedPerf }; const town = map.props.filter(p => (p.zone || 'town') === 'town').length;
  // warn on what this edit adds: over budget, or the busiest view up by more than 10%
  const cls = (v, budget, was) => v > budget ? 'bad' : v > was * 1.1 || v > budget * 0.9 ? 'warn' : '';
  const d = (v, was) => v === was ? '' : ` <small>(${v > was ? '+' : ''}${v - was})</small>`;
  $('#perf').innerHTML = `<span>Props <b>${town}</b></span><span>Decor <b>${map.decor.length}</b></span><span>Creatures <b>${map.enemySpawns.length}</b></span><span>Chests <b>${map.chestSpots.length}</b></span>`
    + `<span class="${lights > savedPerf.lights ? 'bad' : ''}" title="Lamps that cast a real light (PointLight). Each one makes every lit surface in the town dearer to draw and recompiles the shaders; the saved map has ${savedPerf.lights}. PERFORMANCE.md: no new lights.">Lights <b>${lights}</b>${d(lights, savedPerf.lights)}</span>`
    + `<span class="${cls(best.calls, COST.budget, savedPerf.best.calls)}" title="Estimated draw calls in the busiest camera view (around ${best.x?.toFixed(0)}, ${best.z?.toFixed(0)}); the saved map: ${savedPerf.best.calls}. Budget ${COST.budget} (PERFORMANCE.md).">Draw calls ≈ <b>${best.calls}</b>${d(best.calls, savedPerf.best.calls)} / ${COST.budget} calls</span>`
    + `<span class="${cls(bestCre.cre, 75, savedPerf.bestCre.cre)}" title="Most creatures in one camera view (around ${bestCre.x?.toFixed(0)}, ${bestCre.z?.toFixed(0)}): about ${(bestCre.cre * COST.creatureMs).toFixed(2)} ms of frame on top of the town's. PERFORMANCE.md: ~70 on screen is about the limit (4.35 + 0.39 ms of the 5 ms budget); put more in new areas, not denser ones.">On screen <b>${bestCre.cre}</b>${d(bestCre.cre, savedPerf.bestCre.cre)}</span>`;
}

// ---------------------------------------------------------------- save, play here
function status(msg, cls) { const s = $('#status'), any = dirty || dirtyDg; s.className = cls || (any ? 'dirty' : ''); s.textContent = msg || (dirty && dirtyDg ? 'Unsaved changes (town and dungeons)' : dirty ? 'Unsaved changes (town)' : dirtyDg ? 'Unsaved changes (dungeons)' : 'Saved'); }
// the dungeons file: validated here and on the server, then written (with a backup); the dev server takes it at once
async function saveDungeons() {
  const errs = validateDg(); if (errs.length) { status(`Can't save the dungeons: ${errs[0]}`, 'err'); return false; }
  status('Saving the dungeons…'); const r = await fetch('/editor/api/save-dungeons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(DGE.file) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { status(`Save failed: ${(j.errors || [r.status]).join('; ')}`, 'err'); return false; }
  dirtyDg = false; status(`Saved (backup ${j.backup})`); refresh(); return true;
}
async function saveAll() { if (dirty && !await save()) return false; if (dirtyDg && !await saveDungeons()) return false; if (!dirty && !dirtyDg) status('Nothing to save'); return true; }
async function save() {
  const errs = validateMap(map, META.known, Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.bounds])));
  if (errs.length) { status(`Can't save: ${errs[0]}`, 'err'); return false; }
  status('Saving…'); const r = await fetch('/editor/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(map) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { status(`Save failed: ${(j.errors || [r.status]).join('; ')}`, 'err'); return false; }
  dirty = false; status(`Saved (backup ${j.backup})`);
  SAVED.clear(); for (const L of ALL) for (const o of map[L]) SAVED.add(L + JSON.stringify(o)); savedPerf = null; refresh();   // what's saved is the new baseline
  return true;
}
async function playAt(x, z) {
  if (mode === 'dungeon') {   // into a fresh copy of this dungeon (dev command), then to the spot
    const d = DGE.D(); if (!insideDungeon(d, x, z, 0.4)) { status('That spot is in the rock: pick open ground.', 'err'); return; }
    place = null; refresh(); if (!await saveAll()) return;
    window.open(`/?dg=${d.key}&tp=${x.toFixed(1)},${z.toFixed(1)}`, 'ravenhold-game'); status(`Saved. The game opens in ${d.name}${d.minLevel > 1 ? ` (level ${d.minLevel}+: a lower character is turned away)` : ''}.`); return; }
  computeGrid(); const i = cellOf(x, z);   // the game's teleport doesn't check the spot: only offer walkable ones
  if (i < 0 || gridImg.G.blocked[i] || !gridImg.reach[i]) { status(i < 0 ? 'That spot is off the map.' : gridImg.G.blocked[i] ? 'Something stands there: pick an open spot.' : 'That spot can\'t be reached from the town: pick another.', 'err'); return; }
  place = null; refresh(); if (!await saveAll()) return; window.open(`/?tp=${x.toFixed(1)},${z.toFixed(1)}`, 'ravenhold-game'); status('Saved. The game opens with you at the spot.'); }
$('#save').onclick = saveAll; $('#undo').onclick = undo; $('#redo').onclick = redo;
$('#play').onclick = () => { place = place?.play ? null : { play: true }; refresh(); };
$('#search').oninput = e => { search = e.target.value.trim().toLowerCase(); draw(); };
addEventListener('beforeunload', e => { if (dirty || dirtyDg) { e.preventDefault(); e.returnValue = ''; } });

// ---------------------------------------------------------------- refresh
let slowT = 0;
function refresh() {
  document.querySelectorAll('.pal .it').forEach(d => d.classList.toggle('on', !!place && place.cat === d.dataset.cat && place.type === d.dataset.t));
  $('#play').classList.toggle('on', !!place?.play); cv.classList.toggle('place', !!place);
  if (mode === 'dungeon') document.querySelectorAll('.pal .it').forEach(d => d.classList.toggle('on', !!DGE.place && DGE.place.type === d.dataset.t && (DGE.place.kind === d.dataset.dk)));
  cv.classList.toggle('place', !!place || (mode === 'dungeon' && !!DGE.place));
  $('#hint').textContent = place?.play ? `Click where you want to start: it saves, then opens the game there${mode === 'dungeon' ? ', inside the dungeon' : ''}.`
    : place?.door ? `Click the main map where the door of ${DGE.file.dungeons.find(d => d.key === place.door)?.name} goes. Esc to cancel.`
    : mode === 'dungeon' ? DGE.hint()
    : place?.cat === 'road' ? `Drawing a ${ROAD[place.type].name.toLowerCase()}: click to add points (${place.pts.length} so far). Enter or double-click to finish, Esc to stop.`
    : place?.cat === 'region' ? 'Click the map where the new region\'s middle goes. Drag its rim handle to size it.' : place ? `Placing ${place.cat === 'kinds' ? `a pack of ${pack.size} ${META.enemy[place.type].name} (levels ${pack.lo}–${pack.hi})` : place.type.replace(/_/g, ' ')}: click the map. Esc to stop.` : '';
  $('#undo').disabled = !hist.length; $('#redo').disabled = !fut.length;
  if (mode === 'dungeon' || [...$('#mapsel').options].length !== DGE.file.dungeons.length + 3) buildMapPicker();   // names and keys can change
  propsPanel(); draw(); v3.selection();
  clearTimeout(slowT); slowT = setTimeout(() => { computeWarnings(); computePerf(); draw(); }, 250);   // the grid and the counts, once things settle
}
// switching between the town and the dungeons (the map picker in the top bar)
function setMode(m, k) {
  mode = m; if (k) DGE.key = k; sel = []; hover = null; if (!place?.door) place = null; DGE.place = null;
  $('#mapsel').value = m === 'town' ? 'town' : DGE.key; document.body.dataset.mode = m;
  buildPalette(); buildLayers(); m === 'dungeon' ? DGE.fit() : fit(); refresh(); v3.modeChanged(view.x, view.z);
}
function buildMapPicker() {
  $('#mapsel').innerHTML = `<option value="town">Town &amp; wilds</option>` + DGE.file.dungeons.map(d => `<option value="${d.key}">${d.name}</option>`).join('')
    + `<option value="+cave">+ New cave dungeon</option><option value="+ice">+ New ice dungeon</option>`;
  $('#mapsel').value = mode === 'town' ? 'town' : DGE.key;
}
$('#mapsel').onchange = e => { const v = e.target.value;
  if (v === 'town') return setMode('town');
  if (v[0] === '+') { const d = DGE.newDungeon(v.slice(1)); buildMapPicker(); return setMode('dungeon', d.key); }
  setMode('dungeon', v); };
// a dungeon's door on the main map ("Pick on the main map" in the dungeon's panel): click, then back to the dungeon
function setDoor(x, z) {
  const d = DGE.file.dungeons.find(q => q.key === place.door); if (!d) return;
  if (!walkableTown(x, z)) { status('The door needs open ground on the main map.', 'err'); return; }
  snapshot(); d.mouth = { x: r1(x), z: r1(z) }; d.outside = { x: r1(x), z: r1(z + 3) }; if (!walkableTown(d.outside.x, d.outside.z)) d.outside = { x: r1(x), z: r1(z - 3) };
  dirtyDg = true; place = null; setMode('dungeon', d.key); status(`${d.name}'s door is at ${d.mouth.x}, ${d.mouth.z}.`, 'dirty');
}
function walkableTown(x, z) { computeGrid(); const i = cellOf(x, z); return i >= 0 && !gridImg.G.blocked[i] && gridImg.reach[i]; }
function fit() { view.x = (B.minX + B.maxX) / 2; view.z = (B.minZ + B.maxZ) / 2; view.k = Math.min(W() / (B.maxX - B.minX), H() / (B.maxZ - B.minZ)) * 0.96; }
// the 3D view (src/editor/view3d.js): the map as the game draws it, beside or instead of the plan. A click in it selects
// what's there (as a click on the plan would); in split, moving either view moves the other.
let vmode = '2d';
const v3 = createView3D({ el: $('#view3d'), hue,
  S: () => ({ mode, map, dfile: DGE.file, key: DGE.key, sel: mode === 'town' ? sel : DGE.sel, layers: mode === 'town' ? layers : { packs: true } }),
  onPick: (x, z, shift) => { if (mode === 'dungeon') { const h = DGE.under(x, z); DGE.sel = h ? (shift ? [...DGE.sel, h] : [h]) : []; }
    else { const h = under(x, z); sel = h ? (shift ? [...sel.filter(q => q.o !== h.o), h] : [h]) : []; }
    if (vmode === 'split') { view.x = x; view.z = z; } refresh(); },
  onMove: (x, z) => { if (vmode === 'split') { view.x = x; view.z = z; draw(); } },
  status: m => status(m) });
function setView(v) {
  vmode = v; document.querySelectorAll('#vmode button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $('#mapwrap').classList.toggle('split', v === 'split'); $('#mapwrap').classList.toggle('v3', v === '3d');
  resize(); v3.show(v !== '2d', view.x, view.z); if (v !== '2d') v3.focus(view.x, view.z);
}
$('#vmode').onclick = e => { const v = e.target.dataset.v; if (v) setView(v); };
// where you were (the map, the dungeon, the view): kept in this tab, so the page comes back to it after a save (Vite reloads
// every open page when a map file changes) or a refresh. A per-tab convenience only; the maps themselves are the files.
const UI_KEY = 'ravenhold-editor-ui';
function rememberUi() { try { sessionStorage.setItem(UI_KEY, JSON.stringify({ mode, key: DGE.key, view: { x: view.x, z: view.z, k: view.k } })); } catch {} }
buildMapPicker(); buildPalette(); buildLayers(); fit(); resize(); status();
{ let u = null; try { u = JSON.parse(sessionStorage.getItem(UI_KEY) || 'null'); } catch {}
  if (u?.mode === 'dungeon' && DGE.file.dungeons.some(d => d.key === u.key)) setMode('dungeon', u.key);
  if (u?.view && (u.mode === 'town' || mode === 'dungeon')) Object.assign(view, u.view); }
refresh(); setInterval(rememberUi, 1000); addEventListener('pagehide', rememberUi);
window.__ed = { get mode() { return mode; }, setMode, setView, v3, DGE, saveAll, get map() { return map; }, get sel() { return sel; }, set sel(v) { sel = v; refresh(); }, view, refresh, save, doPlace, setPlace: p => { place = p; refresh(); }, get warns() { return warns; }, get perf() { return perfInfo; } };   // for tests
