// Frostfang Glacier checks (npm run check:glacier): its objectives in the shared sim, with no browser. Milestone 1: the
// Ice Wall seals the lake; braziers light by F, by a click, by fire landing on them (a real Explosive Arrow and Flame
// Vault cast); all three melt the wall; kills don't change the phase; the Hollow Deep keeps its kill-everything rule.
const R = new URL('../shared/', import.meta.url).href;
const { Sim, TICK } = await import(R + 'sim.js');
const { walkable, findPath } = await import(R + 'path.js');
const { GLACIER } = await import(R + 'glacier.js');
const { ENEMY_SKILL } = await import(R + 'bestiary.js');
const sim = new Sim();
sim.dev = true;
const ev = [];

const flush = () => {
  ev.push(...sim.events);
  sim.events.length = 0;
};

const p = sim.addPlayer('p1', 'Tester', 0, 'archer', null);
p.level = 20;
sim.recalc(p);

const tick = (n = 1) => {
  for (let index = 0; index < n; index++) {
    p.hp = p.maxHp;
    sim.tick(TICK);
  }
  flush();
};

const ok = (c, m) => {
  console.log((c ? 'PASS ' : 'FAIL ') + m);
  if (!c) process.exitCode = 1;
};

sim.enterDungeon(p, 'glacier');
tick();
const D = sim.dungeons.get(p.dg);
const g = sim.grids[p.zone];
ok(D.phase === 'wall', 'glacier starts in the wall phase: ' + D.phase);
ok(g !== sim.grids.glacier, 'the copy has its own grid');
ok(!walkable(g, 800, -21) && !walkable(g, 835.5, 8), 'the Ice Wall blocks the north tunnel and the east neck');
ok(walkable(sim.grids.glacier, 800, -21), 'the base grid is untouched');
ok(!findPath(g, 800, 6, 800, -40)?.length, 'no path from the lake to the grotto with the wall up');
ok(!!findPath(g, 800, 6, 800, 44)?.length, 'the shrine is reachable');

ok(
  ![...sim.ents.values()].some(entity => entity.dg === D.id && entity.kind === 'frost_colossus'),
  'the Colossus is not up yet (he wakes when his seal opens)',
);

ok(
  ['crystal_matron', 'bridge_warden', 'pale_herald'].every(k =>
    [...sim.ents.values()].some(entity => entity.dg === D.id && entity.kind === k),
  ),
  'the three guardians are in place',
);

ok(
  [...sim.ents.values()].filter(entity => entity.dg === D.id && entity.kind === 'crystal_pillar').length === 3,
  'the Matron has three pillars',
);

// 1: walk up and press F
Object.assign(p, { x: GLACIER.braziers[0].x + 1.5, z: GLACIER.braziers[0].z, path: [] });
sim.handle(p.id, { t: 'interact' });
tick();
ok(D.ob.br[0] === 1, 'F beside brazier 1 lights it');
// 2: click it from afar: walk there and light it
Object.assign(p, { x: 806, z: 6, path: [] });
sim.handle(p.id, { t: 'brazier', i: 1 });
tick(200);
ok(D.ob.br[1] === 1, 'clicking brazier 2 walks there and lights it');
// 3: an Explosive Arrow landing on it
p.skills = { ...(p.skills || {}), explode: 1 };
Object.assign(p, { x: 808, z: -3, path: [], mp: 999 });
const B3 = GLACIER.braziers[2];
sim.fireAt(p, B3.x + 1, B3.z, 3);
tick();
ok(D.ob.br[2] === 1, 'fire landing on brazier 3 lights it');
ok(D.ob.open.icewall === 1 && D.phase === 'runes', 'all three lit: the wall is open, phase ' + D.phase);
ok(walkable(g, 800, -21) && walkable(g, 835.5, 8), 'the wall cells are walkable again');

ok(
  !!findPath(g, 800, 6, 800, -40)?.length && !!findPath(g, 800, 6, 841, 7)?.length,
  'the grotto and the crevasse ledge are reachable',
);

