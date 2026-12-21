// What players' machines make of the game: sums up the minute reports in data/perf/*.jsonl (server/perf-log.js).
//   npm run perf:players [-- --days 7] [-- --dir /path/to/data/perf] [-- --json]
// A minute "with drops": under 90 % of the frame rate it aimed at, or more than 10 % of its frames a refresh late, or
// its slowest 1 % of frames under half the target. "Reduced": Auto ran it below High for most of that player's time.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const arg = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 ? process.argv[i + 1] : d;
};

const DIR = arg('dir', path.join(process.env.DATA_DIR || path.join(ROOT, 'data'), 'perf'));
const DAYS = +arg('days', 30);
const JSON_OUT = process.argv.includes('--json');
const LADDER = ['high', 'high1k', 'balanced', 'low', 'battery', 'minimum'];

const NAME = {
  high: 'High',
  high1k: 'High, lighter textures',
  balanced: 'Balanced',
  low: 'Low',
  battery: 'Battery saver',
  minimum: 'Minimum',
};

if (!fs.existsSync(DIR)) {
  console.log(`No reports yet (${DIR} doesn't exist): they start when players play on a server with this version.`);
  process.exit(0);
}

const cut = Date.now() - DAYS * 864e5;
const rows = [];

for (const f of fs
  .readdirSync(DIR)
  .filter(f => f.endsWith('.jsonl'))
  .sort()) {
  for (const l of fs.readFileSync(path.join(DIR, f), 'utf8').split('\n')) {
    if (!l) continue;
    try {
      const r = JSON.parse(l);
      if (Date.parse(r.at) >= cut) rows.push(r);
    } catch {}
  }
}

if (!rows.length) {
  console.log(`No reports in the last ${DAYS} days in ${DIR}.`);
  process.exit(0);
}

const drop = r =>
  (r.speed != null && r.speed < 0.9) ||
  (r.late != null && r.late > 0.1) ||
  (r.low != null && r.target && r.low < r.target * 0.5);

const P = new Map();

for (const row of rows) {
  const player = row.player || row.char || 'unknown';
  let p = P.get(player);
  if (!p) {
    P.set(
      player,
      (p = {
        id: player,
        cls: row.cls,
        mins: 0,
        dropMins: 0,
        fpsW: 0,
        tgtW: 0,
        secs: 0,
        levels: {},
        auto: 0,
        downs: 0,
        ups: 0,
        dev: null,
        lowest: null,
        hitches: 0,
      }),
    );
  }
  const secs = row.secs || 60;
  p.mins++;
  p.secs += secs;
  p.fpsW += (row.fps || 0) * secs;
  p.tgtW += (row.target || 0) * secs;
  if (drop(row)) p.dropMins++;
  p.hitches += row.hitches || 0;
  if (row.mode === 'auto') p.auto++;
  for (const [key, level] of Object.entries(row.levels || {})) {
    p.levels[key] = (p.levels[key] || 0) + level;
  }
  for (const change of row.changes || []) {
    if (LADDER.indexOf(change.to) > LADDER.indexOf(change.from)) p.downs++;
    else p.ups++;
    if (change.to && (p.lowest == null || LADDER.indexOf(change.to) > LADDER.indexOf(p.lowest))) {
      p.lowest = change.to;
    }
  }
  if (row.dev) p.dev = row.dev;
  if (row.cls) p.cls = row.cls;
}

const players = [...P.values()].map(p => {
  const main = Object.entries(p.levels).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return {
    ...p,
    main,
    fps: p.secs ? p.fpsW / p.secs : 0,
    target: p.secs ? p.tgtW / p.secs : 0,
    dropShare: p.dropMins / p.mins,
    reduced: !!main && main !== 'high' && p.auto > 0,
  };
});

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0) + '%';
const n = players.length;
const auto = players.filter(player => player.auto > 0);
const withDrops = players.filter(player => player.dropMins > 0);
const oftenDrops = players.filter(player => player.dropShare >= 0.2);
const reduced = auto.filter(p => p.reduced);

if (JSON_OUT) {
  console.log(JSON.stringify({ days: DAYS, reports: rows.length, players }, null, 1));
  process.exit(0);
}

console.log(`Players' performance, last ${DAYS} days (${DIR})`);

console.log(
  `${rows.length} minute reports from ${n} players (${
    Math.round((rows.reduce((a, r) => a + (r.secs || 60), 0) / 3600) * 10) / 10
  } hours of play)\n`,
);

console.log(
  `Frame-rate drops:   ${withDrops.length} of ${n} players (${pct(
    withDrops.length,
    n,
  )}) had at least one minute with drops; ${oftenDrops.length} (${pct(
    oftenDrops.length,
    n,
  )}) in 20 % or more of their minutes`,
);

console.log(
  `Graphics reduced:   ${reduced.length} of ${auto.length} players on Auto (${pct(
    reduced.length,
    auto.length,
  )}) ran mostly below High; ${auto.filter(p => p.downs).length} had Auto step down at least once`,
);

console.log(`Picked by hand:     ${n - auto.length} players never on Auto\n`);
console.log("Where Auto settled (each player's most-used level):");

for (const level of LADDER) {
  const k = auto.filter(p => p.main === level).length;
  if (k) {
    console.log(`  ${NAME[level].padEnd(24)} ${String(k).padStart(4)}  ${pct(k, auto.length)}`);
  }
}

const byGpu = new Map();

for (const player of players) {
  const g = (player.dev?.gpu || 'unknown').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60);
  const e = byGpu.get(g) || { n: 0, fps: 0, tgt: 0, red: 0 };
  e.n++;
  e.fps += player.fps;
  e.tgt += player.target;
  e.red += player.reduced ? 1 : 0;
  byGpu.set(g, e);
}

console.log('\nBy graphics chip (players, average fps / target, how many reduced):');

for (const [g, e] of [...byGpu].sort((a, b) => b[1].n - a[1].n).slice(0, 15)) {
  console.log(
    `  ${g.padEnd(60)} ${String(e.n).padStart(3)}  ${(e.fps / e.n).toFixed(0).padStart(3)} / ${(e.tgt / e.n).toFixed(
      0,
    )}  ${e.red} reduced`,
  );
}

console.log('\nPlayers with the most drops:');
console.log(
  '  player        class     minutes  fps/target  drop minutes  main level              steps down/up  hitches  chip',
);

for (const player of [...players].sort((a, b) => b.dropShare - a.dropShare || b.mins - a.mins).slice(0, 20)) {
  console.log(
    `  ${player.id.padEnd(13)} ${(player.cls || '?').padEnd(9)} ${String(player.mins).padStart(7)}  ${player.fps
      .toFixed(0)
      .padStart(4)} / ${player.target.toFixed(0).padEnd(3)}  ${pct(player.dropMins, player.mins).padStart(12)}  ${(
      NAME[player.main] || '-'
    ).padEnd(22)}  ${String(player.downs).padStart(5)} / ${String(player.ups).padEnd(5)}  ${String(
      player.hitches,
    ).padStart(7)}  ${(player.dev?.gpu || '?').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 40)}`,
  );
}
