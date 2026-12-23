// npm run check:warrior — the warrior's skill tree (shared/skills.js WAYS, docs/warrior-paths.md), headless: the two
// paths' rules (order, the archer's elements refused, masteries, the level-20 picks), every warrior skill doing
// something, the stuns, the four buffs' numbers (Shield Wall's life and armour, War Cry's speed, Riposte's strike back,
// Unbreakable's reduction and regeneration), Execute's bonus and reset, Shield Charge's run, each of the ten warrior
// gems, class-aware gem drops, and a save coming back (an old-style warrior save refunded). Prints a line per check and
// fails if any is wrong.
import { Sim, TICK } from '../shared/sim.js';
import {
  ACTIVE,
  TALENT,
  PATHS,
  PATH_LEVELS,
  PASSIVES,
  MASTERY,
  MASTERY_PICKS,
  WAYS,
  WAY_ORDER,
  aimOf,
  canPickPath,
  masteries,
  maxRank,
  skillMult,
  pathEls,
} from '../shared/skills.js';
import {
  GEMS,
  SUNDER,
  CONCUSSION,
  AFTERSHOCK,
  gemFits,
  gemsFor,
  gemCls,
  genGem,
  genSocket,
  pickGem,
} from '../shared/gems.js';
import { genItem } from '../shared/items.js';

// the warrior skills' status chances off here, and a Shock's stun and charge: random burns and charged hits would blur
// the sums (check:status tests them)
// (Molten Rift's burn is its own, and checked)
for (const [key, skill] of Object.entries(ACTIVE)) {
  if (skill.cls === 'warrior' && skill.imbue && key !== 'rift') skill.imbue = null;
}
TALENT.shock.stun = 0;
TALENT.shock.next = 0;
let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

const near = (a, b, tol) => Math.abs(a - b) <= tol * Math.abs(b);
const W = Object.entries(ACTIVE).filter(([, A]) => A.cls === 'warrior');

ok(
  W.length === 19 &&
    WAY_ORDER.every(w => PATH_LEVELS.every(pathLevel => ACTIVE[PATHS[pathLevel][w]]?.cls === 'warrior')),
  'the warrior has a root and three paths of six: Bulwark, Fury and Earthbreaker',
  W.map(([s]) => s).join(','),
);

ok(
  pathEls('warrior').join() === 'bulwark,fury,quake' &&
    pathEls('archer').length === 4 &&
    MASTERY.bulwark?.stats &&
    MASTERY.fury?.stats &&
    MASTERY.quake?.stats,
  'his paths are Bulwark, Fury and Earthbreaker, each with a mastery of stats',
);

// What the player gives back to an enemy for a blow of 50: { riposte: 12 }.
function answersTo(sim, player, foe) {
  const answers = {};
  const { damage } = sim;
  sim.damage = function (target, amount, by, isCritical, source) {
    const before = target.hp;
    damage.call(this, target, amount, by, isCritical, source);
    if (target === foe) answers[source] = Math.round(before - target.hp);
  };
  sim.damage(player, 50, foe, false, 'atk');
  delete sim.damage;
  return answers;
}

const names = answers => Object.entries(answers).map(answer => answer.join(' ')).join(', ');

