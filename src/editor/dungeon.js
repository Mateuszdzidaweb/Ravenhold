// The map editor's dungeon mode (phase 3, 15 Nov 2026): edits shared/maps/dungeons.json. Pick a dungeon (or make a new
// one) in the top bar; draw and reshape its rooms (circles), tunnels (capsules), areas (polygons), holes and bridges; place
// its creature packs, chest spots, the start, the way out and the boss; set its name, theme (cave or ice), minimum level
// and its door on the main map. The glacier's objectives (braziers, the Ice Wall and the Seal, the guardians) are drawn
// and can be moved, not added: how they work is code (shared/sim.js). Saving writes the whole file (server.js
// /editor/api/save-dungeons, validated, with a backup); the running dev server takes it at once (applyDungeons).
// The page (src/editor/editor.js) owns the view, the history and the buttons; this module draws and edits a dungeon.
import { insideDungeon, drawDungeon, inPoly, polyEdgeDist } from '../../shared/dshape.js';
import { AGENT_RADIUS, CELL } from '../../shared/world.js';
// saving rewrites shared/maps/*.json, which world.js imports: take the change without reloading the editor (as editor.js does)
if (import.meta.hot) import.meta.hot.accept('../../shared/world.js', () => {});

const TAU = Math.PI * 2;
const POINTS = ['chests', 'braziers', 'hallBraziers', 'minis'];   // lists of things at a spot ({ x, z, ... })
const MARK = { start: { col: '#7ad07a', t: 'S', name: 'The start (where you arrive)' }, exit: { col: '#5ab0ff', t: 'E', name: 'The way out' }, boss: { col: '#ff5a4a', t: 'B', name: 'The boss' } };
const SHAPES = { room: 'Room', tunnel: 'Tunnel', area: 'Area (polygon)', hole: 'Hole', chasm: 'Chasm (polygon hole)', bridge: 'Bridge' };
const LABEL = { rooms: 'Room', tunnels: 'Tunnel', bridges: 'Bridge', polys: 'Area', holes: 'Hole', packs: 'Pack', chests: 'Chest spot', braziers: 'Brazier', hallBraziers: 'Hall brazier', minis: 'Guardian', gateSegs: 'Gate', marker: '' };
const LAYERS = { shape: 'Walkable shape', shapes: 'Rooms & tunnels', packs: 'Creatures', things: 'Chests & markers', objectives: 'Objectives', reach: 'Unreachable ground' };

