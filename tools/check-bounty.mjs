// npm run check:bounty — the bounty board (shared/bounty.js, shared/sim/bounty.js), headless: the board can be reached,
// the
// day's roll at every level (three contracts, kinds that live at your level, the same roll twice, another day another
// roll), then through the Sim: taking (only at the board, three at a time, one hunt), a cull's kills, the hunted
// creature (named, tougher, back with its name if someone else kills it, gone when you do), the pay (gold, scrap, a
// Golden Stone, a Rare piece of your class's gear, experience), a save keeping your contracts, dawn replacing the
// posted ones, dropping and logging out.
import { Sim, TICK } from '../shared/sim.js';
import { BOARD, BOUNTY, CONTRACTS, bountyDay, contractText, rollContracts } from '../shared/bounty.js';
import { DAY, ENEMY_SPAWNS, buildGrid } from '../shared/world.js';
import { walkable, findPath } from '../shared/path.js';
import { BASES, SLOTS } from '../shared/items.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

// the board stands where you can reach it: the spot in front of it (where a click walks you) is walkable and reachable
// from the square
{
  const grid = buildGrid('town');
  const x = BOARD.x;
  const z = BOARD.z + 1.6;
  ok(
    walkable(grid, x, z) && findPath(grid, 2, 4, x, z)?.length > 0,
    'the board can be reached from the town square',
    `stand at ${x}, ${z}`,
  );
}

// the roll at every level
for (const L of [1, 2, 3, 5, 8, 10, 12, 15, 18, 20]) {
  // kinds within 3 levels of yours, or, above the wilds' top level, the nearest there are (wild creatures keep their
  // zone levels since above the top, any of them will do)
  const cs = rollContracts('Check', L, 100);
  const off = k =>
    Math.min(
      ...ENEMY_SPAWNS.filter(enemySpawn => enemySpawn.kind === k).map(enemySpawn =>
        Math.max(0, enemySpawn.lvl[0] - L, L - enemySpawn.lvl[1]),
      ),
    );
  const top = Math.min(
    ...Object.keys(CONTRACTS)
      .filter(key => ENEMY_SPAWNS.some(enemySpawn => enemySpawn.kind === key))
      .map(off),
  );
  const fit = c => off(c.k) <= Math.max(3, top + 1);
  const shape =
    cs.length === 3 &&
    cs.map(c => c.t).join() === 'cull,big,hunt' &&
    cs.every(c => c.title && c.by && c.rw.gold > 0 && c.rw.xp > 0 && c.n >= 1);
  const hunt = cs[2];
  const spot = ENEMY_SPAWNS.some(
    enemySpawn => enemySpawn.kind === hunt.k && enemySpawn.x === hunt.sx && enemySpawn.z === hunt.sz,
  );
  ok(
    shape &&
      cs.every(fit) &&
      hunt.name &&
      spot &&
      JSON.stringify(rollContracts('Check', L, 100)) === JSON.stringify(cs),
    `level ${L}: a cull, a beast and a named hunt of kinds that live there, the same roll twice`,
    cs.map(contractText).join(' / '),
  );
}

ok(
  JSON.stringify(rollContracts('Check', 5, 100)) !== JSON.stringify(rollContracts('Check', 5, 101)),
  'another day, other contracts',
);

ok(
  bountyDay(DAY.len * 3 + DAY.len * 0.26) === 3 && bountyDay(DAY.len * 3 + DAY.len * 0.24) === 2,
  'the day turns at dawn',
);

// ---- through the Sim
const sim = new Sim();
sim.dev = true;
const ev = [];
const p = sim.addPlayer('p1', 'Hero', 0, 'archer', null);
p.level = 5;
sim.recalc(p);
p.hp = p.maxHp;

const flush = () => {
  const s = sim.snapshot();
  for (const e of s.ev) {
    if (e.id === 'p1' || e.id === 'p2') ev.push(e);
  }
};

const tick = (n = 1) => {
  for (let index = 0; index < n; index++) {
    p.hp = p.maxHp;
    sim.tick(TICK);
  }
  flush();
};

const goTo = (x, z) => {
  p.x = x;
  p.z = z;
  p.path = [];
  tick();
};

const op = (o, id) => {
  sim.handle('p1', { t: 'bounty', op: o, id });
  flush();
};

const denied = () => ev.filter(e => e.e === 'deny').map(e => e.msg);
const since = (k, from = 0) => ev.slice(from).filter(e => e.e === k);
const B = sim.bountyBoard(p);
const [cull, big, hunt] = B.posted;
op('take', cull.id);

ok(
  B.taken.length === 0 && denied().some(m => /Stand at the Bounty Board/.test(m)),
  'taking a contract away from the board is refused',
  denied().join('; '),
);

goTo(BOARD.x - 1.6, BOARD.z);
op('take', cull.id);
op('take', hunt.id);
op('take', big.id);