function setup(
  paths,
  skills = {},
  layout = [
    [0, 2],
    [0, 3.2],
    [2.2, 2],
  ],
) {
  const sim = new Sim();
  sim.scaleTo = () => {};
  sim.dev = true;
  const player = sim.addPlayer('p1', 'T', 0, 'warrior', {
    cls: 'warrior',
    name: 'T',
    look: 0,
    level: 20,
    tree: 3,
    paths,
    skills: { heavy: 1, ...skills },
  });
  player.mastery = masteries(player);
  sim.recalc(player);
  const tmpl = [...sim.ents.values()].find(entity => entity.kind !== 'player' && !entity.def.elite);
  for (const entity of sim.ents.values()) {
    if (entity.kind !== 'player') sim.ents.delete(entity.id);
  }
  const foes = layout.map(([dx, dz], index) => {
    const e = { ...tmpl, id: 'f' + index, hitQ: [], fx: null, path: [] };
    Object.assign(e, {
      x: player.x + dx,
      z: player.z + dz,
      hp: 1e7,
      maxHp: 1e7,
      aggro: null,
      atkCd: 99,
      wanderT: 99,
      returning: false,
      armor: 0,
      def: { ...tmpl.def },
      home: { x: player.x + dx, z: player.z + dz },
      level: 20,
    });
    sim.ents.set(e.id, e);
    return e;
  });
  const fix = () => {
    player.S.crit = 0;
    player.S.luckyHit = 0;
    player.S.frzOnHit = player.S.ignOnHit = player.S.psnOnHit = player.S.shockOnHit = 0;
    player.S.dmgMin = player.S.dmgMax = 100;
    player.mp = player.maxMp = 9999;
    player.S.manaRegen = 0;
    player.S.regen = 0;
    player.S.block = 0;
    player.S.evadeCh = 0;
    player.S.leg = null;
    player.S.lifeOnHit = 0;
    player.S.manaOnHit = 0;
    player.rot = 0;
  };
  const hold = () => {
    for (const foe of foes) {
      foe.atkCd = 99;
      foe.aggro = null;
      foe.path = [];
      if (!foe.held) {
        foe.x = foe.home.x;
        foe.z = foe.home.z;
      }
    }
  };
  // one cast, ticked through n seconds with the foes held: the events and the damage dealt to each foe
  const cast = (s, pos, secs = 2, keepHp = false, until = null) => {
    /* until: stop ticking early once it holds (a melee skill lands after a walk and a swing) */ fix();
    if (!keepHp) {
      for (const foe of foes) {
        foe.hp = foe.maxHp;
      }
    }
    const hp0 = foes.map(foe => foe.hp);
    player.cds = {};
    player.atkCd = 0;
    player.delayed = [];
    sim.zones.length = 0;
    const events = []; /* (nothing left over from the cast before: an eruption, a maul, molten ground) */
    sim.handle(
      'p1',
      pos
        ? typeof pos === 'string'
          ? { t: 'cast', s, id: pos }
          : { t: 'cast', s, x: pos.x, z: pos.z }
        : aimOf(s) === 'self'
        ? { t: 'cast', s }
        : { t: 'cast', s, id: 'f0' },
    );
    // (a melee skill waits for its target in range, then fires; after that no plain attacks)
    let fired = false;
    for (let index = 0; index < Math.round(secs / TICK); index++) {
      hold();
      if (!fired && !player.skill) fired = true;
      if (fired) {
        player.target = null;
        player.atkCd = 99;
      } else {
        player.atkCd = 0;
      }
      fix();
      sim.tick(TICK);
      for (const e of sim.snapshot().ev) {
        events.push(e);
      }
      if (until && until()) break;
    }
    return {
      ev: events,
      dmg: foes.map((foe, index) => hp0[index] - foe.hp),
      total: foes.reduce((a, f, i) => a + hp0[i] - f.hp, 0),
    };
  };
  const gem = (id, g = 3) => {
    const gem = genGem(id, g);
    sim.addToInv(player, gem);
    return player.inv.indexOf(gem);
  };
  const socket = (s, n) => {
    sim.addToInv(player, genSocket(n));
    sim.handle('p1', { t: 'gem', op: 'socket', s, i: player.inv.findIndex(x => x?.base === 'socket' + n) });
  };
  const set = (s, id, k = 0, g = 3) => {
    if (!(player.sockets?.[s] > k)) socket(s, k + 1);
    const i = gem(id, g);
    sim.handle('p1', { t: 'gem', op: 'set', s, i, k });
    fix();
  };
  const unset = (s, k = 0) => {
    sim.handle('p1', { t: 'gem', op: 'unset', s, k });
    fix();
  };
  return { sim, p: player, foes, fix, hold, cast, set, unset };
}

const BUL = Object.fromEntries(PATH_LEVELS.map(pathLevel => [pathLevel, 'bulwark']));
const FUR = Object.fromEntries(PATH_LEVELS.map(pathLevel => [pathLevel, 'fury']));
const QUA = Object.fromEntries(PATH_LEVELS.map(pathLevel => [pathLevel, 'quake']));
const WAYP = { bulwark: BUL, fury: FUR, quake: QUA };

