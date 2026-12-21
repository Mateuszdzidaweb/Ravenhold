// Grid A* (8-directional, no corner cutting) with line-of-sight path smoothing.
import { CELL } from './world.js';

export const toCell = (g, x, z) => [Math.floor((x - g.minX) / CELL), Math.floor((z - g.minZ) / CELL)];
export const cellCenter = (g, c, r) => [g.minX + (c + 0.5) * CELL, g.minZ + (r + 0.5) * CELL];
export const inside = (g, c, r) => c >= 0 && r >= 0 && c < g.cols && r < g.rows;
export const isFree = (g, c, r) => inside(g, c, r) && !g.blocked[r * g.cols + c];

export const walkable = (g, x, z) => {
  const [c, r] = toCell(g, x, z);
  return isFree(g, c, r);
};

// nearest free cell (spiral search) — used when the click lands on a wall or a table
export function nearestFree(g, c, r, maxR = 12) {
  if (isFree(g, c, r)) return [c, r];
  for (let rad = 1; rad <= maxR; rad++) {
    let best = null;
    let nearestDistance = Infinity;
    for (let dr = -rad; dr <= rad; dr++) {
      for (let dc = -rad; dc <= rad; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
        if (isFree(g, c + dc, r + dr)) {
          const d = dc * dc + dr * dr;
          if (d < nearestDistance) {
            nearestDistance = d;
            best = [c + dc, r + dr];
          }
        }
      }
    }
    if (best) return best;
  }
  return null;
}

// straight-line walkability test (sampled at quarter-cell steps)
export function lineOfSight(g, x0, z0, x1, z1) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const steps = Math.ceil(Math.hypot(dx, dz) / (CELL * 0.25));
  for (let index = 1; index <= steps; index++) {
    const t = index / steps;
    if (!walkable(g, x0 + dx * t, z0 + dz * t)) return false;
  }
  return true;
}

class Heap {
  constructor() {
    this.a = [];
    this.f = [];
  }

  push(v, f) {
    const a = this.a;
    const fs = this.f;
    let i = a.length;
    a.push(v);
    fs.push(f);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (fs[p] <= f) break;
      a[i] = a[p];
      fs[i] = fs[p];
      i = p;
    }
    a[i] = v;
    fs[i] = f;
  }

  pop() {
    const a = this.a;
    const fs = this.f;
    const top = a[0];
    const level = a.pop();
    const lf = fs.pop();
    const n = a.length;
    if (n) {
      let i = 0;
      while (true) {
        let l = 2 * i + 1;
        let r = l + 1;
        let m = i;
        let mf = lf;
        if (l < n && fs[l] < mf) {
          m = l;
          mf = fs[l];
        }
        if (r < n && fs[r] < mf) {
          m = r;
          mf = fs[r];
        }
        if (m === i) break;
        a[i] = a[m];
        fs[i] = fs[m];
        i = m;
      }
      a[i] = level;
      fs[i] = lf;
    }
    return top;
  }

  get size() {
    return this.a.length;
  }
}

const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

// Returns array of {x,z} waypoints (excluding start) or null.
export function findPath(g, sx, sz, tx, tz, maxNodes = 40000) {
  let [sc, sr] = toCell(g, sx, sz);
  const st = nearestFree(g, sc, sr, 4);
  if (!st) return null;
  [sc, sr] = st;
  let [tc, tr] = toCell(g, tx, tz);
  const tg = nearestFree(g, tc, tr);
  if (!tg) return null;
  const exact = tg[0] === tc && tg[1] === tr;
  [tc, tr] = tg;
  const goalX = exact ? tx : cellCenter(g, tc, tr)[0];
  const goalZ = exact ? tz : cellCenter(g, tc, tr)[1];

  if (lineOfSight(g, sx, sz, goalX, goalZ)) return [{ x: goalX, z: goalZ }];

  const N = g.cols * g.rows;
  const start = sr * g.cols + sc;
  const goal = tr * g.cols + tc;
  const gs = new Float32Array(N).fill(Infinity);
  const from = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const h = (c, r) => {
    const dx = Math.abs(c - tc);
    const dr = Math.abs(r - tr);
    return Math.max(dx, dr) + (Math.SQRT2 - 1) * Math.min(dx, dr);
  };
  const open = new Heap();
  gs[start] = 0;
  open.push(start, h(sc, sr));
  let expanded = 0;
  while (open.size) {
    const cur = open.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    if (cur === goal) break;
    if (++expanded > maxNodes) return null;
    const cc = cur % g.cols;
    const cr = (cur / g.cols) | 0;
    for (const [dc, dr, cost] of DIRS) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (!isFree(g, nc, nr)) continue;
      if (dc && dr && (!isFree(g, cc + dc, cr) || !isFree(g, cc, cr + dr))) continue;
      const ni = nr * g.cols + nc;
      if (closed[ni]) continue;
      const ng = gs[cur] + cost;
      if (ng < gs[ni]) {
        gs[ni] = ng;
        from[ni] = cur;
        open.push(ni, ng + h(nc, nr));
      }
    }
  }
  if (from[goal] === -1 && goal !== start) return null;
  const cells = [];
  for (let index = goal; index !== -1 && index !== start; index = from[index]) {
    cells.push(index);
  }
  cells.reverse();
  const pts = cells.map(cell => {
    const [x, z] = cellCenter(g, cell % g.cols, (cell / g.cols) | 0);
    return { x, z };
  });
  if (pts.length) pts[pts.length - 1] = { x: goalX, z: goalZ };
  // string-pulling: skip waypoints that are directly visible
  const out = [];
  let ax = sx;
  let az = sz;
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !lineOfSight(g, ax, az, pts[j].x, pts[j].z)) {
      j--;
    }
    out.push(pts[j]);
    ax = pts[j].x;
    az = pts[j].z;
    i = j + 1;
  }
  return out;
}