ok(
  ev.some(e => e.e === 'gate' && e.g === 'icewall'),
  'a gate event was sent',
);
// the snapshot carries it

// kills don't wake anything in the glacier
const before = D.phase;

for (const entity of [...sim.ents.values()]) {
  if (entity.dg === D.id && !entity.def?.boss && !entity.def?.mini && !entity.def?.still && entity.kind !== 'player') {
    sim.damage(entity, 1e9, p);
  }
}

tick();
ok(D.phase === before && !ev.some(e => e.e === 'bossrise'), 'clearing every golem does not change the glacier phase');

// ---- milestone 2: the guardians, the Frost Runes, the Colossus Seal
const ent = k => [...sim.ents.values()].find(entity => entity.dg === D.id && entity.kind === k && entity.hp > 0);
ok(!walkable(g, 886, -42) && !walkable(g, 896.8, -16.7), 'the Colossus Seal blocks both ways into his hall');
// the Matron: shielded while a pillar stands
const M = ent('crystal_matron');
Object.assign(p, { x: M.x, z: M.z + 3, path: [] });
M.aggro = p.id;
tick();
let h0 = M.hp;
sim.damage(M, 100, p);
const shielded = h0 - M.hp;
ok(M.shield && shielded < 30, `shielded, a 100 hit does ${shielded.toFixed(0)}`);
// frozen as her last pillar breaks (a frost hit can freeze her, and a frozen creature skips her turn): the shield still
// drops
M.fx = { frz: 5 };
for (const entity of [...sim.ents.values()]) {
  if (entity.dg === D.id && entity.kind === 'crystal_pillar') sim.damage(entity, 1e9, p);
}
tick();
h0 = M.hp;
sim.damage(M, 100, p);

ok(
  !M.shield && h0 - M.hp > shielded * 3,
  `pillars broken: the shield is down, a 100 hit does ${(h0 - M.hp).toFixed(0)}`,
);

M.fx = null;
M.aggro = p.id;
M.bs.regrowT = 0.05;
tick(4);
ok(M.shield && ev.some(e => e.e === 'regrow'), 'she grows a pillar back while she fights');
// the Warden: a slam with a red circle, the player thrown back but never into the crevasse
const W = ent('bridge_warden');
Object.assign(p, { x: W.x + 1.5, z: W.z, path: [], hp: p.maxHp });
W.aggro = p.id;
W.bs = { slamCd: 0, cast: null };
W.swungAt = -9;
let px = p.x;

for (let index = 0; index < 40 && !ev.some(e => e.e === 'knock'); index++) {
  sim.tick(TICK);
  p.hp = p.maxHp;
  flush();
}

ok(
  ev.some(e => e.e === 'tele' && e.id === W.id),
  'the Warden telegraphs his slam',
);

ok(
  ev.some(e => e.e === 'knock') && Math.abs(p.x - px) > 1 && walkable(g, p.x, p.z),
  `knocked back ${Math.abs(p.x - px).toFixed(1)} m, still on walkable ground`,
);

// knocked from the bridge: stays on the bridge
Object.assign(p, { x: 855, z: 3.6, path: [] });
sim.knockBack(p, 855, 1, 5);

ok(
  walkable(g, p.x, p.z) && Math.abs(p.z - 3) < 2,
  `on the bridge, knocked sideways: stops at its edge (z ${p.z.toFixed(2)})`,
);

// the Herald: cultists at half life, a nova that chills
const He = ent('pale_herald');
Object.assign(p, { x: He.x + 2, z: He.z, path: [], fx: null });
He.aggro = p.id;
He.hp = He.maxHp * 0.45;
He.swungAt = -9;
He.bs = { novaCd: 99, called: false, cast: null };
tick(2);

ok(
  [...sim.ents.values()].filter(entity => entity.dg === D.id && entity.kind === 'pale_cultist' && entity.hp > 0)
    .length === 2,
  'at half life the Herald calls two Pale Cultists',
);

He.bs.cast = null;
He.bs.novaCd = 0;
He.swungAt = -9;
let chilled = false;

