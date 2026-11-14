// Frostfang Glacier checks (npm run check:glacier): its objectives in the shared sim, with no browser.
// Milestone 1 (14 Nov 2026): the Ice Wall seals the lake; braziers light by F, by a click, by fire landing on them
// (a real Explosive Arrow and Flame Vault cast); all three melt the wall; kills don't change the phase; the Hollow Deep
// keeps its kill-everything rule.
const R = new URL('../shared/', import.meta.url).href;
const { Sim, TICK } = await import(R + 'sim.js');
const { walkable, findPath } = await import(R + 'path.js');
const { GLACIER } = await import(R + 'glacier.js');
const sim = new Sim(); sim.dev = true; const ev = []; const flush = () => { ev.push(...sim.events); sim.events.length = 0; };
const p = sim.addPlayer('p1', 'Tester', 0, 'archer', null); p.level = 20; sim.recalc(p);
const tick = (n = 1) => { for (let i = 0; i < n; i++) { p.hp = p.maxHp; sim.tick(TICK); } flush(); };
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
sim.enterDungeon(p, 'glacier'); tick();
const D = sim.dungeons.get(p.dg), g = sim.grids[p.zone];
ok(D.phase === 'wall', 'glacier starts in the wall phase: ' + D.phase);
ok(g !== sim.grids.glacier, 'the copy has its own grid');
ok(!walkable(g, 800, -21) && !walkable(g, 835.5, 8), 'the Ice Wall blocks the north tunnel and the east neck');
ok(walkable(sim.grids.glacier, 800, -21), 'the base grid is untouched');
ok(!findPath(g, 800, 6, 800, -40)?.length, 'no path from the lake to the grotto with the wall up');
ok(!!findPath(g, 800, 6, 800, 44)?.length, 'the shrine is reachable');
ok(![...sim.ents.values()].some(e => e.dg === D.id && e.kind === 'frost_colossus'), 'the Colossus is not up yet (he wakes when his seal opens)');
ok(['crystal_matron', 'bridge_warden', 'pale_herald'].every(k => [...sim.ents.values()].some(e => e.dg === D.id && e.kind === k)), 'the three guardians are in place');
ok([...sim.ents.values()].filter(e => e.dg === D.id && e.kind === 'crystal_pillar').length === 3, 'the Matron has three pillars');
// 1: walk up and press F
Object.assign(p, { x: GLACIER.braziers[0].x + 1.5, z: GLACIER.braziers[0].z, path: [] }); sim.handle(p.id, { t: 'interact' }); tick();
ok(D.ob.br[0] === 1, 'F beside brazier 1 lights it');
// 2: click it from afar: walk there and light it
Object.assign(p, { x: 806, z: 6, path: [] }); sim.handle(p.id, { t: 'brazier', i: 1 }); tick(200);
ok(D.ob.br[1] === 1, 'clicking brazier 2 walks there and lights it');
// 3: an Explosive Arrow landing on it
p.skills = { ...(p.skills || {}), explode: 1 }; Object.assign(p, { x: 808, z: -3, path: [], mp: 999 });
const B3 = GLACIER.braziers[2]; sim.fireAt(p, B3.x + 1, B3.z, 3); tick();
ok(D.ob.br[2] === 1, 'fire landing on brazier 3 lights it');
ok(D.ob.open.icewall === 1 && D.phase === 'runes', 'all three lit: the wall is open, phase ' + D.phase);
ok(walkable(g, 800, -21) && walkable(g, 835.5, 8), 'the wall cells are walkable again');
ok(!!findPath(g, 800, 6, 800, -40)?.length && !!findPath(g, 800, 6, 841, 7)?.length, 'the grotto and the crevasse ledge are reachable');
ok(ev.some(e => e.e === 'gate' && e.g === 'icewall'), 'a gate event was sent');
// the snapshot carries it

// kills don't wake anything in the glacier
const before = D.phase; for (const e of [...sim.ents.values()]) if (e.dg === D.id && !e.def?.boss && !e.def?.mini && !e.def?.still && e.kind !== 'player') sim.damage(e, 1e9, p); tick();
ok(D.phase === before && !ev.some(e => e.e === 'bossrise'), 'clearing every golem does not change the glacier phase');

