// The map editor (/editor, dev servers only: RAVENHOLD_DEV=1), 15 Nov 2026. Phase 1: placing things on the town map.
// It edits shared/maps/town.json: buildings (move only), props, decoration, chest spots and creature spawns, with the
// streets, paths, regions, walls and the people drawn for reference. Save writes the file (server.js /editor/api/save,
// validated, with a backup) and the running server takes it at once (Sim.reloadTown); game pages reload by themselves.
// Top-down, north up; 1 unit = 1 metre, like the game.
import { ZONES, WALLS, WALL_THICK, TOWERS, PORTALS, NPCS, VENDORS, QUAY_X, PIER, CELL, buildGrid, applyTownMap } from '../../shared/world.js';
import { validateMap } from '../../shared/maps/validate.js';
// saving rewrites shared/maps/town.json, which world.js imports: take the change here without reloading the editor
if (import.meta.hot) import.meta.hot.accept('../../shared/world.js', () => {});

const $ = s => document.querySelector(s), cv = $('#map'), g = cv.getContext('2d');
const B = ZONES.town.bounds, SPAWN = ZONES.town.spawn;
const LISTS = ['buildings', 'props', 'decor', 'chestSpots', 'enemySpawns'];   // what can be selected
const LAYER = { buildings: 'Buildings', props: 'Props', decor: 'Decoration', chestSpots: 'Chests', enemySpawns: 'Creatures', paths: 'Roads & paths', regions: 'Regions', fixed: 'Walls & people', grid: 'Walkable grid' };
const LCOL = { buildings: '#9a7a52', props: '#d8b060', decor: '#7cae5a', chestSpots: '#f0c040', enemySpawns: '#e0483a', paths: '#6a5a44', regions: '#6a8ac0', fixed: '#a8a8b8', grid: '#c04040' };
// rough sizes of decoration on the ground (metres, before its own size `s`), for drawing and picking
const DECOR_R = { tent: 2.2, campfire: 0.9, barrel: 0.45, crate: 0.5, cart: 1.4, wolf_den: 2.2, deer_carcass: 1.1, claw_tree: 1.6, fallen_log: 1.8, anvil: 0.5, bench: 0.8, berry_bush: 1.0 };
const PREVIEW = new Set(['anvil', 'barrel', 'bench', 'campfire', 'cart', 'crate', 'tent', 'claw_tree', 'deer_carcass', 'fallen_log', 'wolf_den']);
const kindPic = k => /wolf/.test(k) ? 'wolf_0_idle' : /bear/.test(k) ? 'bear_0_idle' : /bandit|captain|warlord|cultist|brute/.test(k) ? 'bandit' : /golem|colossus/.test(k) ? 'ice_golem' : null;
const hue = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const r1 = v => Math.round(v * 10) / 10;

let META, map, sel = [], hist = [], fut = [], dirty = false, place = null, warns = [], hover = null, gridImg = null, perfInfo = null;
const layers = Object.fromEntries(Object.keys(LAYER).map(k => [k, k !== 'grid']));
const view = { x: 40, z: 0, k: 5 };
const pack = { size: 4, lo: 1, hi: 3 };
let search = '';

// ---------------------------------------------------------------- loading
const [meta, m0] = await Promise.all([fetch('/editor/api/meta').then(r => r.json()), fetch('/editor/api/map').then(r => r.json())]);
META = meta; map = m0;
const SAVED = new Set(LISTS.flatMap(L => map[L].map(o => L + JSON.stringify(o))));   // entries as loaded: warnings about these are older than this edit
let savedPerf = null, showOld = false;

