// What players' machines make of the game (14 Dec 2026): sums up the minute reports in data/perf/*.jsonl (server/perf-log.js).
//   npm run perf:players [-- --days 7] [-- --dir /path/to/data/perf] [-- --json]
// A minute "with drops": under 90 % of the frame rate it aimed at, or more than 10 % of its frames a refresh late, or its
// slowest 1 % of frames under half the target. "Reduced": Auto ran it below High for most of that player's time.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const DIR = arg('dir', path.join(process.env.DATA_DIR || path.join(ROOT, 'data'), 'perf')), DAYS = +arg('days', 30), JSON_OUT = process.argv.includes('--json');
const LADDER = ['high', 'high1k', 'balanced', 'low', 'battery', 'minimum'];
const NAME = { high: 'High', high1k: 'High, lighter textures', balanced: 'Balanced', low: 'Low', battery: 'Battery saver', minimum: 'Minimum' };
if (!fs.existsSync(DIR)) { console.log(`No reports yet (${DIR} doesn't exist): they start when players play on a server with this version.`); process.exit(0); }
const cut = Date.now() - DAYS * 864e5, rows = [];
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.jsonl')).sort()) for (const l of fs.readFileSync(path.join(DIR, f), 'utf8').split('\n')) {
  if (!l) continue; try { const r = JSON.parse(l); if (Date.parse(r.at) >= cut) rows.push(r); } catch {} }
if (!rows.length) { console.log(`No reports in the last ${DAYS} days in ${DIR}.`); process.exit(0); }
const drop = r => (r.speed != null && r.speed < 0.9) || (r.late != null && r.late > 0.1) || (r.low != null && r.target && r.low < r.target * 0.5);
const P = new Map();
for (const r of rows) { const k = r.player || r.char || 'unknown'; let p = P.get(k);
  if (!p) P.set(k, p = { id: k, cls: r.cls, mins: 0, dropMins: 0, fpsW: 0, tgtW: 0, secs: 0, levels: {}, auto: 0, downs: 0, ups: 0, dev: null, lowest: null, hitches: 0 });
  const w = r.secs || 60; p.mins++; p.secs += w; p.fpsW += (r.fps || 0) * w; p.tgtW += (r.target || 0) * w; if (drop(r)) p.dropMins++; p.hitches += r.hitches || 0;
  if (r.mode === 'auto') p.auto++; for (const [lv, s] of Object.entries(r.levels || {})) p.levels[lv] = (p.levels[lv] || 0) + s;
  for (const c of r.changes || []) { if (LADDER.indexOf(c.to) > LADDER.indexOf(c.from)) p.downs++; else p.ups++; if (c.to && (p.lowest == null || LADDER.indexOf(c.to) > LADDER.indexOf(p.lowest))) p.lowest = c.to; }
  if (r.dev) p.dev = r.dev; if (r.cls) p.cls = r.cls; }
const players = [...P.values()].map(p => { const main = Object.entries(p.levels).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  return { ...p, main, fps: p.secs ? p.fpsW / p.secs : 0, target: p.secs ? p.tgtW / p.secs : 0, dropShare: p.dropMins / p.mins, reduced: !!main && main !== 'high' && p.auto > 0 }; });
const pct = (a, b) => (b ? Math.round(a / b * 100) : 0) + '%', n = players.length;
const auto = players.filter(p => p.auto > 0), withDrops = players.filter(p => p.dropMins > 0), oftenDrops = players.filter(p => p.dropShare >= 0.2), reduced = auto.filter(p => p.reduced);
if (JSON_OUT) { console.log(JSON.stringify({ days: DAYS, reports: rows.length, players }, null, 1)); process.exit(0); }
console.log(`Players' performance, last ${DAYS} days (${DIR})`);
console.log(`${rows.length} minute reports from ${n} players (${Math.round(rows.reduce((a, r) => a + (r.secs || 60), 0) / 3600 * 10) / 10} hours of play)\n`);
console.log(`Frame-rate drops:   ${withDrops.length} of ${n} players (${pct(withDrops.length, n)}) had at least one minute with drops; ${oftenDrops.length} (${pct(oftenDrops.length, n)}) in 20 % or more of their minutes`);
console.log(`Graphics reduced:   ${reduced.length} of ${auto.length} players on Auto (${pct(reduced.length, auto.length)}) ran mostly below High; ${auto.filter(p => p.downs).length} had Auto step down at least once`);
console.log(`Picked by hand:     ${n - auto.length} players never on Auto\n`);
console.log('Where Auto settled (each player\'s most-used level):');
for (const lv of LADDER) { const k = auto.filter(p => p.main === lv).length; if (k) console.log(`  ${NAME[lv].padEnd(24)} ${String(k).padStart(4)}  ${pct(k, auto.length)}`); }
const byGpu = new Map(); for (const p of players) { const g = (p.dev?.gpu || 'unknown').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60); const e = byGpu.get(g) || { n: 0, fps: 0, tgt: 0, red: 0 }; e.n++; e.fps += p.fps; e.tgt += p.target; e.red += p.reduced ? 1 : 0; byGpu.set(g, e); }
console.log('\nBy graphics chip (players, average fps / target, how many reduced):');
for (const [g, e] of [...byGpu].sort((a, b) => b[1].n - a[1].n).slice(0, 15)) console.log(`  ${g.padEnd(60)} ${String(e.n).padStart(3)}  ${(e.fps / e.n).toFixed(0).padStart(3)} / ${(e.tgt / e.n).toFixed(0)}  ${e.red} reduced`);
console.log('\nPlayers with the most drops:');
console.log('  player        class     minutes  fps/target  drop minutes  main level              steps down/up  hitches  chip');
for (const p of [...players].sort((a, b) => b.dropShare - a.dropShare || b.mins - a.mins).slice(0, 20))
  console.log(`  ${p.id.padEnd(13)} ${(p.cls || '?').padEnd(9)} ${String(p.mins).padStart(7)}  ${p.fps.toFixed(0).padStart(4)} / ${p.target.toFixed(0).padEnd(3)}  ${pct(p.dropMins, p.mins).padStart(12)}  ${(NAME[p.main] || '-').padEnd(22)}  ${String(p.downs).padStart(5)} / ${String(p.ups).padEnd(5)}  ${String(p.hitches).padStart(7)}  ${(p.dev?.gpu || '?').replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 40)}`);