ok(
  B.taken.length === 3 && B.posted.length === 0 && since('bountytake').length === 3,
  'three contracts taken at the board, none left posted',
  since('bountytake')
    .map(e => e.text)
    .join(' / '),
);

op('take', cull.id);
ok(B.taken.length === 3, 'a contract taken once cannot be taken again');
// the hunted creature
const T = B.taken.find(c => c.t === 'hunt');
const e = sim.ents.get(T.eid);
const plain = sim.spawnEnemy({ kind: T.k, x: T.sx, z: T.sz, lvl: [e.level, e.level] });
const ratio = e.maxHp / plain.maxHp;
sim.ents.delete(plain.id);

ok(
  e &&
    e.hunt === 'p1' &&
    e.name === T.name &&
    e.level === p.level + BOUNTY.hunt.up &&
    Math.abs(ratio - BOUNTY.hunt.hp) < 0.05 &&
    Math.abs(e.dmgMul / plain.dmgMul - BOUNTY.hunt.dmg) < 0.05,
  `the hunted ${T.name} stands at its spawn: a level above, ${BOUNTY.hunt.hp}× the life, ${BOUNTY.hunt.dmg}× the bite`,
  `level ${e.level}, life ×${ratio.toFixed(2)}, bite ×${(e.dmgMul / plain.dmgMul).toFixed(2)}`,
);

ok(
  JSON.stringify(sim.huntPos(p)) === JSON.stringify([+e.x.toFixed(1), +e.z.toFixed(1)]),
  'its place is told to the hunter for the map',
);

// the cull: kills of that kind count, the hunted one of the same kind would not
const C = B.taken.find(c => c.t === 'cull');

const kill = (x, by = p) => {
  x.armor = 0;
  sim.damage(x, 1e7, by, false, 'atk');
  flush();
};

const fresh = kind => {
  let x = [...sim.ents.values()].find(entity => entity.kind === kind && entity.hp > 0 && !entity.hunt);
  if (!x) {
    x = [...sim.ents.values()].find(entity => entity.kind === kind && !entity.hunt);
    sim.resetEnemy(x);
  }
  return x;
};

for (let index = 0; index < C.n - 1; index++) {
  kill(fresh(C.k));
}
const prog = since('bountyprog').filter(x => x.title === C.title);

ok(
  C.got === C.n - 1 && !C.done && prog.length === C.n - 1 && prog.at(-1).n === C.n - 1,
  `${C.n - 1} kills of ${C.n}: counted and told`,
  `${C.got} / ${C.n}`,
);

kill(fresh(C.k));
ok(C.done === 1 && since('bountydone').some(x => x.title === C.title), 'the last kill fulfils the cull');
// the hunt: killed by someone else it comes back with its name; killed by the hunter it is done and gone
const p2 = sim.addPlayer('p2', 'Other', 0, 'warrior', null);
p2.level = 20;
sim.recalc(p2);
kill(e, p2);
ok(e.hp <= 0 && !T.done, 'someone else kills the hunted creature: the hunt is not fulfilled');
e.respawnT = 0.1;
tick(3);

ok(
  e.hp > 0 && e.name === T.name && e.hunt === 'p1' && sim.ents.has(e.id),
  "it comes back with its name, still the hunter's",
  `${e.name}, ${e.hp} life`,
);

kill(e);
ok(T.done === 1 && since('bountydone').some(x => x.title === T.title), "the hunter's kill fulfils the hunt");
tick(Math.ceil(4 / TICK));
ok(!sim.ents.has(e.id), 'and the creature is gone for good');
// the pay
goTo(2, 4);
const d0 = denied().length;
op('claim', C.id);
ok(denied().length === d0 + 1 && B.taken.includes(C), 'claiming away from the board is refused');
goTo(BOARD.x - 1.6, BOARD.z);
const gold0 = p.gold;
const scrap0 = p.mats.scrap;
const xp0 = p.xp + 0;
const lvl0 = p.level;
op('claim', C.id);

ok(
  p.gold === gold0 + C.rw.gold &&
    p.mats.scrap === scrap0 + C.rw.scrap &&
    (p.level > lvl0 || p.xp === xp0 + C.rw.xp) &&
    !B.taken.includes(C) &&
    B.done === 1 &&
    since('bountyclaim').length === 1,
  'the cull pays gold, Iron Scrap and experience',
  `${C.rw.gold} gold, ${C.rw.scrap} scrap, ${C.rw.xp} xp`,
);

const bag0 = p.inv.filter(Boolean).length;
op('claim', T.id);
const gear = p.inv.filter(item => item && SLOTS.includes(item.slot)).at(-1);

