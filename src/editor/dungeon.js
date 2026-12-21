// The map editor's dungeon mode (phase 3): edits shared/maps/dungeons.json. Pick a dungeon (or make a new one) in the
// top bar; draw and reshape its rooms (circles), tunnels (capsules), areas (polygons), holes and bridges; place its
// creature packs, chest spots, the start, the way out and the boss; set its name, theme (cave or ice), minimum level
// and its door on the main map. The glacier's objectives (braziers, the Ice Wall and the Seal, the guardians) are drawn
// and can be moved, not added: how they work is code (shared/sim.js). Saving writes the whole file (server.js
// /editor/api/save-dungeons, validated, with a backup); the running dev server takes it at once (applyDungeons). The
// page (src/editor/editor.js) owns the view, the history and the buttons; this module draws and edits a dungeon.
import { insideDungeon, drawDungeon, inPoly, polyEdgeDist } from '../../shared/dshape.js';
import { AGENT_RADIUS, CELL } from '../../shared/world.js';

// saving rewrites shared/maps/*.json, which world.js imports: take the change without reloading the editor (as
// editor.js does)
if (import.meta.hot) import.meta.hot.accept('../../shared/world.js', () => {});

const TAU = Math.PI * 2;
const POINTS = ['chests', 'braziers', 'hallBraziers', 'minis']; // lists of things at a spot ({ x, z, ... })

const MARK = {
  start: { col: '#7ad07a', t: 'S', name: 'The start (where you arrive)' },
  exit: { col: '#5ab0ff', t: 'E', name: 'The way out' },
  boss: { col: '#ff5a4a', t: 'B', name: 'The boss' },
};

const SHAPES = {
  room: 'Room',
  tunnel: 'Tunnel',
  area: 'Area (polygon)',
  hole: 'Hole',
  chasm: 'Chasm (polygon hole)',
  bridge: 'Bridge',
};

const LABEL = {
  rooms: 'Room',
  tunnels: 'Tunnel',
  bridges: 'Bridge',
  polys: 'Area',
  holes: 'Hole',
  packs: 'Pack',
  chests: 'Chest spot',
  braziers: 'Brazier',
  hallBraziers: 'Hall brazier',
  minis: 'Guardian',
  gateSegs: 'Gate',
  marker: '',
};

const LAYERS = {
  shape: 'Walkable shape',
  shapes: 'Rooms & tunnels',
  packs: 'Creatures',
  things: 'Chests & markers',
  objectives: 'Objectives',
  reach: 'Unreachable ground',
};

