// npm run check:enemies — creatures' own skills (ENEMY_SKILL in shared/bestiary.js, shared/sim/enemy-skills.js),
// headless, in an open clearing on the main map: each kind casts at a player, its red shape comes before the blow, a
// player standing in it is hit and gets its status (stunned, frozen, chilled, burning, poisoned, knocked back), a
// player who rolls out at the warning takes nothing; then the rules: a creature's stun and freeze are real but short
// with immunity after, a stunned player can't roll or walk, and a player's own stun (PvP) still only chills.
import { Sim, TICK } from '../shared/sim.js';
import { ENEMY_SKILL } from '../shared/bestiary.js';
import { PLAYER_CC } from '../shared/sim/combat/statuses.js';
import { chooseSkill, pursue } from '../shared/sim/enemy-tactics.js';
import { createCombatMotion } from '../src/render/enemy-motion.js';
import { landBlow, windUp } from '../shared/sim/bosses/blows.js';
import { aimIcicles } from '../shared/sim/bosses/colossus.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

const AT = { x: 132, z: -70 }; // the open ground north of the old graveyard

// only skill j ready (the others far off), no gap
const only = (e, j) => {
  e.sk = {
    cd: ENEMY_SKILL[e.kind].map((K, index) => (index === j ? 0 : 999)),
    cast: null,
    gap: 0,
    raged: ENEMY_SKILL[e.kind][j].sh !== 'rage',
  };
};

function fresh(kind, d, a = 0, j = 0) {
  const sim = new Sim();
  for (const entity of sim.ents.values()) {
    if (entity.kind !== 'player' && Math.hypot(entity.x - AT.x, entity.z - AT.z) < 45) {
      entity.hp = 0;
      entity.respawnT = 1e9;
    }
  }
  const p = sim.addPlayer('p1', 'Hero', 0, 'archer', null);
  p.level = 10;
  sim.recalc(p);
  p.hp = p.maxHp;
  Object.assign(p, { zone: 'town', x: AT.x, z: AT.z, path: [] });
  const e = sim.spawnEnemy({
    kind,
    x: AT.x + Math.sin(a) * d,
    z: AT.z + Math.cos(a) * d,
    lvl: [10, 10],
    pack: 'check~' + kind,
  });
  e.aggro = p.id;
  only(e, j);
  return { sim, p, e };
}

const at = K => Math.max((K.min || 0) + 0.3, at0(K));

const at0 = K => {
  if (K.sh === 'back') return 1.4;
  if (K.sh === 'barrage') return Math.max(K.min || 0, 3) + 0.5;
  if (K.sh === 'line' && K.on?.pull) return Math.max(K.min || 0, 3) + 0.5;
  if (K.sh === 'lunge' || K.sh === 'bolt') return Math.max(K.min || 0, 3.5) + 0.3;
  if (K.sh === 'circle' || K.sh === 'pool') return Math.max(K.min || 0, 3) + 0.2;
  return K.sh === 'howl' ? 3 : Math.min(K.range - 0.4, 1.8);
};