// ---------------------------------------------------------------- helpers on entries
const posOf = (L, o) => L === 'buildings' ? { x: o.cx, z: o.cz } : { x: o.x, z: o.z };
const setPos = (L, o, x, z) => { if (L === 'buildings') { o.cx = r1(x); o.cz = r1(z); } else { o.x = r1(x); o.z = r1(z); } };
const radiusOf = (L, o) => L === 'decor' ? (DECOR_R[o.type] || 1) * (o.s || 1) : L === 'chestSpots' ? 0.6 : L === 'enemySpawns' ? 0.55 : L === 'props' && o.shape === 'c' ? o.r : 0;
function hit(L, o, x, z) {
  if (L === 'buildings') return Math.abs(x - o.cx) <= o.w / 2 && Math.abs(z - o.cz) <= o.d / 2;
  if (L === 'props' && o.shape === 'r') return Math.abs(x - o.x) <= o.w / 2 + 0.1 && Math.abs(z - o.z) <= o.d / 2 + 0.1;
  return Math.hypot(x - o.x, z - o.z) <= Math.max(0.45, radiusOf(L, o));
}
const visibleList = L => layers[L] && (L !== 'props' || true);
function under(x, z) {   // topmost first: creatures, chests, props, decor, buildings
  for (const L of ['enemySpawns', 'chestSpots', 'props', 'decor', 'buildings']) { if (!visibleList(L)) continue;
    const list = map[L]; for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; if ((L !== 'props' || (o.zone || 'town') === 'town') && hit(L, o, x, z)) return { L, o }; } }
  return null;
}
const isSel = (L, o) => sel.some(s => s.o === o);
const label = (L, o) => L === 'buildings' ? `Building: ${o.name || o.id}` : L === 'props' ? `Prop: ${o.type}` : L === 'decor' ? `Decoration: ${o.type}` : L === 'chestSpots' ? `Chest spot (${o.kind})` : `${META.enemy[o.kind]?.name || o.kind} (pack ${o.pack || '–'})`;
const matches = (L, o) => !search || [o.type, o.kind, o.pack, o.id, o.name].some(v => v && String(v).toLowerCase().includes(search));

// ---------------------------------------------------------------- history
function snapshot() { hist.push(JSON.stringify(map)); if (hist.length > 200) hist.shift(); fut = []; }
function changed() { dirty = true; status(); refresh(); }
function undo() { if (!hist.length) return; fut.push(JSON.stringify(map)); map = JSON.parse(hist.pop()); sel = []; changed(); }
function redo() { if (!fut.length) return; hist.push(JSON.stringify(map)); map = JSON.parse(fut.pop()); sel = []; changed(); }

// ---------------------------------------------------------------- view
const W = () => cv.clientWidth, H = () => cv.clientHeight;
const toS = (x, z) => [(x - view.x) * view.k + W() / 2, (z - view.z) * view.k + H() / 2];
const toW = (sx, sy) => [(sx - W() / 2) / view.k + view.x, (sy - H() / 2) / view.k + view.z];
function resize() { const d = devicePixelRatio || 1; cv.width = W() * d; cv.height = H() * d; g.setTransform(d, 0, 0, d, 0, 0); draw(); }
addEventListener('resize', resize);