for (let index = 0; index < 60 && !chilled; index++) {
  sim.tick(TICK);
  p.hp = p.maxHp;
  chilled = !!p.fx?.chill;
  flush();
}

ok(chilled && ev.some(e => e.e === 'boom' && e.el === 'nova'), 'standing in the frost nova chills you');

// runes: each guardian drops one; three open the seal and wake the Colossus
for (const k of ['crystal_matron', 'bridge_warden', 'pale_herald']) {
  const e = ent(k);
  sim.damage(e, 1e9, p);
}

tick();
const runes = [...sim.loot.values()].filter(l => l.rune && l.zone === p.zone);
ok(runes.length === 3 && runes.every(rune => rune.owner === p.id), 'three Frost Runes on the ground, yours');

for (const rune of runes.slice(0, 2)) {
  Object.assign(p, { x: rune.x, z: rune.z, path: [] });
  sim.handle(p.id, { t: 'pickup', id: rune.id });
  tick(3);
}

ok(D.ob.runes === 2 && !D.ob.open.colossus && D.phase === 'runes', 'two runes: the seal holds');
Object.assign(p, { x: runes[2].x, z: runes[2].z, path: [] });
sim.handle(p.id, { t: 'pickup', id: runes[2].id });
tick(3);
ok(D.ob.runes === 3 && D.ob.open.colossus && D.phase === 'boss', 'the third rune opens the seal, phase ' + D.phase);
ok(!!ent('frost_colossus') && ev.some(e => e.e === 'bossrise'), 'the Colossus wakes');
ok(!!findPath(g, 858, -52, 906, -38)?.length, 'his hall is reachable');

// ---- milestone 3: the Colossus's own fight
{
  const C = ent('frost_colossus');
  const still = () => {
    p.hp = p.maxHp;
  };
  Object.assign(p, { x: C.x - 6, z: C.z, path: [] });
  C.aggro = p.id;
  C.swungAt = -9;
  let ice = null;
  for (let index = 0; index < 200 && !ice; index++) {
    sim.tick(TICK);
    still();
    ice = sim.events.find(event => event.e === 'icicles');
    flush();
  }
  ok(!!ice && ice.pts.length >= 3 && ice.pts.length <= 5, `phase 1: icicles, ${ice?.pts.length} red circles round you`);
  const hp1 = p.hp;
  Object.assign(p, { x: ice.pts[0][0], z: ice.pts[0][1], path: [] });
  for (let index = 0; index < 30; index++) {
    sim.tick(TICK);
    flush();
  }
  ok(p.hp < hp1, 'standing in a circle when the ice falls hurts');
  C.hp = C.maxHp * 0.55;
  C.swungAt = -9;
  tick(2);
  ok(C.armour && ev.some(e => e.e === 'phase' && e.n === 2), 'phase 2: ice armour');
  let h0 = C.hp;
  sim.damage(C, 100, p);
  const armoured = h0 - C.hp;
  ok(armoured < 40, `armoured, a 100 hit does ${armoured.toFixed(0)}`);
  const hallBrazier = GLACIER.hallBraziers[0];
  Object.assign(C, { x: hallBrazier.x + 1.5, z: hallBrazier.z, path: [] });
  tick(2);
  ok(!C.armour && ev.some(e => e.e === 'armour' && e.on === 0), 'led past a burning brazier, the armour shatters');
  h0 = C.hp;
  sim.damage(C, 100, p);
  ok(h0 - C.hp > armoured * 2, `unarmoured, a 100 hit does ${(h0 - C.hp).toFixed(0)}`);
  Object.assign(C, { x: 906, z: -38 });
  C.bs.armourT = 0.1;
  tick(4);
  ok(C.armour, 'and it forms again');
  C.hp = C.maxHp * 0.25;
  C.swungAt = -9;
  tick(4);
  ok(
    ev.some(e => e.e === 'whiteout') && C.atkMul === 0.7 && !C.armour,
    'phase 3: a whiteout, faster swings, no armour',
  );
  ok(
    [...sim.ents.values()].filter(
      entity => entity.dg === D.id && entity.minion && entity.kind === 'shard_golem' && entity.hp > 0,
    ).length > 0,
    'Shard Golems join him',
  );
  const dmgMul = C.dmgMul;
  C.bs.fightT = 419.9;
  tick(2);
  ok(ev.some(e => e.e === 'enrage') && C.dmgMul > dmgMul * 2, 'after 7 minutes he rages');
}