for (const [kind, value] of Object.entries(ENEMY_SKILL)) {
  for (const [index, K] of value.entries()) {
    if (K.sh === 'passive') continue;
    if (K.sh === 'rage') {
      // a rage: once, below its share of life, it swings and runs faster
      const { sim, p, e } = fresh(kind, 1.5, 0, index);
      e.hp = e.maxHp * (K.below - 0.1);
      let raged = false;
      for (let index = 0; index < 2 / TICK; index++) {
        sim.tick(TICK);
        for (const event of sim.events) {
          if (event.e === 'rage' && event.id === e.id) raged = true;
        }
        sim.events.length = 0;
        p.hp = p.maxHp;
      }
      ok(
        raged && e.rageT > 0 && e.atkMul === K.atk,
        `${kind} (${K.n}): rages below ${K.below * 100}% of its life`,
        `rageT ${e.rageT?.toFixed(1)}`,
      );
      continue;
    }
    if (K.sh === 'back') {
      // a step back: you close in, it gets away
      const { sim, p, e } = fresh(kind, at(K), 0, index);
      let went = false;
      let d = 0;
      for (let index = 0; index < 1.5 / TICK; index++) {
        sim.tick(TICK);
        for (const event of sim.events) {
          if (event.e === 'eskill' && event.id === e.id && event.sh === 'back') went = true;
        }
        sim.events.length = 0;
        p.hp = p.maxHp;
        e.atkCd = 9;
        d = Math.max(d, Math.hypot(e.x - p.x, e.z - p.z));
      }
      ok(went && d > at(K) + 2.5, `${kind} (${K.n}): steps back out of reach`, `now ${d.toFixed(1)} m away`);
      continue;
    }
    // 1. standing in it
    {
      const { sim, p, e } = fresh(kind, at(K), 0, index);
      const distance = Math.hypot(e.x - p.x, e.z - p.z);
      let warnT = null;
      let hitT = null;
      let hurtAfterWarn = 0;
      let got = new Set();
      let knocked = false;
      let i = 0;
      for (; i < 6 / TICK; i++) {
        const h0 = p.hp;
        sim.tick(TICK);
        for (const event of sim.events) {
          if (event.e === 'eskill' && event.id === e.id && warnT == null) warnT = i;
          if ((event.e === 'eboom' || event.e === 'howl') && event.id === e.id && hitT == null) hitT = i;
          if (event.e === 'knock' && event.id === p.id) knocked = true;
          if (event.e === 'knock' && event.id === p.id && event.pull) got.add('pull');
          if (event.e === 'iceshard' && event.id === e.id && event.b && hitT == null) hitT = i;
        }
        sim.events.length = 0;
        if (warnT != null && p.hp < h0) hurtAfterWarn++;
        const f = p.fx || {};
        if (f.stun > 0) got.add('stun');
        if (f.frz > 0) got.add('frz');
        if (f.chill) got.add('chill');
        if (f.ign) got.add('ign');
        if (f.psn) got.add('psn');
        if (knocked) got.add('knock');
        p.hp = p.maxHp;
        if (hitT != null && i > hitT + 1.5 / TICK) break;
      }
      const want = Object.keys(K.on || {})
        .filter(key => key !== 'frzChilled')
        .map(key => key);
      if (K.sh === 'howl') {
        ok(
          warnT != null && hitT > warnT && e.atkMul === K.atk,
          `${kind} (${K.n}): howls after its warning, and its pack swings faster`,
          `atkMul ${e.atkMul}`,
        );
      } else {
        ok(
          warnT != null && hitT != null && hitT - warnT >= Math.round(K.w / TICK) - 1 && want.every(k => got.has(k)),
          `${kind} (${K.n}): warns ${K.w} s ahead, then catches you standing there: ${want.join(', ') || 'a hit'}`,
          `landed ${hitT == null ? '-' : ((hitT - warnT) * TICK).toFixed(2)} s after the warning; got ${
            [...got].join(',') || 'nothing'
          }`,
        );
      }
    }
    // (a barrage's other circles fall round you: rolling out of one can roll into another)
    if (K.sh === 'howl' || K.sh === 'barrage') continue;
    // 2. rolling out at the warning
    {
      const { sim, p, e } = fresh(kind, at(K), 0, index);
      let warned = false;
      let hurt = 0;
      let statuses = false;
      for (let index = 0; index < 4 / TICK; index++) {
        const h0 = p.hp;
        sim.tick(TICK);
        for (const event of sim.events) {
          if (event.e === 'eskill' && event.id === e.id && !warned) {
            warned = true;
            const angle = Math.atan2(p.x - e.x, p.z - e.z);
            const side = K.sh === 'lunge' || K.sh === 'line' || K.sh === 'bolt' ? Math.PI / 2 : 0;
            p.st = p.maxSt;
            sim.startRoll(p, p.x + Math.sin(angle + side) * 4, p.z + Math.cos(angle + side) * 4);
          }
        }
        sim.events.length = 0;
        // (no plain swings in this test)
        if (warned) {
          if (p.hp < h0 && !(p.fx?.ign || p.fx?.psn)) hurt += h0 - p.hp;
          if (p.fx?.stun > 0 || p.fx?.frz > 0 || p.fx?.ign || p.fx?.psn) statuses = true;
          e.atkCd = 9;
        }
        p.hp = p.maxHp;
      }
      ok(
        warned && hurt === 0 && !statuses,
        `${kind}: rolling out at the warning dodges it`,
        `hurt ${Math.round(hurt)}${statuses ? ', got a status' : ''}`,
      );
    }
  }
}