// C: { view, toS, toW, W, H, r1, hue, META, snapshot, changed, refresh, draw, status, $ }
export function createDungeonEditor(C) {
  let file = null;
  let key = 'cave';
  let sel = [];
  let place = null;
  let drag = null;
  let warns = [];
  let reach = null;
  let reachT = 0;
  const layers = Object.fromEntries(Object.keys(LAYERS).map(key => [key, key !== 'reach']));
  const pack = { size: 5, up: 0 };
  const D = () => file.dungeons.find(dungeon => dungeon.key === key) || file.dungeons[0];
  const r1 = C.r1;
  const clone = o => JSON.parse(JSON.stringify(o));
  const isSel = o => sel.some(s => s.o === o);
  const newKey = name => {
    let b =
      (name || 'dungeon')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .replace(/^(\d)/, 'd$1')
        .slice(0, 20) || 'dungeon';
    let k = b;
    let i = 2;
    while (file.dungeons.some(dungeon => dungeon.key === k) || ['town', 'tavern'].includes(k)) {
      k = b + '_' + i++;
    }
    return k;
  };
  // every gate's segments, flattened (the glacier's Ice Wall and Seal), each with its gate
  const gateSegs = d => (d.gates || []).flatMap(gate => gate.segs.map(segment => ({ s: segment, G: gate })));

  // ---------------------------------------------------------------- the dungeon's bounds: grown to hold everything
  // (never shrunk)
  function fitBounds(d, pad = 14) {
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    const add = (x, z, r = 0) => {
      x0 = Math.min(x0, x - r);
      x1 = Math.max(x1, x + r);
      z0 = Math.min(z0, z - r);
      z1 = Math.max(z1, z + r);
    };
    for (const r of d.rooms) {
      add(r.x, r.z, r.r);
    }
    for (const t of [...d.tunnels, ...(d.bridges || [])]) {
      add(t.x1, t.z1, t.w / 2);
      add(t.x2, t.z2, t.w / 2);
    }
    for (const polygon of d.polys || []) {
      for (const [x, z] of polygon.pts) {
        add(x, z);
      }
    }
    if (!isFinite(x0)) return;
    const bounds = d.bounds || {};
    const n = {
      minX: Math.floor(Math.min(bounds.minX ?? Infinity, x0 - pad)),
      maxX: Math.ceil(Math.max(bounds.maxX ?? -Infinity, x1 + pad)),
      minZ: Math.floor(Math.min(bounds.minZ ?? Infinity, z0 - pad)),
      maxZ: Math.ceil(Math.max(bounds.maxZ ?? -Infinity, z1 + pad)),
    };
    d.bounds = n;
  }

  // ---------------------------------------------------------------- reachability: the game's grid rule (buildGrid: a
  // cell is open
  // if the walker fits there), filled from the start; worked out a moment after the shape changes
  function computeReach() {
    const d = D();
    const bounds = d.bounds;
    const cols = Math.ceil((bounds.maxX - bounds.minX) / CELL);
    const rows = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
    const open = new Uint8Array(cols * rows);
    const seen = new Uint8Array(cols * rows);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        open[r * cols + c] = insideDungeon(
          d,
          bounds.minX + (c + 0.5) * CELL,
          bounds.minZ + (r + 0.5) * CELL,
          AGENT_RADIUS,
        )
          ? 1
          : 0;
      }
    }
    const cell = (x, z) => {
      const c = Math.floor((x - bounds.minX) / CELL);
      const r = Math.floor((z - bounds.minZ) / CELL);
      return c >= 0 && r >= 0 && c < cols && r < rows ? r * cols + c : -1;
    };
    const s = cell(d.start.x, d.start.z);
    const q = [];
    if (s >= 0 && open[s]) {
      seen[s] = 1;
      q.push(s);
    }
    while (q.length) {
      const i = q.pop();
      const c = i % cols;
      const r = (i / cols) | 0;
      for (const [dc, dr] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const c2 = c + dc;
        const r2 = r + dr;
        if (c2 < 0 || r2 < 0 || c2 >= cols || r2 >= rows) continue;
        const j = r2 * cols + c2;
        if (open[j] && !seen[j]) {
          seen[j] = 1;
          q.push(j);
        }
      }
    }
    const img = document.createElement('canvas');
    img.width = cols;
    img.height = rows;
    const x = img.getContext('2d');
    const id = x.createImageData(cols, rows);
    for (let index = 0; index < open.length; index++) {
      if (open[index] && !seen[index]) {
        id.data[index * 4] = 230;
        id.data[index * 4 + 1] = 150;
        id.data[index * 4 + 2] = 40;
        id.data[index * 4 + 3] = 220;
      }
    }
    x.putImageData(id, 0, 0);
    reach = { B: bounds, cols, rows, open, seen, cell, img, key };
  }
  const reachable = (x, z) => {
    if (!reach) return true;
    const i = reach.cell(x, z);
    return i >= 0 && reach.seen[i] === 1;
  };

  // ---------------------------------------------------------------- what's where
  const pointsOf = d => [
    ...['start', 'exit', 'boss'].map(k => ({ L: 'marker', o: d[k], k })),
    ...POINTS.flatMap(point => (d[point] || []).map(o => ({ L: point, o }))),
  ];
  function under(x, z) {
    const d = D();
    const k = C.view.k;
    const near = (o, r = 0.7) => Math.hypot(o.x - x, o.z - z) <= Math.max(r, 7 / k);
    if (layers.things || layers.objectives) {
      for (const p of pointsOf(d)) {
        const obj = ['braziers', 'hallBraziers', 'minis'].includes(p.L);
        if ((obj ? layers.objectives : layers.things) && near(p.o, 0.9)) return p;
      }
    }
    if (layers.packs) {
      for (const pack of d.packs) {
        for (let index = pack.pts.length - 1; index >= 0; index--) {
          if (Math.hypot(pack.pts[index][0] - x, pack.pts[index][1] - z) <= Math.max(0.6, 6 / k)) {
            return { L: 'packs', o: pack, pt: index };
          }
        }
      }
    }
    if (layers.objectives) {
      for (const { s, G } of gateSegs(d)) {
        if (segDist(s, x, z) <= G.w / 2 + 0.3) return { L: 'gateSegs', o: s, G };
      }
    }
    if (!layers.shapes) return null;
    for (const r of [...d.rooms].reverse()) {
      if (Math.hypot(r.x - x, r.z - z) <= r.r) return { L: 'rooms', o: r };
    }
    for (const L of ['bridges', 'tunnels']) {
      for (const t of [...(d[L] || [])].reverse()) {
        if (segDist(t, x, z) <= t.w / 2) return { L, o: t };
      }
    }
    for (const hole of [...(d.holes || [])].reverse()) {
      if (hole.pts ? inPoly(hole.pts, x, z) : Math.hypot(hole.x - x, hole.z - z) <= hole.r) {
        return { L: 'holes', o: hole };
      }
    }
    for (const polygon of [...(d.polys || [])].reverse()) {
      if (inPoly(polygon.pts, x, z)) return { L: 'polys', o: polygon };
    }
    return null;
  }
  function segDist(t, x, z) {
    const dx = t.x2 - t.x1;
    const dz = t.z2 - t.z1;
    const L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - t.x1) * dx + (z - t.z1) * dz) / L2));
    return Math.hypot(x - t.x1 - dx * k, z - t.z1 - dz * k);
  }
  // handles of what's selected (screen space): room and hole rims, tunnel / bridge / gate ends, polygon points and +
  // between them
  function handles() {
    const out = [];
    const T = C.toS;
    for (const s of sel) {
      const o = s.o;
      if (s.L === 'rooms' || (s.L === 'holes' && !o.pts)) {
        out.push({ rim: o, sx: T(o.x + o.r, o.z) });
      } else if (s.L === 'tunnels' || s.L === 'bridges' || s.L === 'gateSegs') {
        out.push({ end: o, e: 1, sx: T(o.x1, o.z1) }, { end: o, e: 2, sx: T(o.x2, o.z2) });
      } else if ((s.L === 'polys' || s.L === 'holes') && o.pts && !out.some(h => h.o === o)) {
        o.pts.forEach((point, index) => out.push({ L: s.L, o, pt: index, sx: T(point[0], point[1]) }));
        o.pts.forEach((point, index) => {
          const q = o.pts[(index + 1) % o.pts.length];
          out.push({ L: s.L, o, ins: index, sx: T((point[0] + q[0]) / 2, (point[1] + q[1]) / 2) });
        });
      }
    }
    return out;
  }
  const handleAt = (sx, sy) => handles().find(h => Math.hypot(h.sx[0] - sx, h.sx[1] - sy) <= 7);

  // ---------------------------------------------------------------- moving
  function moveBy(s, snap, dx, dz) {
    const o = s.o;
    const R = v => r1(v);
    if (s.L === 'packs') {
      if (s.pt != null) o.pts[s.pt] = [R(snap.pts[s.pt][0] + dx), R(snap.pts[s.pt][1] + dz)];
      else o.pts = snap.pts.map(([x, z]) => [R(x + dx), R(z + dz)]);
      return;
    }
    if (s.pt != null) {
      o.pts[s.pt] = [R(snap.pts[s.pt][0] + dx), R(snap.pts[s.pt][1] + dz)];
      return;
    }
    if (o.pts) {
      o.pts = snap.pts.map(([x, z]) => [R(x + dx), R(z + dz)]);
      if ('x' in snap) {
        o.x = R(snap.x + dx);
        o.z = R(snap.z + dz);
      }
      return;
    }
    if ('x1' in snap) {
      o.x1 = R(snap.x1 + dx);
      o.z1 = R(snap.z1 + dz);
      o.x2 = R(snap.x2 + dx);
      o.z2 = R(snap.z2 + dz);
      return;
    }
    o.x = R(snap.x + dx);
    o.z = R(snap.z + dz);
    // the Matron's pillars go with her
    if (s.L === 'minis' && snap.pillars) {
      o.pillars = snap.pillars.map(pillar => ({ x: R(pillar.x + dx), z: R(pillar.z + dz) }));
    }
  }

  // ---------------------------------------------------------------- drawing
  function draw(context) {
    const d = D();
    const k = C.view.k;
    const T = C.toS;
    const ice = d.theme === 'ice';
    const bounds = d.bounds;
    const [bx0, by0] = T(bounds.minX, bounds.minZ);
    const [bx1, by1] = T(bounds.maxX, bounds.maxZ);
    context.fillStyle = ice ? '#0c1822' : '#0b0907';
    context.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
    context.strokeStyle = '#5a4a32';
    context.setLineDash([6, 6]);
    context.strokeRect(bx0, by0, bx1 - bx0, by1 - by0);
    context.setLineDash([]);
    if (layers.shape) {
      drawDungeon(context, d, T, k, ice ? '#4a6074' : '#4a3d2e', ice ? '#081018' : '#060504');
    }
    if (layers.reach && reach?.key === d.key) {
      context.save();
      context.imageSmoothingEnabled = false;
      context.globalAlpha = 0.55;
      const [a, b] = T(reach.B.minX, reach.B.minZ);
      context.drawImage(reach.img, a, b, reach.cols * CELL * k, reach.rows * CELL * k);
      context.restore();
    }
    if (layers.shapes) {
      context.lineWidth = 1.2;
      for (const r of d.rooms) {
        const [x, y] = T(r.x, r.z);
        const on = isSel(r);
        if (on) {
          context.strokeStyle = '#ffe7a0';
        } else if (r.arena) {
          context.strokeStyle = '#d8806a';
        } else {
          context.strokeStyle = '#b49e80aa';
        }
        context.lineWidth = on ? 2.5 : 1.2;
        context.beginPath();
        context.arc(x, y, r.r * k, 0, TAU);
        context.stroke();
        if (k > 2.5) {
          context.fillStyle = on ? '#ffe7a0' : '#d8c09acc';
          context.font = `600 ${Math.min(14, 5 + k)}px Cinzel`;
          context.textAlign = 'center';
          context.fillText(r.name || r.id, x, y - r.r * k + 14);
        }
      }
      for (const L of ['tunnels', 'bridges']) {
        for (const t of d[L] || []) {
          const [x1, y1] = T(t.x1, t.z1);
          const [x2, y2] = T(t.x2, t.z2);
          const on = isSel(t);
          if (on) {
            context.strokeStyle = '#ffe7a0';
          } else if (L === 'bridges') {
            context.strokeStyle = '#bfe6ff';
          } else {
            context.strokeStyle = '#b49e8066';
          }
          context.lineWidth = on ? 2.5 : 1;
          context.setLineDash(L === 'bridges' ? [5, 4] : []);
          context.beginPath();
          context.moveTo(x1, y1);
          context.lineTo(x2, y2);
          context.stroke();
          context.setLineDash([]);
        }
      }
      for (const L of ['polys', 'holes']) {
        for (const p of d[L] || []) {
          const on = isSel(p);
          if (on) {
            context.strokeStyle = '#ffe7a0';
          } else if (L === 'holes') {
            context.strokeStyle = '#e05a4a99';
          } else {
            context.strokeStyle = '#9ab4e099';
          }
          context.lineWidth = on ? 2.5 : 1.2;
          context.beginPath();
          if (p.pts) {
            p.pts.forEach(([x, z], index) => {
              const [a, b] = T(x, z);
              if (index) context.lineTo(a, b);
              else context.moveTo(a, b);
            });
            context.closePath();
          } else {
            const [a, b] = T(p.x, p.z);
            context.arc(a, b, p.r * k, 0, TAU);
          }
          context.stroke();
        }
      }
    }
    if (layers.objectives) {
      for (const { s, G } of gateSegs(d)) {
        const [x1, y1] = T(s.x1, s.z1);
        const [x2, y2] = T(s.x2, s.z2);
        const on = isSel(s);
        if (on) {
          context.strokeStyle = '#ffe7a0';
        } else if (G.opens === 'runes') {
          context.strokeStyle = '#8cb8ff';
        } else {
          context.strokeStyle = '#bfe6ff';
        }
        context.lineWidth = Math.max(3, G.w * k);
        context.lineCap = 'round';
        context.beginPath();
        context.moveTo(x1, y1);
        context.lineTo(x2, y2);
        context.stroke();
        context.lineCap = 'butt';
      }
      for (const M of d.minis || []) {
        for (const pillar of M.pillars || []) {
          const [x, y] = T(pillar.x, pillar.z);
          context.fillStyle = '#b890ff';
          context.beginPath();
          context.arc(x, y, 3, 0, TAU);
          context.fill();
        }
      }
    }
    if (layers.packs) {
      const selP = new Set(sel.filter(s => s.L === 'packs').map(s => s.o));
      for (const pack of d.packs) {
        const col = `hsl(${C.hue(pack.kind)} 65% 50%)`;
        const on = selP.has(pack);
        const whole = sel.some(s => s.o === pack && s.pt == null);
        if (on && pack.pts.length > 1) {
          const cx = pack.pts.reduce((a, p) => a + p[0], 0) / pack.pts.length;
          const cz = pack.pts.reduce((a, p) => a + p[1], 0) / pack.pts.length;
          const [px, py] = T(cx, cz);
          context.strokeStyle = '#ffffff55';
          context.lineWidth = 1;
          for (const [x, z] of pack.pts) {
            const [a, b] = T(x, z);
            context.beginPath();
            context.moveTo(px, py);
            context.lineTo(a, b);
            context.stroke();
          }
        }
        pack.pts.forEach(([x, z], index) => {
          const [a, b] = T(x, z);
          const r = Math.max(2.5, 0.5 * k);
          const me = sel.some(s => s.o === pack && s.pt === index);
          context.fillStyle = col;
          context.beginPath();
          context.arc(a, b, r, 0, TAU);
          context.fill();
          if (me || whole) {
            context.strokeStyle = '#fff';
          } else if (!reachable(x, z)) {
            context.strokeStyle = '#ff8a2a';
          } else {
            context.strokeStyle = '#000';
          }
          context.lineWidth = me || whole ? 2.5 : 1;
          context.stroke();
        });
      }
    }
    const dot = (o, col, t, on, r = 7) => {
      const [x, y] = T(o.x, o.z);
      context.beginPath();
      context.arc(x, y, r, 0, TAU);
      context.fillStyle = col;
      context.fill();
      context.strokeStyle = on ? '#fff' : '#000';
      context.lineWidth = on ? 2.5 : 1.2;
      context.stroke();
      if (t) {
        context.fillStyle = '#000';
        context.font = '700 10px Alegreya Sans';
        context.textAlign = 'center';
        context.fillText(t, x, y + 3.5);
      }
    };
    if (layers.objectives) {
      for (const brazier of d.braziers || []) {
        dot(brazier, '#ff8a2a', '', isSel(brazier), 6);
      }
      for (const hallBrazier of d.hallBraziers || []) {
        dot(hallBrazier, '#ff5a14', '', isSel(hallBrazier), 5);
      }
      for (const o of d.minis || []) {
        dot(o, '#b890ff', 'G', isSel(o), 8);
        if (k > 3) {
          const [x, y] = T(o.x, o.z);
          context.fillStyle = '#e2c8ff';
          context.font = '12px Alegreya Sans';
          context.textAlign = 'center';
          context.fillText(C.META.enemy[o.kind]?.name || o.kind, x, y - 12);
        }
      }
    }
    if (layers.things) {
      for (const chest of d.chests || []) {
        const [x, y] = T(chest.x, chest.z);
        const s = Math.max(6, 0.9 * k);
        const on = isSel(chest);
        context.fillStyle = chest.kind === 'wood' ? '#b08040' : '#8a8a96';
        context.fillRect(x - s / 2, y - s / 2, s, s);
        context.strokeStyle = on ? '#fff' : '#f0c040';
        context.lineWidth = on ? 3 : 1.5;
        context.strokeRect(x - s / 2, y - s / 2, s, s);
      }
      for (const [key, value] of Object.entries(MARK)) {
        dot(d[key], value.col, value.t, isSel(d[key]), 8);
      }
    }
    // handles, and the shape being drawn
    for (const h of handles()) {
      const [x, y] = h.sx;
      context.lineWidth = 1.5;
      if (h.ins != null) {
        context.fillStyle = '#0a0806cc';
        context.strokeStyle = '#ecd49a';
        context.beginPath();
        context.arc(x, y, 5, 0, TAU);
        context.fill();
        context.stroke();
        context.beginPath();
        context.moveTo(x - 3, y);
        context.lineTo(x + 3, y);
        context.moveTo(x, y - 3);
        context.lineTo(x, y + 3);
        context.stroke();
      } else if (h.rim) {
        context.fillStyle = '#ffe7a0';
        context.strokeStyle = '#000';
        context.beginPath();
        context.arc(x, y, 5, 0, TAU);
        context.fill();
        context.stroke();
      } else {
        const on = sel.some(s => s.o === h.o && s.pt === h.pt && h.pt != null);
        context.fillStyle = on ? '#ffe7a0' : '#2a1f12';
        context.strokeStyle = '#ffe7a0';
        context.fillRect(x - 5, y - 5, 10, 10);
        context.strokeRect(x - 5, y - 5, 10, 10);
      }
    }
    if (place?.pts?.length) {
      const pts = [...place.pts, ...(C.mouseW() ? [C.mouseW()] : [])];
      context.strokeStyle = '#ecd49a';
      context.lineWidth = 1.5;
      context.beginPath();
      pts.forEach((point, index) => {
        const [a, b] = T(point[0], point[1]);
        if (index) context.lineTo(a, b);
        else context.moveTo(a, b);
      });
      if (place.kind !== 'tunnel' && place.kind !== 'bridge') context.closePath();
      context.stroke();
    }
  }

  // ---------------------------------------------------------------- the mouse
  function down(event, x, z) {
    if (place) {
      placeAt(x, z);
      return;
    }
    const hd = handleAt(event.offsetX, event.offsetY);
    if (hd?.rim) {
      drag = { rim: hd.rim, moved: false };
      return;
    }
    if (hd?.end) {
      drag = { end: hd.end, e: hd.e, moved: false };
      return;
    }
    if (hd && hd.ins != null) {
      C.snapshot();
      hd.o.pts.splice(hd.ins + 1, 0, [r1(x), r1(z)]);
      sel = [{ L: hd.L, o: hd.o, pt: hd.ins + 1 }];
      drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: true };
      C.changed();
      return;
    }
    if (hd) {
      sel = [{ L: hd.L, o: hd.o, pt: hd.pt }];
      drag = { move: true, x0: x, z0: z, start: [{ s: sel[0], snap: clone(hd.o) }], moved: false };
      C.refresh();
      return;
    }
    const h = under(x, z);
    if (h) {
      if (!sel.some(s => s.o === h.o && s.pt === h.pt)) {
        if (!event.shiftKey) sel = [];
        sel.push(h);
      } else if (event.shiftKey) {
        sel = sel.filter(s => !(s.o === h.o && s.pt === h.pt));
        C.refresh();
        return;
      }
      drag = { move: true, x0: x, z0: z, start: sel.map(s => ({ s, snap: clone(s.o) })), moved: false };
      C.refresh();
      return;
    }
    sel = [];
    C.refresh();
  }
  function move(e, x, z) {
    if (!drag) return false;
    const go = () => {
      if (!drag.moved) {
        C.snapshot();
        drag.moved = true;
      }
    };
    if (drag.move) {
      const dx = x - drag.x0;
      const dz = z - drag.z0;
      if (!drag.moved && Math.hypot(dx, dz) * C.view.k < 3) return true;
      go();
      for (const st of drag.start) {
        moveBy(st.s, st.snap, dx, dz);
      }
      C.draw();
      return true;
    }
    if (drag.rim) {
      go();
      drag.rim.r = r1(Math.max(1, Math.hypot(x - drag.rim.x, z - drag.rim.z)));
      C.draw();
      return true;
    }
    if (drag.end) {
      go();
      drag.end['x' + drag.e] = r1(x);
      drag.end['z' + drag.e] = r1(z);
      C.draw();
      return true;
    }
    return false;
  }
  function up() {
    const was = drag;
    drag = null;
    if (was?.moved) C.changed();
    return !!was;
  }
  function dbl(e, x, z) {
    if (place?.pts) return finishShape();
    // a creature: its whole pack
    const h = under(x, z);
    if (h?.L === 'packs') {
      sel = [{ L: 'packs', o: h.o }];
      C.refresh();
    }
  }
  function onKey(event) {
    if (event.key === 'Enter' && place?.pts) {
      finishShape();
      return true;
    }
    if (event.key === 'Escape') {
      if (place?.pts?.length >= 3) {
        finishShape();
        return true;
      }
      place = null;
      sel = [];
      C.refresh();
      return true;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      remove();
      return true;
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'd') {
      event.preventDefault();
      duplicate();
      return true;
    }
    const nudge = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (nudge && sel.length) {
      event.preventDefault();
      C.snapshot();
      const st = event.shiftKey ? 2 : 0.5;
      for (const s of sel) {
        moveBy(s, clone(s.o), nudge[0] * st, nudge[1] * st);
      }
      C.changed();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- placing
  function placeAt(x, z) {
    const d = D();
    const P = place;
    const X = r1(x);
    const Z = r1(z);
    if (P.pts) {
      // a polygon (area, chasm) or a two-point shape (tunnel, bridge)
      const last = P.pts.at(-1);
      if (!last || Math.hypot(last[0] - X, last[1] - Z) > 0.3) P.pts.push([X, Z]);
      if ((P.kind === 'tunnel' || P.kind === 'bridge') && P.pts.length === 2) finishShape();
      else C.refresh();
      return;
    }
    C.snapshot();
    let added = null;
    if (P.kind === 'room') {
      const o = { id: uniq(d.rooms, 'room'), x: X, z: Z, r: 8 };
      d.rooms.push(o);
      added = { L: 'rooms', o };
    } else if (P.kind === 'hole') {
      const o = { x: X, z: Z, r: 3 };
      (d.holes ||= []).push(o);
      added = { L: 'holes', o };
    } else if (P.kind === 'chest') {
      const o = { x: X, z: Z, kind: P.type };
      (d.chests ||= []).push(o);
      added = { L: 'chests', o };
    } else if (P.kind === 'marker') {
      d[P.type].x = X;
      d[P.type].z = Z;
      added = { L: 'marker', o: d[P.type], k: P.type };
      place = null;
    } else if (P.kind === 'pack') {
      const n = Math.max(1, Math.min(14, pack.size | 0));
      const pts = [];
      for (let index = 0; index < n; index++) {
        const a = index * 2.39996;
        const dd = n === 1 ? 0 : 1.3 + 0.6 * Math.sqrt(index);
        pts.push([r1(X + Math.cos(a) * dd), r1(Z + Math.sin(a) * dd)]);
      }
      const o = {
        kind: P.type,
        pack: uniq(
          d.packs.map(pack => ({ id: pack.pack })),
          'pack',
        ),
        pts,
        ...(pack.up ? { up: pack.up | 0 } : {}),
      };
      d.packs.push(o);
      added = { L: 'packs', o };
    }
    if (added) sel = [added];
    fitBounds(d);
    C.changed();
  }
  const uniq = (list, base) => {
    let i = list.length + 1;
    let id = base + '_' + i;
    while (list.some(o => o.id === id)) {
      id = base + '_' + ++i;
    }
    return id;
  };
  function finishShape() {
    const P = place;
    const d = D();
    place = null;
    if (!P?.pts) return C.refresh();
    const two = P.kind === 'tunnel' || P.kind === 'bridge';
    if (P.pts.length < (two ? 2 : 3)) return C.refresh();
    C.snapshot();
    let added;
    if (two) {
      const [[x1, z1], [x2, z2]] = P.pts;
      const o = { x1, z1, x2, z2, w: P.kind === 'bridge' ? 2.6 : 4.5 };
      const L = P.kind === 'bridge' ? 'bridges' : 'tunnels';
      (d[L] ||= []).push(o);
      added = { L, o };
    } else if (P.kind === 'area') {
      const cx = P.pts.reduce((a, p) => a + p[0], 0) / P.pts.length;
      const cz = P.pts.reduce((a, p) => a + p[1], 0) / P.pts.length;
      const o = {
        id: uniq(d.polys || [], 'area'),
        x: r1(cx),
        z: r1(cz),
        r: r1(Math.max(...P.pts.map(point => Math.hypot(point[0] - cx, point[1] - cz))) * 0.7),
        pts: P.pts,
      };
      (d.polys ||= []).push(o);
      added = { L: 'polys', o };
    } else {
      const o = { pts: P.pts };
      (d.holes ||= []).push(o);
      added = { L: 'holes', o };
    }
    sel = [added];
    fitBounds(d);
    C.changed();
  }
  function remove() {
    const d = D();
    const pts = sel.filter(s => s.pt != null && s.L !== 'packs');
    if (pts.length) {
      if (pts.some(point => point.o.pts.length - pts.filter(t => t.o === point.o).length < 3)) {
        C.status('An area needs three points. To remove it, click inside it and press Delete.', 'err');
        return;
      }
      C.snapshot();
      for (const point of pts.sort((a, b) => b.pt - a.pt)) {
        point.o.pts.splice(point.pt, 1);
      }
      sel = [];
      C.changed();
      return;
    }
    const del = sel.filter(
      s => s.L !== 'marker' && s.L !== 'gateSegs' && s.L !== 'braziers' && s.L !== 'hallBraziers' && s.L !== 'minis',
    );
    if (!del.length) {
      if (sel.length) {
        C.status("The start, the way out, the boss and the glacier's objectives can be moved, not removed.", 'err');
      }
      return;
    }
    C.snapshot();
    for (const s of del.sort((a, b) => (b.pt ?? -1) - (a.pt ?? -1))) {
      const list = d[s.L];
      if (!list) continue;
      // one creature of a pack
      if (s.L === 'packs' && s.pt != null && s.o.pts.length > 1) {
        s.o.pts.splice(s.pt, 1);
      } else {
        const i = list.indexOf(s.o);
        if (i >= 0) list.splice(i, 1);
      }
    }
    sel = [];
    C.changed();
  }
  function duplicate() {
    const d = D();
    const dup = sel.filter(
      (s, index, a) =>
        !['marker', 'gateSegs', 'braziers', 'hallBraziers', 'minis'].includes(s.L) &&
        a.findIndex(t => t.o === s.o) === index,
    );
    if (!dup.length) return;
    C.snapshot();
    sel = dup.map(s => {
      const o = clone(s.o);
      if ('x1' in o) {
        o.x1 = r1(o.x1 + 3);
        o.z1 = r1(o.z1 + 3);
        o.x2 = r1(o.x2 + 3);
        o.z2 = r1(o.z2 + 3);
      } else if (o.pts && s.L !== 'packs') {
        o.pts = o.pts.map(([x, z]) => [r1(x + 3), r1(z + 3)]);
        if ('x' in o) {
          o.x = r1(o.x + 3);
          o.z = r1(o.z + 3);
        }
      } else if (s.L === 'packs') {
        o.pts = o.pts.map(([x, z]) => [r1(x + 3), r1(z + 3)]);
        o.pack = uniq(
          d.packs.map(pack => ({ id: pack.pack })),
          'pack',
        );
      } else {
        o.x = r1(o.x + 3);
        o.z = r1(o.z + 3);
      }
      if (s.L === 'rooms' || s.L === 'polys') o.id = uniq(d[s.L], s.L === 'rooms' ? 'room' : 'area');
      d[s.L].push(o);
      return { L: s.L, o };
    });
    fitBounds(d);
    C.changed();
  }

  // ---------------------------------------------------------------- a new dungeon: three rooms in a row, joined by
  // tunnels, a pack,
  // the boss in the last; far east of every other zone (each has its own stretch of coordinates); its door near the
  // gate
  function newDungeon(theme = 'cave') {
    const others = file.dungeons.map(dungeon => dungeon.bounds.maxX);
    const x0 = Math.ceil((Math.max(930, ...others) + 60) / 10) * 10;
    const ice = theme === 'ice';
    const name = ice ? 'New Ice Dungeon' : 'New Cave';
    const k = newKey(name);
    const d = {
      key: k,
      zone: k,
      name,
      theme,
      minLevel: 1,
      ...(ice ? { outdoor: true } : {}),
      start: { x: x0 + 21, z: 0 },
      exit: { x: x0 + 16, z: 0 },
      mouth: { x: 60, z: 60 },
      outside: { x: 60, z: 63 },
      boss: { kind: 'hollow_king', x: x0 + 92, z: 0, up: 2 },
      rooms: [
        { id: 'entry', x: x0 + 20, z: 0, r: 7 },
        { id: 'hall', x: x0 + 52, z: 4, r: 10 },
        { id: 'throne', x: x0 + 88, z: 0, r: 13, arena: true },
      ],
      tunnels: [
        { x1: x0 + 25, z1: 1, x2: x0 + 44, z2: 3, w: 4.5 },
        { x1: x0 + 60, z1: 3, x2: x0 + 77, z2: 1, w: 4.5 },
      ],
      packs: [
        {
          kind: ice ? 'shard_golem' : 'cave_wolf',
          pack: 'hall',
          pts: [
            [x0 + 50, 2],
            [x0 + 54, 3],
            [x0 + 52, 7],
            [x0 + 49, 6],
            [x0 + 55, 6],
          ],
        },
      ],
    };
    fitBounds(d);
    C.snapshot();
    file.dungeons.push(d);
    key = k;
    sel = [];
    C.changed();
    return d;
  }
  function removeDungeon() {
    const d = D();
    if (['cave', 'glacier'].includes(d.key)) return;
    C.snapshot();
    file.dungeons.splice(file.dungeons.indexOf(d), 1);
    key = 'cave';
    sel = [];
    C.changed();
  }

  // ---------------------------------------------------------------- the panels
  function panel(element) {
    const d = D();
    const one = sel.length === 1 ? sel[0] : null;
    const f = (k, v, a = '') => `<input data-k="${k}" value="${v ?? ''}" ${a}>`;
    const num = (k, v, step = 0.5, extra = '') => f(k, v, `type="number" step="${step}" ${extra}`);
    const row = (n, h) => `<div class="row"><span>${n}</span>${h}</div>`;
    let h = '';
    if (!sel.length) {
      // the dungeon itself
      const kinds = C.META.known.bosses;
      const isNew = !['cave', 'glacier'].includes(d.key);
      h =
        `<div class="ttl">${d.name}</div>` +
        row('name', f('d:name', d.name)) +
        row('key', isNew ? f('d:key', d.key) : `<span>${d.key}</span>`) +
        row(
          'theme',
          `<select data-k="d:theme">${['cave', 'ice']
            .map(t => `<option ${t === d.theme ? 'selected' : ''}>${t}</option>`)
            .join('')}</select>`,
        ) +
        row('min level', num('d:minLevel', d.minLevel, 1, 'min="1" max="60"')) +
        row(
          'boss',
          `<select data-k="d:bosskind">${kinds
            .map(
              kind =>
                `<option value="${kind}" ${kind === d.boss.kind ? 'selected' : ''}>${
                  C.META.enemy[kind]?.name || kind
                }</option>`,
            )
            .join('')}</select>`,
        ) +
        row('boss levels', `<span>${num('d:bossup', d.boss.up || 0, 1, 'min="0" max="5"')} above the player</span>`) +
        row('door', `<span>x ${d.mouth.x}, z ${d.mouth.z} <button data-a="door">Pick on the main map</button></span>`) +
        `<div class="inside">${d.rooms.length} rooms, ${d.tunnels.length} tunnels${
          d.polys?.length ? `, ${d.polys.length} areas` : ''
        }${d.holes?.length ? `, ${d.holes.length} holes` : ''}${
          d.bridges?.length ? `, ${d.bridges.length} bridges` : ''
        } · <b>${d.packs.reduce((a, p) => a + p.pts.length, 0)}</b> creatures in ${d.packs.length} packs${
          d.chests?.length ? ` · ${d.chests.length} chest spots` : ' · chests: a few rooms at random each run'
        }
          <div class="note">${
            d.rule === 'gates'
              ? "Won by its objectives (code): the braziers melt the Ice Wall, the guardians' runes open the Seal."
              : 'Kill every creature and the boss rises in his room.'
          } Its look follows the theme; the Hollow Deep's and the glacier's named places (shrine, mine, lake, falls...) are furnished where a room has that id.</div></div>` +
        (isNew ? `<div class="btns"><button data-a="deldg">Delete this dungeon</button></div>` : '');
    } else if (one) {
      const { L, o } = one;
      h = `<div class="ttl">${
        L === 'marker'
          ? MARK[one.k].name
          : one.pt != null && L !== 'packs'
          ? `${LABEL[L]}: point ${one.pt + 1}`
          : LABEL[L]
      }${o.id ? ': ' + o.id : ''}</div>`;
      if (L === 'rooms') {
        h +=
          row('id', f('id', o.id)) +
          row('x', num('x', o.x)) +
          row('z', num('z', o.z)) +
          row('radius', num('r', o.r, 0.5, 'min="1"')) +
          row(
            'boss arena',
            `<label class="chk"><input type="checkbox" data-k="arena" ${
              o.arena ? 'checked' : ''
            }> no clutter, no chests or Rift Stones</label>`,
          );
      } else if (L === 'tunnels' || L === 'bridges' || L === 'gateSegs') {
        h +=
          row('from', `<span>${num('x1', o.x1)} ${num('z1', o.z1)}</span>`) +
          row('to', `<span>${num('x2', o.x2)} ${num('z2', o.z2)}</span>`) +
          (L === 'gateSegs'
            ? `<div class="note">${one.G.name}: opens by ${one.G.opens} (code).</div>`
            : row('width', num('w', o.w, 0.2, 'min="1"')));
      } else if ((L === 'polys' || L === 'holes') && one.pt != null) {
        h += row('x', num('px', o.pts[one.pt][0])) + row('z', num('pz', o.pts[one.pt][1]));
      } else if (L === 'polys') {
        h +=
          row('id', f('id', o.id)) +
          row('name', f('name', o.name || '')) +
          `<div class="note">${o.pts.length} points: drag a square to move it, a + to add one.</div>`;
      } else if (L === 'holes') {
        h += o.pts
          ? `<div class="note">${o.pts.length} points: drag a square to move it, a + to add one.</div>`
          : row('x', num('x', o.x)) + row('z', num('z', o.z)) + row('radius', num('r', o.r, 0.5, 'min="0.5"'));
      } else if (L === 'packs') {
        const kinds = C.META.known.kinds;
        h +=
          row(
            'creature',
            `<select data-k="kind">${kinds
              .map(
                kind =>
                  `<option value="${kind}" ${kind === o.kind ? 'selected' : ''}>${
                    C.META.enemy[kind]?.name || kind
                  }</option>`,
              )
              .join('')}</select>`,
          ) +
          row('pack', f('pack', o.pack)) +
          row('levels', `<span>${num('up', o.up || 0, 1, 'min="0" max="5"')} above the player</span>`) +
          `<div class="inside">${o.pts.length} creature${o.pts.length === 1 ? '' : 's'}${
            one.pt != null ? ` · this one: ${o.pts[one.pt].join(', ')}` : ''
          }</div>` +
          `<div class="btns"><button data-a="addc">Add one</button>${
            one.pt != null ? '<button data-a="whole">Whole pack</button>' : ''
          }</div>`;
      } else if (L === 'chests') {
        h +=
          row(
            'kind',
            `<select data-k="kind">${C.META.known.chests
              .map(chest => `<option ${chest === (o.kind || 'iron') ? 'selected' : ''}>${chest}</option>`)
              .join('')}</select>`,
          ) +
          row('x', num('x', o.x)) +
          row('z', num('z', o.z));
      } else {
        h +=
          row('x', num('x', o.x)) +
          row('z', num('z', o.z)) +
          (L === 'minis'
            ? `<div class="note">${
                C.META.enemy[o.kind]?.name || o.kind
              }: how the guardian fights is code. Her pillars move with her.</div>`
            : L === 'marker' && one.k === 'boss'
            ? `<div class="note">Set the boss's kind on the dungeon (click empty ground).</div>`
            : '');
      }
    } else {
      h = `<div class="ttl">${sel.length} selected</div>`;
    }
    if (sel.length) {
      h += `<div class="btns">${
        !['marker', 'gateSegs', 'braziers', 'hallBraziers', 'minis'].includes(sel[0].L)
          ? '<button data-a="dup">Duplicate</button><button data-a="del">Delete</button>'
          : ''
      }<button data-a="go">Show</button></div>`;
    }
    element.innerHTML = h;
    element.querySelectorAll('[data-k]').forEach(
      inp =>
        (inp.onchange = () => {
          const k = inp.dataset.k;
          const v = inp.value;
          C.snapshot();
          if (k.startsWith('d:')) {
            const q = k.slice(2);
            if (q === 'name') {
              d.name = v;
            } else if (q === 'key') {
              const nk = v.toLowerCase().replace(/[^a-z0-9_]/g, '');
              if (nk && !file.dungeons.some(dungeon => dungeon !== d && dungeon.key === nk)) {
                d.key = d.zone = nk;
                key = nk;
              }
            } else if (q === 'theme') {
              d.theme = v;
              if (v === 'ice') d.outdoor = true;
              else delete d.outdoor;
            } else if (q === 'minLevel') {
              d.minLevel = Math.max(1, Math.min(60, Math.round(+v)));
            } else if (q === 'bosskind') {
              d.boss.kind = v;
            } else if (q === 'bossup') d.boss.up = Math.max(0, Math.round(+v));
          } else {
            for (const s of sel) {
              const o = s.o;
              if (k === 'px' || k === 'pz') {
                const point = o.pts[s.pt];
                o.pts[s.pt] = k === 'px' ? [+v, point[1]] : [point[0], +v];
              } else if (k === 'arena') {
                if (inp.checked) o.arena = true;
                else delete o.arena;
              } else if (k === 'up') {
                if (+v > 0) o.up = Math.round(+v);
                else delete o.up;
              } else if (['x', 'z', 'r', 'w', 'x1', 'z1', 'x2', 'z2'].includes(k)) o[k] = +v;
              else o[k] = v;
            }
          }
          fitBounds(d);
          C.changed();
        }),
    );
    element.querySelectorAll('[data-a]').forEach(
      element =>
        (element.onclick = () => {
          const a = element.dataset.a;
          if (a === 'del') {
            remove();
          } else if (a === 'dup') {
            duplicate();
          } else if (a === 'deldg') {
            removeDungeon();
          } else if (a === 'door') {
            C.pickDoor(d);
          } else if (a === 'whole') {
            sel = [{ L: 'packs', o: sel[0].o }];
            C.refresh();
          } else if (a === 'addc') {
            C.snapshot();
            const P = sel[0].o;
            const [x, z] = P.pts.at(-1);
            P.pts.push([r1(x + 1.4), r1(z + 0.6)]);
            C.changed();
          } else if (a === 'go') {
            const o = sel[0].o;
            let p;
            if ('x' in o) {
              p = o;
            } else if ('x1' in o) {
              p = { x: (o.x1 + o.x2) / 2, z: (o.z1 + o.z2) / 2 };
            } else {
              p = { x: (o.pts[sel[0].pt ?? 0] || o.pts[0])[0], z: (o.pts[sel[0].pt ?? 0] || o.pts[0])[1] };
            }
            C.view.x = p.x;
            C.view.z = p.z;
            C.view.k = Math.max(C.view.k, 10);
            C.draw();
          }
        }),
    );
  }
  function palette(element) {
    const sw = col => `<span class="ic"><i class="sw" style="background:${col}"></i></span>`;
    const item = (kind, type, name, ic) =>
      `<div class="it" data-dk="${kind}" data-t="${type}" title="${name}">${ic}${name}</div>`;
    const kinds = C.META.known.kinds.slice().sort((a, b) => C.META.enemy[a].hp - C.META.enemy[b].hp);
    element.innerHTML =
      `<p>Click a shape or thing, then click the map (an area or chasm: click its points, then Enter). Drag to move; handles reshape what's selected.</p>` +
      `<h4>Shapes</h4><div class="grid">${Object.entries(SHAPES)
        .map(([k, n]) =>
          item(
            k,
            k,
            n,
            sw(
              k === 'hole' || k === 'chasm'
                ? '#e05a4a'
                : k === 'bridge'
                ? '#bfe6ff'
                : k === 'area'
                ? '#9ab4e0'
                : '#b49e80',
            ),
          ),
        )
        .join('')}</div>` +
      `<h4>Things</h4><div class="grid">${Object.entries(MARK)
        .map(([k, M]) => item('marker', k, M.name.replace(/ \(.*\)/, ''), sw(M.col)))
        .join('')}${C.META.known.chests
        .map(chest => item('chest', chest, `${chest} chest`, sw(chest === 'wood' ? '#b08040' : '#8a8a96')))
        .join('')}</div>` +
      `<h4>Creature packs</h4><div class="pack"><span>Pack size</span><input id="dpk-n" type="number" min="1" max="14" value="${pack.size}"><span>Levels above</span><input id="dpk-up" type="number" min="0" max="5" value="${pack.up}"></div>` +
      `<div class="grid">${kinds
        .map(kind => {
          const f = C.kindPic(kind);
          return item(
            'pack',
            kind,
            C.META.enemy[kind].name,
            f
              ? `<span class="ic"><img src="/assets/previews/${f}.png" alt="" loading="lazy"></span>`
              : sw(`hsl(${C.hue(kind)} 65% 50%)`),
          );
        })
        .join('')}</div>`;
    element.querySelector('#dpk-n').onchange = event => {
      pack.size = +event.target.value;
    };
    element.querySelector('#dpk-up').onchange = event => {
      pack.up = +event.target.value;
    };
    element.querySelectorAll('.it').forEach(
      element =>
        (element.onclick = () => {
          const kd = element.dataset.dk;
          const t = element.dataset.t;
          const on = place && place.kind === (SHAPES[kd] ? kd : kd) && place.type === t;
          if (on) {
            place = null;
          } else if (SHAPES[kd]) {
            place = { kind: kd, type: t, ...(['tunnel', 'bridge', 'area', 'chasm'].includes(kd) ? { pts: [] } : {}) };
          } else {
            place = { kind: kd, type: t };
          }
          C.refresh();
        }),
    );
  }
  function hint() {
    if (!place) return '';
    if (place.pts) {
      return place.kind === 'tunnel' || place.kind === 'bridge'
        ? `${SHAPES[place.kind]}: click where it starts, then where it ends.`
        : `${SHAPES[place.kind]}: click its points (${
            place.pts.length
          } so far), then Enter or double-click. Esc stops.`;
    }
    if (place.kind === 'pack') {
      return `Placing a pack of ${pack.size} ${C.META.enemy[place.type].name}: click the map.`;
    }
    if (place.kind === 'marker') return `Click where ${MARK[place.type].name.toLowerCase()} goes.`;
    return `Placing a ${
      place.kind === 'chest' ? place.type + ' chest spot' : SHAPES[place.kind].toLowerCase()
    }: click the map. Esc to stop.`;
  }
  function layersHtml() {
    return Object.entries(LAYERS)
      .map(([k, n]) => `<label><input type="checkbox" data-dl="${k}" ${layers[k] ? 'checked' : ''}>${n}</label>`)
      .join('');
  }
  function setLayer(k, on) {
    layers[k] = on;
    if (k === 'reach' && on) computeReach();
  }

  // ---------------------------------------------------------------- warnings and the counter
  function checkAll(validate) {
    const d = D();
    computeReach();
    const out = [];
    for (const m of ['start', 'exit', 'boss']) {
      if (!insideDungeon(d, d[m].x, d[m].z, 0.3)) {
        out.push({ bad: true, t: `${MARK[m].name} isn't on walkable ground`, s: { L: 'marker', o: d[m], k: m } });
      }
    }
    if (!reachable(d.boss.x, d.boss.z)) {
      out.push({ bad: true, t: "The boss can't be reached from the start", s: { L: 'marker', o: d.boss, k: 'boss' } });
    }
    if (!reachable(d.exit.x, d.exit.z) && insideDungeon(d, d.exit.x, d.exit.z, 0.3)) {
      out.push({
        bad: true,
        t: "The way out can't be reached from the start",
        s: { L: 'marker', o: d.exit, k: 'exit' },
      });
    }
    d.packs.forEach(pack =>
      pack.pts.forEach(([x, z], index) => {
        if (!insideDungeon(d, x, z, 0)) {
          out.push({
            bad: true,
            t: `${C.META.enemy[pack.kind]?.name || pack.kind} (pack ${pack.pack}) is in the rock`,
            s: { L: 'packs', o: pack, pt: index },
          });
        } else if (!reachable(x, z)) {
          out.push({
            bad: true,
            t: `${C.META.enemy[pack.kind]?.name || pack.kind} (pack ${pack.pack}) can't be reached`,
            s: { L: 'packs', o: pack, pt: index },
          });
        }
      }),
    );
    for (const chest of d.chests || []) {
      if (!insideDungeon(d, chest.x, chest.z, 0.5) || !reachable(chest.x, chest.z)) {
        out.push({ bad: true, t: "A chest spot is in the rock or can't be reached", s: { L: 'chests', o: chest } });
      }
    }
    for (const L of ['braziers', 'hallBraziers', 'minis']) {
      for (const o of d[L] || []) {
        if (!reachable(o.x, o.z)) {
          out.push({ bad: false, t: `${LABEL[L]} can't be reached from the start (gates aside)`, s: { L, o } });
        }
      }
    }
    if (d.rooms.length && d.rooms.every(r => r.arena)) {
      out.push({ bad: false, t: 'Every room is a boss arena: chests and Rift Stones need ordinary rooms' });
    }
    const any = reach && reach.open.some((v, index) => v && !reach.seen[index]);
    if (any) {
      out.push({ bad: false, t: 'Some open ground can\'t be reached from the start (turn on "Unreachable ground")' });
    }
    for (const t of validate()) {
      out.unshift({ bad: true, t: "Can't save: " + t });
    }
    warns = out;
    return out;
  }
  function perfHtml() {
    const d = D();
    const n = d.packs.reduce((a, p) => a + p.pts.length, 0);
    let most = 0;
    let at = null;
    const all = d.packs.flatMap(pack => pack.pts);
    const bounds = d.bounds;
    for (let x = bounds.minX; x < bounds.maxX; x += 4) {
      for (let z = bounds.minZ; z < bounds.maxZ; z += 4) {
        let c = 0;
        for (const [px, pz] of all) {
          if (Math.abs(px - x) < 17 && Math.abs(pz - z) < 13) c++;
        }
        if (c > most) {
          most = c;
          at = [x, z];
        }
      }
    }
    let cls;
    if (most > 45) {
      cls = 'bad';
    } else if (most > 30) {
      cls = 'warn';
    } else {
      cls = '';
    }
    return (
      `<span>Rooms <b>${d.rooms.length}</b></span><span>Creatures <b>${n}</b></span><span>Packs <b>${d.packs.length}</b></span>` +
      `<span class="${cls}" title="Most creatures on one screen (around ${at?.[0]}, ${at?.[1]}): about ${(
        most * 0.02
      ).toFixed(
        2,
      )} ms of frame. A dungeon frame is 1.3-2.1 ms today (PERFORMANCE.md); the glacier's busiest view has about 24.">On screen <b>${most}</b></span>` +
      `<span title="The 3D land is built once on the way in, behind the loading screen: about 1-2 s per 10,000 m² of bounds (the cave 34,000 m², the glacier 32,000 m²).">Size <b>${
        Math.round(((bounds.maxX - bounds.minX) * (bounds.maxZ - bounds.minZ)) / 100) / 10
      }k</b> m²</span>`
    );
  }

  return {
    get file() {
      return file;
    },
    set file(f) {
      file = f;
      if (!file.dungeons.some(dungeon => dungeon.key === key)) key = 'cave';
      sel = [];
    },
    get key() {
      return key;
    },
    set key(k) {
      key = k;
      sel = [];
      place = null;
      reach = null;
    },
    get sel() {
      return sel;
    },
    set sel(v) {
      sel = v;
    },
    get place() {
      return place;
    },
    set place(p) {
      place = p;
    },
    get warns() {
      return warns;
    },
    D,
    draw,
    down,
    move,
    up,
    dbl,
    keyDown: onKey,
    panel,
    palette,
    hint,
    layersHtml,
    setLayer,
    checkAll,
    perfHtml,
    newDungeon,
    fitBounds,
    under,
    computeReach,
    focus(w) {
      if (!w?.s) return;
      sel = [w.s];
      const o = w.s.o;
      const p = 'x' in o ? o : { x: o.pts[w.s.pt ?? 0][0], z: o.pts[w.s.pt ?? 0][1] };
      C.view.x = p.x;
      C.view.z = p.z;
      C.view.k = Math.max(C.view.k, 10);
    },
    fit() {
      const bounds = D().bounds;
      C.view.x = (bounds.minX + bounds.maxX) / 2;
      C.view.z = (bounds.minZ + bounds.maxZ) / 2;
      C.view.k = Math.min(C.W() / (bounds.maxX - bounds.minX), C.H() / (bounds.maxZ - bounds.minZ)) * 0.94;
    },
  };
}