sim.damage(ent('frost_colossus'), 1e9, p);
tick();
ok(D.phase === 'done', 'the Colossus falls: done');
// leaving cleans the copy's grid up
const zone = p.zone;
sim.leaveDungeon(p);
tick();

ok(
  !Object.prototype.hasOwnProperty.call(sim.grids, zone) || sim.grids[zone] === sim.grids.glacier,
  'the copy grid is gone after leaving',
);

// the Hollow Deep: unchanged rule
sim.enterDungeon(p, 'cave');
tick();
const C = sim.dungeons.get(p.dg);
ok(C.phase === 'clear' && !C.ob, 'the Hollow Deep starts in its clear phase, no objectives');
for (const entity of [...sim.ents.values()]) {
  if (entity.dg === C.id && entity.kind !== 'player') sim.damage(entity, 1e9, p);
}
tick();
ok(C.phase === 'boss' && ev.some(e => e.e === 'bossrise'), 'the Hollow Deep: the last kill wakes the Hollow King');

{
  const entity = [...sim.ents.values()].find(entity => entity.dg === C.id && entity.kind === 'hollow_king');
  Object.assign(p, { x: entity.x + 2, z: entity.z, path: [] });
  entity.aggro = p.id;
  entity.swungAt = -9;
  entity.bs = { slamCd: 0, chargeCd: 9, called: 0, cast: null };
  for (let index = 0; index < 20 && !ev.some(e => e.e === 'tele' && e.id === entity.id); index++) {
    tick();
  }
  ok(
    ev.some(e => e.e === 'tele' && e.id === entity.id),
    'the Hollow King still slams (his own script in SCRIPTED_FIGHTS)',
  );
}

// real fire skills
{
  const sim = new Sim();
  const player = sim.addPlayer('p2', 'T', 0, 'archer', null);
  player.level = 20;
  sim.recalc(player);
  const tick = n => {
    for (let index = 0; index < n; index++) {
      player.hp = player.maxHp;
      player.mp = player.maxMp;
      sim.tick(TICK);
    }
    sim.events.length = 0;
  };
  sim.enterDungeon(player, 'glacier');
  tick(2);
  const dungeon = sim.dungeons.get(player.dg);
  for (const [s, i] of [
    ['explode', 0],
    ['vault', 1],
  ]) {
    player.skills[s] = 1;
    const brazier = GLACIER.braziers[i];
    const from =
      s === 'vault'
        ? { x: brazier.x + 1, z: brazier.z, tx: brazier.x + 7, tz: brazier.z }
        : { x: brazier.x - 5, z: brazier.z, tx: brazier.x, tz: brazier.z };
    Object.assign(player, { x: from.x, z: from.z, path: [] });
    player.cds = {};
    sim.handle(player.id, { t: 'cast', s, x: from.tx, z: from.tz });
    tick(60);
    ok(dungeon.ob.br[i] === 1, s + ' cast at/away from brazier ' + (i + 1) + ' lights it');
  }
}