// ---- the paths' rules
{
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'W', 0, 'warrior', null);
  player.level = 20;
  sim.recalc(player);
  ok(
    !canPickPath(player, 5, 'bulwark') && canPickPath(player, 2, 'bulwark') && !canPickPath(player, 2, 'fire'),
    "levels are taken in order, and the archer's elements are not his",
  );
  for (const [l, el] of [
    [2, 'bulwark'],
    [5, 'fury'],
    [8, 'bulwark'],
    [11, 'bulwark'],
    [15, 'fury'],
  ]) {
    sim.handle('p1', { t: 'path', lvl: l, el });
  }
  ok(
    player.skills.bash === 1 &&
      player.skills.leap === 1 &&
      player.skills.wall === 1 &&
      player.skills.riposte === 1 &&
      player.skills.execute === 1,
    'each pick learns its skill at rank 1',
    Object.keys(player.skills).join(','),
  );
  ok(
    player.mastery.includes('bulwark') && player.mastery.includes('fury'),
    'three Bulwark picks and two Fury picks master both',
    player.mastery.join(','),
  );
  player.mastery = ['bulwark'];
  sim.recalc(player);
  const hp1 = player.S.maxHp;
  const ar1 = player.S.armor;
  player.mastery = [];
  sim.recalc(player);
  const hp0 = player.S.maxHp;
  const ar0 = player.S.armor;
  player.mastery = masteries(player);
  sim.recalc(player);
  ok(
    near(hp1, hp0 * 1.1, 0.02) && near(ar1, ar0 * 1.15, 0.02),
    'Iron Constitution: 10% more life and 15% more armour, always',
    `${hp0} → ${hp1} life, ${ar0} → ${ar1} armour`,
  );
  ok(
    canPickPath(player, 20, 'bulwark') && !canPickPath(player, 20, 'fury'),
    'the level-20 skill needs three picks of its path',
  );
  sim.handle('p1', { t: 'path', lvl: 20, el: 'bulwark' });
  ok(
    player.skills.unbreakable === 1 && maxRank('unbreakable') === 21 && maxRank('heavy') === 21,
    'Unbreakable learned; warrior skills go to rank 10, M1 to M10, then P (21 steps)',
  );
  const saved = JSON.parse(JSON.stringify(sim.serialize(player)));
  const q = sim.addPlayer('p2', 'W', 0, 'warrior', saved);
  ok(
    JSON.stringify(q.paths) === JSON.stringify(player.paths) &&
      Object.keys(q.skills).sort().join() === Object.keys(player.skills).sort().join() &&
      q.mastery.join() === player.mastery.join(),
    'a save keeps his paths, skills and masteries',
  );
  const old = sim.addPlayer('p3', 'O', 0, 'warrior', {
    cls: 'warrior',
    name: 'O',
    look: 0,
    level: 6,
    skills: { heavy: 2, cleave: 3, slam: 1 },
    skillPts: 0,
  });
  ok(
    old.skills.heavy === 5 &&
      !old.skills.cleave &&
      !old.skills.slam &&
      old.skillPts === 4 &&
      Object.keys(old.paths).length === 0,
    'an old-style warrior save keeps Heavy Strike (rank 2 is rank 5 now) and has the rest refunded as points',
    `points ${old.skillPts}`,
  );
}

// ---- every warrior skill does something
for (const [s, A] of W) {
  const T = setup(WAYP[A.el] || BUL);
  const { p, foes, cast } = T;
  const x0 = p.x;
  const z0 = p.z;
  const r = cast(s, null, 2.5);
  const buffed = p.buffs.some(buff => buff.s === s);
  const moved = Math.hypot(p.x - x0, p.z - z0) > 1;
  ok(
    r.total > 0 || buffed || moved,
    `${A.name} (${A.el || 'root'}, ${A.kind}) does something`,
    `damage ${Math.round(r.total)}${buffed ? ', buffed' : ''}${
      moved ? ', moved ' + Math.hypot(p.x - x0, p.z - z0).toFixed(1) + ' m' : ''
    }`,
  );
}

// ---- stuns: Shield Bash, Ground Slam
{
  const T = setup(BUL, { bash: 10, slam: 10 });
  const { sim, p, foes, cast } = T;
  const foe = foes[0];
  cast('bash', null, 2, false, () => foe.fx?.stun > 0);
  for (let index = 0; index < 2; index++) {
    T.hold();
    sim.tick(TICK);
  }
  ok(
    foe.fx?.stun > 0.8 && foe.state === 'stunned',
    'Shield Bash stuns its target: it stands stunned',
    `stun ${foe.fx?.stun?.toFixed(2)} s, state ${foe.state}`,
  );
  const stun = foe.fx.stun;
  cast('bash', null, 1.2, true);
  ok(
    foe.fx.stunImm > 0 && !(foe.fx.stun > stun),
    'a second bash during the stun immunity does not stun again',
    `stun ${(foe.fx.stun || 0).toFixed(2)} s, immune ${foe.fx.stunImm.toFixed(1)} s`,
  );
  for (let index = 0; index < 20 * 5; index++) {
    T.hold();
    sim.tick(TICK);
  }
  ok(!(foe.fx?.stun > 0) && foe.state !== 'stunned', 'the stun wears off');
  const r = cast('slam', null, 0.5);
  ok(
    r.dmg.every(d => d > 0) && foes.every(foe => foe.fx?.stun > 0 || foe.fx?.stunImm > 0),
    'Ground Slam hits and staggers everyone around',
    foes.map(foe => (foe.fx?.stun || 0).toFixed(2)).join('/'),
  );
}