// ---- milestone 2: the guardians, the Frost Runes, the Colossus Seal
const ent = k => [...sim.ents.values()].find(e => e.dg === D.id && e.kind === k && e.hp > 0);
ok(!walkable(g, 886, -42) && !walkable(g, 896.8, -16.7), 'the Colossus Seal blocks both ways into his hall');
// the Matron: shielded while a pillar stands
const M = ent('crystal_matron'); Object.assign(p, { x: M.x, z: M.z + 3, path: [] }); M.aggro = p.id; tick();
let h0 = M.hp; sim.damage(M, 100, p); const shielded = h0 - M.hp; ok(M.shield && shielded < 30, `shielded, a 100 hit does ${shielded.toFixed(0)}`);
for (const e of [...sim.ents.values()]) if (e.dg === D.id && e.kind === 'crystal_pillar') sim.damage(e, 1e9, p); tick();
h0 = M.hp; sim.damage(M, 100, p); ok(!M.shield && h0 - M.hp > shielded * 3, `pillars broken: the shield is down, a 100 hit does ${(h0 - M.hp).toFixed(0)}`);
M.aggro = p.id; M.bs.regrowT = 0.05; tick(4); ok(M.shield && ev.some(e => e.e === 'regrow'), 'she grows a pillar back while she fights');
// the Warden: a slam with a red circle, the player thrown back but never into the crevasse
const W = ent('bridge_warden'); Object.assign(p, { x: W.x + 1.5, z: W.z, path: [], hp: p.maxHp }); W.aggro = p.id; W.bs = { slamCd: 0, cast: null }; W.swungAt = -9;
let px = p.x; for (let i = 0; i < 40 && !ev.some(e => e.e === 'knock'); i++) { sim.tick(TICK); p.hp = p.maxHp; flush(); }
ok(ev.some(e => e.e === 'tele' && e.id === W.id), 'the Warden telegraphs his slam');
ok(ev.some(e => e.e === 'knock') && Math.abs(p.x - px) > 1 && walkable(g, p.x, p.z), `knocked back ${Math.abs(p.x - px).toFixed(1)} m, still on walkable ground`);
// knocked from the bridge: stays on the bridge
Object.assign(p, { x: 855, z: 3.6, path: [] }); sim.knockBack(p, 855, 1, 5); ok(walkable(g, p.x, p.z) && Math.abs(p.z - 3) < 2, `on the bridge, knocked sideways: stops at its edge (z ${p.z.toFixed(2)})`);
// the Herald: cultists at half life, a nova that chills
const He = ent('pale_herald'); Object.assign(p, { x: He.x + 2, z: He.z, path: [], fx: null }); He.aggro = p.id; He.hp = He.maxHp * 0.45; He.swungAt = -9; He.bs = { novaCd: 99, called: false, cast: null }; tick(2);
ok([...sim.ents.values()].filter(e => e.dg === D.id && e.kind === 'pale_cultist' && e.hp > 0).length === 2, 'at half life the Herald calls two Pale Cultists');
He.bs.cast = null; He.bs.novaCd = 0; He.swungAt = -9; let chilled = false; for (let i = 0; i < 60 && !chilled; i++) { sim.tick(TICK); p.hp = p.maxHp; chilled = !!p.fx?.chill; flush(); }
ok(chilled && ev.some(e => e.e === 'boom' && e.el === 'nova'), 'standing in the frost nova chills you');
// runes: each guardian drops one; three open the seal and wake the Colossus
for (const k of ['crystal_matron', 'bridge_warden', 'pale_herald']) { const e = ent(k); sim.damage(e, 1e9, p); } tick();
const runes = [...sim.loot.values()].filter(l => l.rune && l.zone === p.zone); ok(runes.length === 3 && runes.every(l => l.owner === p.id), 'three Frost Runes on the ground, yours');
for (const l of runes.slice(0, 2)) { Object.assign(p, { x: l.x, z: l.z, path: [] }); sim.handle(p.id, { t: 'pickup', id: l.id }); tick(3); }
ok(D.ob.runes === 2 && !D.ob.open.colossus && D.phase === 'runes', 'two runes: the seal holds');
Object.assign(p, { x: runes[2].x, z: runes[2].z, path: [] }); sim.handle(p.id, { t: 'pickup', id: runes[2].id }); tick(3);
ok(D.ob.runes === 3 && D.ob.open.colossus && D.phase === 'boss', 'the third rune opens the seal, phase ' + D.phase);
ok(!!ent('frost_colossus') && ev.some(e => e.e === 'bossrise'), 'the Colossus wakes');
ok(!!findPath(g, 858, -52, 906, -38)?.length, 'his hall is reachable');
// ---- milestone 3: the Colossus's own fight
{ const C = ent('frost_colossus'), still = () => { p.hp = p.maxHp; }; Object.assign(p, { x: C.x - 6, z: C.z, path: [] }); C.aggro = p.id; C.swungAt = -9;
  let ice = null; for (let i = 0; i < 200 && !ice; i++) { sim.tick(TICK); still(); ice = sim.events.find(e => e.e === 'icicles'); flush(); }
  ok(!!ice && ice.pts.length >= 3 && ice.pts.length <= 5, `phase 1: icicles, ${ice?.pts.length} red circles round you`);
  const hp1 = p.hp; Object.assign(p, { x: ice.pts[0][0], z: ice.pts[0][1], path: [] }); for (let i = 0; i < 30; i++) { sim.tick(TICK); flush(); } ok(p.hp < hp1, 'standing in a circle when the ice falls hurts');
  C.hp = C.maxHp * 0.55; C.swungAt = -9; tick(2); ok(C.armour && ev.some(e => e.e === 'phase' && e.n === 2), 'phase 2: ice armour');
  let h0 = C.hp; sim.damage(C, 100, p); const armoured = h0 - C.hp; ok(armoured < 40, `armoured, a 100 hit does ${armoured.toFixed(0)}`);
  const HB = GLACIER.hallBraziers[0]; Object.assign(C, { x: HB.x + 1.5, z: HB.z, path: [] }); tick(2); ok(!C.armour && ev.some(e => e.e === 'armour' && e.on === 0), 'led past a burning brazier, the armour shatters');
  h0 = C.hp; sim.damage(C, 100, p); ok(h0 - C.hp > armoured * 2, `unarmoured, a 100 hit does ${(h0 - C.hp).toFixed(0)}`);
  Object.assign(C, { x: 906, z: -38 }); C.bs.armourT = 0.1; tick(4); ok(C.armour, 'and it forms again');
  C.hp = C.maxHp * 0.25; C.swungAt = -9; tick(4); ok(ev.some(e => e.e === 'whiteout') && C.atkMul === 0.7 && !C.armour, 'phase 3: a whiteout, faster swings, no armour');
  ok([...sim.ents.values()].filter(e => e.dg === D.id && e.minion && e.kind === 'shard_golem' && e.hp > 0).length > 0, 'Shard Golems join him');
  const m0 = C.dmgMul; C.bs.fightT = 419.9; tick(2); ok(ev.some(e => e.e === 'enrage') && C.dmgMul > m0 * 2, 'after 7 minutes he rages');
}
sim.damage(ent('frost_colossus'), 1e9, p); tick(); ok(D.phase === 'done', 'the Colossus falls: done');
// leaving cleans the copy's grid up
const zone = p.zone; sim.leaveDungeon(p); tick();
ok(!Object.prototype.hasOwnProperty.call(sim.grids, zone) || sim.grids[zone] === sim.grids.glacier, 'the copy grid is gone after leaving');
// the Hollow Deep: unchanged rule
sim.enterDungeon(p, 'cave'); tick(); const C = sim.dungeons.get(p.dg);
ok(C.phase === 'clear' && !C.ob, 'the Hollow Deep starts in its clear phase, no objectives');
for (const e of [...sim.ents.values()]) if (e.dg === C.id && e.kind !== 'player') sim.damage(e, 1e9, p); tick();
ok(C.phase === 'boss' && ev.some(e => e.e === 'bossrise'), 'the Hollow Deep: the last kill wakes the Hollow King');
{ const K = [...sim.ents.values()].find(e => e.dg === C.id && e.kind === 'hollow_king'); Object.assign(p, { x: K.x + 2, z: K.z, path: [] }); K.aggro = p.id; K.swungAt = -9; K.bs = { slamCd: 0, chargeCd: 9, called: 0, cast: null };
  for (let i = 0; i < 20 && !ev.some(e => e.e === 'tele' && e.id === K.id); i++) tick();
  ok(ev.some(e => e.e === 'tele' && e.id === K.id), 'the Hollow King still slams (his own script in BOSS_AI)'); }
