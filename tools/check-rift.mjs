// npm run check:rift — Rift Stones (shared/rift.js) in the shared sim, without a browser (14 Nov 2026).
// Where they turn up, their waves, what they leave, what happens after; and whether an ordinary archer gets through one.
import { Sim, TICK } from '../shared/sim.js';
import { RIFT } from '../shared/rift.js';
import { PORTALS } from '../shared/world.js';
import { DUNGEONS } from '../shared/dungeon.js';
import { genItem, genPotion } from '../shared/items.js';

let bad = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) bad++; };
const stones = (sim, zone) => [...sim.ents.values()].filter(e => e.def?.stone && e.hp > 0 && (!zone || e.zone === zone));
const D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---- the wilds
{ const sim = new Sim(), S = stones(sim, 'town');
  ok(S.length === RIFT.wild, `${RIFT.wild} stones in the wilds (${S.length})`);
  ok(S.every(a => S.every(b => a === b || D2(a, b) >= RIFT.apart)), `at least ${RIFT.apart} m apart`);
  ok(S.every(s => s.x > 45), 'all outside the town walls');
  ok(S.every(s => PORTALS.filter(p => p.zone === 'town').every(p => D2(s, p) >= 12)), 'none by a dungeon door');
  ok(S.every(s => s.waveKinds.length && s.waveKinds.every(k => sim.constructor && k !== 'rift_stone')), 'each knows which creatures come out of it');
  // break one: an archer that can't die, shooting it
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 12 }); p.maxHp = p.hp = 1e6;
  const s = S[0]; for (const e of [...sim.ents.values()]) if (e.kind !== 'player' && !e.def?.stone && e.zone === 'town' && D2(e, s) < 40) sim.ents.delete(e.id);   // (other stones stay)
  Object.assign(p, { x: s.x - 6, z: s.z, path: [] }); const before = sim.loot.size;
  const evs = []; let t = 0;
  // (500 s from 200 on 17 Dec 2026: creatures expect upgraded gear now, GEAR_CHECK, and this archer wears none)
  while (t < 500 && s.hp > 0) { if (p.target !== s.id) sim.handle('p1', { t: 'attack', id: s.id }); sim.tick(TICK); for (const e of sim.events) if (/^stone/.test(e.e)) evs.push(e); sim.events.length = 0; t += TICK; }
  ok(s.level === 12, `a wild stone takes the level of whoever starts on it (${s.level})`);
  const waves = evs.filter(e => e.e === 'stonewave');
  ok(waves.length === RIFT.waves.length && waves.map(w => w.n).join() === RIFT.waveSize.join(), `${RIFT.waves.length} waves of ${RIFT.waveSize.join(', ')} (${waves.map(w => w.n).join(', ')})`);
  ok(evs.at(-1)?.e === 'stonebreak', 'it breaks');
  const W = [...sim.ents.values()].filter(e => e.temp);
  ok(W.length === RIFT.waveSize.reduce((a, b) => a + b, 0) && W.every(w => w.aggro === p.id), `the wave creatures (${W.length}) all come for the archer`);
  ok(!s.bigKinds.length || W.some(w => s.bigKinds.includes(w.kind)), 'the last wave brings a big one, where big ones live');
  const L = [...sim.loot.values()].slice(before);
  ok(L.some(l => l.gold > 0), 'gold'); ok(L.filter(l => l.item && l.item.slot !== 'potion').length >= 2 && L.some(l => l.item?.rarity >= 1 && l.item.slot !== 'potion'), 'two items, at least one Rare');
  ok(L.some(l => l.item?.base === 'hp_potion'), 'healing potions');
  const due = sim.stoneDue[0] - sim.time; ok(due >= RIFT.respawn[0] && due <= RIFT.respawn[1], `another turns up in ${due.toFixed(0)} s`);
  for (let i = 0; i < 4 / TICK; i++) sim.tick(TICK);
  ok(!sim.ents.has(s.id), 'the broken stone is gone');
  // wave creatures left alone go back into the rift; dead ones don't come back
  for (const w of W) { w.aggro = null; w.idleT = 0; } p.x += 200;
  for (let i = 0; i < (RIFT.fade + 2) / TICK; i++) sim.tick(TICK);
  ok(W.every(w => !sim.ents.has(w.id)), `wave creatures left alone fade after ${RIFT.fade} s`);
  sim.time = sim.stoneDue[0] + 1; sim.tick(TICK);
  ok(stones(sim, 'town').length === RIFT.wild, `a new stone has turned up (${stones(sim, 'town').length})`);
}
// ---- the level: an untouched wild stone keeps to the level of the nearest player, up or down
{ const sim = new Sim(), s = stones(sim, 'town')[0], p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 27 });
  Object.assign(p, { x: s.x - 10, z: s.z, path: [] }); for (let i = 0; i < 2 / TICK; i++) sim.tick(TICK); const up = s.level;
  p.level = 8; for (let i = 0; i < 2 / TICK; i++) sim.tick(TICK);
  ok(up === 27 && s.level === 8, `a stone takes the level of a player who comes near (27 -> ${up}; then 8 -> ${s.level})`); }
