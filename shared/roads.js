// Roads: the town's streets and the wilds' dirt paths are polylines with a width,
// { id?, w, pts: [[x, z], ...] } in shared/maps/town.json, edited in /editor. A road covers each segment's rectangle
// (flat ends at the first and last point) and a disc of half its width at every bend, so bends have no notch. The old
// axis-aligned rectangles are 2-point roads (from the middle of one short side to the other), which cover exactly the
// same ground; the game's painters walk each segment the way they used to walk a rectangle. Pure: server and browser.

// a road's segments: start (ax, az), end, length L, direction (dx, dz), normal (nx, nz: pointing +x, or +z when the
// segment runs along x, as the old rectangles' wobble did), half-width h, and `phase` (the x the old painters keyed
// their wobble on: a rectangle's minX)
export function roadSegs(r) {
  const out = [];
  const h = r.w / 2;
  for (let index = 0; index < r.pts.length - 1; index++) {
    const [ax, az] = r.pts[index];
    const [bx, bz] = r.pts[index + 1];
    const distance = Math.hypot(bx - ax, bz - az);
    if (!distance) continue;
    const dx = (bx - ax) / distance;
    const dz = (bz - az) / distance;
    let nx = -dz;
    let nz = dx;
    if (nx < 0 || (nx === 0 && nz < 0)) {
      nx = -nx;
      nz = -nz;
    }
    out.push({ ax, az, bx, bz, L: distance, dx, dz, nx, nz, h, phase: Math.min(ax, bx) - Math.abs(nx) * h });
  }
  return out;
}

// is (x, z) on the road, or within `pad` metres of it? (for a 2-point axis-aligned road: the old rectangle test)
export function onRoad(r, x, z, pad = 0) {
  const h = r.w / 2;
  for (const s of roadSegs(r)) {
    const u = (x - s.ax) * s.dx + (z - s.az) * s.dz;
    const v = (x - s.ax) * s.nx + (z - s.az) * s.nz;
    if (u > -pad && u < s.L + pad && Math.abs(v) < h + pad) return true;
  }
  for (let index = 1; index < r.pts.length - 1; index++) {
    if (Math.hypot(x - r.pts[index][0], z - r.pts[index][1]) < h + pad) return true;
  }
  return false;
}

// the rectangle a straight (north-south or east-west) segment covers
export const segBox = s => ({
  minX: Math.min(s.ax, s.bx) - Math.abs(s.nx) * s.h,
  maxX: Math.max(s.ax, s.bx) + Math.abs(s.nx) * s.h,
  minZ: Math.min(s.az, s.bz) - Math.abs(s.nz) * s.h,
  maxZ: Math.max(s.az, s.bz) + Math.abs(s.nz) * s.h,
});

export const straight = s => s.nx === 0 || s.nz === 0;

// the rectangle round a road
export function roadBox(r) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const s of roadSegs(r)) {
    for (const [x, z] of [
      [s.ax, s.az],
      [s.bx, s.bz],
    ]) {
      for (const k of [-1, 1]) {
        const cx = x + s.nx * s.h * k;
        const cz = z + s.nz * s.h * k;
        minX = Math.min(minX, cx);
        maxX = Math.max(maxX, cx);
        minZ = Math.min(minZ, cz);
        maxZ = Math.max(maxZ, cz);
      }
    }
  }
  return { minX, maxX, minZ, maxZ };
}

// a random spot on the road (rand:  => 0..1), `inset` metres in from its edges and ends
export function roadSpot(r, rand = Math.random, inset = 1) {
  const S = roadSegs(r);
  const total = S.reduce((a, s) => a + s.L, 0);
  let t = rand() * total;
  let s = S[0];
  for (const q of S) {
    s = q;
    if (t <= q.L) break;
    t -= q.L;
  }
  const u = Math.max(inset, Math.min(s.L - inset, t));
  const v = (rand() * 2 - 1) * Math.max(0, s.h - inset);
  return { x: s.ax + s.dx * u + s.nx * v, z: s.az + s.dz * u + s.nz * v };
}

// trace the road's outline on a 2D canvas path (P: world -> canvas [x, y]; S: metres -> pixels for the bend discs, a
// number, or [x, z] when the canvas is stretched): one rectangle per segment and a disc at each bend. The caller fills
// it.
// only(segment): which segments to trace (default: all)
export function roadPath(ctx, r, P, S, only = null) {
  const [Sx, Sz] = Array.isArray(S) ? S : [S, S];
  for (const s of roadSegs(r)) {
    if (only && !only(s)) continue;
    const c = [
      [s.ax - s.nx * s.h, s.az - s.nz * s.h],
      [s.bx - s.nx * s.h, s.bz - s.nz * s.h],
      [s.bx + s.nx * s.h, s.bz + s.nz * s.h],
      [s.ax + s.nx * s.h, s.az + s.nz * s.h],
    ].map(([x, z]) => P(x, z));
    ctx.moveTo(c[0][0], c[0][1]);
    for (let index = 1; index < 4; index++) {
      ctx.lineTo(c[index][0], c[index][1]);
    }
    ctx.closePath();
  }
  for (let index = 1; index < r.pts.length - 1; index++) {
    const [X, Y] = P(r.pts[index][0], r.pts[index][1]);
    ctx.moveTo(X + (r.w / 2) * Sx, Y);
    ctx.ellipse(X, Y, (r.w / 2) * Sx, (r.w / 2) * Sz, 0, 0, Math.PI * 2);
  }
}

// walk along a road's segments in steps, the way the old painters walked a rectangle: f(x, z, t, s) at each step, where
// the point is t metres along segment s, moved sideways by off(t, s) (the wobble)
export function roadWalk(r, step, off, f) {
  for (const s of roadSegs(r)) {
    for (let t = 0; t <= s.L; t += step) {
      const o = off(t, s);
      f(s.ax + s.dx * t + s.nx * o, s.az + s.dz * t + s.nz * o, t, s);
    }
  }
}

// an old axis-aligned rectangle as a road (runs along x when at least as long that way, as the old painters read it)
export function rectToRoad(q) {
  const along = q.maxX - q.minX >= q.maxZ - q.minZ;
  const r6 = v => Math.round(v * 1e6) / 1e6;
  return along
    ? {
        w: r6(q.maxZ - q.minZ),
        pts: [
          [q.minX, (q.minZ + q.maxZ) / 2],
          [q.maxX, (q.minZ + q.maxZ) / 2],
        ],
      }
    : {
        w: r6(q.maxX - q.minX),
        pts: [
          [(q.minX + q.maxX) / 2, q.minZ],
          [(q.minX + q.maxX) / 2, q.maxZ],
        ],
      };
}