// ---------------------------------------------------------------- drawing
function draw() {
  const w = W(), h = H(); g.fillStyle = '#0a0806'; g.fillRect(0, 0, w, h);
  const k = view.k, rect = (x0, z0, x1, z1) => { const [a, b] = toS(x0, z0), [c, d] = toS(x1, z1); return [a, b, c - a, d - b]; };
  // the zone: ground, water west of the quay, the pier
  g.fillStyle = '#1c1a14'; g.fillRect(...rect(B.minX, B.minZ, B.maxX, B.maxZ));
  g.fillStyle = '#10202c'; g.fillRect(...rect(B.minX, B.minZ, QUAY_X, B.maxZ)); g.fillStyle = '#4a3a28'; g.fillRect(...rect(PIER.minX, PIER.minZ, PIER.maxX, PIER.maxZ));
  if (layers.grid && gridImg) { g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 0.35; const [a, b] = toS(gridImg.minX, gridImg.minZ); g.drawImage(gridImg.c, a, b, gridImg.c.width * CELL * k, gridImg.c.height * CELL * k); g.restore(); }
  // regions
  if (layers.regions) for (const R of map.regions) { const [x, y] = toS(R.x, R.z); g.beginPath(); g.arc(x, y, R.r * k, 0, Math.PI * 2); g.fillStyle = '#6a8ac014'; g.fill(); g.strokeStyle = '#6a8ac066'; g.setLineDash([6, 6]); g.stroke(); g.setLineDash([]);
    if (k > 1.6) { g.fillStyle = '#9ab4e0'; g.font = `600 ${Math.min(16, 6 + k * 1.2)}px Cinzel`; g.textAlign = 'center'; g.fillText(`${R.name} · ${R.lvl[0]}–${R.lvl[1]}`, x, y - R.r * k - 4); } }
  // streets and paths
  if (layers.paths) { g.fillStyle = '#4a4134'; for (const s of map.streets) g.fillRect(...rect(s.minX, s.minZ, s.maxX, s.maxZ)); g.fillStyle = '#3a3024'; for (const s of map.dirtPaths) g.fillRect(...rect(s.minX, s.minZ, s.maxX, s.maxZ)); }
  // walls, towers
  if (layers.fixed) { g.fillStyle = '#5a5248'; for (const wl of WALLS) g.fillRect(...rect(Math.min(wl.x1, wl.x2) - WALL_THICK / 2, Math.min(wl.z1, wl.z2) - WALL_THICK / 2, Math.max(wl.x1, wl.x2) + WALL_THICK / 2, Math.max(wl.z1, wl.z2) + WALL_THICK / 2));
    for (const t of TOWERS) { const [x, y] = toS(t.x, t.z); g.beginPath(); g.arc(x, y, t.r * k, 0, Math.PI * 2); g.fillStyle = '#6a6258'; g.fill(); } }
  // buildings
  if (layers.buildings) for (const o of map.buildings) { const [x, y, bw, bh] = rect(o.cx - o.w / 2, o.cz - o.d / 2, o.cx + o.w / 2, o.cz + o.d / 2);
    g.fillStyle = '#3a2c1e'; g.fillRect(x, y, bw, bh); g.strokeStyle = isSel('buildings', o) ? '#ffe7a0' : '#9a7a52'; g.lineWidth = isSel('buildings', o) ? 3 : 1.5; g.strokeRect(x, y, bw, bh);
    if (k > 2.5) { g.fillStyle = '#d8c09a'; g.font = `600 ${Math.min(14, 4 + k)}px Cinzel`; g.textAlign = 'center'; g.fillText(o.name || o.id, x + bw / 2, y + bh / 2 + 4); } }
  const dim = (L, o) => search && !matches(L, o);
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
    for (const o of map.enemySpawns) { const [x, y] = toS(o.x, o.z), r = Math.max(2.5, 0.55 * k), on = isSel('enemySpawns', o), E = META.enemy[o.kind]; g.globalAlpha = dim('enemySpawns', o) ? 0.15 : 1;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = `hsl(${hue(o.kind)} 65% ${E?.elite ? 62 : 48}%)`; g.fill(); g.strokeStyle = on ? '#fff' : '#000'; g.lineWidth = on ? 2.5 : 1; g.stroke(); }
  }
  g.globalAlpha = 1;
  // the people, portals and the town spawn (reference, not editable here)
  if (layers.fixed) {
    for (const p of PORTALS) if (p.zone === 'town') { const [x, y] = toS(p.x, p.z); g.fillStyle = '#5ab0ff'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y); g.lineTo(x, y + 7); g.lineTo(x - 6, y); g.fill(); }
    for (const n of NPCS) if (n.zone === 'town') { const [x, y] = toS(n.x, n.z); g.fillStyle = '#e8e0f0'; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill(); }
    const [sx, sy] = toS(SPAWN.x, SPAWN.z); g.strokeStyle = '#7ad07a'; g.lineWidth = 2; g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.stroke();
  }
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
  if (place) { if (place.play) return playAt(x, z); doPlace(x, z); return; }
  const h = under(x, z);
  if (h) { if (!isSel(h.L, h.o)) { if (!e.shiftKey) sel = []; sel.push(h); }
    else if (e.shiftKey) { sel = sel.filter(s => s.o !== h.o); refresh(); return; }
    drag = { move: true, x0: x, z0: z, start: sel.map(s => ({ s, ...posOf(s.L, s.o) })), moved: false }; refresh(); return; }
  if (!e.shiftKey) sel = []; drag = { box: { x0: e.offsetX, y0: e.offsetY, x1: e.offsetX, y1: e.offsetY } }; refresh();
});
cv.addEventListener('pointermove', e => {
  mouse = { x: e.offsetX, y: e.offsetY }; const [x, z] = toW(e.offsetX, e.offsetY); $('#coords').textContent = `x ${x.toFixed(1)}  z ${z.toFixed(1)}`;
  if (!drag) { const h = under(x, z); if ((h?.o || null) !== (hover?.o || null)) hover = h; draw(); return; }
  if (drag.pan) { view.x = drag.vx - (e.offsetX - drag.sx) / view.k; view.z = drag.vz - (e.offsetY - drag.sy) / view.k; draw(); return; }
  if (drag.move) { const dx = x - drag.x0, dz = z - drag.z0; if (!drag.moved && Math.hypot(dx, dz) * view.k < 3) return;
    if (!drag.moved) { snapshot(); drag.moved = true; } for (const st of drag.start) setPos(st.s.L, st.s.o, st.x + dx, st.z + dz); draw(); return; }
  if (drag.box) { drag.box.x1 = e.offsetX; drag.box.y1 = e.offsetY; draw(); }
});
cv.addEventListener('pointerup', e => {
  cv.classList.remove('pan');
  if (drag?.box) { const b = drag.box, [ax, az] = toW(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1)), [bx, bz] = toW(Math.max(b.x0, b.x1), Math.max(b.y0, b.y1));
    if (Math.abs(b.x1 - b.x0) > 3) for (const L of LISTS) { if (!layers[L]) continue; for (const o of map[L]) { if (L === 'props' && (o.zone || 'town') !== 'town') continue; const p = posOf(L, o); if (p.x >= ax && p.x <= bx && p.z >= az && p.z <= bz && !isSel(L, o)) sel.push({ L, o }); } } }
  if (drag?.move && drag.moved) changed();
  drag = null; refresh();
});
cv.addEventListener('dblclick', e => { const [x, z] = toW(e.offsetX, e.offsetY), h = under(x, z); if (h?.L === 'enemySpawns' && h.o.pack) { sel = map.enemySpawns.filter(o => o.pack === h.o.pack).map(o => ({ L: 'enemySpawns', o })); refresh(); } });
cv.addEventListener('wheel', e => { e.preventDefault(); const [x, z] = toW(e.offsetX, e.offsetY); view.k = Math.max(0.8, Math.min(60, view.k * Math.exp(-e.deltaY * 0.0015)));
  const [x2, z2] = toW(e.offsetX, e.offsetY); view.x += x - x2; view.z += z - z2; draw(); }, { passive: false });