// real fire skills
{ const sim = new Sim(); const p = sim.addPlayer('p2', 'T', 0, 'archer', null); p.level = 20; sim.recalc(p);
const tick = n => { for (let i = 0; i < n; i++) { p.hp = p.maxHp; p.mp = p.maxMp; sim.tick(TICK); } sim.events.length = 0; };
sim.enterDungeon(p, 'glacier'); tick(2); const D = sim.dungeons.get(p.dg);
for (const [s, i] of [['explode', 0], ['vault', 1]]) {
  p.skills[s] = 1; const B = GLACIER.braziers[i]; const from = s === 'vault' ? { x: B.x + 1, z: B.z, tx: B.x + 7, tz: B.z } : { x: B.x - 5, z: B.z, tx: B.x, tz: B.z }; Object.assign(p, { x: from.x, z: from.z, path: [] }); p.cds = {};
  sim.handle(p.id, { t: 'cast', s, x: from.tx, z: from.tz }); tick(60);
  ok(D.ob.br[i] === 1, s + ' cast at/away from brazier ' + (i + 1) + ' lights it');
} }

// ---- milestone 4: the Rime Caster (a fresh copy, only one caster and the archer on the lake)
{ const s2 = new Sim(); s2.dev = true; const q = s2.addPlayer('q1', 'Q', 0, 'archer', null); q.level = 20; s2.recalc(q); s2.enterDungeon(q, 'glacier');
  const D2 = s2.dungeons.get(q.dg); const evs = []; const run = (n, keep = true) => { for (let i = 0; i < n; i++) { if (keep) q.hp = q.maxHp; s2.tick(TICK); evs.push(...s2.events); s2.events.length = 0; } };
  const c = [...s2.ents.values()].find(e => e.dg === D2.id && e.kind === 'rime_caster');
  for (const e of [...s2.ents.values()]) if (e.dg === D2.id && e.kind !== 'player' && e !== c) s2.ents.delete(e.id);
  Object.assign(c, { x: 800, z: 0, path: [] }); Object.assign(q, { x: 800, z: 7, path: [] }); c.aggro = q.id; c.atkCd = 0; run(1);
  ok(evs.some(e => e.e === 'aim' && e.id === c.id), 'the Rime Caster aims (a red line along the throw)');
  run(12, false); ok(evs.some(e => e.e === 'iceshard'), 'and throws an ice shard');
  const before = q.hp; run(14, false); ok(q.hp < before && !!q.fx?.chill, `standing still, the shard hits (${(before - q.hp).toFixed(0)}) and chills`);
  q.hp = q.maxHp; q.fx = null; c.atkCd = 0; Object.assign(q, { x: 800, z: 7, path: [] }); evs.length = 0; run(1);
  Object.assign(q, { x: 802.5, z: 7, path: [] }); const b2 = q.hp; run(26, false); ok(q.hp === b2, 'stepping aside after the red line, the shard misses');
  q.hp = q.maxHp; c.atkCd = 0; Object.assign(q, { x: 800, z: 7, path: [] }); run(10, false); s2.handle('q1', { t: 'roll', x: 800, z: 9 }); const b3 = q.hp; run(8, false); ok(q.hp === b3 || evs.some(e => e.e === 'dodge'), 'a roll dodges it');
  Object.assign(q, { x: c.x + 2, z: c.z, path: [] }); c.bs = null; const d0 = Math.hypot(c.x - q.x, c.z - q.z); run(30); ok(Math.hypot(c.x - q.x, c.z - q.z) > d0 + 1, 'up close, it backs off'); }
console.log(process.exitCode ? 'glacier checks FAILED' : 'all glacier checks passed');
