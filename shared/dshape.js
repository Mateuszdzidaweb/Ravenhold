// A dungeon's walkable space. The Hollow Deep is the union of its rooms (circles) and tunnels (capsules: a segment and a
// width). Frostfang Glacier adds free-form areas (polygons, like its frozen lake), holes cut out of them (open water,
// the crevasse) and bridges that are walkable even over a hole (14 Nov 2026).
// `margin` keeps that many metres from the edges (a negative margin grows the shape: used to place walls round it;
// holes only cut when the margin isn't negative, so walls aren't put round the water or the chasm).
export function insideShape(rooms, tunnels, x, z, margin = 0) {
  for (const r of rooms) if ((x - r.x) ** 2 + (z - r.z) ** 2 <= (r.r - margin) ** 2) return true;
  for (const t of tunnels) {
    const dx = t.x2 - t.x1, dz = t.z2 - t.z1, L2 = dx * dx + dz * dz, k = Math.max(0, Math.min(1, ((x - t.x1) * dx + (z - t.z1) * dz) / L2));
    const px = t.x1 + dx * k, pz = t.z1 + dz * k; if ((x - px) ** 2 + (z - pz) ** 2 <= (t.w / 2 - margin) ** 2) return true;
  }
  return false;
}
// polygons: [[x, z], ...]
export function inPoly(pts, x, z) {
  let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c;
}
export function polyEdgeDist(pts, x, z) {
  let d = Infinity; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, az] = pts[j], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); d = Math.min(d, Math.hypot(x - ax - dx * k, z - az - dz * k)); }
  return d;
}
const polyWith = (pts, x, z, m) => { const inside = inPoly(pts, x, z); if (m >= 0) return inside && polyEdgeDist(pts, x, z) >= m; return inside || polyEdgeDist(pts, x, z) <= -m; };
const holeHit = (h, x, z, m) => h.pts ? inPoly(h.pts, x, z) || polyEdgeDist(h.pts, x, z) <= m : Math.hypot(x - h.x, z - h.z) <= h.r + m;
// the whole test for a dungeon description D { rooms, tunnels, polys?, holes?, bridges? }
export function insideDungeon(D, x, z, margin = 0) {
  let ok = insideShape(D.rooms, D.tunnels, x, z, margin) || !!D.polys?.some(p => polyWith(p.pts, x, z, margin));
  if (ok && margin >= 0 && D.holes) for (const h of D.holes) if (holeHit(h, x, z, margin)) { ok = false; break; }
  if (!ok && D.bridges) ok = insideShape([], D.bridges, x, z, margin);
  return ok;
}
// draw a dungeon's walkable shape on a 2D canvas (maps): P(x, z) -> [px, py], S = pixels per metre
export function drawDungeon(g, D, P, S, fill, holeFill, grow = 0) {
  g.save(); g.fillStyle = fill; g.strokeStyle = fill; g.lineCap = 'round'; g.lineJoin = 'round';
  for (const r of D.rooms) { const [x, y] = P(r.x, r.z); g.beginPath(); g.arc(x, y, Math.max(0.5, r.r + grow) * S, 0, Math.PI * 2); g.fill(); }
  for (const t of D.tunnels) { const [x1, y1] = P(t.x1, t.z1), [x2, y2] = P(t.x2, t.z2); g.lineWidth = Math.max(0.5, t.w + 2 * grow) * S; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  for (const p of D.polys || []) { g.beginPath(); p.pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fill(); if (grow > 0) { g.lineWidth = grow * 2 * S; g.stroke(); } }
  if (holeFill) { g.fillStyle = holeFill; for (const h of D.holes || []) { g.beginPath(); if (h.pts) { h.pts.forEach(([x, z], i) => { const [a, b] = P(x, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); } else { const [a, b] = P(h.x, h.z); g.arc(a, b, h.r * S, 0, Math.PI * 2); } g.fill(); } }
  g.strokeStyle = fill; for (const t of D.bridges || []) { const [x1, y1] = P(t.x1, t.z1), [x2, y2] = P(t.x2, t.z2); g.lineWidth = t.w * S; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
  g.restore();
}
