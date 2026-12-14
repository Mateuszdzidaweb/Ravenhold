// npm run check:skills — casts every archer skill the way the client's hotbar does (castBar in src/main.js): self skills send
// nothing, ground skills send the clicked enemy's position, enemy skills send its id. Then checks that
// each skill visibly did something.
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, ROOT_SKILL, aimOf } from '../shared/skills.js';
const rows = [];
for (const s of ['power', 'heavy', ...PATH_LEVELS.flatMap(l => Object.values(PATHS[l]))]) {   // (both classes' trees since 26 Nov 2026: each skill cast by its own class)
  const S = ACTIVE[s], cls = S.cls, el = S.el || (cls === 'warrior' ? 'bulwark' : 'fire');
  const sim = new Sim();
  const paths = Object.fromEntries(PATH_LEVELS.map(l => [l, el]));
  const p = sim.addPlayer('p1', 'T', 0, cls, { cls, name: 'T', look: 0, level: 20, tree: 1, paths, skills: { [ROOT_SKILL[cls]]: 1 } });
  p.mastery = []; // judge the skill on its own, without the element's mastery
  const tmpl = [...sim.ents.values()].find(e => e.kind !== 'player' && !e.def.elite);
  for (const e of sim.ents.values()) if (e.kind !== 'player') sim.ents.delete(e.id);
  // 4 m off, or within reach of a short sweep round you (Cleave 3 m, Whirlwind 3.6: until 14 Dec 2026 they only seemed to hit,
  // because the creatures re-scaled to the tester's level and their life with it)
  const off = S.kind === 'selfAoe' && S.radius < 4 ? S.radius - 1.4 : 4;
  const foes = [0, 1, 2].map(i => { const e = { ...tmpl, id: 'f' + i, hitQ: [], fx: null, path: [] }; Object.assign(e, { x: p.x + off + i * 0.9, z: p.z + (i - 1) * 0.9, hp: 20000, maxHp: 20000, aggro: null, atkCd: 99, wanderT: 99, returning: false }); e.home = { x: e.x, z: e.z }; sim.ents.set(e.id, e); return e; });
  const aim = aimOf(s), t = foes[0];
  p.rot = Math.atan2(t.x - p.x, t.z - p.z);   // facing them (Cleave sweeps only in front)
  const msg = aim === 'self' ? { t: 'cast', s } : aim === 'ground' ? { t: 'cast', s, x: t.x, z: t.z } : { t: 'cast', s, id: t.id };
  const x0 = p.x, z0 = p.z, ev = {}; let err = null, buffed = false, statuses = 0;
  try {
    sim.handle('p1', msg);
    for (let i = 0; i < 20 * 4; i++) { // 4 s, enemies held still, nobody else acting
      for (const f of foes) { f.atkCd = 99; f.aggro = null; f.path = []; f.wanderT = 99; f.returning = false; f.x = f.home.x; f.z = f.home.z; } // held in place
      if (p.buffs.length) buffed = true;
      sim.tick(TICK);
      for (const f of foes) if (f.fx && (f.fx.ign || f.fx.psn || f.fx.chill || f.fx.frz > 0 || f.fx.mark > 0)) statuses++;
      for (const e of sim.snapshot().ev) if (e.e !== 'aggro') ev[e.e] = (ev[e.e] || 0) + 1;
    }
  } catch (e) { err = e.message; }
  const dmg = foes.reduce((a, f) => a + (20000 - f.hp), 0), moved = Math.hypot(p.x - x0, p.z - z0);
  const works = !err && (dmg > 0 || buffed || moved > 2) && ev.skill;
  rows.push([s.padEnd(10), S.name.padEnd(17), aim.padEnd(6), String(Math.round(dmg)).padStart(5), (statuses ? 'statuses ' : '') + (buffed ? 'buff ' : '') + (moved > 2 ? `moved ${moved.toFixed(1)}m ` : '') + Object.keys(ev).filter(k => !['hit', 'xp', 'skill'].includes(k)).join(','), works ? 'OK' : 'BROKEN ' + (err || '')]);
}
for (const r of rows) console.log(r.join('  '));
const broken = rows.filter(r => r[5] !== 'OK').length; console.log(broken ? `${broken} skill(s) did nothing` : 'all skills did something'); process.exit(broken ? 1 : 0);
