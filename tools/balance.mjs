// npm run balance — compares the four archer tree skills at each tree level (docs/archer-paths.md §4).
// For each skill: an archer of a fitting level with a normal bow of that level fights for 12 s,
// casting the skill whenever cooldown and mana allow and shooting otherwise, once at one tough enemy
// and once at a pack of four. Enemies are held still and don't fight back, so only the archer's
// output is measured. Mastery is off, so each skill is judged on its own.
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, aimOf } from '../shared/skills.js';
import { genItem } from '../shared/items.js';
import { ENEMY_GROW } from '../shared/sim/creature-growth.js';

const SECONDS = 12;
const RUNS = 6;

function fight(s, lvl, rank, pack) {
  const skill = ACTIVE[s];
  const sim = new Sim();
  const paths = Object.fromEntries(
    PATH_LEVELS.filter(pathLevel => pathLevel <= skill.path).map(pathLevel => [pathLevel, skill.el]),
  );
  const player = sim.addPlayer('p1', 'T', 0, 'archer', {
    cls: 'archer',
    name: 'T',
    look: 0,
    level: lvl,
    tree: 1,
    paths,
    skills: { power: 1 },
  });
  player.skills[s] = rank;
  player.mastery = [];
  player.equip.weapon = genItem(lvl, { base: 'bow', rarity: 0 });
  sim.recalc(player);
  player.hp = player.maxHp;
  player.mp = player.maxMp;
  const tmpl = [...sim.ents.values()].find(entity => entity.kind !== 'player' && !entity.def.elite);
  for (const entity of sim.ents.values()) {
    if (entity.kind !== 'player') sim.ents.delete(entity.id);
  }
  // skills used up close (Frost Nova, and Flame Vault as an escape) are measured with the enemies close by
  const n = pack ? 4 : 1;
  const foes = [];
  const near = skill.kind === 'selfAoe' || skill.kind === 'vault';
  const d0 = near ? 2.5 : 7;
  for (let index = 0; index < n; index++) {
    const e = { ...tmpl, id: 'f' + index, hitQ: [], fx: null, path: [], level: lvl, armor: ENEMY_GROW.armor * lvl };
    Object.assign(e, {
      x: player.x + d0 + (index % 2) * 1.1,
      z: player.z + Math.floor(index / 2) * 1.1,
      hp: 1e6,
      maxHp: 1e6,
      aggro: null,
      atkCd: 99,
      wanderT: 99,
      returning: false,
    });
    e.home = { x: e.x, z: e.z };
    sim.ents.set(e.id, e);
    foes.push(e);
  }
  let frozen = 0;
  let chilled = 0;
  for (let index = 0; index < SECONDS / TICK; index++) {
    player.hp = player.maxHp;
    for (const foe of foes) {
      foe.atkCd = 99;
      foe.aggro = null;
      foe.path = [];
      foe.wanderT = 99;
      foe.returning = false;
      foe.x = foe.home.x;
      foe.z = foe.home.z;
    }
    const ready =
      !(player.cds[s] > 0) &&
      player.mp >= skill.mana &&
      !player.skill &&
      !player.leap &&
      !(skill.kind === 'buff' && player.buffs.some(buff => buff.s === s));
    if (ready) {
      const foe = foes[0];
      const aim = aimOf(s);
      // vault away from the pack, leaving fire under it
      const away = skill.kind === 'vault' ? { x: player.x - 8, z: player.z } : foe;
      sim.handle(
        'p1',
        aim === 'self'
          ? { t: 'cast', s }
          : aim === 'ground'
          ? { t: 'cast', s, x: away.x, z: away.z }
          : { t: 'cast', s, id: foe.id },
      );
      // and come back, so the next vault starts by the pack again
      if (skill.kind === 'vault') {
        sim.tick(TICK);
        player.leap = null;
        player.x = away.x + 8;
      }
    } else if (!player.target && !player.skill) sim.handle('p1', { t: 'attack', id: foes[0].id });
    sim.tick(TICK);
    sim.snapshot();
    for (const foe of foes) {
      if (foe.fx?.frz > 0) {
        frozen += TICK;
      } else if (foe.fx?.chill) chilled += TICK * foe.fx.chill.k;
    }
  }
  return { dmg: foes.reduce((a, f) => a + (1e6 - f.hp), 0) / SECONDS, frozen, chilled };
}

const avg = (s, lvl, rank, pack) => {
  const r = { dmg: 0, frozen: 0, chilled: 0 };
  for (let index = 0; index < RUNS; index++) {
    const f = fight(s, lvl, rank, pack);
    for (const key in r) {
      r[key] += f[key] / RUNS;
    }
  }
  return r;
};

// Seconds of control are worth damage: a frozen enemy for a second is worth about a second of its damage not taken;
// valued here as 60% of the archer's own basic damage per second, chill pro rata. (Toxic Bloom's Weak counted a fifth
// until, when Plague Swarm replaced it.)
const out = [];

for (const pathLevel of PATH_LEVELS) {
  const lvl = Math.max(pathLevel, Math.min(20, pathLevel + 2));
  const base = avg('power', lvl, 1, false).dmg;
  console.log(`\nLevel ${pathLevel} (archer level ${lvl}, normal bow; basic dps with Power Shot ≈ ${base.toFixed(1)})`);
  console.log('skill'.padEnd(18), 'rank', ' single', '   pack', ' control', '  score');
  for (const el of ['fire', 'lightning', 'poison', 'frost']) {
    const s = PATHS[pathLevel][el];
    for (const rank of [1, Math.min(10, 1 + lvl - pathLevel)]) {
      const one = avg(s, lvl, rank, false);
      const four = avg(s, lvl, rank, true);
      const control = ((four.frozen + four.chilled) / SECONDS) * base * 0.6;
      const score = (one.dmg + four.dmg) / 2 + control;
      out.push({ L: pathLevel, s, rank, score });
      console.log(
        ACTIVE[s].name.padEnd(18),
        String(rank).padStart(4),
        one.dmg.toFixed(1).padStart(7),
        four.dmg.toFixed(1).padStart(7),
        control.toFixed(1).padStart(8),
        score.toFixed(1).padStart(7),
      );
    }
  }
}

export default out;
