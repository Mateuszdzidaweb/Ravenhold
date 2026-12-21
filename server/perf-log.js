// Players' performance reports: each game client sends a summary every minute of play (src/render/auto-quality.js:
// frame rate against its target, the slowest 1 % of frames, how often a frame came late, the game's and the graphics
// chip's time per frame, the graphics level it ran at and any changes Auto made), and its machine once a visit
// (graphics chip, cores, memory, screen, browser). One JSON line each in data/perf/<day>.jsonl, kept 60 days;
// tools/perf-report.mjs sums them up. Players are told apart by a hash of their account or guest character, never the
// name or save key itself. At most one report per 20 s per connection, numbers checked and clamped, strings cut short:
// a client can't fill the disk.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const LEVELS = new Set(['high', 'high1k', 'balanced', 'low', 'battery', 'minimum']);
const MODES = new Set(['auto', 'high', 'balanced', 'battery']);
const num = (v, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : null);
const str = (v, n) => (typeof v === 'string' ? v.slice(0, n).replace(/[\u0000-\u001f]/g, '') : null);

export function createPerfLog(dir, { keepDays = 60 } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex').slice(0, 12);
  const prune = () => {
    try {
      const cut = Date.now() - keepDays * 864e5;
      for (const f of fs.readdirSync(dir)) {
        if (/^\d{4}-\d\d-\d\d\.jsonl$/.test(f) && Date.parse(f.slice(0, 10)) < cut) {
          fs.unlinkSync(path.join(dir, f));
        }
      }
    } catch {}
  };
  prune();
  setInterval(prune, 864e5).unref();
  return {
    // ws: the connection (its last report time is kept on it); who: { owner, key, name, cls, level }; m: the client's
    // message
    record(ws, who, m) {
      const now = Date.now();
      if (now - (ws.perfAt || 0) < 20000) return;
      ws.perfAt = now;
      const level = {};
      if (m.levels && typeof m.levels === 'object') {
        for (const [key, v] of Object.entries(m.levels)) {
          if (LEVELS.has(key)) level[key] = num(v, 0, 3600);
        }
      }
      const changes = Array.isArray(m.changes)
        ? m.changes.slice(0, 20).map(change => ({
            s: num(change?.s, 0, 1e7),
            from: LEVELS.has(change?.from) ? change.from : null,
            to: LEVELS.has(change?.to) ? change.to : null,
            why: str(change?.why, 60),
          }))
        : [];
      const d =
        m.dev && typeof m.dev === 'object'
          ? {
              gpu: str(m.dev.gpu, 120),
              cores: num(m.dev.cores, 0, 256),
              mem: num(m.dev.mem, 0, 1024),
              dpr: num(m.dev.dpr, 0, 8),
              screen: Array.isArray(m.dev.screen) ? m.dev.screen.slice(0, 2).map(x => num(x, 0, 20000)) : null,
              win: Array.isArray(m.dev.win) ? m.dev.win.slice(0, 2).map(x => num(x, 0, 20000)) : null,
              timer: !!m.dev.timer,
              browser: str(m.dev.browser, 24),
              os: str(m.dev.os, 12),
            }
          : undefined;
      const line = {
        at: new Date(now).toISOString(),
        player: who.owner ? hash(who.owner) : null,
        char: who.key ? hash(who.key) : null,
        cls: str(who.cls, 10),
        lvl: num(who.level, 0, 1000),
        mode: MODES.has(m.mode) ? m.mode : null,
        level: LEVELS.has(m.level) ? m.level : null,
        fps: num(m.fps, 0, 1000),
        target: num(m.target, 0, 1000),
        speed: num(m.speed, 0, 5),
        late: num(m.late, 0, 1),
        low: num(m.low, 0, 1000),
        cpu: num(m.cpu, 0, 1000),
        gpu: num(m.gpu, 0, 1000),
        hitches: num(m.hitches, 0, 1e5),
        secs: num(m.secs, 0, 3600),
        levels: level,
        changes,
        zone: str(m.zone, 20),
        ...(d && { dev: d }),
      };
      fs.appendFile(path.join(dir, line.at.slice(0, 10) + '.jsonl'), JSON.stringify(line) + '\n', () => {});
    },
  };
}