// ---------------------------------------------------------------- keys
addEventListener('keydown', e => {
  if (e.target.matches?.('input, select, textarea')) return;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === ' ') { space = true; e.preventDefault(); return; }
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
  if (e.key === 'Escape') { place = null; sel = []; refresh(); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return; }
  if (e.key === 'r' || e.key === 'R') return rotate(e.shiftKey ? -1 : 1);
  if (e.key === '[' || e.key === ']') return scale(e.key === ']' ? 1.1 : 1 / 1.1);
  const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (nudge && sel.length) { e.preventDefault(); snapshot(); const st = e.shiftKey ? 2 : 0.5; for (const s of sel) { const p = posOf(s.L, s.o); setPos(s.L, s.o, p.x + nudge[0] * st, p.z + nudge[1] * st); } changed(); }
});
addEventListener('keyup', e => { if (e.key === ' ') space = false; });

// ---------------------------------------------------------------- edits
function remove() {
  const del = sel.filter(s => s.L !== 'buildings'); if (!del.length) return; snapshot();
  for (const s of del) { const i = map[s.L].indexOf(s.o); if (i >= 0) map[s.L].splice(i, 1); }
  sel = sel.filter(s => s.L === 'buildings'); changed();
}
function duplicate() {
  const dup = sel.filter(s => s.L !== 'buildings'); if (!dup.length) return; snapshot(); const packs = new Map();
  sel = dup.map(s => { const o = JSON.parse(JSON.stringify(s.o)); o.x = r1(o.x + 1.5); o.z = r1(o.z + 1.5);
    if (s.L === 'enemySpawns' && o.pack) { if (!packs.has(o.pack)) packs.set(o.pack, newPack()); o.pack = packs.get(o.pack); delete o.grown; }
    map[s.L].push(o); return { L: s.L, o }; });
  changed();
}
function rotate(dir) { const r = sel.filter(s => s.L === 'decor'); if (!r.length) return; snapshot(); for (const s of r) s.o.rot = +(((s.o.rot || 0) + dir * Math.PI / 12) % (Math.PI * 2)).toFixed(3); changed(); }
function scale(f) { const r = sel.filter(s => s.L === 'decor' || (s.L === 'props' && s.o.shape === 'c')); if (!r.length) return; snapshot();
  for (const s of r) { if (s.L === 'decor') s.o.s = +Math.max(0.3, Math.min(3, (s.o.s || 1) * f)).toFixed(2); else s.o.r = +Math.max(0.1, Math.min(5, s.o.r * f)).toFixed(2); } changed(); }