// ---- milestone 4: the Rime Caster (a fresh copy, only one caster and the archer on the lake)
{
  const sim = new Sim();
  sim.dev = true;
  const q = sim.addPlayer('q1', 'Q', 0, 'archer', null);
  q.level = 20;
  sim.recalc(q);
  sim.enterDungeon(q, 'glacier');
  const dungeon = sim.dungeons.get(q.dg);
  const evs = [];
  const run = (n, keep = true) => {
    for (let index = 0; index < n; index++) {
      if (keep) q.hp = q.maxHp;
      sim.tick(TICK);
      evs.push(...sim.events);
      sim.events.length = 0;
    }
  };
  const entity = [...sim.ents.values()].find(entity => entity.dg === dungeon.id && entity.kind === 'rime_caster');
  for (const e of [...sim.ents.values()]) {
    if (e.dg === dungeon.id && e.kind !== 'player' && e !== entity) sim.ents.delete(e.id);
  }
  // the ice shard on its own: its skills (hail, the nova, a step back) held off, or one of them can hit or move it
  // mid-test
  Object.assign(entity, { x: 800, z: 0, path: [] });
  Object.assign(q, { x: 800, z: 7, path: [] });
  entity.aggro = q.id;
  entity.atkCd = 0;
  entity.sk = { cd: 999, cast: null, gap: 0 };
  run(1);
  ok(
    evs.some(e => e.e === 'aim' && e.id === entity.id),
    'the Rime Caster aims (a red line along the throw)',
  );
  run(12, false);
  ok(
    evs.some(e => e.e === 'iceshard'),
    'and throws an ice shard',
  );
  const before = q.hp;
  run(14, false);
  ok(q.hp < before && !!q.fx?.chill, `standing still, the shard hits (${(before - q.hp).toFixed(0)}) and chills`);
  q.hp = q.maxHp;
  q.fx = null;
  entity.atkCd = 0;
  Object.assign(q, { x: 800, z: 7, path: [] });
  evs.length = 0;
  run(1);
  Object.assign(q, { x: 802.5, z: 7, path: [] });
  const b2 = q.hp;
  run(26, false);
  ok(q.hp === b2, 'stepping aside after the red line, the shard misses');
  q.hp = q.maxHp;
  entity.atkCd = 0;
  Object.assign(q, { x: 800, z: 7, path: [] });
  run(10, false);
  sim.handle('q1', { t: 'roll', x: 800, z: 9 });
  const b3 = q.hp;
  run(8, false);
  ok(q.hp === b3 || evs.some(e => e.e === 'dodge'), 'a roll dodges it');
  // (its Frost Nova held back for this)
  Object.assign(q, { x: entity.x + 2, z: entity.z, path: [] });
  entity.bs = null;
  entity.sk = { cd: 99, cast: null };
  const distance = Math.hypot(entity.x - q.x, entity.z - q.z);
  run(30);
  ok(Math.hypot(entity.x - q.x, entity.z - q.z) > distance + 1, 'up close, it backs off');
  // only the nova ready: it also steps back and calls hail, and either, picked first, left the nova untried
  Object.assign(q, { x: entity.x + 2, z: entity.z, path: [] });
  q.fx = null;
  entity.bs = null;
  entity.sk = { cd: ENEMY_SKILL.rime_caster.map(K => (K.sh === 'ring' ? 0 : 99)), cast: null, gap: 0 };
  evs.length = 0;
  run(30);
  ok(
    evs.some(e => e.e === 'eskill' && e.id === entity.id && e.sh === 'ring') && q.fx?.frzImm > 0,
    'or, its skill ready, it freezes you with a Frost Nova (10 Dec 2026, enemy-skills.js)',
  );
}

