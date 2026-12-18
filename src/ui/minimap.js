// The minimap (split out of src/main.js 17 Nov 2026): the zone's painted map, doors, portals, chests, creatures, your
// house and stash, quest goals on the rim, and the 'F  Light the brazier' prompt.
import { GLACIER } from '../../shared/dungeon.js';
import { roadPath } from '../../shared/roads.js';
import { ENEMY } from '../../shared/sim.js';
import { ZONES, QUAY_X, PIER, DIRT_PATHS, STREETS, WALLS, BUILDINGS, PROPS, PORTALS, STASH, questTargets } from '../../shared/world.js';
import { RIFT_COLOUR } from '../render/rift.js';
import { hasHome } from '../../shared/quests.js';
import { WAYSTONES, litWays } from '../../shared/waystones.js';
import { THEME } from '../theme.js';
// which way your house's door faces (from the door to where you step out), for placing its marker outside it
const homeOut = H => { const o = PORTALS.find(p => p.id === 'home-out'), dx = o.tx - H.x, dz = o.tz - H.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
import { zoneArtReady, zoneArt, zoneBorder, BORDER_M } from './world-map.js';

export function createMinimap(game) {   // (not indented: multi-line template strings stay as they were)
// ------------------------------------------------------------------ minimap
const MM = { S: 6, cache: {}, sources: {}, flat: {}, pending: null }, PAINTED_MM = THEME.id === 'dark';
// Dark fantasy (14 Nov 2026): the minimap shows the world map's painted art (forest, hills, roads, town; the glacier's
// snow, chasms and pines), scaled down once per zone. It's painted when the browser is next idle; until then, the plain
// map below stands in
function mapImage(zone) {
  if (MM.cache[zone] && (!PAINTED_MM || MM.sources[zone] === zoneArt(zone))) return MM.cache[zone];
  if (!PAINTED_MM) return (MM.cache[zone] = flatImage(zone));
  if (!zoneArtReady(zone)) {
    if (!MM.pending) { MM.pending = zone; (window.requestIdleCallback || setTimeout)(() => { try { zoneArt(MM.pending); } finally { MM.pending = null; } }); }
    return (MM.flat[zone] ||= flatImage(zone));
  }
  const art = zoneArt(zone), b = ZONES[zone].bounds, c = document.createElement('canvas'); c.width = Math.round((b.maxX - b.minX) * MM.S); c.height = Math.round((b.maxZ - b.minZ) * MM.S);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(art, 0, 0, c.width, c.height);
  MM.sources[zone] = art;
  return (MM.cache[zone] = c);
}
function flatImage(zone) {
  const b = ZONES[zone].bounds, S = MM.S, c = document.createElement('canvas'); c.width = (b.maxX - b.minX) * S; c.height = (b.maxZ - b.minZ) * S;
  const x = c.getContext('2d'), dark = game.DARKHUD;
  const R = (r, fill, stroke, lw = 2) => { x.beginPath(); x.rect((r.minX - b.minX) * S, (r.minZ - b.minZ) * S, (r.maxX - r.minX) * S, (r.maxZ - r.minZ) * S); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
  if (zone === 'town') {
    x.fillStyle = dark ? 'rgba(20,18,14,0.25)' : '#7a8a52'; x.fillRect(0, 0, c.width, c.height);
    R({ minX: b.minX, maxX: QUAY_X, minZ: b.minZ, maxZ: b.maxZ }, dark ? 'rgba(40,80,110,0.35)' : '#3a6a80');
    R(PIER, dark ? 'rgba(200,190,170,0.35)' : '#8a6a42');
    const road = (r, fill) => { x.beginPath(); roadPath(x, r, (px, pz) => [(px - b.minX) * S, (pz - b.minZ) * S], S); x.fillStyle = fill; x.fill(); };   // shared/roads.js
    for (const s of DIRT_PATHS) road(s, dark ? 'rgba(180,160,120,0.18)' : '#a08a5a');
    for (const s of STREETS) road(s, dark ? 'rgba(220,210,190,0.22)' : '#b8ad96');
    for (const w of WALLS) R({ minX: Math.min(w.x1, w.x2) - 0.7, maxX: Math.max(w.x1, w.x2) + 0.7, minZ: Math.min(w.z1, w.z2) - 0.7, maxZ: Math.max(w.z1, w.z2) + 0.7 }, dark ? 'rgba(235,230,215,0.75)' : '#5a5048');
    for (const bd of BUILDINGS) R({ minX: bd.cx - bd.w / 2, maxX: bd.cx + bd.w / 2, minZ: bd.cz - bd.d / 2, maxZ: bd.cz + bd.d / 2 }, dark ? 'rgba(230,225,210,0.32)' : '#6a3a2a', dark ? 'rgba(245,240,225,0.85)' : '#2a1a10', 2);
  } else if (game.DGN(zone)) {   // a dungeon: chambers and tunnels
    const DG = game.DGN(zone); x.fillStyle = dark ? 'rgba(200,180,150,0.22)' : '#5e5446'; x.strokeStyle = x.fillStyle; x.lineCap = 'round';
    for (const r of DG.rooms) { x.beginPath(); x.arc((r.x - b.minX) * S, (r.z - b.minZ) * S, r.r * S, 0, Math.PI * 2); x.fill(); }
    for (const t of DG.tunnels) { x.lineWidth = t.w * S; x.beginPath(); x.moveTo((t.x1 - b.minX) * S, (t.z1 - b.minZ) * S); x.lineTo((t.x2 - b.minX) * S, (t.z2 - b.minZ) * S); x.stroke(); }
  } else {
    const rm = ZONES[zone].room; R(rm, dark ? 'rgba(200,170,120,0.25)' : '#8a6a42', dark ? 'rgba(245,240,225,0.85)' : '#2a1a10', 3);
    for (const p of PROPS) if (p.zone === zone) { if (p.shape === 'r') R({ minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 }, dark ? 'rgba(230,225,210,0.4)' : '#4a2a14'); }
  }
  return c;
}
const mmc = game.$('minimap'), mx = mmc.getContext('2d');
function drawMinimap() {
  if (!game.me) return;
  const W = mmc.width, S = MM.S, b = ZONES[game.myZone].bounds, img = mapImage(game.myZone), round = !game.DARKHUD;
  mx.clearRect(0, 0, W, W); mx.save();
  if (round) { mx.beginPath(); mx.arc(W / 2, W / 2, W / 2, 0, 7); mx.clip(); mx.fillStyle = '#5a6a3a'; mx.fillRect(0, 0, W, W); }
  if (PAINTED_MM) { mx.fillStyle = game.DGN(game.myZone)?.theme === 'ice' ? '#0c1822' : game.DGN(game.myZone) ? '#0b0907' : '#14120c'; mx.fillRect(0, 0, W, W); }   // past the map's edge
  mx.translate(W / 2, W / 2); mx.rotate(game.CAM.yaw); mx.scale(game.ui.state.mapZoom || 1, game.ui.state.mapZoom || 1); mx.translate(-(game.me.x - b.minX) * S, -(game.me.z - b.minZ) * S);
  { const bd = PAINTED_MM && zoneArtReady(game.myZone) && zoneBorder(game.myZone); if (bd) mx.drawImage(bd, -BORDER_M * S, -BORDER_M * S, (b.maxX - b.minX + 2 * BORDER_M) * S, (b.maxZ - b.minZ + 2 * BORDER_M) * S); }   // the ridges past the edges (world-map.js)
  mx.drawImage(img, 0, 0);
  const dot = (wx, wz, r, col, ring) => { mx.beginPath(); mx.arc((wx - b.minX) * S, (wz - b.minZ) * S, r, 0, 7); mx.fillStyle = col; mx.fill(); if (ring) { mx.strokeStyle = ring; mx.lineWidth = 2; mx.stroke(); } };
  // your house (17 Nov 2026): a gold house at its door in town, the stash chest inside; drawn upright whichever way the map turns
  const glyph = (wx, wz, path) => { mx.save(); mx.translate((wx - b.minX) * S, (wz - b.minZ) * S); mx.rotate(-game.CAM.yaw); mx.beginPath(); mx.arc(0, 0, 17, 0, 7); mx.fillStyle = 'rgba(40,24,6,0.85)'; mx.fill(); mx.strokeStyle = '#c9a24a'; mx.lineWidth = 2; mx.stroke(); mx.scale(1.05, 1.05); mx.translate(-12, -12.5); mx.lineJoin = 'round'; mx.lineWidth = 3.5; mx.strokeStyle = '#1a0e02'; mx.stroke(path); mx.fillStyle = '#f0c060'; mx.fill(path); mx.restore(); };
  // (only once the house is yours: hasHome, 18 Nov 2026)
  if (game.myZone === 'town' && hasHome(game.meQ())) { const H = PORTALS.find(p => p.id === 'home-in'), O = homeOut(H); glyph(H.x + O[0] * 1.2, H.z + O[1] * 1.2, MM.house ||= new Path2D('M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z')); }
  if (game.myZone === STASH.zone) glyph(STASH.x, STASH.z, MM.chest ||= new Path2D('M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z'));
  for (const p of PORTALS) if (p.zone === game.myZone && p.id !== 'home-in') dot(p.x, p.z, 7, '#c9a24a', '#000');
  // the waystones (15 Dec 2026, shared/waystones.js): lit ones glow blue, the rest are grey
  if (game.myZone === 'town') { const lit = litWays(game.meQ()); for (const W of WAYSTONES) dot(W.x, W.z, 6, lit.includes(W) ? '#6ab0ff' : '#5a5f66', '#0a1420'); }
  if (game.myZone === 'glacier' && game.world.glacierObj) {   // the Ice Wall while it stands, and the braziers (lit: orange)
    const G2 = game.world.glacierObj; mx.lineCap = 'round';
    for (const w of G2.walls) if (!w.open) for (const t of w.gate.segs) { for (const [lw, col] of [[9, '#0c2230'], [6, '#bfe6ff']]) { mx.strokeStyle = col; mx.lineWidth = lw; mx.beginPath(); mx.moveTo((t.x1 - b.minX) * S, (t.z1 - b.minZ) * S); mx.lineTo((t.x2 - b.minX) * S, (t.z2 - b.minZ) * S); mx.stroke(); } }
    G2.braziers.forEach((br, i) => { const B = GLACIER.braziers[i]; dot(B.x, B.z, br.lit ? 8 : 7, br.lit ? '#ff8a2a' : '#3a3634', br.lit ? '#ffe0a0' : '#c8a25a'); });
    for (const B of GLACIER.hallBraziers) dot(B.x, B.z, 7, '#ff8a2a', '#ffe0a0');
  }
  for (const t of game.lastTps) if (t[2] === game.myZone) dot(t[3], t[4], t[0] === game.myId ? 8 : 6, t[0] === game.myId ? '#3a8cff' : '#6a5ac8', '#d8ecff');   // town portals
  for (const c of game.chestViews.values()) if (c.zn === game.myZone && !c.open) { const cx = (c.x - b.minX) * S, cz = (c.z - b.minZ) * S; mx.fillStyle = '#e8b84a'; mx.strokeStyle = '#2a1600'; mx.lineWidth = 2; mx.strokeRect(cx - 5, cz - 4, 10, 8); mx.fillRect(cx - 5, cz - 4, 10, 8); mx.fillStyle = '#5a3a10'; mx.fillRect(cx - 5, cz - 1, 10, 1.5); }   // treasure chests
  const mates = MM.mates ||= new Set(); mates.clear(); for (const m of game.party?.members || []) if (m.id && m.id !== game.myId) mates.add(m.id);   // your party: green (15 Dec 2026)
  for (const v of game.ents.values()) if (v.zone === game.myZone && v.d.hp > 0 && v.d.id !== game.myId) {
    const k = v.d.k, E = ENEMY[k];
    if (k === 'player' && mates.has(v.d.id)) dot(v.x, v.z, 7, '#5ee07a', '#f4fff0');
    else if (!PAINTED_MM || k === 'player' || k === 'escort') dot(v.x, v.z, k === 'player' || k === 'escort' ? 6 : 5, k === 'player' ? '#5ad0ff' : k === 'escort' ? '#7ad07a' : '#e0302a', '#000');
    else if (E?.boss) { dot(v.x, v.z, 10, '#c0281e', '#ffd36a'); dot(v.x, v.z, 4, '#ffd36a'); }   // a boss: big, gold-ringed
    else if (k === 'rift_stone') { const cx = (v.x - b.minX) * S, cz = (v.z - b.minZ) * S; mx.save(); mx.translate(cx, cz); mx.rotate(Math.PI / 4); mx.fillStyle = '#' + RIFT_COLOUR[game.myZone].toString(16).padStart(6, '0'); mx.strokeStyle = '#000'; mx.lineWidth = 2; mx.strokeRect(-5, -5, 10, 10); mx.fillRect(-5, -5, 10, 10); mx.restore(); }   // a Rift Stone: a diamond in its rift's colour
    else if (E?.still) dot(v.x, v.z, 4.5, '#b890ff', '#2a1050');   // the Matron's crystal pillars
    else dot(v.x, v.z, E?.elite ? 7 : 4.5, E?.elite ? '#e04a2a' : '#d8342a', E?.elite ? '#f0c050' : '#1a0505');
  }
  // hero arrow
  mx.translate((game.me.x - b.minX) * S, (game.me.z - b.minZ) * S); const mv = game.ents.get(game.myId); mx.rotate(-(mv ? mv.rot : 0) + Math.PI);
  if (PAINTED_MM) {   // a soft cone of sight ahead of the hero, and a gold arrow
    const cone = MM.cone ||= (() => { const g = mx.createRadialGradient(0, 0, 4, 0, 0, 70); g.addColorStop(0, 'rgba(255,236,180,0.32)'); g.addColorStop(1, 'rgba(255,236,180,0)'); return g; })();
    mx.fillStyle = cone; mx.beginPath(); mx.moveTo(0, 0); mx.arc(0, 0, 70, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); mx.closePath(); mx.fill();
    mx.beginPath(); mx.moveTo(0, -13); mx.lineTo(8, 9); mx.lineTo(0, 4.5); mx.lineTo(-8, 9); mx.closePath(); mx.fillStyle = '#f4d68a'; mx.fill(); mx.strokeStyle = '#1a1206'; mx.lineWidth = 2.5; mx.stroke();
  } else { mx.beginPath(); mx.moveTo(0, -11); mx.lineTo(7, 8); mx.lineTo(0, 4); mx.lineTo(-7, 8); mx.closePath(); mx.fillStyle = '#fff'; mx.fill(); mx.strokeStyle = '#000'; mx.lineWidth = 2; mx.stroke(); }
  mx.restore();
  if (PAINTED_MM) { mx.fillStyle = MM.vig ||= (() => { const g = mx.createRadialGradient(W / 2, W / 2, W * 0.3, W / 2, W / 2, W * 0.74); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); return g; })(); mx.fillRect(0, 0, W, W); }   // the edges darken, like the world map's
  // where the quests send you: gold diamonds in view, and an arrow on the rim towards each quest's nearest place out of view
  game.questGoals = game.myZone === 'town' ? questTargets(game.meQ()) : [];
  const k = S * (game.ui.state.mapZoom || 1), ca = Math.cos(game.CAM.yaw), sa = Math.sin(game.CAM.yaw), edge = W / 2 - 14, near = new Map();
  for (const T of game.questGoals) { const d = Math.hypot(T.x - game.me.x, T.z - game.me.z) - (T.kind === 'hunt' ? T.r : 0); if (!near.has(T.q) || d < near.get(T.q).d) near.set(T.q, { T, d }); }
  const pulse = 0.6 + 0.4 * Math.sin(game.time * 5);
  // an "i" over whoever has a quest for you (18 Nov 2026): gold = a new quest to take, green = go back to them (to hand a
  // quest in, or a step that's talking to them; the vendors too when a step sends you to their shop). Upright, in view only
  const toMap = (x, z) => { const dx = (x - game.me.x) * k, dz = (z - game.me.z) * k; return [dx * ca - dz * sa, dx * sa + dz * ca]; };
  const inView = (sx, sy) => round ? Math.hypot(sx, sy) < edge : Math.abs(sx) < edge && Math.abs(sy) < edge;
  const info = (sx, sy, go) => {
    mx.save(); mx.translate(W / 2 + sx, W / 2 + sy); mx.beginPath(); mx.arc(0, 0, 15, 0, 7); mx.fillStyle = go ? '#3d8a2a' : '#c9962e'; mx.fill();
    mx.lineWidth = 3; mx.strokeStyle = '#1a1206'; mx.stroke(); mx.beginPath(); mx.arc(0, 0, 12, 0, 7); mx.lineWidth = 1.5; mx.strokeStyle = go ? '#c8f0a0' : '#ffe6a0'; mx.stroke();
    mx.fillStyle = '#fff8e6'; mx.font = "700 22px Georgia, 'Times New Roman', serif"; mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillText('i', 0, 1); mx.restore();
  };
  if (game.myZone === 'town') for (const q of game.questNpcs) if (q.offer && !game.questGoals.some(T => (T.kind === 'turnin' || T.kind === 'talk') && T.x === q.n.x && T.z === q.n.z)) { const [sx, sy] = toMap(q.n.x, q.n.z); if (inView(sx, sy)) info(sx, sy, false); }
  // party members out of view: a green arrow on the rim towards each; pings: a pulsing gold ring, or a gold arrow on the rim
  const rim = (sx, sy, col) => { const a = Math.atan2(sy, sx), f = round ? edge / Math.hypot(sx, sy) : edge / Math.max(Math.abs(sx), Math.abs(sy));
    mx.save(); mx.translate(W / 2 + sx * f, W / 2 + sy * f); mx.rotate(a); mx.beginPath(); mx.moveTo(9, 0); mx.lineTo(-6, -7); mx.lineTo(-3, 0); mx.lineTo(-6, 7); mx.closePath();
    mx.fillStyle = col; mx.fill(); mx.strokeStyle = '#0a1a08'; mx.lineWidth = 2; mx.stroke(); mx.restore(); };
  if (mates.size) for (const v of game.ents.values()) if (v.zone === game.myZone && mates.has(v.d.id) && v.d.hp > 0) { const [sx, sy] = toMap(v.x, v.z); if (!inView(sx, sy)) rim(sx, sy, '#5ee07a'); }
  for (const P of game.pings) if (P.zone === game.myZone) { const [sx, sy] = toMap(P.x, P.z), a = (performance.now() - P.t0) / 1000;
    if (!inView(sx, sy)) { rim(sx, sy, '#ffc040'); continue; }
    mx.beginPath(); mx.arc(W / 2 + sx, W / 2 + sy, 6 + (a * 14) % 14, 0, 7); mx.strokeStyle = `rgba(255,192,64,${0.9 - ((a * 14) % 14) / 16})`; mx.lineWidth = 3; mx.stroke();
    mx.beginPath(); mx.arc(W / 2 + sx, W / 2 + sy, 4.5, 0, 7); mx.fillStyle = '#ffc040'; mx.fill(); mx.strokeStyle = '#2a1600'; mx.lineWidth = 1.5; mx.stroke(); }
  for (const T of game.questGoals) {
    const [sx, sy] = toMap(T.x, T.z), inside = inView(sx, sy);
    if (inside && (T.kind === 'turnin' || T.kind === 'talk')) info(sx, sy, true);
    else if (inside) { mx.save(); mx.translate(W / 2 + sx, W / 2 + sy); mx.rotate(Math.PI / 4); mx.fillStyle = T.main ? `rgba(255,214,96,${pulse})` : `rgba(214,222,232,${pulse})`; mx.strokeStyle = '#2a1600'; mx.lineWidth = 2.5; mx.fillRect(-6, -6, 12, 12); mx.strokeRect(-6, -6, 12, 12); mx.restore(); }
    else if (near.get(T.q)?.T === T) {
      const a = Math.atan2(sy, sx), f = round ? edge / Math.hypot(sx, sy) : edge / Math.max(Math.abs(sx), Math.abs(sy)), ex = W / 2 + sx * f, ey = W / 2 + sy * f;
      mx.save(); mx.translate(ex, ey); mx.rotate(a); mx.beginPath(); mx.moveTo(11, 0); mx.lineTo(-7, -9); mx.lineTo(-3, 0); mx.lineTo(-7, 9); mx.closePath();
      mx.fillStyle = T.main ? `rgba(255,214,96,${pulse})` : `rgba(214,222,232,${pulse})`; mx.fill(); mx.strokeStyle = '#2a1600'; mx.lineWidth = 2.5; mx.stroke(); mx.restore();
    }
  }
}
// "F  Light the brazier" over the bar when you stand beside an unlit one (Frostfang Glacier)
const promptEl = Object.assign(document.createElement('div'), { className: 'interact-prompt', innerHTML: '<b>F</b>Light the brazier' });
document.body.appendChild(promptEl);
return { mmc, drawMinimap, promptEl };
}
