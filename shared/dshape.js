// A dungeon's walkable space. The Hollow Deep is the union of its rooms (circles) and tunnels (capsules: a segment and
// a width). Frostfang Glacier adds free-form areas (polygons, like its frozen lake), holes cut out of them (open water,
// the crevasse) and bridges that are walkable even over a hole.
// `margin` keeps that many metres from the edges (a negative margin grows the shape: used to place walls round it;
// holes only cut when the margin isn't negative, so walls aren't put round the water or the chasm).
export function insideShape(rooms, tunnels, x, z, margin = 0) {
  for (const r of rooms) {
    if ((x - r.x) ** 2 + (z - r.z) ** 2 <= (r.r - margin) ** 2) return true;
  }
  for (const tunnel of tunnels) {
    const dx = tunnel.x2 - tunnel.x1;
    const dz = tunnel.z2 - tunnel.z1;
    const L2 = dx * dx + dz * dz;
    const k = Math.max(0, Math.min(1, ((x - tunnel.x1) * dx + (z - tunnel.z1) * dz) / L2));
    const px = tunnel.x1 + dx * k;
    const pz = tunnel.z1 + dz * k;
    if ((x - px) ** 2 + (z - pz) ** 2 <= (tunnel.w / 2 - margin) ** 2) return true;
  }
  return false;
}

// polygons: [[x, z], ...]
export function inPoly(pts, x, z) {
  let c = false;
  for (let index = 0, j = pts.length - 1; index < pts.length; j = index++) {
    const [xi, zi] = pts[index];
    const [xj, zj] = pts[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

export function polyEdgeDist(pts, x, z) {
  let d = Infinity;
  for (let index = 0, j = pts.length - 1; index < pts.length; j = index++) {
    const [ax, az] = pts[j];
    const [bx, bz] = pts[index];
    const dx = bx - ax;
    const dz = bz - az;
    const L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2));
    d = Math.min(d, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return d;
}

const polyWith = (pts, x, z, m) => {
  const inside = inPoly(pts, x, z);
  if (m >= 0) return inside && polyEdgeDist(pts, x, z) >= m;
  return inside || polyEdgeDist(pts, x, z) <= -m;
};

const holeHit = (h, x, z, m) =>
  h.pts ? inPoly(h.pts, x, z) || polyEdgeDist(h.pts, x, z) <= m : Math.hypot(x - h.x, z - h.z) <= h.r + m;

// the whole test for a dungeon description D { rooms, tunnels, polys?, holes?, bridges? }
export function insideDungeon(D, x, z, margin = 0) {
  let ok =
    insideShape(D.rooms, D.tunnels, x, z, margin) || !!D.polys?.some(polygon => polyWith(polygon.pts, x, z, margin));
  if (ok && margin >= 0 && D.holes) {
    for (const hole of D.holes) {
      if (holeHit(hole, x, z, margin)) {
        ok = false;
        break;
      }
    }
  }
  if (!ok && D.bridges) ok = insideShape([], D.bridges, x, z, margin);
  return ok;
}

// draw a dungeon's walkable shape on a 2D canvas (maps): P(x, z) -> [px, py], S = pixels per metre
export function drawDungeon(context, D, P, S, fill, holeFill, grow = 0) {
  context.save();
  context.fillStyle = fill;
  context.strokeStyle = fill;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const r of D.rooms) {
    const [x, y] = P(r.x, r.z);
    context.beginPath();
    context.arc(x, y, Math.max(0.5, r.r + grow) * S, 0, Math.PI * 2);
    context.fill();
  }
  for (const tunnel of D.tunnels) {
    const [x1, y1] = P(tunnel.x1, tunnel.z1);
    const [x2, y2] = P(tunnel.x2, tunnel.z2);
    context.lineWidth = Math.max(0.5, tunnel.w + 2 * grow) * S;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }
  for (const polygon of D.polys || []) {
    context.beginPath();
    polygon.pts.forEach(([x, z], index) => {
      const [a, b] = P(x, z);
      if (index) context.lineTo(a, b);
      else context.moveTo(a, b);
    });
    context.closePath();
    context.fill();
    if (grow > 0) {
      context.lineWidth = grow * 2 * S;
      context.stroke();
    }
  }
  if (holeFill) {
    context.fillStyle = holeFill;
    for (const hole of D.holes || []) {
      context.beginPath();
      if (hole.pts) {
        hole.pts.forEach(([x, z], index) => {
          const [a, b] = P(x, z);
          if (index) context.lineTo(a, b);
          else context.moveTo(a, b);
        });
        context.closePath();
      } else {
        const [a, b] = P(hole.x, hole.z);
        context.arc(a, b, hole.r * S, 0, Math.PI * 2);
      }
      context.fill();
    }
  }
  context.strokeStyle = fill;
  for (const bridge of D.bridges || []) {
    const [x1, y1] = P(bridge.x1, bridge.z1);
    const [x2, y2] = P(bridge.x2, bridge.z2);
    context.lineWidth = bridge.w * S;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }
  context.restore();
}