// ---- the buffs
{
  const T = setup(BUL, { wall: 10, riposte: 10, unbreakable: 10 });
  const { sim, p, foes, cast, fix } = T;
  const hp0 = p.maxHp;
  const ar0 = p.S.armor;
  p.hp = p.maxHp;
  cast('wall', null, 0.2);
  const wall = ACTIVE.wall;
  const k = 1 + wall.per * 4;
  // (percent bonuses add to the mastery's)
  const stats = MASTERY.bulwark.stats;
  const eA = (1 + stats.armorPct / 100 + Math.round(50 * k) / 100) / (1 + stats.armorPct / 100);
  const eL = (1 + stats.lifePct / 100 + Math.round(20 * k) / 100) / (1 + stats.lifePct / 100);
  ok(
    near(p.S.armor, ar0 * eA, 0.03) && near(p.maxHp, hp0 * eL, 0.02) && p.hp === p.maxHp,
    'Shield Wall: more armour and life, and the extra life comes with it',
    `armour ${ar0} → ${p.S.armor}, life ${hp0} → ${p.maxHp}`,
  );
  for (let index = 0; index < 20 * 9; index++) {
    T.hold();
    sim.tick(TICK);
  }
  ok(p.maxHp === hp0 && p.hp <= p.maxHp, 'and it goes when the buff ends');
  cast('riposte', null, 0.2);
  const foe = foes[0];
  const fh = foe.hp;
  sim.damage(p, 50, foe, false, 'atk');
  const back = sim.snapshot().ev.some(e => e.e === 'riposte');
  ok(fh - foe.hp > 0 && back, 'Riposte: a creature that hits him is struck back', `${Math.round(fh - foe.hp)} back`);
  const answers = answersTo(sim, p, foe);
  ok(answers.riposte > 0 && !answers.thorns, 'and only with his weapon, not with a share of the blow', names(answers));
  p.buffs = [];
  p.passives = [Object.keys(PASSIVES).find(id => PASSIVES[id].name === 'Thorns')];
  sim.recalc(p);
  const pricks = answersTo(sim, p, foe);
  ok(pricks.thorns > 0 && !pricks.riposte, 'Thorns: a share of the blow, and not his weapon', names(pricks));
  p.passives = [];
  // (a blow he survives either way)
  p.buffs = [];
  sim.recalc(p);
  fix();
  cast('unbreakable', null, 0.2);
  p.hp = p.maxHp;
  const h0 = p.hp;
  sim.damage(p, 300, foes[0], false, 'atk');
  const took = h0 - p.hp;
  p.hp = p.maxHp;
  p.buffs = [];
  sim.recalc(p);
  fix();
  sim.damage(p, 300, foes[0], false, 'atk');
  const took0 = p.maxHp - p.hp;
  ok(
    near(took, took0 * (1 - 0.4 * (1 + ACTIVE.unbreakable.per * 4)), 0.05),
    'Unbreakable: that much less damage taken',
    `${Math.round(took)} with, ${Math.round(took0)} without`,
  );
  cast('unbreakable', null, 0.2);
  p.hp = p.maxHp * 0.3;
  p.lastHurt = sim.time;
  const hb = p.hp;
  for (let index = 0; index < 20; index++) {
    T.hold();
    fix();
    sim.tick(TICK);
  }
  ok(p.hp - hb > p.maxHp * 0.03, 'and life comes back by the second', `+${Math.round(p.hp - hb)} in 1 s of ${p.maxHp}`);
}

{
  const T = setup(FUR, { warcry: 10, berserk: 10 });
  const { p, cast } = T;
  const aps0 = p.S.aps;
  const ms0 = p.S.ms;
  const dm0 = p.S.dmgMax;
  cast('warcry', null, 0.2);
  ok(
    p.S.aps > aps0 * 1.1 && p.S.ms > ms0 * 1.1 && p.S.dmgMax > dm0 * 1.15,
    'War Cry: harder hits, faster swings, faster feet',
    `aps ${aps0} → ${p.S.aps}, pace ${ms0} → ${p.S.ms}`,
  );
  p.buffs = [];
  T.sim.recalc(p);
  cast('berserk', null, 0.2);
  ok(
    p.S.aps > aps0 * 1.25 && p.S.dmgMax > dm0 * 1.4 && p.buffs.find(buff => buff.s === 'berserk')?.leech > 0,
    'Berserker Rage: half again the damage, a third faster, with leech',
    `aps ${p.S.aps}, dmg ${p.S.dmgMax}`,
  );
}