// ---- dungeons
for (const [k, lv] of [['cave', 8], ['glacier', 16]]) {
  const sim = new Sim(), p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: lv }); sim.enterDungeon(p, k);
  const S = stones(sim, p.zone), DG = DUNGEONS[k];
  ok(S.length === RIFT.dungeon[k], `${k}: ${RIFT.dungeon[k]} stone(s) in a run (${S.length})`);
  ok(S.every(s => s.minion && s.level === lv), `${k}: at the run's level, not counted as one of its creatures`);
  ok(S.every(s => DG.inside(s.x, s.z, 1.5) && D2(s, DG.start) > 15 && D2(s, DG.boss) >= 12 && (DG.minis || []).every(M => D2(s, M) >= 12)), `${k}: inside, away from the way in, the boss and the guardians`);
  ok(S.every(s => s.waveKinds.every(w => DG.packs.some(P => P.kind === w))), `${k}: its waves are the dungeon's own creatures`);
}
// ---- can an ordinary archer do it? (rare gear a level below, Incendiary Shot and Explosive Arrow (the Fire path's level-2 and level-5 skills since 24 Nov 2026) and Power Shot, 5 potions; stands and shoots)
function run(lvl, where) {
  const sim = new Sim(), p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: lvl, tree: 1, paths: { 2: 'fire', 5: 'fire' }, skills: { power: Math.min(5, lvl >> 1), incend: Math.min(5, lvl >> 1), explode: Math.min(5, lvl >> 1) } });
  for (const base of ['bow', 'a_body', 'a_helmet', 'a_boots', 'a_gloves', 'amulet']) { const it = genItem(Math.max(1, lvl - 1), { base, rarity: 1, cls: 'archer' }); p.equip[it.slot] = it; }
  p.inv = p.inv.map(() => null); p.inv[0] = genPotion('hp_potion', 5); sim.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
  if (where !== 'town') sim.enterDungeon(p, where);
  const s = stones(sim, p.zone)[0];
  for (const e of [...sim.ents.values()]) if (e.kind !== 'player' && e !== s && e.zone === s.zone) sim.ents.delete(e.id);
  Object.assign(p, { zone: s.zone, x: s.x - 7, z: s.z, path: [] });
  let t = 0; const alive = () => [...sim.ents.values()].filter(e => e.kind !== 'player' && e.hp > 0 && e.zone === p.zone);
  while (t < 240 && p.hp > 0 && alive().length) {
    const tgt = alive().sort((a, b) => (a.def.stone - b.def.stone) || D2(a, p) - D2(b, p))[0];
    if (p.hp < p.maxHp * 0.4 && !(p.potCd > 0)) sim.handle('p1', { t: 'potion', kind: 'hp' });
    if (p.mp >= 19 && !(p.cds.explode > 0) && !p.skill) sim.handle('p1', { t: 'cast', s: 'explode', x: tgt.x, z: tgt.z });
    else if (p.mp >= 30 && !p.skill && !(p.atkCd > 0)) sim.handle('p1', { t: 'cast', s: 'incend', id: tgt.id });   // (the standard shot while there is mana to spare)
    else if (p.target !== tgt.id && !p.skill) sim.handle('p1', { t: 'attack', id: tgt.id });
    sim.tick(TICK); sim.events.length = 0; t += TICK;
  }
  return { won: p.hp > 0 && !alive().length, t, pots: 5 - (p.inv[0]?.qty ?? 0) };
}
for (const [lvl, where] of [[5, 'town'], [10, 'town'], [15, 'town'], [8, 'cave'], [16, 'glacier']]) {
  const rs = Array.from({ length: 4 }, () => run(lvl, where)), won = rs.filter(r => r.won).length, avg = k => (rs.reduce((a, r) => a + r[k], 0) / rs.length);
  ok(won >= 3, `${where} at level ${lvl}: ${won}/4 survived, ${avg('t').toFixed(0)} s, ${avg('pots').toFixed(1)} potions`);
}
console.log(bad ? `${bad} rift checks failed` : 'all rift checks passed'); process.exit(bad ? 1 : 0);