const newPack = () => 'ed_' + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36);
function doPlace(x, z) {
  snapshot(); const P = place; let added = [];
  if (P.cat === 'props') { const t = map.props.find(p => p.type === P.type && (p.zone || 'town') === 'town') || map.props.find(p => p.type === P.type);
    const o = { ...(t ? JSON.parse(JSON.stringify(t)) : { shape: 'c', r: 0.5 }), type: P.type, zone: 'town', x: r1(x), z: r1(z) }; delete o.light; map.props.push(o); added = [{ L: 'props', o }]; }   // (a lamp's light is a real PointLight: off unless asked for)
  else if (P.cat === 'decor') { const o = { type: P.type, x: r1(x), z: r1(z), rot: 0 }; map.decor.push(o); added = [{ L: 'decor', o }]; }
  else if (P.cat === 'chests') { const o = { kind: P.type, x: r1(x), z: r1(z), pack: 'editor' }; map.chestSpots.push(o); added = [{ L: 'chestSpots', o }]; }
  else if (P.cat === 'kinds') { const id = newPack(), n = Math.max(1, Math.min(12, pack.size | 0)), lo = Math.max(1, pack.lo | 0), hi = Math.max(lo, pack.hi | 0);
    for (let i = 0; i < n; i++) { const a = i * 2.39996, d = n === 1 ? 0 : 1.2 + 0.55 * Math.sqrt(i); const o = { kind: P.type, x: r1(x + Math.cos(a) * d), z: r1(z + Math.sin(a) * d), lvl: [lo, hi], pack: id }; map.enemySpawns.push(o); added.push({ L: 'enemySpawns', o }); } }
  sel = added; changed();
}

// ---------------------------------------------------------------- palette
function buildPalette() {
  const pic = (cat, t) => { const f = cat === 'kinds' ? kindPic(t) : PREVIEW.has(t) ? t : null;
    return f ? `<img src="/assets/previews/${f}.png" alt="" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'sw'}))">` : `<i class="sw" style="background:${cat === 'kinds' ? `hsl(${hue(t)} 65% 48%)` : cat === 'chests' ? (t === 'iron' ? '#8a8a96' : '#b08040') : LCOL[cat === 'props' ? 'props' : 'decor']}"></i>`; };
  const sec = (title, cat, list, name = t => t.replace(/_/g, ' ')) => `<h4>${title}</h4><div class="grid">${list.map(t => `<div class="it" data-cat="${cat}" data-t="${t}" title="${name(t)}"><span class="ic">${pic(cat, t)}</span>${name(t)}</div>`).join('')}</div>`;
  const kinds = META.known.kinds.slice().sort((a, b) => (META.enemy[a].hp - META.enemy[b].hp));
  $('#palette').innerHTML = `<p>Click a type, then click the map to place it (Esc to stop). Buildings can be moved, not added.</p>`
    + sec('Props (they block movement)', 'props', META.known.props.filter(t => map.props.some(p => p.type === t && (p.zone || 'town') === 'town') || ['well', 'lamp', 'barrel', 'crate', 'bench', 'cart', 'anvil', 'tree', 'rock', 'tent', 'campfire', 'stall'].includes(t)))
    + sec('Decoration (no collision)', 'decor', META.known.decor)
    + sec('Chest spots', 'chests', META.known.chests)
    + `<h4>Creature packs</h4><div class="pack"><span>Pack size</span><input id="pk-n" type="number" min="1" max="12" value="${pack.size}"><span>Levels</span><span><input id="pk-lo" type="number" min="1" value="${pack.lo}"> – <input id="pk-hi" type="number" min="1" value="${pack.hi}"></span></div>`
    + sec('', 'kinds', kinds, t => META.enemy[t].name).replace('<h4></h4>', '');
  for (const [id, k] of [['pk-n', 'size'], ['pk-lo', 'lo'], ['pk-hi', 'hi']]) $('#' + id).onchange = e => { pack[k] = +e.target.value; };
  document.querySelectorAll('.pal .it').forEach(d => d.onclick = () => { const on = place && place.type === d.dataset.t && place.cat === d.dataset.cat; place = on ? null : { cat: d.dataset.cat, type: d.dataset.t }; refresh(); });
}