ok(
  gear &&
    [undefined, 'archer', 'any'].includes(BASES[gear.base]?.cls) &&
    gear.rarity >= 1 &&
    (gear.lvl || 1) <= p.level &&
    p.inv.filter(Boolean).length === bag0 + 1 &&
    B.done === 2,
  "the hunt pays a Rare piece of the archer's gear she can wear",
  gear ? `${gear.name} (${BASES[gear.base].label}, rarity ${gear.rarity}, level ${gear.lvl})` : 'no gear',
);

const d1 = denied().length;
op('claim', T.id);
ok(denied().length === d1 + 1 && B.done === 2, 'a contract cannot be claimed twice');
const G = B.taken.find(c => c.t === 'big');
const g0 = G.got || 0;
ok(G.k !== C.k && G.k !== T.k, 'the three contracts are of three kinds', `${C.k}, ${G.k}, ${T.k}`);
kill(fresh(G.k));

ok(
  G.got === g0 + 1 && (G.got >= G.n ? G.done === 1 : !G.done),
  'a beast kill counts for the beast contract',
  `${G.got} / ${G.n}`,
);

const d2 = denied().length;
op('claim', G.id);

ok(
  G.done ? !B.taken.includes(G) : denied().length === d2 + 1,
  G.done ? 'the beast is paid' : 'an unfulfilled contract is not paid',
);

// a save keeps your contracts and progress, and brings a hunt's creature back
{
  sim.dayShift = 0;
  const B2 = sim.bountyBoard(p);
  const left = B2.posted;
  if (!left.length) {
    B2.day = -1;
  }
  sim.bountyBoard(p);
  const h = B2.posted.find(c => c.t === 'hunt');
  if (h) {
    op('take', h.id);
  }
  const saved = JSON.parse(JSON.stringify(sim.serialize(p)));
  const q = sim.addPlayer('p3', 'Hero', 0, 'archer', saved);
  sim.bountyBoard(q);
  const H = q.bounty.taken.find(c => c.t === 'hunt');
  const he = H && sim.ents.get(H.eid);
  ok(
    saved.bounty &&
      saved.bounty.taken.every(t => typeof t.id === 'string' && !('rw' in t)) &&
      q.bounty.taken.length === p.bounty.taken.length &&
      q.bounty.done === p.bounty.done &&
      q.bounty.taken.every((c, index) => c.id === p.bounty.taken[index].id && c.got === p.bounty.taken[index].got),
    'a save keeps the contracts as ids and progress, and they come back the same',
    `${q.bounty.taken.length} taken, ${q.bounty.done} done`,
  );
  ok(
    !H || (he && he.hunt === 'p3' && he.name === H.name),
    'a saved hunt spawns its creature again on loading',
    H ? `${H.name}` : 'no hunt taken',
  );
  sim.removePlayer('p3');
  ok(!H || !sim.ents.has(H.eid), 'logging out removes the hunted creature');
  // a bad save: made-up contracts are dropped
  const r = sim.addPlayer('p4', 'Hero', 0, 'archer', {
    ...saved,
    bounty: {
      day: 1,
      lvl: 5,
      posted: ['nope', '__proto__', 7],
      taken: [
        { id: '1-0', lvl: 5, got: 99, done: 1 },
        { id: 'x-1', lvl: 5, got: 0, done: 0 },
      ],
      done: -4,
    },
  });
  ok(
    r.bounty.posted.length === 0 &&
      r.bounty.taken.length === 1 &&
      r.bounty.taken[0].id === '1-0' &&
      r.bounty.taken[0].got === 99 &&
      r.bounty.done === 0,
    'a tampered save keeps only contracts the seed can give',
    JSON.stringify(r.bounty.taken.map(c => c.id)),
  );
  sim.removePlayer('p4');
}

// dawn: the posted contracts are replaced, the taken ones stay, and you are told
{
  const n0 = since('bountynew').length;
  const taken = p.bounty.taken.map(c => c.id);
  const day0 = p.bounty.day;
  sim.dayShift += DAY.len;
  const B3 = sim.bountyBoard(p);
  flush();
  ok(
    B3.day === day0 + 1 &&
      B3.posted.length === 3 &&
      B3.posted.every(c => c.id.startsWith(B3.day + '-')) &&
      B3.taken.map(c => c.id).join() === taken.join() &&
      since('bountynew').length === n0 + 1,
    'at dawn the board posts new contracts, keeps the taken ones, and says so',
    `${B3.posted.map(contractText).join(' / ')}`,
  );
  const H = B3.taken.find(c => c.t === 'hunt' && !c.done);
  if (H) {
    op('drop', H.id);
    ok(
      !B3.taken.includes(H) && !sim.ents.has(H.eid) && since('bountydrop').length === 1,
      'dropping a hunt removes its creature',
    );
  }
}

console.log(bad ? `\n${bad} bounty check(s) FAILED` : '\nall bounty checks pass');
process.exit(bad ? 1 : 0);