// ---- Execute and Shield Charge
{
  const T = setup(FUR, { execute: 1 });
  const { sim, p, foes, cast } = T;
  const foe = foes[0];
  const full = cast('execute', null, 1).dmg[0];
  foe.hp = foe.maxHp * 0.3;
  const h0 = foe.hp;
  const low = cast('execute', null, 1, true).dmg[0];
  ok(
    near(low, full * 2, 0.05),
    'Execute: double damage on an enemy under 35% life',
    `${Math.round(full)} → ${Math.round(low)}`,
  );
  foe.hp = 50;
  cast('execute', null, 1, true);
  ok(foe.hp <= 0 && !(p.cds.execute > 0), 'a kill with it ends its cooldown', `cd ${p.cds.execute}`);
}

{
  const T = setup(BUL, { charge: 10 }, [
    [0, 7],
    [0.4, 3.5],
    [3, 3],
  ]);
  const { sim, p, foes, cast } = T;
  const foe = foes[0];
  const x0 = p.x;
  const z0 = p.z;
  const r = cast('charge', null, 1.5);
  const distance = Math.hypot(p.x - foe.x, p.z - foe.z);
  ok(
    distance < 2 && r.dmg[0] > 0 && (foe.fx?.stun > 0 || foe.fx?.stunImm > 0),
    'Shield Charge: he runs to the enemy, hits it and stuns it',
    `${Math.hypot(p.x - x0, p.z - z0).toFixed(1)} m run, now ${distance.toFixed(1)} m away`,
  );
  ok(
    r.dmg[1] > 0 && near(r.dmg[1], r.dmg[0] * 0.5, 0.1) && r.dmg[2] === 0,
    'an enemy in the way takes half; one beside the run takes nothing',
    r.dmg.map(Math.round).join('/'),
  );
}

// ---- the gems
{
  ok(
    gemsFor('warrior').every(
      k => !GEMS[k].skills || Object.keys(GEMS[k].skills).every(key => ACTIVE[key].cls === 'warrior'),
    ) &&
      gemsFor('warrior').length >= 10 &&
      !gemsFor('archer').some(k => gemCls(GEMS[k]) === 'warrior'),
    'a warrior finds warrior gems, an archer archer gems',
    gemsFor('warrior').join(','),
  );
  let wrong = 0;
  for (let index = 0; index < 400; index++) {
    if (gemCls(GEMS[pickGem('warrior')]) === 'archer') wrong++;
  }
  ok(wrong === 0, 'a warrior never drops an archer-only gem', `${wrong} in 400`);
  ok(
    gemFits('sunder', 'single', null, 'heavy') &&
      !gemFits('sunder', 'single', null, 'bash') &&
      gemFits('rally', 'buff', null, 'wall') &&
      gemFits('beacon', 'buff', null, 'warcry') &&
      !gemFits('cluster', 'selfAoe', null, 'slam'),
    'each warrior gem fits only its own skill; Beacon fits his buffs too',
  );
}

{
  const T = setup(BUL, { bash: 10, slam: 10, riposte: 10 });
  const { sim, p, foes, cast, set, unset } = T;
  const foe = foes[0];
  for (const foe of foes) {
    foe.armor = 400;
  }
  const a = cast('heavy', null, 1).dmg[0];
  set('heavy', 'sunder');
  cast('heavy', null, 1);
  const b = cast('heavy', null, 1, true).dmg[0];
  ok(
    foe.fx?.sunder?.k === 0.7 && b > a * 1.3,
    'Sunder: the hit after a hit cracks the armour and lands harder',
    `${Math.round(a)} → ${Math.round(b)}, armour ×${(1 - foe.fx?.sunder?.k).toFixed(2)}`,
  );
  for (const foe of foes) {
    foe.armor = 0;
  }
  set('bash', 'concussion');
  for (const foe of foes) {
    foe.fx = null;
  }
  cast('bash', null, 2, false, () => foe.fx?.stun > 0);
  ok(
    foe.fx?.stun > 1.5 && foes[1].fx?.stun > 0.5,
    'Concussion: a longer stun, spread to the enemy beside',
    foes.map(foe => (foe.fx?.stun || 0).toFixed(2)).join('/'),
  );
  set('slam', 'aftershock');
  const r = cast('slam', null, 1.5);
  const one = (skillMult('slam', 5) * 100 * 1.15) / 1.15;
  ok(
    near(r.dmg[0], one * 1.6, 0.08),
    'Aftershock: a second tremor for 60% more',
    `${Math.round(r.dmg[0])} of ${Math.round(one)} a slam`,
  );
  set('riposte', 'counter');
  cast('riposte', null, 0.2);
  foe.fx = null;
  sim.damage(p, 50, foe, false, 'atk');
  ok(foe.fx?.stun > 0.5, 'Counter: the riposte also stuns the attacker', `${(foe.fx?.stun || 0).toFixed(2)} s`);
}