// ---------------------------------------------------------------- the selection panel
function propsPanel() {
  const el = $('#props');
  if (!sel.length) { el.innerHTML = `<div class="none">Nothing selected. Click something on the map, or drag a box.</div>`; return; }
  const one = sel.length === 1 ? sel[0] : null, Ls = new Set(sel.map(s => s.L)), field = (k, v, attrs = '') => `<input data-k="${k}" value="${v ?? ''}" ${attrs}>`;
  let h = `<div class="ttl">${one ? label(one.L, one.o) : `${sel.length} selected`}</div>`;
  if (one) { const { L, o } = one, p = posOf(L, o);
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
  h += `<div class="btns">${Ls.has('enemySpawns') ? '<button data-a="pack">Whole pack</button>' : ''}<button data-a="dup">Duplicate</button><button data-a="del">Delete</button><button data-a="go">Show</button></div>`;
  el.innerHTML = h;
  el.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { const k = inp.dataset.k, v = inp.value; snapshot();
    for (const s of sel) { const o = s.o;
      if (k === 'x' || k === 'z') { const p = posOf(s.L, o); setPos(s.L, o, k === 'x' ? +v : p.x, k === 'z' ? +v : p.z); }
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
    else if (a === 'pack') { const pk = new Set(sel.map(s => s.o.pack).filter(Boolean)); sel = map.enemySpawns.filter(o => pk.has(o.pack)).map(o => ({ L: 'enemySpawns', o })); refresh(); }
    else if (a === 'go') { const p = posOf(sel[0].L, sel[0].o); view.x = p.x; view.z = p.z; view.k = Math.max(view.k, 10); draw(); } });
}

// ---------------------------------------------------------------- layers
function buildLayers() {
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
  computeGrid(); const out = [], G = gridImg.G;
  const props = map.props.filter(p => (p.zone || 'town') === 'town'), bld = map.buildings.map(b => ({ x: b.cx, z: b.cz, w: b.w, d: b.d, shape: 'r', id: b.id }));
  for (let i = 0; i < props.length; i++) { const a = props[i];
    for (let j = i + 1; j < props.length; j++) if (overlap(a, props[j])) out.push({ bad: false, t: `${a.type} overlaps a ${props[j].type}`, L: 'props', o: a });
    for (const b of bld) if (overlap(a, b)) out.push({ bad: true, t: `${a.type} stands inside ${b.id}`, L: 'props', o: a });
    for (const r of [...map.streets, ...map.dirtPaths]) if (overlap(a, { shape: 'r', x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2, w: r.maxX - r.minX, d: r.maxZ - r.minZ })) { out.push({ bad: false, t: `${a.type} is on a road or path`, L: 'props', o: a }); break; } }
  const check = (L, o, what) => { const i = cellOf(o.x, o.z); if (i < 0) out.push({ bad: true, t: `${what} is off the map`, L, o }); else if (G.blocked[i]) out.push({ bad: true, t: `${what} stands on a blocked spot`, L, o }); else if (!gridImg.reach[i]) out.push({ bad: true, t: `${what} can't be reached from the town`, L, o }); };
  for (const o of map.enemySpawns) check('enemySpawns', o, META.enemy[o.kind]?.name || o.kind);
  for (const o of map.chestSpots) check('chestSpots', o, 'Chest spot');
  for (const n of [...NPCS.filter(n => n.zone === 'town'), ...VENDORS]) { const i = cellOf(n.x, n.z); if (i >= 0 && !gridImg.reach[i] && !G.blocked[i]) out.push({ bad: true, t: `${n.name || n.look || n.id} can't be reached`, L: null }); }
  for (const p of PORTALS) if (p.zone === 'town') { const i = cellOf(p.x, p.z); if (i >= 0 && !gridImg.reach[i]) out.push({ bad: true, t: `The way to ${p.to} is cut off`, L: null }); }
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
  el.querySelectorAll('[data-i]').forEach(d => d.onclick = () => { const w = warns[+d.dataset.i]; if (!w.L) return; sel = [{ L: w.L, o: w.o }]; const p = posOf(w.L, w.o); view.x = p.x; view.z = p.z; view.k = Math.max(view.k, 12); refresh(); });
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
function status(msg, cls) { const s = $('#status'); s.className = cls || (dirty ? 'dirty' : ''); s.textContent = msg || (dirty ? 'Unsaved changes' : 'Saved'); }
async function save() {
  const errs = validateMap(map, META.known, Object.fromEntries(Object.entries(ZONES).map(([k, z]) => [k, z.bounds])));
  if (errs.length) { status(`Can't save: ${errs[0]}`, 'err'); return false; }
  status('Saving…'); const r = await fetch('/editor/api/save', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(map) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { status(`Save failed: ${(j.errors || [r.status]).join('; ')}`, 'err'); return false; }
  dirty = false; status(`Saved (backup ${j.backup})`);
  SAVED.clear(); for (const L of LISTS) for (const o of map[L]) SAVED.add(L + JSON.stringify(o)); savedPerf = null; refresh();   // what's saved is the new baseline
  return true;
}
async function playAt(x, z) {
  computeGrid(); const i = cellOf(x, z);   // the game's teleport doesn't check the spot: only offer walkable ones
  if (i < 0 || gridImg.G.blocked[i] || !gridImg.reach[i]) { status(i < 0 ? 'That spot is off the map.' : gridImg.G.blocked[i] ? 'Something stands there: pick an open spot.' : 'That spot can\'t be reached from the town: pick another.', 'err'); return; }
  place = null; refresh(); if (dirty && !await save()) return; window.open(`/?tp=${x.toFixed(1)},${z.toFixed(1)}`, 'ravenhold-game'); status('Saved. The game opens with you at the spot.'); }
$('#save').onclick = save; $('#undo').onclick = undo; $('#redo').onclick = redo;
$('#play').onclick = () => { place = place?.play ? null : { play: true }; refresh(); };
$('#search').oninput = e => { search = e.target.value.trim().toLowerCase(); draw(); };
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---------------------------------------------------------------- refresh
let slowT = 0;
function refresh() {
  document.querySelectorAll('.pal .it').forEach(d => d.classList.toggle('on', !!place && place.cat === d.dataset.cat && place.type === d.dataset.t));
  $('#play').classList.toggle('on', !!place?.play); cv.classList.toggle('place', !!place);
  $('#hint').textContent = place?.play ? 'Click where you want to start: it saves, then opens the game there.' : place ? `Placing ${place.cat === 'kinds' ? `a pack of ${pack.size} ${META.enemy[place.type].name} (levels ${pack.lo}–${pack.hi})` : place.type.replace(/_/g, ' ')}: click the map. Esc to stop.` : '';
  $('#undo').disabled = !hist.length; $('#redo').disabled = !fut.length;
  propsPanel(); draw();
  clearTimeout(slowT); slowT = setTimeout(() => { computeWarnings(); computePerf(); draw(); }, 250);   // the grid and the counts, once things settle
}
function fit() { view.x = (B.minX + B.maxX) / 2; view.z = (B.minZ + B.maxZ) / 2; view.k = Math.min(W() / (B.maxX - B.minX), H() / (B.maxZ - B.minZ)) * 0.96; }
buildPalette(); buildLayers(); fit(); resize(); status(); refresh();
window.__ed = { get map() { return map; }, get sel() { return sel; }, set sel(v) { sel = v; refresh(); }, view, refresh, save, doPlace, setPlace: p => { place = p; refresh(); }, get warns() { return warns; }, get perf() { return perfInfo; } };   // for tests
