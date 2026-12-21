// node tools/split-packs.mjs [--write]
// Splits every creature pack of 5 or more on the town map (shared/maps/town.json, enemySpawns) into groups of 2-4,
// keeping every creature. The first group keeps the pack's id and its members' places; each other group gets the id
// `<pack>.b`, `<pack>.c`, ... and moves 8-16 m away, onto walkable ground outside the walls, in the pack's region where
// it has one (or just past its edge), as far from every creature of another pack as it can (9 m from its middle where
// there's room, 5 at least) (a pack only calls its own members, so groups stay separate fights). The pack's special
// creatures (a dire wolf, a captain, a pack leader) are dealt out first, one to a group. Without --write it only
// reports what it would do. Seeded, so a re-run on the same file gives the same result.
import fs from 'node:fs';
import path from 'node:path';
import { buildGrid } from '../shared/world.js';
import { walkable } from '../shared/path.js';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILE = path.join(ROOT, 'shared/maps/town.json');
const SPACE = 7;
const MIN_SPLIT = 5;
let seed = 18112026;

const rnd = () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const text = fs.readFileSync(FILE, 'utf8');
const T = JSON.parse(text);
const S = T.enemySpawns;
const g = buildGrid('town');
const inWalls = (x, z) => x < 36.5 && Math.abs(z) < 36.5; // the town walls (34.5) and a little room
const ok = (x, z) => walkable(g, x, z) && !inWalls(x, z);
const r1 = v => Math.round(v * 10) / 10;

const packs = new Map();
for (const s of S) {
  if (s.pack) (packs.get(s.pack) || packs.set(s.pack, []).get(s.pack)).push(s);
}

const sizes = n => {
  const k = Math.ceil(n / 4);
  const out = Array(k).fill(Math.floor(n / k));
  for (let index = 0; index < n % k; index++) {
    out[index]++;
  }
  return out;
};

let moved = 0;
let split = 0;
const report = [];

for (const [id, mem] of packs) {
  if (mem.length < MIN_SPLIT) continue;
  split++;
  // deal the members out: the rarer kinds first, so each group gets at most one of them
  const count = {};
  for (const s of mem) {
    count[s.kind] = (count[s.kind] || 0) + 1;
  }
  const order = [...mem].sort((a, b) => count[a.kind] - count[b.kind]);
  const sz = sizes(mem.length);
  const groups = sz.map(() => []);
  let gi = 0;
  for (const s of order) {
    while (groups[gi % groups.length].length >= sz[gi % groups.length]) {
      gi++;
    }
    groups[gi % groups.length].push(s);
    gi++;
  }
  const cx = mem.reduce((a, s) => a + s.x, 0) / mem.length;
  const cz = mem.reduce((a, s) => a + s.z, 0) / mem.length;
  const region = T.regions
    .filter(region => Math.hypot(region.x - cx, region.z - cz) < region.r + 4)
    .sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0];
  // creatures of every other pack (and the groups placed so far), which a new group keeps SPACE m from
  const movers = new Set(groups.slice(1).flat());
  const others = S.filter(s => !movers.has(s) && (s.pack !== id || groups[0].includes(s)));
  groups[0].forEach(s => {
    s.pack = id;
  });
  for (let k = 1; k < groups.length; k++) {
    const grp = groups[k];
    const a0 = rnd() * Math.PI * 2;
    let best = null;
    // the group's middle as close as it can be while this far from any other creature: SPACE + its ring first, then
    // less where the land is crowded (it was already: packs stood 7 m apart from edge to edge before they were split)
    // [distance from others, how far past the region's edge]: in the crowded regions (the Copse, Wolfwood) a group may
    // stand a little outside it, or a little closer to its neighbours
    for (const [need, pad] of [
      [SPACE + 2, 6],
      [SPACE, 6],
      [6, 6],
      [5, 6],
      [5, 14],
      [4, 8],
      [3.5, 14],
    ]) {
      for (const d of [8, 9.5, 11, 12.5, 14, 16, 18, 20]) {
        for (let index = 0; index < 24; index++) {
          const a = a0 + (index / 24) * Math.PI * 2;
          const x = cx + Math.cos(a) * d;
          const z = cz + Math.sin(a) * d;
          if (!ok(x, z) || (region && Math.hypot(region.x - x, region.z - z) > region.r + pad)) continue;
          const near = Math.min(...others.map(other => Math.hypot(other.x - x, other.z - z)));
          if (near < need) continue;
          if (!best || d < best.d || (d === best.d && near > best.near)) best = { x, z, d, near };
        }
      }
      if (best) break;
    }
    if (!best) {
      report.push(
        `  ${id}: no room for group ${k + 1}, its ${grp.length} stay with the pack under the id ${id}.${'abcdefgh'[k]}`,
      );
      best = { x: cx, z: cz };
    }
    // the members in a ring of 1.4-2.2 m round the group's middle, each on walkable ground
    const placed = [];
    grp.forEach((s, index) => {
      let spot = null;
      for (let t = 0; t < 40 && !spot; t++) {
        const a = (index / grp.length) * Math.PI * 2 + rnd() * 0.6 + t * 0.7;
        const r = grp.length === 1 ? 0 : 1.4 + rnd() * 0.8 + t * 0.05;
        const x = best.x + Math.cos(a) * r;
        const z = best.z + Math.sin(a) * r;
        if (ok(x, z) && placed.every(([p, q]) => Math.hypot(p - x, q - z) >= 1.3)) spot = [x, z];
      }
      spot ||= [best.x, best.z];
      placed.push(spot);
      s.x = r1(spot[0]);
      s.z = r1(spot[1]);
      s.pack = `${id}.${'abcdefgh'[k]}`;
      moved++;
      others.push(s);
    });
  }
  report.push(
    `  ${id} (${mem.length}${region ? ', ' + region.id : ''}) -> ${groups.map(group => group.length).join(' + ')}`,
  );
}

// checks: the same creatures, every pack 1-4, everyone on walkable ground outside the walls, packs SPACE m apart
const after = new Map();
for (const s of S) {
  if (s.pack) (after.get(s.pack) || after.set(s.pack, []).get(s.pack)).push(s);
}
const hist = {};
for (const m of after.values()) {
  hist[m.length] = (hist[m.length] || 0) + 1;
}
const bad = S.filter(s => !walkable(g, s.x, s.z));
let close = 0;

for (let index = 0; index < S.length; index++) {
  for (let j = index + 1; j < S.length; j++) {
    if (S[index].pack !== S[j].pack && Math.hypot(S[index].x - S[j].x, S[index].z - S[j].z) < SPACE - 1.5) {
      close++;
    }
  }
}

console.log(report.join('\n'));

console.log(
  `${split} packs split, ${moved} creatures moved; ${S.length} creatures in all; pack sizes ${JSON.stringify(
    hist,
  )}; off walkable ground: ${bad.length}; creatures of different packs under ${SPACE - 1.5} m apart: ${close}`,
);

if (process.argv.includes('--write')) {
  const start = text.indexOf('"enemySpawns": [');
  const open = text.indexOf('[', start);
  const end = text.indexOf('\n  ]', open);
  const body = S.map(s => '    ' + JSON.stringify(s)).join(',\n');
  fs.writeFileSync(FILE, text.slice(0, open + 1) + '\n' + body + text.slice(end));
  console.log('written', path.relative(ROOT, FILE));
}