{
  const T = setup(FUR, { cleave: 10, whirl: 10, leap: 10, execute: 10, warcry: 10 }, [
    [0, 2.2],
    [0, -2.2],
    [2, 0],
  ]);
  const { sim, p, foes, cast, set } = T;
  const c0 = cast('cleave', null, 1);
  set('cleave', 'widearc');
  const c1 = cast('cleave', null, 1);
  ok(
    c0.dmg[1] === 0 && c1.dmg[1] > 0,
    'Wide Arc: Cleave reaches the enemy behind him too',
    c0.dmg.map(Math.round).join('/') + ' → ' + c1.dmg.map(Math.round).join('/'),
  );
  const w0 = cast('whirl', null, 1.5);
  set('whirl', 'cyclone');
  const w1 = cast('whirl', null, 2);
  ok(
    near(w1.dmg[0], (w0.dmg[0] * 6) / 3, 0.05),
    'Cyclone: six spins instead of three',
    `${Math.round(w0.dmg[0])} → ${Math.round(w1.dmg[0])}`,
  );
  set('leap', 'shockwave');
  for (const foe of foes) {
    foe.fx = null;
  }
  cast('leap', { x: p.x, z: p.z + 2.2 }, 1.5);
  ok(foes[0].fx?.stun > 0 || foes[0].fx?.stunImm > 0, 'Shockwave: the landing staggers what it hits');
  set('execute', 'headsman');
  const foe = foes[0];
  foe.hp = foe.maxHp * 0.5;
  const h0 = foe.hp;
  const lo = cast('execute', null, 1, true).dmg[0];
  foe.hp = foe.maxHp;
  const hi = cast('execute', null, 1).dmg[0];
  ok(near(lo, hi * 2, 0.05), 'Headsman: the killing blow lands at 55% life', `${Math.round(hi)} → ${Math.round(lo)}`);
  p.mp = 100;
  p.maxMp = 9999;
  foe.hp = 40;
  cast('execute', null, 1, true);
  ok(p.mp >= 100 + 20 - 5, 'and a kill with it gives mana back', `mana ${Math.round(p.mp)}`);
  const d0 = p.buffs.length;
  set('warcry', 'rally');
  cast('warcry', null, 0.2);
  ok(
    near(p.buffs.find(buff => buff.s === 'warcry').t, ACTIVE.warcry.dur * 1.7, 0.05),
    'Rally III: the buff lasts 70% longer',
    `${p.buffs.find(buff => buff.s === 'warcry').t.toFixed(1)} s`,
  );
}

{
  const T = setup(BUL, { charge: 10 }, [
    [0, 7],
    [0.4, 3.5],
    [3, 3],
  ]);
  const { foes, cast, set } = T;
  set('charge', 'trample');
  const r = cast('charge', null, 1.5);
  ok(
    near(r.dmg[1], r.dmg[0], 0.1) && (foes[1].fx?.stun > 0 || foes[1].fx?.stunImm > 0),
    'Trample: the enemy in the way takes the full hit and is stunned',
    r.dmg.map(Math.round).join('/'),
  );
}

// ---- Earthbreaker (docs/warrior-paths.md §7)
{
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'W', 0, 'warrior', null);
  player.level = 20;
  player.gold = 1e6;
  sim.recalc(player);
  for (const pathLevel of PATH_LEVELS.slice(0, 2)) {
    sim.handle('p1', { t: 'path', lvl: pathLevel, el: 'quake' });
  }
  ok(
    player.skills.fault === 1 && player.skills.tremor === 1 && player.mastery.includes('quake'),
    'two Earthbreaker picks learn Fault Line and Tremor and master the way',
    player.mastery.join(','),
  );
  const ar1 = player.S.armor;
  player.mastery = [];
  sim.recalc(player);
  const ar0 = player.S.armor;
  player.mastery = masteries(player);
  sim.recalc(player);
  ok(
    near(ar1, ar0 * 1.15, 0.02) && player.S.quakeArea === 15,
    'Stoneblood: 15% more armour and 15% larger slams',
    `${ar0} → ${ar1} armour`,
  );
  sim.handle('p1', { t: 'respec' });
  ok(
    !player.skills.fault &&
      !player.skills.tremor &&
      Object.keys(player.paths).length === 0 &&
      player.skills.heavy &&
      player.mastery.length === 0,
    'a warrior can reset his tree in town',
    `gold ${player.gold}`,
  );
}

