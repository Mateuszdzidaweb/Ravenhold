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
ok([...sim.ents.values()].some(e => e.dg === D.id && e.kind === 'frost_colossus'), 'the Colossus waits in his hall from the start');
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
ok(D.ob.open.icewall === 1 && D.phase === 'boss', 'all three lit: the wall is open, phase ' + D.phase);
ok(walkable(g, 800, -21) && walkable(g, 835.5, 8), 'the wall cells are walkable again');
ok(!!findPath(g, 800, 6, 800, -40)?.length && !!findPath(g, 800, 6, 841, 7)?.length, 'the grotto and the crevasse ledge are reachable');
ok(ev.some(e => e.e === 'gate' && e.g === 'icewall'), 'a gate event was sent');
// the snapshot carries it

// kills don't wake anything in the glacier
const before = D.phase; for (const e of [...sim.ents.values()]) if (e.dg === D.id && !e.def?.boss && e.kind !== 'player') sim.damage(e, 1e9, p); tick();
ok(D.phase === before && !ev.some(e => e.e === 'bossrise'), 'clearing every golem does not change the glacier phase');
// leaving cleans the copy's grid up
const zone = p.zone; sim.leaveDungeon(p); tick();
ok(!Object.prototype.hasOwnProperty.call(sim.grids, zone) || sim.grids[zone] === sim.grids.glacier, 'the copy grid is gone after leaving');
// the Hollow Deep: unchanged rule
sim.enterDungeon(p, 'cave'); tick(); const C = sim.dungeons.get(p.dg);
ok(C.phase === 'clear' && !C.ob, 'the Hollow Deep starts in its clear phase, no objectives');
for (const e of [...sim.ents.values()]) if (e.dg === C.id && e.kind !== 'player') sim.damage(e, 1e9, p); tick();
ok(C.phase === 'boss' && ev.some(e => e.e === 'bossrise'), 'the Hollow Deep: the last kill wakes the Hollow King');
// real fire skills
{ const sim = new Sim(); const p = sim.addPlayer('p2', 'T', 0, 'archer', null); p.level = 20; sim.recalc(p);
const tick = n => { for (let i = 0; i < n; i++) { p.hp = p.maxHp; p.mp = p.maxMp; sim.tick(TICK); } sim.events.length = 0; };
sim.enterDungeon(p, 'glacier'); tick(2); const D = sim.dungeons.get(p.dg);
for (const [s, i] of [['explode', 0], ['vault', 1]]) {
  p.skills[s] = 1; const B = GLACIER.braziers[i]; const from = s === 'vault' ? { x: B.x + 1, z: B.z, tx: B.x + 7, tz: B.z } : { x: B.x - 5, z: B.z, tx: B.x, tz: B.z }; Object.assign(p, { x: from.x, z: from.z, path: [] }); p.cds = {};
  sim.handle(p.id, { t: 'cast', s, x: from.tx, z: from.tz }); tick(60);
  ok(D.ob.br[i] === 1, s + ' cast at/away from brazier ' + (i + 1) + ' lights it');
} }
console.log(process.exitCode ? 'glacier checks FAILED' : 'all glacier checks passed');