// the rules
{
  const { sim, p, e } = fresh('cave_bear', 2);
  e.sk = { cd: [999, 999, 999], cast: null, gap: 0, raged: true };
  sim.stun(p, 5, e);
  ok(
    p.fx.stun > 0 && p.fx.stun <= PLAYER_CC.stun,
    `a creature's stun on a player is real and at most ${PLAYER_CC.stun} s`,
    `${p.fx.stun}`,
  );
  const x0 = p.x;
  p.st = p.maxSt;
  sim.startRoll(p, p.x + 5, p.z);
  sim.tick(TICK);
  ok(!p.roll && p.state === 'stunned' && p.x === x0, 'stunned: no rolling and no walking');
  for (let index = 0; index < 1.5 / TICK; index++) {
    sim.tick(TICK);
  }
  sim.stun(p, 1, e);
  ok(!(p.fx.stun > 0), `no second stun within ${PLAYER_CC.immune} s`);
  sim.freeze(p, 1, e);
  ok(!(p.fx.frz > 0), 'nor a freeze straight after it');
  const q = sim.addPlayer('p2', 'Other', 0, 'warrior', null);
  q.zone = 'town';
  Object.assign(q, { x: AT.x + 1, z: AT.z });
  sim.stun(q, 1, p);
  ok(!(q.fx?.stun > 0) && !!q.fx?.chill, "a player's stun on a player (PvP) only chills, as before");
  sim.freeze(q, 1, p);
  ok(!(q.fx?.frz > 0), "a player's freeze on a player (PvP) only chills, as before");
  const r = sim.addPlayer('p3', 'Third', 0, 'archer', null);
  r.zone = 'town';
  Object.assign(r, { x: AT.x - 1, z: AT.z });
  r.S.res = { ...(r.S.res || {}), frost: 50 };
  sim.freeze(r, 1.2, e);
  ok(Math.abs(r.fx.frz - 0.6) < 0.01, 'Frost Resistance shortens a freeze', `${r.fx.frz}`);
}

// a pack takes turns: two Bone Wardens next to you, only one casts at a time
{
  const { sim, p, e } = fresh('skeleton_warden', 1.6);
  const e2 = sim.spawnEnemy({
    kind: 'skeleton_warden',
    x: AT.x - 1.6,
    z: AT.z,
    lvl: [10, 10],
    pack: 'check~skeleton_warden',
  });
  e2.aggro = p.id;
  only(e2, 0);
  let both = 0;
  for (let index = 0; index < 3 / TICK; index++) {
    sim.tick(TICK);
    sim.events.length = 0;
    p.hp = p.maxHp;
    if (e.sk?.cast && e2.sk?.cast) both++;
  }
  ok(both === 0, 'two creatures never cast at the same player at once');
}

{
  const { sim, e: wolf, p: player } = fresh('wolf', 4);
  player.nextLane = 0;
  const lanes = new Set();
  for (let index = 0; index < 3; index++) {
    const packmate = sim.spawnEnemy(wolf.spawn);
    pursue(sim, packmate, player, TICK);
    lanes.add(packmate.tactics.lane);
  }
  ok(lanes.size === 3, 'three attackers take different approach lanes');

  pursue(sim, wolf, player, TICK);
  wolf.tactics.lane = 0;
  sim.time += 0.5;
  player.x += 1;
  pursue(sim, wolf, player, 0.5);
  const destination = wolf.path.at(-1);
  ok(destination.x > player.x && destination.x < player.x + 1.1, 'short lead on a moving target');
  sim.resetEnemy(wolf);
  ok(!wolf.tactics, 'respawn clears the pursuit plan');
}

{
  const { sim, e: bandit, p: player } = fresh('bandit', 1.3);
  bandit.sk.cd.fill(99);
  sim.tickEnemy(bandit, TICK);
  const swing = sim.events.find(event => event.e === 'swing' && event.id === bandit.id);
  ok(swing?.contact === bandit.hitQ[0]?.t, 'animation uses the server contact time');
  bandit.tactics.stepUntil = sim.time + 1;
  const initial = bandit.x;
  sim.tickEnemy(bandit, TICK);
  ok(bandit.x === initial, 'no sidestep before the strike lands');
  bandit.hitQ.length = 0;
  sim.tickEnemy(bandit, TICK);
  const distance = Math.hypot(bandit.x - player.x, bandit.z - player.z);
  ok(bandit.x !== initial && Math.abs(distance - 1.3) < 0.001, 'melee recovery circles within reach');
}