{
  const T = setup(QUA, { fault: 1 }, [
    [0, 3],
    [0, 7],
    [2.5, 4],
  ]);
  const r = T.cast('fault', null, 1.5);
  ok(
    r.dmg[0] > 0 && r.dmg[1] > 0 && r.dmg[2] === 0,
    'Fault Line: the crack hits both enemies on the line, not the one beside it',
    r.dmg.map(Math.round).join('/'),
  );
  const T2 = setup(QUA, { fault: 1 }, [
    [0, 3],
    [0, 13],
    [2.5, 4],
  ]);
  const a = T2.cast('fault', null, 1.5);
  T2.set('fault', 'longfault');
  const b = T2.cast('fault', null, 1.5);
  ok(
    a.dmg[1] === 0 && b.dmg[1] > 0,
    'Long Fault: the crack runs further',
    a.dmg.map(Math.round).join('/') + ' → ' + b.dmg.map(Math.round).join('/'),
  );
}

{
  const T = setup(QUA, { tremor: 1 }, [
    [0, 2],
    [2, 0],
    [-2, 1],
  ]);
  const one = T.cast('tremor', null, 0.9).dmg[0];
  const both = T.cast('tremor', null, 2).dmg[0];
  ok(
    near(both, one * 2.6, 0.05),
    'Tremor: a slam, then the ground erupts a second later for 160%',
    `${Math.round(one)} → ${Math.round(both)}`,
  );
  T.set('tremor', 'deeptremor');
  const deep = T.cast('tremor', null, 2).dmg[0];
  ok(near(deep, one * (1 + 1.6 * 1.9), 0.05), 'Deep Tremor III: the eruption 90% harder', `${Math.round(deep)}`);
  const event = T.cast('tremor', null, 2).ev;
  ok(
    event.some(e => e.e === 'quake' && e.k === 'erupt'),
    'the eruption is told to the client',
  );
}

{
  const T = setup(QUA, { tremor: 1, roar: 1 }, [[0, 2]]);
  const base = T.cast('tremor', null, 2.5).dmg[0];
  T.cast('roar', null, 0.1);
  const r = T.cast('tremor', null, 2.5);
  const echo = (r.dmg[0] - base) / (base / 2.6);
  const n = r.ev.filter(e => e.e === 'quake' && e.k === 'echo').length;
  ok(
    near(echo, 0.4, 0.08) && n === 1 && T.p.S.armor > 0,
    'Bedrock Roar: one aftershock a cast, for 40% of the hit',
    `${echo.toFixed(2)} of a hit, ${n} echo`,
  );
}

{
  const T = setup(QUA, { rift: 1 }, [
    [0, 4],
    [0.8, 4.5],
    [7, 0],
  ]);
  const foe = T.foes[0];
  const r = T.cast('rift', { x: foe.x, z: foe.z }, 3);
  const zone = T.sim.zones.find(z => z.s === 'rift');
  ok(
    r.dmg[0] > 0 && r.dmg[1] > 0 && r.dmg[2] === 0 && zone && foe.fx?.ign,
    'Molten Rift: the spot is hit, the ground stays molten and sets enemies alight',
    `${r.dmg.map(Math.round).join('/')}, zone ${zone ? zone.Z.dur + ' s' : 'none'}`,
  );
  const d1 = zone.Z.dur;
  T.set('rift', 'magma');
  T.cast('rift', { x: foe.x, z: foe.z }, 1);
  const Z2 = T.sim.zones.find(z => z.s === 'rift');
  ok(Z2 && Z2.Z.dur === d1 + 4, 'Magma: the molten ground lasts 4 s longer', `${Z2?.Z.dur} s`);
}

{
  const T = setup(QUA, { spires: 1 }, [
    [0, 2],
    [0, 6],
    [9, 0],
  ]);
  const early = T.cast('spires', null, 0.65);
  const late = T.cast('spires', null, 1.5);
  ok(
    early.dmg[0] > 0 && early.dmg[1] === 0 && late.dmg[1] > 0 && late.dmg[2] === 0,
    'Spire Wave: the spikes reach the near enemy first, the far one later, none past 7 m',
    `${early.dmg.map(Math.round).join('/')} then ${late.dmg.map(Math.round).join('/')}`,
  );
  ok(T.foes[0].fx?.stun > 0 || T.foes[0].fx?.stunImm > 0, 'and they stun');
  for (const foe of T.foes) {
    foe.fx = null;
  }
  T.set('spires', 'impale');
  T.cast('spires', null, 0.7, false, () => T.foes[0].fx?.stun > 0);
  ok(T.foes[0].fx?.stun > 1.0, 'Impale: a longer stun', `${(T.foes[0].fx?.stun || 0).toFixed(2)} s`);
}