// ---- milestone 5: checkpoints, first clear, the bosses' Legendaries
{
  const { genItem, LEGENDARIES } = await import(R + 'items.js');
  const sim = new Sim();
  sim.dev = true;
  const player = sim.addPlayer('c1', 'C', 0, 'archer', null);
  player.level = 20;
  sim.recalc(player);
  sim.enterDungeon(player, 'glacier');
  const run = n => {
    for (let index = 0; index < n; index++) {
      sim.tick(TICK);
    }
    sim.events.length = 0;
  };
  const dungeon = sim.dungeons.get(player.dg);
  const id0 = dungeon.id;
  sim.handle('c1', { t: 'dev', c: 'braziers' });
  const entity = [...sim.ents.values()].find(entity => entity.dg === id0 && entity.kind === 'crystal_matron');
  sim.damage(entity, 1e9, player);
  run(2);
  const rune = [...sim.loot.values()].find(l => l.rune);
  Object.assign(player, { x: rune.x, z: rune.z, path: [] });
  sim.handle('c1', { t: 'pickup', id: rune.id });
  run(3);
  player.hp = 1;
  sim.damage(player, 1e9, null);
  run(20 * 5);
  ok(
    player.hp > 0 &&
      player.dg === id0 &&
      sim.dungeons.has(id0) &&
      Math.hypot(player.x - GLACIER.start.x, player.z - GLACIER.start.z) < 1,
    'dying in the glacier: back at the Ice Gate of the same copy',
  );
  ok(
    dungeon.ob.open.icewall &&
      dungeon.ob.runes === 1 &&
      dungeon.ob.minis.matron === 1 &&
      !walkable(sim.grids[player.zone], 886, -42) &&
      walkable(sim.grids[player.zone], 800, -21),
    'the braziers, the wall, the rune and the dead Matron all stay done',
  );
  // the Hollow Deep: death still ends the copy
  sim.leaveDungeon(player);
  sim.enterDungeon(player, 'cave');
  const cid = player.dg;
  player.hp = 1;
  sim.damage(player, 1e9, null);
  run(20 * 5);
  ok(!sim.dungeons.has(cid) && player.zone === 'town', 'dying in the Hollow Deep still ends it (you wake outside)');
  // first clear: once
  sim.enterDungeon(player, 'glacier');
  sim.handle('c1', { t: 'dev', c: 'runes' });
  run(2);
  const evs = [];
  const C = [...sim.ents.values()].find(entity => entity.dg === player.dg && entity.kind === 'frost_colossus');
  const xp0 = player.xp + player.level * 1e6;
  sim.damage(C, 1e9, player);
  evs.push(...sim.events);
  run(1);
  ok(
    evs.some(e => e.e === 'firstclear') &&
      [...sim.loot.values()].some(l => l.zone === player.zone && l.item?.rarity >= 2),
    'first clear: bonus experience and a Unique at his feet',
  );
  sim.enterDungeon(player, 'glacier');
  sim.handle('c1', { t: 'dev', c: 'runes' });
  run(2);
  sim.events.length = 0;
  const C2 = [...sim.ents.values()].find(entity => entity.dg === player.dg && entity.kind === 'frost_colossus');
  sim.damage(C2, 1e9, player);
  ok(
    !sim.events.some(event => event.e === 'firstclear') && player.clears.glacier === 2,
    'the second clear is only counted',
  );
  const saved = JSON.parse(JSON.stringify(sim.serialize(player)));
  const back = sim.addPlayer('c2', 'C', 0, 'archer', saved);
  ok(back.clears?.glacier === 2, 'clears are saved and loaded');
  // the Legendaries: one each, never at random; Wardenstride and the Herald's Veil work
  ok(
    ['prism', 'wardenstride', 'heraldveil', 'glacierbreaker'].every(k => LEGENDARIES[k]?.boss),
    'four named Legendaries, one per boss',
  );
  player.equip.boots = genItem(18, { leg: 'wardenstride', cls: 'archer' });
  player.equip.helmet = genItem(18, { leg: 'heraldveil', cls: 'archer' });
  sim.recalc(player);
  const px = player.x;
  sim.knockBack(player, player.x - 1, player.z, 4);
  ok(player.x === px, 'Wardenstride: no knockback');
  const attacker = sim.spawnEnemy(
    { kind: 'shard_golem', x: player.x + 1, z: player.z, lvl: [18, 18], pack: 't' },
    player.zone,
    player.dg,
  );
  player.hp = player.maxHp;
  player.S.evadeCh = 0;
  sim.damage(player, 10, attacker);
  ok(!!attacker.fx?.chill, "The Herald's Veil: what hits you is chilled");
  let own = 0;
  for (let index = 0; index < 300; index++) {
    if (sim.miniLoot(player, { level: 18, kind: 'pale_herald' }).some(d => d.item?.leg === 'heraldveil')) {
      own++;
    }
  }
  ok(own > 10 && own < 60, `the Herald drops her Veil now and then (${own} in 300)`);
}

console.log(process.exitCode ? 'glacier checks FAILED' : 'all glacier checks passed');