export function createDungeonEditor(C) {   // C: { view, toS, toW, W, H, r1, hue, META, snapshot, changed, refresh, draw, status, $ }
  let file = null, key = 'cave', sel = [], place = null, drag = null, warns = [], reach = null, reachT = 0;
  const layers = Object.fromEntries(Object.keys(LAYERS).map(k => [k, k !== 'reach']));
  const pack = { size: 5, up: 0 };
  const D = () => file.dungeons.find(d => d.key === key) || file.dungeons[0];
  const r1 = C.r1, clone = o => JSON.parse(JSON.stringify(o));
  const isSel = o => sel.some(s => s.o === o);
  const newKey = name => { let b = (name || 'dungeon').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'd$1').slice(0, 20) || 'dungeon', k = b, i = 2; while (file.dungeons.some(d => d.key === k) || ['town', 'tavern'].includes(k)) k = b + '_' + i++; return k; };
  // every gate's segments, flattened (the glacier's Ice Wall and Seal), each with its gate
  const gateSegs = d => (d.gates || []).flatMap(G => G.segs.map(s => ({ s, G })));

  // ---------------------------------------------------------------- the dungeon's bounds: grown to hold everything (never shrunk)
  function fitBounds(d, pad = 14) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; const add = (x, z, r = 0) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
    for (const r of d.rooms) add(r.x, r.z, r.r); for (const t of [...d.tunnels, ...(d.bridges || [])]) { add(t.x1, t.z1, t.w / 2); add(t.x2, t.z2, t.w / 2); }
    for (const p of d.polys || []) for (const [x, z] of p.pts) add(x, z);
    if (!isFinite(x0)) return;
    const B = d.bounds || {}, n = { minX: Math.floor(Math.min(B.minX ?? Infinity, x0 - pad)), maxX: Math.ceil(Math.max(B.maxX ?? -Infinity, x1 + pad)), minZ: Math.floor(Math.min(B.minZ ?? Infinity, z0 - pad)), maxZ: Math.ceil(Math.max(B.maxZ ?? -Infinity, z1 + pad)) };
    d.bounds = n;
  }

  // ---------------------------------------------------------------- reachability: the game's grid rule (buildGrid: a cell is open
  // if the walker fits there), filled from the start; worked out a moment after the shape changes
  function computeReach() {
    const d = D(), B = d.bounds, cols = Math.ceil((B.maxX - B.minX) / CELL), rows = Math.ceil((B.maxZ - B.minZ) / CELL), open = new Uint8Array(cols * rows), seen = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) open[r * cols + c] = insideDungeon(d, B.minX + (c + 0.5) * CELL, B.minZ + (r + 0.5) * CELL, AGENT_RADIUS) ? 1 : 0;
    const cell = (x, z) => { const c = Math.floor((x - B.minX) / CELL), r = Math.floor((z - B.minZ) / CELL); return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : -1; };
    const s = cell(d.start.x, d.start.z), q = [];
    if (s >= 0 && open[s]) { seen[s] = 1; q.push(s); }
    while (q.length) { const i = q.pop(), c = i % cols, r = (i / cols) | 0;
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c2 = c + dc, r2 = r + dr; if (c2 < 0 || r2 < 0 || c2 >= cols || r2 >= rows) continue; const j = r2 * cols + c2; if (open[j] && !seen[j]) { seen[j] = 1; q.push(j); } } }
    const img = document.createElement('canvas'); img.width = cols; img.height = rows; const x = img.getContext('2d'), id = x.createImageData(cols, rows);
    for (let i = 0; i < open.length; i++) if (open[i] && !seen[i]) { id.data[i * 4] = 230; id.data[i * 4 + 1] = 150; id.data[i * 4 + 2] = 40; id.data[i * 4 + 3] = 220; }
    x.putImageData(id, 0, 0);
    reach = { B, cols, rows, open, seen, cell, img, key };
  }
  const reachable = (x, z) => { if (!reach) return true; const i = reach.cell(x, z); return i >= 0 && reach.seen[i] === 1; };

  // ---------------------------------------------------------------- what's where
  const pointsOf = d => [
    ...['start', 'exit', 'boss'].map(k => ({ L: 'marker', o: d[k], k })),
    ...POINTS.flatMap(L => (d[L] || []).map(o => ({ L, o }))),
  ];
  function under(x, z) {
    const d = D(), k = C.view.k, near = (o, r = 0.7) => Math.hypot(o.x - x, o.z - z) <= Math.max(r, 7 / k);
    if (layers.things || layers.objectives) for (const p of pointsOf(d)) { const obj = ['braziers', 'hallBraziers', 'minis'].includes(p.L); if ((obj ? layers.objectives : layers.things) && near(p.o, 0.9)) return p; }
    if (layers.packs) for (const P of d.packs) for (let i = P.pts.length - 1; i >= 0; i--) if (Math.hypot(P.pts[i][0] - x, P.pts[i][1] - z) <= Math.max(0.6, 6 / k)) return { L: 'packs', o: P, pt: i };
    if (layers.objectives) for (const { s, G } of gateSegs(d)) if (segDist(s, x, z) <= G.w / 2 + 0.3) return { L: 'gateSegs', o: s, G };
    if (!layers.shapes) return null;
    for (const r of [...d.rooms].reverse()) if (Math.hypot(r.x - x, r.z - z) <= r.r) return { L: 'rooms', o: r };
    for (const L of ['bridges', 'tunnels']) for (const t of [...(d[L] || [])].reverse()) if (segDist(t, x, z) <= t.w / 2) return { L, o: t };
    for (const h of [...(d.holes || [])].reverse()) if (h.pts ? inPoly(h.pts, x, z) : Math.hypot(h.x - x, h.z - z) <= h.r) return { L: 'holes', o: h };
    for (const p of [...(d.polys || [])].reverse()) if (inPoly(p.pts, x, z)) return { L: 'polys', o: p };
    return null;
  }
  function segDist(t, x, z) { const dx = t.x2 - t.x1, dz = t.z2 - t.z1, L2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - t.x1) * dx + (z - t.z1) * dz) / L2)); return Math.hypot(x - t.x1 - dx * k, z - t.z1 - dz * k); }
  // handles of what's selected (screen space): room and hole rims, tunnel / bridge / gate ends, polygon points and + between them
  function handles() {
    const out = [], T = C.toS;
    for (const s of sel) { const o = s.o;
      if (s.L === 'rooms' || (s.L === 'holes' && !o.pts)) out.push({ rim: o, sx: T(o.x + o.r, o.z) });
      else if (s.L === 'tunnels' || s.L === 'bridges' || s.L === 'gateSegs') { out.push({ end: o, e: 1, sx: T(o.x1, o.z1) }, { end: o, e: 2, sx: T(o.x2, o.z2) }); }
      else if ((s.L === 'polys' || s.L === 'holes') && o.pts && !out.some(h => h.o === o)) { o.pts.forEach((p, i) => out.push({ L: s.L, o, pt: i, sx: T(p[0], p[1]) }));
        o.pts.forEach((p, i) => { const q = o.pts[(i + 1) % o.pts.length]; out.push({ L: s.L, o, ins: i, sx: T((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) }); }); } }
    return out;
  }
  const handleAt = (sx, sy) => handles().find(h => Math.hypot(h.sx[0] - sx, h.sx[1] - sy) <= 7);

  // ---------------------------------------------------------------- moving
  function moveBy(s, snap, dx, dz) { const o = s.o, R = v => r1(v);
    if (s.L === 'packs') { if (s.pt != null) o.pts[s.pt] = [R(snap.pts[s.pt][0] + dx), R(snap.pts[s.pt][1] + dz)]; else o.pts = snap.pts.map(([x, z]) => [R(x + dx), R(z + dz)]); return; }
    if (s.pt != null) { o.pts[s.pt] = [R(snap.pts[s.pt][0] + dx), R(snap.pts[s.pt][1] + dz)]; return; }
    if (o.pts) { o.pts = snap.pts.map(([x, z]) => [R(x + dx), R(z + dz)]); if ('x' in snap) { o.x = R(snap.x + dx); o.z = R(snap.z + dz); } return; }
    if ('x1' in snap) { o.x1 = R(snap.x1 + dx); o.z1 = R(snap.z1 + dz); o.x2 = R(snap.x2 + dx); o.z2 = R(snap.z2 + dz); return; }
    o.x = R(snap.x + dx); o.z = R(snap.z + dz);
    if (s.L === 'minis' && snap.pillars) o.pillars = snap.pillars.map(p => ({ x: R(p.x + dx), z: R(p.z + dz) }));   // the Matron's pillars go with her
  }

  // ---------------------------------------------------------------- drawing
  function draw(g) {
    const d = D(), k = C.view.k, T = C.toS, ice = d.theme === 'ice';
    const B = d.bounds, [bx0, by0] = T(B.minX, B.minZ), [bx1, by1] = T(B.maxX, B.maxZ);
    g.fillStyle = ice ? '#0c1822' : '#0b0907'; g.fillRect(bx0, by0, bx1 - bx0, by1 - by0); g.strokeStyle = '#5a4a32'; g.setLineDash([6, 6]); g.strokeRect(bx0, by0, bx1 - bx0, by1 - by0); g.setLineDash([]);
    if (layers.shape) drawDungeon(g, d, T, k, ice ? '#4a6074' : '#4a3d2e', ice ? '#081018' : '#060504');
    if (layers.reach && reach?.key === d.key) { g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 0.55; const [a, b] = T(reach.B.minX, reach.B.minZ); g.drawImage(reach.img, a, b, reach.cols * CELL * k, reach.rows * CELL * k); g.restore(); }
    if (layers.shapes) {
      g.lineWidth = 1.2;
      for (const r of d.rooms) { const [x, y] = T(r.x, r.z), on = isSel(r); g.strokeStyle = on ? '#ffe7a0' : r.arena ? '#d8806a' : '#b49e80aa'; g.lineWidth = on ? 2.5 : 1.2; g.beginPath(); g.arc(x, y, r.r * k, 0, TAU); g.stroke();
        if (k > 2.5) { g.fillStyle = on ? '#ffe7a0' : '#d8c09acc'; g.font = `600 ${Math.min(14, 5 + k)}px Cinzel`; g.textAlign = 'center'; g.fillText(r.name || r.id, x, y - r.r * k + 14); } }
      for (const L of ['tunnels', 'bridges']) for (const t of d[L] || []) { const [x1, y1] = T(t.x1, t.z1), [x2, y2] = T(t.x2, t.z2), on = isSel(t); g.strokeStyle = on ? '#ffe7a0' : L === 'bridges' ? '#bfe6ff' : '#b49e8066'; g.lineWidth = on ? 2.5 : 1; g.setLineDash(L === 'bridges' ? [5, 4] : []); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); }
      for (const L of ['polys', 'holes']) for (const p of d[L] || []) { const on = isSel(p); g.strokeStyle = on ? '#ffe7a0' : L === 'holes' ? '#e05a4a99' : '#9ab4e099'; g.lineWidth = on ? 2.5 : 1.2;
        g.beginPath(); if (p.pts) { p.pts.forEach(([x, z], i) => { const [a, b] = T(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); } else { const [a, b] = T(p.x, p.z); g.arc(a, b, p.r * k, 0, TAU); } g.stroke(); }
    }
    if (layers.objectives) {
      for (const { s, G } of gateSegs(d)) { const [x1, y1] = T(s.x1, s.z1), [x2, y2] = T(s.x2, s.z2), on = isSel(s); g.strokeStyle = on ? '#ffe7a0' : G.opens === 'runes' ? '#8cb8ff' : '#bfe6ff'; g.lineWidth = Math.max(3, G.w * k); g.lineCap = 'round'; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.lineCap = 'butt'; }
      for (const M of d.minis || []) for (const p of M.pillars || []) { const [x, y] = T(p.x, p.z); g.fillStyle = '#b890ff'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); }
    }
    if (layers.packs) {
      const selP = new Set(sel.filter(s => s.L === 'packs').map(s => s.o));
      for (const P of d.packs) { const col = `hsl(${C.hue(P.kind)} 65% 50%)`, on = selP.has(P), whole = sel.some(s => s.o === P && s.pt == null);
        if (on && P.pts.length > 1) { const cx = P.pts.reduce((a, p) => a + p[0], 0) / P.pts.length, cz = P.pts.reduce((a, p) => a + p[1], 0) / P.pts.length, [px, py] = T(cx, cz); g.strokeStyle = '#ffffff55'; g.lineWidth = 1; for (const [x, z] of P.pts) { const [a, b] = T(x, z); g.beginPath(); g.moveTo(px, py); g.lineTo(a, b); g.stroke(); } }
        P.pts.forEach(([x, z], i) => { const [a, b] = T(x, z), r = Math.max(2.5, 0.5 * k), me = sel.some(s => s.o === P && s.pt === i); g.fillStyle = col; g.beginPath(); g.arc(a, b, r, 0, TAU); g.fill(); g.strokeStyle = me || whole ? '#fff' : !reachable(x, z) ? '#ff8a2a' : '#000'; g.lineWidth = me || whole ? 2.5 : 1; g.stroke(); }); }
    }
    const dot = (o, col, t, on, r = 7) => { const [x, y] = T(o.x, o.z); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = col; g.fill(); g.strokeStyle = on ? '#fff' : '#000'; g.lineWidth = on ? 2.5 : 1.2; g.stroke(); if (t) { g.fillStyle = '#000'; g.font = '700 10px Alegreya Sans'; g.textAlign = 'center'; g.fillText(t, x, y + 3.5); } };
    if (layers.objectives) { for (const o of d.braziers || []) dot(o, '#ff8a2a', '', isSel(o), 6); for (const o of d.hallBraziers || []) dot(o, '#ff5a14', '', isSel(o), 5); for (const o of d.minis || []) { dot(o, '#b890ff', 'G', isSel(o), 8); if (k > 3) { const [x, y] = T(o.x, o.z); g.fillStyle = '#e2c8ff'; g.font = '12px Alegreya Sans'; g.textAlign = 'center'; g.fillText(C.META.enemy[o.kind]?.name || o.kind, x, y - 12); } } }
    if (layers.things) { for (const o of d.chests || []) { const [x, y] = T(o.x, o.z), s = Math.max(6, 0.9 * k), on = isSel(o); g.fillStyle = o.kind === 'wood' ? '#b08040' : '#8a8a96'; g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeStyle = on ? '#fff' : '#f0c040'; g.lineWidth = on ? 3 : 1.5; g.strokeRect(x - s / 2, y - s / 2, s, s); }
      for (const [m, M] of Object.entries(MARK)) dot(d[m], M.col, M.t, isSel(d[m]), 8); }
    // handles, and the shape being drawn
    for (const h of handles()) { const [x, y] = h.sx; g.lineWidth = 1.5;
      if (h.ins != null) { g.fillStyle = '#0a0806cc'; g.strokeStyle = '#ecd49a'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); }
      else if (h.rim) { g.fillStyle = '#ffe7a0'; g.strokeStyle = '#000'; g.beginPath(); g.arc(x, y, 5, 0, TAU); g.fill(); g.stroke(); }
      else { const on = sel.some(s => s.o === h.o && s.pt === h.pt && h.pt != null); g.fillStyle = on ? '#ffe7a0' : '#2a1f12'; g.strokeStyle = '#ffe7a0'; g.fillRect(x - 5, y - 5, 10, 10); g.strokeRect(x - 5, y - 5, 10, 10); } }
    if (place?.pts?.length) { const pts = [...place.pts, ...(C.mouseW() ? [C.mouseW()] : [])]; g.strokeStyle = '#ecd49a'; g.lineWidth = 1.5; g.beginPath(); pts.forEach((p, i) => { const [a, b] = T(p[0], p[1]); i ? g.lineTo(a, b) : g.moveTo(a, b); }); if (place.kind !== 'tunnel' && place.kind !== 'bridge') g.closePath(); g.stroke(); }
  }

  // ---------------------------------------------------------------- the mouse
  function down(e, x, z) {
    if (place) { placeAt(x, z); return; }
    const hd = handleAt(e.offsetX, e.offsetY);
    if (hd?.rim) { drag = { rim: hd.rim, moved: false }; return; }
    if (hd?.end) { drag = { end: hd.end, e: hd.e, moved: false }; return; }
    if (hd && hd.ins != null) { C.snapshot(); hd.o.pts.splice(hd.ins + 1, 0, [r1(x), r1(z)]); sel = [{ L: hd.L, o: hd.o, pt: hd.ins + 1 }]; drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: true }; C.changed(); return; }
    if (hd) { sel = [{ L: hd.L, o: hd.o, pt: hd.pt }]; drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: false }; C.refresh(); return; }
    const h = under(x, z);
    if (h) { if (!sel.some(s => s.o === h.o && s.pt === h.pt)) { if (!e.shiftKey) sel = []; sel.push(h); } else if (e.shiftKey) { sel = sel.filter(s => !(s.o === h.o && s.pt === h.pt)); C.refresh(); return; }
      drag = { move: true, x0: x, z0: z, start: sel.map(s => ({ s, snap: clone(s.o) })), moved: false }; C.refresh(); return; }
    sel = []; C.refresh();
  }
  function move(e, x, z) {
    if (!drag) return false;
    const go = () => { if (!drag.moved) { C.snapshot(); drag.moved = true; } };
    if (drag.move) { const dx = x - drag.x0, dz = z - drag.z0; if (!drag.moved && Math.hypot(dx, dz) * C.view.k < 3) return true; go(); for (const st of drag.start) moveBy(st.s, st.snap, dx, dz); C.draw(); return true; }
    if (drag.rim) { go(); drag.rim.r = r1(Math.max(1, Math.hypot(x - drag.rim.x, z - drag.rim.z))); C.draw(); return true; }
    if (drag.end) { go(); drag.end['x' + drag.e] = r1(x); drag.end['z' + drag.e] = r1(z); C.draw(); return true; }
    return false;
  }
  function up() { const was = drag; drag = null; if (was?.moved) C.changed(); return !!was; }
  function dbl(e, x, z) {
    if (place?.pts) return finishShape();
    const h = under(x, z); if (h?.L === 'packs') { sel = [{ L: 'packs', o: h.o }]; C.refresh(); }   // a creature: its whole pack
  }
  function onKey(e) {
    if (e.key === 'Enter' && place?.pts) { finishShape(); return true; }
    if (e.key === 'Escape') { if (place?.pts?.length >= 3) { finishShape(); return true; } place = null; sel = []; C.refresh(); return true; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(); return true; }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return true; }
    const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (nudge && sel.length) { e.preventDefault(); C.snapshot(); const st = e.shiftKey ? 2 : 0.5; for (const s of sel) moveBy(s, clone(s.o), nudge[0] * st, nudge[1] * st); C.changed(); return true; }
    return false;
  }

  // ---------------------------------------------------------------- placing
  function placeAt(x, z) {
    const d = D(), P = place, X = r1(x), Z = r1(z);
    if (P.pts) {   // a polygon (area, chasm) or a two-point shape (tunnel, bridge)
      const last = P.pts.at(-1); if (!last || Math.hypot(last[0] - X, last[1] - Z) > 0.3) P.pts.push([X, Z]);
      if ((P.kind === 'tunnel' || P.kind === 'bridge') && P.pts.length === 2) finishShape(); else C.refresh(); return; }
    C.snapshot(); let added = null;
    if (P.kind === 'room') { const o = { id: uniq(d.rooms, 'room'), x: X, z: Z, r: 8 }; d.rooms.push(o); added = { L: 'rooms', o }; }
    else if (P.kind === 'hole') { const o = { x: X, z: Z, r: 3 }; (d.holes ||= []).push(o); added = { L: 'holes', o }; }
    else if (P.kind === 'chest') { const o = { x: X, z: Z, kind: P.type }; (d.chests ||= []).push(o); added = { L: 'chests', o }; }
    else if (P.kind === 'marker') { d[P.type].x = X; d[P.type].z = Z; added = { L: 'marker', o: d[P.type], k: P.type }; place = null; }
    else if (P.kind === 'pack') { const n = Math.max(1, Math.min(14, pack.size | 0)), pts = [];
      for (let i = 0; i < n; i++) { const a = i * 2.39996, dd = n === 1 ? 0 : 1.3 + 0.6 * Math.sqrt(i); pts.push([r1(X + Math.cos(a) * dd), r1(Z + Math.sin(a) * dd)]); }
      const o = { kind: P.type, pack: uniq(d.packs.map(p => ({ id: p.pack })), 'pack'), pts, ...(pack.up ? { up: pack.up | 0 } : {}) }; d.packs.push(o); added = { L: 'packs', o }; }
    if (added) sel = [added]; fitBounds(d); C.changed();
  }
  const uniq = (list, base) => { let i = list.length + 1, id = base + '_' + i; while (list.some(o => o.id === id)) id = base + '_' + ++i; return id; };
  function finishShape() {
    const P = place, d = D(); place = null; if (!P?.pts) return C.refresh();
    const two = P.kind === 'tunnel' || P.kind === 'bridge';
    if (P.pts.length < (two ? 2 : 3)) return C.refresh();
    C.snapshot(); let added;
    if (two) { const [[x1, z1], [x2, z2]] = P.pts, o = { x1, z1, x2, z2, w: P.kind === 'bridge' ? 2.6 : 4.5 }, L = P.kind === 'bridge' ? 'bridges' : 'tunnels'; (d[L] ||= []).push(o); added = { L, o }; }
    else if (P.kind === 'area') { const cx = P.pts.reduce((a, p) => a + p[0], 0) / P.pts.length, cz = P.pts.reduce((a, p) => a + p[1], 0) / P.pts.length;
      const o = { id: uniq(d.polys || [], 'area'), x: r1(cx), z: r1(cz), r: r1(Math.max(...P.pts.map(p => Math.hypot(p[0] - cx, p[1] - cz))) * 0.7), pts: P.pts }; (d.polys ||= []).push(o); added = { L: 'polys', o }; }
    else { const o = { pts: P.pts }; (d.holes ||= []).push(o); added = { L: 'holes', o }; }
    sel = [added]; fitBounds(d); C.changed();
  }
  function remove() {
    const d = D(), pts = sel.filter(s => s.pt != null && s.L !== 'packs');
    if (pts.length) { if (pts.some(s => s.o.pts.length - pts.filter(t => t.o === s.o).length < 3)) { C.status('An area needs three points. To remove it, click inside it and press Delete.', 'err'); return; }
      C.snapshot(); for (const s of pts.sort((a, b) => b.pt - a.pt)) s.o.pts.splice(s.pt, 1); sel = []; C.changed(); return; }
    const del = sel.filter(s => s.L !== 'marker' && s.L !== 'gateSegs' && s.L !== 'braziers' && s.L !== 'hallBraziers' && s.L !== 'minis');
    if (!del.length) { if (sel.length) C.status('The start, the way out, the boss and the glacier\'s objectives can be moved, not removed.', 'err'); return; }
    C.snapshot();
    for (const s of del.sort((a, b) => (b.pt ?? -1) - (a.pt ?? -1))) { const list = d[s.L]; if (!list) continue;
      if (s.L === 'packs' && s.pt != null && s.o.pts.length > 1) s.o.pts.splice(s.pt, 1);   // one creature of a pack
      else { const i = list.indexOf(s.o); if (i >= 0) list.splice(i, 1); } }
    sel = []; C.changed();
  }
  function duplicate() {
    const d = D(), dup = sel.filter((s, i, a) => !['marker', 'gateSegs', 'braziers', 'hallBraziers', 'minis'].includes(s.L) && a.findIndex(t => t.o === s.o) === i); if (!dup.length) return;
    C.snapshot(); sel = dup.map(s => { const o = clone(s.o);
      if ('x1' in o) { o.x1 = r1(o.x1 + 3); o.z1 = r1(o.z1 + 3); o.x2 = r1(o.x2 + 3); o.z2 = r1(o.z2 + 3); }
      else if (o.pts && s.L !== 'packs') { o.pts = o.pts.map(([x, z]) => [r1(x + 3), r1(z + 3)]); if ('x' in o) { o.x = r1(o.x + 3); o.z = r1(o.z + 3); } }
      else if (s.L === 'packs') { o.pts = o.pts.map(([x, z]) => [r1(x + 3), r1(z + 3)]); o.pack = uniq(d.packs.map(p => ({ id: p.pack })), 'pack'); }
      else { o.x = r1(o.x + 3); o.z = r1(o.z + 3); }
      if (s.L === 'rooms' || s.L === 'polys') o.id = uniq(d[s.L], s.L === 'rooms' ? 'room' : 'area');
      d[s.L].push(o); return { L: s.L, o }; });
    fitBounds(d); C.changed();
  }

  // ---------------------------------------------------------------- a new dungeon: three rooms in a row, joined by tunnels, a pack,
  // the boss in the last; far east of every other zone (each has its own stretch of coordinates); its door near the gate
  function newDungeon(theme = 'cave') {
    const others = file.dungeons.map(d => d.bounds.maxX), x0 = Math.ceil((Math.max(930, ...others) + 60) / 10) * 10, ice = theme === 'ice';
    const name = ice ? 'New Ice Dungeon' : 'New Cave', k = newKey(name);
    const d = { key: k, zone: k, name, theme, minLevel: 1, ...(ice ? { outdoor: true } : {}),
      start: { x: x0 + 21, z: 0 }, exit: { x: x0 + 16, z: 0 }, mouth: { x: 60, z: 60 }, outside: { x: 60, z: 63 },
      boss: { kind: 'hollow_king', x: x0 + 92, z: 0, up: 2 },
      rooms: [{ id: 'entry', x: x0 + 20, z: 0, r: 7 }, { id: 'hall', x: x0 + 52, z: 4, r: 10 }, { id: 'throne', x: x0 + 88, z: 0, r: 13, arena: true }],
      tunnels: [{ x1: x0 + 25, z1: 1, x2: x0 + 44, z2: 3, w: 4.5 }, { x1: x0 + 60, z1: 3, x2: x0 + 77, z2: 1, w: 4.5 }],
      packs: [{ kind: ice ? 'shard_golem' : 'cave_wolf', pack: 'hall', pts: [[x0 + 50, 2], [x0 + 54, 3], [x0 + 52, 7], [x0 + 49, 6], [x0 + 55, 6]] }] };
    fitBounds(d); C.snapshot(); file.dungeons.push(d); key = k; sel = []; C.changed(); return d;
  }
  function removeDungeon() {
    const d = D(); if (['cave', 'glacier'].includes(d.key)) return;
    C.snapshot(); file.dungeons.splice(file.dungeons.indexOf(d), 1); key = 'cave'; sel = []; C.changed();
  }

  // ---------------------------------------------------------------- the panels
  function panel(el) {
    const d = D(), one = sel.length === 1 ? sel[0] : null, f = (k, v, a = '') => `<input data-k="${k}" value="${v ?? ''}" ${a}>`, num = (k, v, step = 0.5, extra = '') => f(k, v, `type="number" step="${step}" ${extra}`);
    const row = (n, h) => `<div class="row"><span>${n}</span>${h}</div>`;
    let h = '';
    if (!sel.length) {   // the dungeon itself
      const kinds = C.META.known.bosses, isNew = !['cave', 'glacier'].includes(d.key);
      h = `<div class="ttl">${d.name}</div>` + row('name', f('d:name', d.name)) + row('key', isNew ? f('d:key', d.key) : `<span>${d.key}</span>`)
        + row('theme', `<select data-k="d:theme">${['cave', 'ice'].map(t => `<option ${t === d.theme ? 'selected' : ''}>${t}</option>`).join('')}</select>`)
        + row('min level', num('d:minLevel', d.minLevel, 1, 'min="1" max="60"'))
        + row('boss', `<select data-k="d:bosskind">${kinds.map(t => `<option value="${t}" ${t === d.boss.kind ? 'selected' : ''}>${C.META.enemy[t]?.name || t}</option>`).join('')}</select>`)
        + row('boss levels', `<span>${num('d:bossup', d.boss.up || 0, 1, 'min="0" max="5"')} above the player</span>`)
        + row('door', `<span>x ${d.mouth.x}, z ${d.mouth.z} <button data-a="door">Pick on the main map</button></span>`)
        + `<div class="inside">${d.rooms.length} rooms, ${d.tunnels.length} tunnels${d.polys?.length ? `, ${d.polys.length} areas` : ''}${d.holes?.length ? `, ${d.holes.length} holes` : ''}${d.bridges?.length ? `, ${d.bridges.length} bridges` : ''} · <b>${d.packs.reduce((a, p) => a + p.pts.length, 0)}</b> creatures in ${d.packs.length} packs${d.chests?.length ? ` · ${d.chests.length} chest spots` : ' · chests: a few rooms at random each run'}
          <div class="note">${d.rule === 'gates' ? 'Won by its objectives (code): the braziers melt the Ice Wall, the guardians\' runes open the Seal.' : 'Kill every creature and the boss rises in his room.'} Its look follows the theme; the Hollow Deep's and the glacier's named places (shrine, mine, lake, falls...) are furnished where a room has that id.</div></div>`
        + (isNew ? `<div class="btns"><button data-a="deldg">Delete this dungeon</button></div>` : '');
    }
    else if (one) { const { L, o } = one;
      h = `<div class="ttl">${L === 'marker' ? MARK[one.k].name : one.pt != null && L !== 'packs' ? `${LABEL[L]}: point ${one.pt + 1}` : LABEL[L]}${o.id ? ': ' + o.id : ''}</div>`;
      if (L === 'rooms') h += row('id', f('id', o.id)) + row('x', num('x', o.x)) + row('z', num('z', o.z)) + row('radius', num('r', o.r, 0.5, 'min="1"')) + row('boss arena', `<label class="chk"><input type="checkbox" data-k="arena" ${o.arena ? 'checked' : ''}> no clutter, no chests or Rift Stones</label>`);
      else if (L === 'tunnels' || L === 'bridges' || L === 'gateSegs') h += row('from', `<span>${num('x1', o.x1)} ${num('z1', o.z1)}</span>`) + row('to', `<span>${num('x2', o.x2)} ${num('z2', o.z2)}</span>`) + (L === 'gateSegs' ? `<div class="note">${one.G.name}: opens by ${one.G.opens} (code).</div>` : row('width', num('w', o.w, 0.2, 'min="1"')));
      else if ((L === 'polys' || L === 'holes') && one.pt != null) h += row('x', num('px', o.pts[one.pt][0])) + row('z', num('pz', o.pts[one.pt][1]));
      else if (L === 'polys') h += row('id', f('id', o.id)) + row('name', f('name', o.name || '')) + `<div class="note">${o.pts.length} points: drag a square to move it, a + to add one.</div>`;
      else if (L === 'holes') h += o.pts ? `<div class="note">${o.pts.length} points: drag a square to move it, a + to add one.</div>` : row('x', num('x', o.x)) + row('z', num('z', o.z)) + row('radius', num('r', o.r, 0.5, 'min="0.5"'));
      else if (L === 'packs') { const kinds = C.META.known.kinds;
        h += row('creature', `<select data-k="kind">${kinds.map(t => `<option value="${t}" ${t === o.kind ? 'selected' : ''}>${C.META.enemy[t]?.name || t}</option>`).join('')}</select>`) + row('pack', f('pack', o.pack))
          + row('levels', `<span>${num('up', o.up || 0, 1, 'min="0" max="5"')} above the player</span>`) + `<div class="inside">${o.pts.length} creature${o.pts.length === 1 ? '' : 's'}${one.pt != null ? ` · this one: ${o.pts[one.pt].join(', ')}` : ''}</div>`
          + `<div class="btns"><button data-a="addc">Add one</button>${one.pt != null ? '<button data-a="whole">Whole pack</button>' : ''}</div>`; }
      else if (L === 'chests') h += row('kind', `<select data-k="kind">${C.META.known.chests.map(t => `<option ${t === (o.kind || 'iron') ? 'selected' : ''}>${t}</option>`).join('')}</select>`) + row('x', num('x', o.x)) + row('z', num('z', o.z));
      else h += row('x', num('x', o.x)) + row('z', num('z', o.z)) + (L === 'minis' ? `<div class="note">${C.META.enemy[o.kind]?.name || o.kind}: how the guardian fights is code. Her pillars move with her.</div>` : L === 'marker' && one.k === 'boss' ? `<div class="note">Set the boss's kind on the dungeon (click empty ground).</div>` : '');
    }
    else h = `<div class="ttl">${sel.length} selected</div>`;
    if (sel.length) h += `<div class="btns">${!['marker', 'gateSegs', 'braziers', 'hallBraziers', 'minis'].includes(sel[0].L) ? '<button data-a="dup">Duplicate</button><button data-a="del">Delete</button>' : ''}<button data-a="go">Show</button></div>`;
    el.innerHTML = h;
    el.querySelectorAll('[data-k]').forEach(inp => inp.onchange = () => { const k = inp.dataset.k, v = inp.value; C.snapshot();
      if (k.startsWith('d:')) { const q = k.slice(2);
        if (q === 'name') d.name = v; else if (q === 'key') { const nk = v.toLowerCase().replace(/[^a-z0-9_]/g, ''); if (nk && !file.dungeons.some(o => o !== d && o.key === nk)) { d.key = d.zone = nk; key = nk; } }
        else if (q === 'theme') { d.theme = v; if (v === 'ice') d.outdoor = true; else delete d.outdoor; } else if (q === 'minLevel') d.minLevel = Math.max(1, Math.min(60, Math.round(+v)));
        else if (q === 'bosskind') d.boss.kind = v; else if (q === 'bossup') d.boss.up = Math.max(0, Math.round(+v)); }
      else for (const s of sel) { const o = s.o;
        if (k === 'px' || k === 'pz') { const p = o.pts[s.pt]; o.pts[s.pt] = k === 'px' ? [+v, p[1]] : [p[0], +v]; }
        else if (k === 'arena') { if (inp.checked) o.arena = true; else delete o.arena; }
        else if (k === 'up') { if (+v > 0) o.up = Math.round(+v); else delete o.up; }
        else if (['x', 'z', 'r', 'w', 'x1', 'z1', 'x2', 'z2'].includes(k)) o[k] = +v;
        else o[k] = v; }
      fitBounds(d); C.changed(); });
    el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { const a = b.dataset.a;
      if (a === 'del') remove(); else if (a === 'dup') duplicate(); else if (a === 'deldg') removeDungeon(); else if (a === 'door') C.pickDoor(d);
      else if (a === 'whole') { sel = [{ L: 'packs', o: sel[0].o }]; C.refresh(); }
      else if (a === 'addc') { C.snapshot(); const P = sel[0].o, [x, z] = P.pts.at(-1); P.pts.push([r1(x + 1.4), r1(z + 0.6)]); C.changed(); }
      else if (a === 'go') { const o = sel[0].o, p = 'x' in o ? o : 'x1' in o ? { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2 } : { x: (o.pts[sel[0].pt ?? 0] || o.pts[0])[0], z: (o.pts[sel[0].pt ?? 0] || o.pts[0])[1] }; C.view.x = p.x; C.view.z = p.z; C.view.k = Math.max(C.view.k, 10); C.draw(); } });
  }
  function palette(el) {
    const sw = col => `<span class="ic"><i class="sw" style="background:${col}"></i></span>`, it = (kind, type, name, ic) => `<div class="it" data-dk="${kind}" data-t="${type}" title="${name}">${ic}${name}</div>`;
    const kinds = C.META.known.kinds.slice().sort((a, b) => C.META.enemy[a].hp - C.META.enemy[b].hp);
    el.innerHTML = `<p>Click a shape or thing, then click the map (an area or chasm: click its points, then Enter). Drag to move; handles reshape what's selected.</p>`
      + `<h4>Shapes</h4><div class="grid">${Object.entries(SHAPES).map(([k, n]) => it(k, k, n, sw(k === 'hole' || k === 'chasm' ? '#e05a4a' : k === 'bridge' ? '#bfe6ff' : k === 'area' ? '#9ab4e0' : '#b49e80'))).join('')}</div>`
      + `<h4>Things</h4><div class="grid">${Object.entries(MARK).map(([k, M]) => it('marker', k, M.name.replace(/ \(.*\)/, ''), sw(M.col))).join('')}${C.META.known.chests.map(t => it('chest', t, `${t} chest`, sw(t === 'wood' ? '#b08040' : '#8a8a96'))).join('')}</div>`
      + `<h4>Creature packs</h4><div class="pack"><span>Pack size</span><input id="dpk-n" type="number" min="1" max="14" value="${pack.size}"><span>Levels above</span><input id="dpk-up" type="number" min="0" max="5" value="${pack.up}"></div>`
      + `<div class="grid">${kinds.map(t => { const f = C.kindPic(t); return it('pack', t, C.META.enemy[t].name, f ? `<span class="ic"><img src="/assets/previews/${f}.png" alt="" loading="lazy"></span>` : sw(`hsl(${C.hue(t)} 65% 50%)`)); }).join('')}</div>`;
    el.querySelector('#dpk-n').onchange = e => { pack.size = +e.target.value; }; el.querySelector('#dpk-up').onchange = e => { pack.up = +e.target.value; };
    el.querySelectorAll('.it').forEach(n => n.onclick = () => { const kd = n.dataset.dk, t = n.dataset.t, on = place && place.kind === (SHAPES[kd] ? kd : kd) && place.type === t;
      place = on ? null : SHAPES[kd] ? { kind: kd, type: t, ...(['tunnel', 'bridge', 'area', 'chasm'].includes(kd) ? { pts: [] } : {}) } : { kind: kd, type: t }; C.refresh(); });
  }
  function hint() {
    if (!place) return '';
    if (place.pts) return place.kind === 'tunnel' || place.kind === 'bridge' ? `${SHAPES[place.kind]}: click where it starts, then where it ends.` : `${SHAPES[place.kind]}: click its points (${place.pts.length} so far), then Enter or double-click. Esc stops.`;
    if (place.kind === 'pack') return `Placing a pack of ${pack.size} ${C.META.enemy[place.type].name}: click the map.`;
    if (place.kind === 'marker') return `Click where ${MARK[place.type].name.toLowerCase()} goes.`;
    return `Placing a ${place.kind === 'chest' ? place.type + ' chest spot' : SHAPES[place.kind].toLowerCase()}: click the map. Esc to stop.`;
  }
  function layersHtml() { return Object.entries(LAYERS).map(([k, n]) => `<label><input type="checkbox" data-dl="${k}" ${layers[k] ? 'checked' : ''}>${n}</label>`).join(''); }
  function setLayer(k, on) { layers[k] = on; if (k === 'reach' && on) computeReach(); }

  // ---------------------------------------------------------------- warnings and the counter
  function checkAll(validate) {
    const d = D(); computeReach(); const out = [];
    for (const m of ['start', 'exit', 'boss']) if (!insideDungeon(d, d[m].x, d[m].z, 0.3)) out.push({ bad: true, t: `${MARK[m].name} isn't on walkable ground`, s: { L: 'marker', o: d[m], k: m } });
    if (!reachable(d.boss.x, d.boss.z)) out.push({ bad: true, t: 'The boss can\'t be reached from the start', s: { L: 'marker', o: d.boss, k: 'boss' } });
    if (!reachable(d.exit.x, d.exit.z) && insideDungeon(d, d.exit.x, d.exit.z, 0.3)) out.push({ bad: true, t: 'The way out can\'t be reached from the start', s: { L: 'marker', o: d.exit, k: 'exit' } });
    d.packs.forEach(P => P.pts.forEach(([x, z], i) => { if (!insideDungeon(d, x, z, 0)) out.push({ bad: true, t: `${C.META.enemy[P.kind]?.name || P.kind} (pack ${P.pack}) is in the rock`, s: { L: 'packs', o: P, pt: i } });
      else if (!reachable(x, z)) out.push({ bad: true, t: `${C.META.enemy[P.kind]?.name || P.kind} (pack ${P.pack}) can't be reached`, s: { L: 'packs', o: P, pt: i } }); }));
    for (const c of d.chests || []) if (!insideDungeon(d, c.x, c.z, 0.5) || !reachable(c.x, c.z)) out.push({ bad: true, t: 'A chest spot is in the rock or can\'t be reached', s: { L: 'chests', o: c } });
    for (const L of ['braziers', 'hallBraziers', 'minis']) for (const o of d[L] || []) if (!reachable(o.x, o.z)) out.push({ bad: false, t: `${LABEL[L]} can't be reached from the start (gates aside)`, s: { L, o } });
    if (d.rooms.length && d.rooms.every(r => r.arena)) out.push({ bad: false, t: 'Every room is a boss arena: chests and Rift Stones need ordinary rooms' });
    const any = reach && reach.open.some((v, i) => v && !reach.seen[i]); if (any) out.push({ bad: false, t: 'Some open ground can\'t be reached from the start (turn on "Unreachable ground")' });
    for (const t of validate()) out.unshift({ bad: true, t: 'Can\'t save: ' + t });
    warns = out; return out;
  }
  function perfHtml() {
    const d = D(), n = d.packs.reduce((a, p) => a + p.pts.length, 0); let most = 0, at = null;
    const all = d.packs.flatMap(P => P.pts), B = d.bounds;
    for (let x = B.minX; x < B.maxX; x += 4) for (let z = B.minZ; z < B.maxZ; z += 4) { let c = 0; for (const [px, pz] of all) if (Math.abs(px - x) < 17 && Math.abs(pz - z) < 13) c++; if (c > most) { most = c; at = [x, z]; } }
    const cls = most > 45 ? 'bad' : most > 30 ? 'warn' : '';
    return `<span>Rooms <b>${d.rooms.length}</b></span><span>Creatures <b>${n}</b></span><span>Packs <b>${d.packs.length}</b></span>`
      + `<span class="${cls}" title="Most creatures on one screen (around ${at?.[0]}, ${at?.[1]}): about ${(most * 0.02).toFixed(2)} ms of frame. A dungeon frame is 1.3-2.1 ms today (PERFORMANCE.md); the glacier's busiest view has about 24.">On screen <b>${most}</b></span>`
      + `<span title="The 3D land is built once on the way in, behind the loading screen: about 1-2 s per 10,000 m² of bounds (the cave 34,000 m², the glacier 32,000 m²).">Size <b>${Math.round((B.maxX - B.minX) * (B.maxZ - B.minZ) / 100) / 10}k</b> m²</span>`;
  }

  return {
    get file() { return file; }, set file(f) { file = f; if (!file.dungeons.some(d => d.key === key)) key = 'cave'; sel = []; },
    get key() { return key; }, set key(k) { key = k; sel = []; place = null; reach = null; },
    get sel() { return sel; }, set sel(v) { sel = v; }, get place() { return place; }, set place(p) { place = p; },
    get warns() { return warns; }, D, draw, down, move, up, dbl, keyDown: onKey, panel, palette, hint, layersHtml, setLayer, checkAll, perfHtml, newDungeon, fitBounds, under, computeReach,
    focus(w) { if (!w?.s) return; sel = [w.s]; const o = w.s.o, p = 'x' in o ? o : { x: o.pts[w.s.pt ?? 0][0], z: o.pts[w.s.pt ?? 0][1] }; C.view.x = p.x; C.view.z = p.z; C.view.k = Math.max(C.view.k, 10); },
    fit() { const B = D().bounds; C.view.x = (B.minX + B.maxX) / 2; C.view.z = (B.minZ + B.maxZ) / 2; C.view.k = Math.min(C.W() / (B.maxX - B.minX), C.H() / (B.maxZ - B.minZ)) * 0.94; },
  };
}
