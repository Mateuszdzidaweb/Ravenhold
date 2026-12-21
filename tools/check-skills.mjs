// npm run check:skills — casts every archer skill the way the client's hotbar does (castBar in src/main.js): self
// skills send
// nothing, ground skills send the clicked enemy's position, enemy skills send its id. Then checks that
// each skill visibly did something.
import { Sim, TICK } from '../shared/sim.js';
import { ACTIVE, PATHS, PATH_LEVELS, ROOT_SKILL, aimOf } from '../shared/skills.js';
import assert from 'node:assert/strict';

function checkIceShotRange(rank) {
  const simulation = new Sim();
  const player = simulation.addPlayer('archer', 'Test', 0, 'archer');
  player.x = 0;
  player.z = 0;
  player.skills.iceshot = rank;
  simulation.recalc(player);
  const template = [...simulation.ents.values()].find(enemy => enemy.kind !== 'player' && !enemy.def.elite);

  function placeEnemy(id, offsetX, offsetZ) {
    const enemy = { ...template, id, x: offsetX, z: 8 + offsetZ, zone: player.zone, hp: 99999 };
    simulation.ents.set(id, enemy);
    return enemy;
  }

  const target = placeEnemy('primary', 0, 0);
  placeEnemy('side', 1.5, 0);
  placeEnemy('outsideSplash', 1.51, 0);
  placeEnemy('behind', 0, 3.5);
  placeEnemy('outsideReach', 0, 3.51);
  placeEnemy('insideFan', -1.43, 2.5);
  placeEnemy('outsideFan', 1.46, 2.5);
  placeEnemy('towardPlayer', 0, -1.51);
  simulation.fire(player, 'iceshot', target, null);
  const hits = new Set(player.hitQ.map(hit => hit.tid));
  for (const id of ['primary', 'side', 'behind', 'insideFan']) {
    assert(hits.has(id), 'Missing Ice Shot hit: ' + id);
  }
  for (const id of ['outsideSplash', 'outsideReach', 'outsideFan', 'towardPlayer']) {
    assert(!hits.has(id), 'Unexpected Ice Shot hit: ' + id);
  }
}

for (const rank of [1, 11, 20, 21]) {
  checkIceShotRange(rank);
}
assert.equal(ACTIVE.iceshot.share, 0.55);

const rows = [];

// (both classes' trees since each skill cast by its own class)
for (const s of ['power', 'heavy', ...PATH_LEVELS.flatMap(pathLevel => Object.values(PATHS[pathLevel]))]) {
  const skill = ACTIVE[s];
  const cls = skill.cls;
  const el = skill.el || (cls === 'warrior' ? 'bulwark' : 'fire');
  const sim = new Sim();
  const paths = Object.fromEntries(PATH_LEVELS.map(pathLevel => [pathLevel, el]));
  const p = sim.addPlayer('p1', 'T', 0, cls, {
    cls,
    name: 'T',
    look: 0,
    level: 20,
    tree: 1,
    paths,
    skills: { [ROOT_SKILL[cls]]: 1 },
  });
  p.mastery = []; // judge the skill on its own, without the element's mastery
  const tmpl = [...sim.ents.values()].find(entity => entity.kind !== 'player' && !entity.def.elite);
  for (const entity of sim.ents.values()) {
    if (entity.kind !== 'player') sim.ents.delete(entity.id);
  }
  // 4 m off, or within reach of a short sweep round you (Cleave 3 m, Whirlwind 3.6: they once only seemed
  // to hit, because the creatures re-scaled to the tester's level and their life with it)
  const off = skill.kind === 'selfAoe' && skill.radius < 4 ? skill.radius - 1.4 : 4;
  const foes = [0, 1, 2].map(i => {
    const e = { ...tmpl, id: 'f' + i, hitQ: [], fx: null, path: [] };
    Object.assign(e, {
      x: p.x + off + i * 0.9,
      z: p.z + (i - 1) * 0.9,
      hp: 20000,
      maxHp: 20000,
      aggro: null,
      atkCd: 99,
      wanderT: 99,
      returning: false,
    });
    e.home = { x: e.x, z: e.z };
    sim.ents.set(e.id, e);
    return e;
  });
  const aim = aimOf(s);
  const foe = foes[0];
  p.rot = Math.atan2(foe.x - p.x, foe.z - p.z); // facing them (Cleave sweeps only in front)
  let msg;
  if (aim === 'self') {
    msg = { t: 'cast', s };
  } else if (aim === 'ground') {
    msg = { t: 'cast', s, x: foe.x, z: foe.z };
  } else {
    msg = { t: 'cast', s, id: foe.id };
  }
  const x0 = p.x;
  const z0 = p.z;
  const eventCounts = {};
  let err = null;
  let buffed = false;
  let statuses = 0;
  try {
    sim.handle('p1', msg);
    // 4 s, enemies held still, nobody else acting
    for (let index = 0; index < 20 * 4; index++) {
      // held in place
      for (const foe of foes) {
        foe.atkCd = 99;
        foe.aggro = null;
        foe.path = [];
        foe.wanderT = 99;
        foe.returning = false;
        foe.x = foe.home.x;
        foe.z = foe.home.z;
      }
      if (p.buffs.length) buffed = true;
      sim.tick(TICK);
      for (const foe of foes) {
        if (foe.fx && (foe.fx.ign || foe.fx.psn || foe.fx.chill || foe.fx.frz > 0 || foe.fx.mark > 0)) {
          statuses++;
        }
      }
      for (const e of sim.snapshot().ev) {
        if (e.e !== 'aggro') eventCounts[e.e] = (eventCounts[e.e] || 0) + 1;
      }
    }
  } catch (error) {
    err = error.message;
  }
  const dmg = foes.reduce((a, f) => a + (20000 - f.hp), 0);
  const moved = Math.hypot(p.x - x0, p.z - z0);
  const works = !err && (dmg > 0 || buffed || moved > 2) && eventCounts.skill;
  rows.push([
    s.padEnd(10),
    skill.name.padEnd(17),
    aim.padEnd(6),
    String(Math.round(dmg)).padStart(5),
    (statuses ? 'statuses ' : '') +
      (buffed ? 'buff ' : '') +
      (moved > 2 ? `moved ${moved.toFixed(1)}m ` : '') +
      Object.keys(eventCounts)
        .filter(key => !['hit', 'xp', 'skill'].includes(key))
        .join(','),
    works ? 'OK' : 'BROKEN ' + (err || ''),
  ]);
}

for (const row of rows) {
  console.log(row.join('  '));
}
const broken = rows.filter(row => row[5] !== 'OK').length;
console.log(broken ? `${broken} skill(s) did nothing` : 'all skills did something');
process.exit(broken ? 1 : 0);