{
  const T = setup(QUA, { titan: 1 }, [
    [0, 3],
    [1.5, 3],
    [0, 9],
  ]);
  const foe = T.foes[0];
  const pre = T.cast('titan', { x: foe.x, z: foe.z }, 1.0);
  for (const foe of T.foes) {
    foe.fx = null;
  }
  const hit = T.cast('titan', { x: foe.x, z: foe.z }, 1.35);
  const all = T.cast('titan', { x: foe.x, z: foe.z }, 3);
  ok(
    pre.total === 0 && hit.dmg[0] > 0 && hit.dmg[2] === 0 && (foe.fx?.stun > 0 || foe.fx?.stunImm > 0),
    "Titan's Fall: nothing for 1.2 s, then the maul crushes and stuns the spot",
    `${Math.round(hit.dmg[0])}`,
  );
  ok(
    near(all.dmg[0], hit.dmg[0] * 2, 0.06),
    'and two aftershocks of half after it',
    `${Math.round(hit.dmg[0])} → ${Math.round(all.dmg[0])}`,
  );
  T.set('titan', 'cataclysm');
  const more = T.cast('titan', { x: foe.x, z: foe.z }, 5);
  const nq = more.ev.filter(e => e.e === 'quake').length;
  ok(
    near(more.dmg[0], hit.dmg[0] * 3.5, 0.06),
    'Cataclysm: three more aftershocks',
    `${Math.round(more.dmg[0])}, ${nq} landings`,
  );
}

{
  ok(
    gemFits('rally', 'buff', null, 'roar') &&
      gemFits('magma', 'groundAoe', null, 'rift') &&
      !gemFits('magma', 'groundAoe', null, 'titan'),
    'the Earthbreaker gems fit their skills; Rally fits Bedrock Roar',
  );
}

// ---- the might gems: five general gems for all his attacks, beside each skill's signature gem
{
  const might = Object.keys(GEMS).filter(key => GEMS[key].fam === 'might');
  ok(
    might.length === 5 &&
      might.every(
        k => gemCls(GEMS[k]) === 'warrior' && gemsFor('warrior').includes(k) && !gemsFor('archer').includes(k),
      ),
    'five might gems, found by warriors only',
    might.join(','),
  );
  const atk = W.filter(([, A]) => A.kind !== 'buff');
  ok(
    atk.every(([s, A]) => gemFits('savagery', A.kind, A.el, s)) &&
      !W.some(([s, A]) => A.kind === 'buff' && gemFits('savagery', A.kind, A.el, s)) &&
      !gemFits('savagery', 'single', 'lightning', 'larrow'),
    'a might gem fits every warrior attack, not his buffs nor an archer skill',
  );
  ok(
    !gemFits('reverb', 'leap', 'fury', 'leap') &&
      !gemFits('reverb', 'charge', 'bulwark', 'charge') &&
      gemFits('reverb', 'selfAoe', 'fury', 'cleave'),
    'Reverberation fits neither the leap nor the charge',
  );
  const T = setup(FUR, { cleave: 10 });
  const { p, foes, cast, set } = T;
  const total = cast('cleave', null, 1).total;
  set('cleave', 'widearc', 0);
  set('cleave', 'savagery', 1, 1);
  ok(
    p.gems.cleave?.[0]?.base === 'gem_widearc' && p.gems.cleave?.[1]?.base === 'gem_savagery',
    'his second socket takes a might gem beside the signature gem',
  );
  const b = cast('cleave', null, 1).dmg[0];
  ok(
    near(b, cast('cleave', null, 1).dmg[0], 0.001) && b > (total / foes.length) * 1.25,
    'Savagery: the skill hits harder',
    `${Math.round(total / foes.length)} → ${Math.round(b)}`,
  );
  T.unset('cleave', 1);
  set('cleave', 'cull', 1, 1);
  const foe = foes[0];
  foe.hp = foe.maxHp * 0.2 + 20;
  const before = foe.hp;
  foes[1].hp = foes[1].maxHp;
  cast('cleave', null, 1, true);
  ok(
    foe.hp <= 0 || foe.state === 'dead',
    'Cull I: a hit that leaves an enemy under 20% of its life kills it',
    `hp ${Math.round(before)} → ${Math.round(foe.hp)}`,
  );
}

console.log(bad ? `\n${bad} warrior check(s) FAILED` : '\nall warrior checks pass');
process.exit(bad ? 1 : 0);