{
  const { sim, e: archer, p: player } = fresh('skeleton_archer', 8);
  archer.sk.cd.fill(99);
  archer.swungAt = sim.time;
  archer.atkCd = 1;
  archer.bs = { lastShot: sim.time, stepUntil: sim.time + 0.5, side: 1 };
  const initial = archer.x;
  sim.tickEnemy(archer, TICK);
  ok(archer.x !== initial && !archer.bs.aim, 'archer can change shooting angle during recovery');
  archer.atkCd = 0;
  sim.tickEnemy(archer, TICK);
  const position = archer.x;
  sim.tickEnemy(archer, TICK);
  ok(archer.bs.aim && archer.x === position, 'archer plants feet to aim');
  player.hp = 0;
  sim.tickEnemy(archer, TICK);
  ok(!archer.aggro && !archer.bs, 'dead target clears ranged intent');
}

{
  const skills = [
    { sh: 'cone', range: 3 },
    { sh: 'back', range: 3 },
  ];
  const enemy = { sk: { cd: [0, 0] }, def: {}, hp: 10, maxHp: 100 };
  ok(chooseSkill(enemy, skills, 1, true) === 1, 'only retreat is allowed during another warning');
  enemy.sk.cd[1] = 4;
  ok(chooseSkill(enemy, skills, 1, true) === -1, 'recovery respects cooldowns');
  ok(chooseSkill(enemy, skills, 5, false) === -1, 'no casts outside reach');
}

{
  const motion = createCombatMotion();
  const body = { position: { y: 0 }, rotation: { x: 0, y: 0, z: 0 } };
  motion.begin({ sh: 'lunge', leap: true, t: 0.6 });
  motion.update(body, 1.5, 0.4, true);
  ok(body.position.y < 0, 'leap gathers low during its warning');
  body.position.y = 0;
  motion.update(body, 1.5, 0.37, true);
  ok(body.position.y > 0, 'leap lifts the model after commitment');
  motion.clear();
  body.position.y = 0;
  motion.update(body, 1.5, TICK, true);
  ok(body.position.y === 0, 'interruption clears the pose');
}

{
  const sim = new Sim();
  const boss = sim.spawnEnemy({ kind: 'hollow_king', x: 134, z: -70, lvl: [10, 10] });
  boss.bs = {};
  windUp(sim, boss, AT, { move: 'slam', radius: 3.4, warning: 1.1 });
  const warning = sim.events.at(-1);
  const cast = boss.bs.cast;
  ok(warning.at[0][0] === AT.x && warning.r === cast.r && warning.t === cast.t, 'slam locks its warning');
  const player = { ...AT, zone: boss.zone, hp: 100, id: 'inside' };
  sim.targets = [player, { ...player, x: AT.x + 5, id: 'outside' }];
  const hits = [];
  sim.damage = victim => hits.push(victim.id);
  cast.at.push([AT.x + 1, AT.z]);
  landBlow(sim, boss, 1.7);
  ok(hits.join() === 'inside' && !boss.bs.cast, 'overlapping slams hit once and spare players outside');
  for (let trial = 0; trial < 20; trial++) {
    const points = aimIcicles(boss, AT, 1.7);
    const safe = points.every(([x, z], index) =>
      points.slice(index + 1).every(([otherX, otherZ]) => Math.hypot(x - otherX, z - otherZ) > 3.4),
    );
    if (!safe) throw new Error('Overlapping icicles');
  }
  for (const move of ['slam', 'charge', 'sweep', 'nova', 'candles', 'summon']) {
    const motion = createCombatMotion();
    const model = { position: { y: 0 }, rotation: { x: 0, y: 0, z: 0 } };
    motion.begin({ e: move, t: 1 });
    motion.update(model, 2, 0.5, false);
    ok(Math.abs(model.position.y) + Math.abs(model.rotation.y) > 0, move + ' has a windup');
  }
}

console.log(bad ? `\n${bad} FAILED` : '\nall ok');
process.exit(bad ? 1 : 0);
