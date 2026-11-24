// npm run balance — compares the four archer tree skills at each tree level (docs/archer-paths.md §4).
// For each skill: an archer of a fitting level with a normal bow of that level fights for 12 s,
// casting the skill whenever cooldown and mana allow and shooting otherwise, once at one tough enemy
// and once at a pack of four. Enemies are held still and don't fight back, so only the archer's
// output is measured. Mastery is off, so each skill is judged on its own.
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, aimOf, maxRank } from '../shared/skills.js';
import { genItem } from '../shared/items.js';
import { ENEMY_GROW } from '../shared/sim/common.js';

const SECONDS = 12, RUNS = 6;

function fight(s, lvl, rank, pack) {
  const S = ACTIVE[s], sim = new Sim();
  const paths = Object.fromEntries(PATH_LEVELS.filter(l => l <= S.path).map(l => [l, S.el]));
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: lvl, tree: 1, paths, skills: { power: 1 } });
  p.skills[s] = rank; p.mastery = [];
  p.equip.weapon = genItem(lvl, { base: 'bow', rarity: 0 }); sim.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
  const tmpl = [...sim.ents.values()].find(e => e.kind !== 'player' && !e.def.elite);
  for (const e of sim.ents.values()) if (e.kind !== 'player') sim.ents.delete(e.id);
  // skills used up close (Frost Nova, and Flame Vault as an escape) are measured with the enemies close by
  const n = pack ? 4 : 1, foes = [], near = S.kind === 'selfAoe' || S.kind === 'vault', d0 = near ? 2.5 : 7;
  for (let i = 0; i < n; i++) {
    const e = { ...tmpl, id: 'f' + i, hitQ: [], fx: null, path: [], level: lvl, armor: ENEMY_GROW.armor * lvl };
    Object.assign(e, { x: p.x + d0 + (i % 2) * 1.1, z: p.z + Math.floor(i / 2) * 1.1, hp: 1e6, maxHp: 1e6, aggro: null, atkCd: 99, wanderT: 99, returning: false });
    e.home = { x: e.x, z: e.z }; sim.ents.set(e.id, e); foes.push(e);
  }
  let frozen = 0, chilled = 0;
  for (let i = 0; i < SECONDS / TICK; i++) {
    p.hp = p.maxHp;
    for (const f of foes) { f.atkCd = 99; f.aggro = null; f.path = []; f.wanderT = 99; f.returning = false; f.x = f.home.x; f.z = f.home.z; }
    const ready = !(p.cds[s] > 0) && p.mp >= S.mana && !p.skill && !p.leap && !(S.kind === 'buff' && p.buffs.some(b => b.s === s));
    if (ready) {
      const t = foes[0], aim = aimOf(s);
      const away = S.kind === 'vault' ? { x: p.x - 8, z: p.z } : t; // vault away from the pack, leaving fire under it
      sim.handle('p1', aim === 'self' ? { t: 'cast', s } : aim === 'ground' ? { t: 'cast', s, x: away.x, z: away.z } : { t: 'cast', s, id: t.id });
      if (S.kind === 'vault') { sim.tick(TICK); p.leap = null; p.x = away.x + 8; } // and come back, so the next vault starts by the pack again
    } else if (!p.target && !p.skill) sim.handle('p1', { t: 'attack', id: foes[0].id });
    sim.tick(TICK); sim.snapshot();
    for (const f of foes) { if (f.fx?.frz > 0) frozen += TICK; else if (f.fx?.chill) chilled += TICK * f.fx.chill.k; }
  }
  return { dmg: foes.reduce((a, f) => a + (1e6 - f.hp), 0) / SECONDS, frozen, chilled };
}

const avg = (s, lvl, rank, pack) => { const r = { dmg: 0, frozen: 0, chilled: 0 }; for (let i = 0; i < RUNS; i++) { const f = fight(s, lvl, rank, pack); for (const k in r) r[k] += f[k] / RUNS; } return r; };
// Seconds of control are worth damage: a frozen enemy for a second is worth about a second of its
// damage not taken; valued here as 60% of the archer's own basic damage per second, chill pro rata.
// (Toxic Bloom's Weak counted a fifth until 24 Nov 2026, when Plague Swarm replaced it.)
const out = [];
for (const L of PATH_LEVELS) {
  const lvl = Math.max(L, Math.min(20, L + 2)), base = avg('power', lvl, 1, false).dmg;
  console.log(`\nLevel ${L} (archer level ${lvl}, normal bow; basic dps with Power Shot ≈ ${base.toFixed(1)})`);
  console.log('skill'.padEnd(18), 'rank', ' single', '   pack', ' control', '  score');
  for (const el of ['fire', 'lightning', 'poison', 'frost']) {
    const s = PATHS[L][el];
    for (const rank of [1, Math.min(maxRank(s), 1 + lvl - L)]) {
      const one = avg(s, lvl, rank, false), four = avg(s, lvl, rank, true);
      const control = (four.frozen + four.chilled) / SECONDS * base * 0.6;
      const score = (one.dmg + four.dmg) / 2 + control;
      out.push({ L, s, rank, score });
      console.log(ACTIVE[s].name.padEnd(18), String(rank).padStart(4), one.dmg.toFixed(1).padStart(7), four.dmg.toFixed(1).padStart(7), control.toFixed(1).padStart(8), score.toFixed(1).padStart(7));
    }
  }
}
export default out;
