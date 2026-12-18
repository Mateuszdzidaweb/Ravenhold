// The dungeons: private copies, Rift Stones, the glacier's gates and braziers, the guardians and bosses, their loot.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { CAVE, DUNGEONS, baseZone, dungeonOf } from '../dungeon.js';
import { GATE_HINT, gateCovers } from '../glacier.js';
import { LEGENDARIES, STONE_DROP, dropLevel, genItem, genPotion, greyMf, greyMul, stoneDrops } from '../items.js';
import { gemDrops } from '../gems.js';
import { cellCenter, lineOfSight, toCell, walkable } from '../path.js';
import { addToRecord } from '../records.js';
import { RIFT } from '../rift.js';
import { AGENT_RADIUS, CELL, DECOR, ENEMY_SPAWNS, PORTALS, ZONES } from '../world.js';
import { ARROW, BOSS_LEG_CHANCE, CANDLE, COLOSSUS, ENEMY, FIRST_CLEAR_XP, PILLAR_REGROW, RIME, dist, rnd } from './common.js';

export class DungeonsPart {
  // ------------------------------------------------------------ the dungeons (shared/dungeon.js, DUNGEONS)
  // Going in makes a private copy of the dungeon for that player: zone '<key>~<n>' ('cave~3', 'glacier~7'; only the plain
  // key to the client, see server.js), its monsters at the player's level, none of which come back. In the Hollow Deep,
  // kill them all and the boss rises. A dungeon with a minimum level turns away anyone below it.
  // A party (14 Dec 2026, docs/design/social.md) shares one copy: a member going in joins the copy another member holds,
  // and its creatures grow 60% more life for each member that comes in (partyCopy, joinCopy). A copy made for a party is
  // at the level of its highest member here.
  enterDungeon(p, key = 'cave') {
    const DG = DUNGEONS[key]; if (!DG) return;
    if (p.level < (DG.minLevel || 1)) { this.events.push({ e: 'deny', id: p.id, msg: `${DG.name} is for level ${DG.minLevel} and up` }); return; }
    const shared = this.partyCopy(p, key);
    if (p.tp?.from.dg && p.tp.from.dg !== shared?.id) this.closeTownPortal(p);   // a portal into an old copy goes with it
    if (p.dg && p.dg !== shared?.id) this.exitCopy(p);
    if (shared) return this.joinCopy(p, shared);
    const mates = (this.partyOf?.(p.id) || []).map(i => this.ents.get(i)).filter(q => q?.kind === 'player');
    const id = ++this.dgSeq, zone = key + '~' + id, L = Math.max(p.level, ...mates.map(q => q.level));
    for (const P of DG.packs) for (const [x, z] of P.pts) this.spawnEnemy({ kind: P.kind, x, z, lvl: [L + (P.up || 0), L + (P.up || 0)], pack: P.pack + '~' + id }, zone, id);
    const D = { id, key, owner: p.id, members: new Set([p.id]), zone, level: L, total: DG.total, killed: 0, phase: DG.rule === 'gates' ? 'wall' : DG.boss ? 'clear' : 'explore', boss: null };
    this.dungeons.set(id, D);
    if (DG.gates) this.gateGrid(D);   // its own walkable grid, with the gates closed
    if (DG.braziers) D.ob = { br: DG.braziers.map(() => 0), open: {}, runes: 0, minis: Object.fromEntries((DG.minis || []).map(M => [M.id, 0])) };
    this.caveChests(D);
    if (DG.minis) this.spawnMinis(D);   // the guardians; the boss wakes when his seal opens (openGate)
    for (let i = 0; i < (RIFT.dungeon[key] || 0); i++) this.placeStone(zone, D);   // Rift Stones in this run
    this.putInCopy(p, D);
  }
  putInCopy(p, D) {
    const DG = DUNGEONS[D.key];
    Object.assign(p, { zone: D.zone, x: DG.start.x, z: DG.start.z, rot: Math.PI / 2, path: [], target: null, skill: null, portal: null, pickup: null, dg: D.id });
    this.events.push({ e: 'portal', id: p.id, zone: D.zone }, { e: 'dgstart', id: p.id, n: DG.total, dk: D.key });
    this.dungeonProgress(p);
  }
  // the copy of this dungeon a party member of p's holds, if any
  partyCopy(p, key) {
    for (const i of this.partyOf?.(p.id) || []) { if (i === p.id) continue; const D = this.dungeons.get(this.ents.get(i)?.dg); if (D?.key === key) return D; }
    return null;
  }
  // a party member comes into the copy: the creatures still standing grow tougher (60% more life per member)
  joinCopy(p, D) {
    if (!D.members.has(p.id)) {
      const k = D.members.size, f = (1 + 0.6 * k) / (1 + 0.6 * (k - 1)); D.members.add(p.id);
      for (const e of this.ents.values()) if (e.dg === D.id && e.kind !== 'player' && e.hp > 0 && !e.def?.stone) { e.maxHp = Math.round(e.maxHp * f); e.hp = Math.round(e.hp * f); }
    }
    if (p.zone === D.zone) { p.dg = D.id; return; }
    this.putInCopy(p, D);
  }
  // a member is done with the copy (left it, died out of it, logged off, their portal back closed): it ends with the last
  exitCopy(p) {
    const D = this.dungeons.get(p.dg); p.dg = null; if (!D) return;
    D.members.delete(p.id);
    if (![...D.members].some(i => this.ents.get(i)?.dg === D.id)) this.endDungeon(D.id);
    else if (D.owner === p.id) D.owner = [...D.members][0];
  }
  // tell everyone in the copy (events that went to its one owner before parties)
  dgTell(D, ev) { for (const i of D.members) if (this.ents.get(i)?.dg === D.id) this.events.push({ ...ev, id: i }); }
  dgEach(D, fn) { for (const i of D.members) { const q = this.ents.get(i); if (q?.dg === D.id) fn(q); } }
  // walking out through the dungeon's door: back outside it, the copy gone
  leaveDungeon(p) {
    const DG = dungeonOf(p.zone) || CAVE;
    if (p.dg) this.exitCopy(p);
    Object.assign(p, { zone: 'town', x: DG.outside.x, z: DG.outside.z, rot: 0, path: [], target: null, skill: null });
    this.events.push({ e: 'portal', id: p.id, zone: 'town' });
  }
  endDungeon(id) {
    const D = this.dungeons.get(id); if (!D) return; this.dungeons.delete(id);
    for (const [k, e] of this.ents) if (e.dg === id && e.kind !== 'player') this.ents.delete(k);
    for (const [k, l] of this.loot) if (l.zone === D.zone) this.loot.delete(k);
    for (const [k, c] of this.chests) if (c.dg === id) { this.chests.delete(k); this.chestVer++; }
    this.zones = this.zones.filter(z => z.zone !== D.zone); this.shots = this.shots.filter(q => q.zone !== D.zone);
    if (this.grids[D.zone] !== this.grids[D.key]) delete this.grids[D.zone];   // the copy's own grid (gates)
    for (const i of D.members) { const p = this.ents.get(i); if (p?.dg === id) p.dg = null; }
  }
  // the way out (15 Nov 2026): when a dungeon's boss falls, a portal opens a few steps from where he fell; step into it
  // and you're back outside the dungeon's door in the world (Sim.leaveDungeon), the copy done with
  openWayOut(D, t) {
    const g = this.grids[D.zone], p = this.ents.get(D.owner), a = p ? Math.atan2(p.x - t.x, p.z - t.z) : 0;
    for (const r of [3, 2, 4, 1.5]) for (const turn of [0, 0.8, -0.8, 1.6, -1.6, Math.PI]) { const x = t.x + Math.sin(a + turn) * r, z = t.z + Math.cos(a + turn) * r;
      if (walkable(g, x, z)) { D.home = { x: +x.toFixed(2), z: +z.toFixed(2) }; this.dgTell(D, { e: 'wayout', x: D.home.x, z: D.home.z }); return; } }
    D.home = { x: t.x, z: t.z }; this.dgTell(D, { e: 'wayout', x: t.x, z: t.z });
  }
  // a monster in a copy died: count it. Each dungeon has its own rule (DUNGEONS[key].rule): in the Hollow Deep ('clear')
  // the last one wakes the boss; in Frostfang Glacier ('gates') you open the way with objectives instead, and kills only count
  dgKill(t) {
    const D = this.dungeons.get(t.dg); if (!D) return;
    if (t.def.boss) return this.dungeonCleared(D, t);
    if (t.mini && D.ob) this.miniDown(D, t);
    if (t.minion) return;   // the creatures a boss calls don't count
    D.killed++;
    const DG = DUNGEONS[D.key];
    if ((DG.rule || 'clear') === 'clear' && D.killed >= D.total && D.phase === 'clear' && DG.boss) { D.phase = 'boss'; this.wakeBoss(D, true); }
  }
  dungeonCleared(D, boss) {
    D.phase = 'done';
    this.dgTell(D, { e: 'dgclear', name: boss.name });
    this.dgEach(D, player => {
      this.firstClear(D, boss, player);
      addToRecord(player, 'dungeons');
      this.qEvent(player, 'dungeon', { ev: 'boss', dk: D.key, justCleared: true });
    });
    this.openWayOut(D, boss);
  }
  gateHint(p, any = false) {   // walking up against a closed gate (or clicking past it) says what opens it, at most every 8 s
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone || p.hintAt > this.time) return;
    const g = DUNGEONS[D.key].gates.find(q => !D.ob.open[q.id] && (any || gateCovers(q, p.x, p.z, 2.2)));
    if (g) { p.hintAt = this.time + 8; this.events.push({ e: 'deny', id: p.id, msg: `${g.name} blocks the way. ${GATE_HINT[g.opens] || ''}` }); }
  }
  // the first time someone clears a dungeon with a record of clears (Frostfang Glacier): a Unique for their class at
  // the boss's feet and bonus experience; after that it's only counted
  firstClear(D, t, p) {
    if (!p || p.kind !== 'player' || !DUNGEONS[D.key].checkpoint) return;
    p.clears ||= {}; const first = !p.clears[D.key]; p.clears[D.key] = (p.clears[D.key] || 0) + 1; p.dirty = true;
    if (!first) return;
    this.dropLoot(D.zone, t.x + 1, t.z, { item: genItem(t.level, { rarity: 2, cls: p.cls }), own: p.id });
    this.giveXp(p, FIRST_CLEAR_XP); this.events.push({ e: 'firstclear', id: p.id, name: DUNGEONS[D.key].name, xp: FIRST_CLEAR_XP });
  }
  wakeBoss(D, announce) {
    const B = DUNGEONS[D.key].boss, L = D.level + B.up;
    const e = this.spawnEnemy({ kind: B.kind, x: B.x, z: B.z, lvl: [L, L], pack: 'boss~' + D.id }, D.zone, D.id); D.boss = e;
    e.home = { x: B.x, z: B.z };
    if (announce) this.dgTell(D, { e: 'bossrise', x: B.x, z: B.z, name: ENEMY[B.kind].name });
  }
  // ---- Rift Stones (shared/rift.js). A stone is a creature that never moves or fights; its waves are ordinary creatures
  // of the kinds that live nearby, marked `temp` (they never come back, and fade if left alone)
  stoneBroken(player, stone) {
    const dungeon = stone.dg ? this.dungeons.get(stone.dg)?.key : null;
    this.events.push({ e: 'stonebreak', id: stone.id, x: +stone.x.toFixed(2), z: +stone.z.toFixed(2) });
    addToRecord(player, 'stones');
    this.qEvent(player, 'stone', { dk: dungeon });
  }
  placeStone(zone, D = null) {
    const g = this.grids[zone]; if (!g) return;
    const others = [...this.ents.values()].filter(e => e.def?.stone && e.zone === zone && e.hp > 0), chests = [...this.chests.values()].filter(c => c.zone === zone);
    const doors = PORTALS.filter(p => p.zone === baseZone(zone)), far = (x, z) => others.every(o => Math.hypot(o.x - x, o.z - z) >= RIFT.apart) && chests.every(c => Math.hypot(c.x - x, c.z - z) >= 6) && doors.every(p => Math.hypot(p.x - x, p.z - z) >= 12);
    let at = null;
    if (D) {   // a dungeon run: in a room that isn't the first or the boss's
      const DG = DUNGEONS[D.key], rooms = DG.rooms.filter((r, i) => i > 0 && !r.arena && r.id !== 'throne' && r.id !== 'gate' && r.r >= 6);
      if (!rooms.length) return;   // a small dungeon (made in /editor) may have no room for one
      for (let k = 0; k < 60 && !at; k++) { const r = rooms[Math.floor(Math.random() * rooms.length)], a = Math.random() * Math.PI * 2, d = Math.random() * r.r * 0.5, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
        if (walkable(g, x, z) && DG.inside(x, z, 2) && far(x, z) && [...(DG.minis || []), ...(DG.braziers || []), DG.boss].every(o => Math.hypot(o.x - x, o.z - z) >= 12)) at = { x, z }; }   // clear of guardians and braziers
    } else {   // the wilds: anywhere outside the walls, clear of camps' props
      const b = ZONES.town.bounds;
      for (let k = 0; k < 200 && !at; k++) { const x = 50 + Math.random() * (b.maxX - 54), z = b.minZ + 4 + Math.random() * (b.maxZ - b.minZ - 8);
        if (walkable(g, x, z) && DECOR.every(o => Math.hypot(o.x - x, o.z - z) > 3) && far(x, z)) at = { x, z }; }
    }
    if (!at) return;
    // the creatures that live nearby come out of it (in a dungeon, the dungeon's own)
    const near = D ? DUNGEONS[D.key].packs.map(P => P.kind) : ENEMY_SPAWNS.filter(s => Math.hypot(s.x - at.x, s.z - at.z) < 35 && !ENEMY[s.kind]?.elite).map(s => s.kind);
    const lvl = D ? D.level : Math.max(1, Math.round(ENEMY_SPAWNS.filter(s => Math.hypot(s.x - at.x, s.z - at.z) < 35).reduce((a, s, i, l) => a + (s.lvl[0] + s.lvl[1]) / 2 / l.length, 0)) || 1);
    const e = this.spawnEnemy({ kind: 'rift_stone', x: +at.x.toFixed(1), z: +at.z.toFixed(1), lvl: [lvl, lvl], pack: 'stone' }, zone, D?.id ?? null);
    e.rot = Math.random() * Math.PI * 2; e.waves = 0; if (D) e.minion = true;   // (a dungeon's stone doesn't count towards its kills)
    const kinds = [...new Set(near)].filter(k => ENEMY[k] && !ENEMY[k].still && !ENEMY[k].boss && !ENEMY[k].mini);
    e.waveKinds = kinds.filter(k => ENEMY[k].hp <= RIFT.light); e.bigKinds = kinds.filter(k => ENEMY[k].hp > RIFT.light);
    if (!e.waveKinds.length) e.waveKinds = RIFT.kinds[baseZone(zone)] || ['wolf'];
    return e;
  }
  stoneWaves(t, by) {
    while (t.waves < RIFT.waves.length && t.hp < t.maxHp * RIFT.waves[t.waves]) {
      const i = t.waves++, n = RIFT.waveSize[i], g = this.grids[t.zone], L = t.level, last = i === RIFT.waves.length - 1, foe = by?.kind === 'player' ? by : null;
      for (let k = 0; k < n; k++) {
        let x = t.x, z = t.z; for (let tries = 0; tries < 12; tries++) { const a = Math.random() * Math.PI * 2, r = RIFT.waveR[0] + Math.random() * (RIFT.waveR[1] - RIFT.waveR[0]); if (walkable(g, t.x + Math.cos(a) * r, t.z + Math.sin(a) * r)) { x = t.x + Math.cos(a) * r; z = t.z + Math.sin(a) * r; break; } }
        const list = last && k === 0 && t.bigKinds.length ? t.bigKinds : t.waveKinds, kind = list[Math.floor(Math.random() * list.length)], c = this.spawnEnemy({ kind, x, z, lvl: [L, L], pack: 'wave~' + t.id }, t.zone, t.dg);
        c.temp = true; if (t.dg) c.minion = true; if (foe) { c.aggro = foe.id; this.events.push({ e: 'aggro', id: c.id }); }
      }
      this.events.push({ e: 'stonewave', id: t.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), i, n });
    }
  }
  // what a broken stone leaves: gold, two items (at least one Rare, and a Unique now and then), potions
  stoneLoot(p, t) {
    const L = t.level, drops = [{ gold: Math.round(rnd(14, 22) * L * (1 + p.S.gf / 100)) }];
    drops.push({ item: genItem(dropLevel(p.level), { rarity: Math.random() < 0.1 ? 2 : 1, cls: Math.random() < 0.75 ? p.cls : undefined }) });   // items at the player's level (dropLevel), 18 Nov 2026
    drops.push({ item: genItem(dropLevel(p.level), { mf: p.S.mf + 60, cls: Math.random() < 0.6 ? p.cls : undefined }) });
    drops.push({ item: genPotion('hp_potion', 2) }); if (Math.random() < 0.5) drops.push({ item: genPotion('mp_potion', 1) });
    drops.push(...this.matDrops(L, [4, 8], 0.15));   // scrap, and now and then a Golden Stone
    drops.push(...this.stoneDrop(STONE_DROP.stone));   // crafting stones
    drops.push(...gemDrops('stone', p.level, p.cls));   // a skill gem or gem sockets, often (shared/gems.js)
    // (the next Rift Stone is scheduled where it's killed, shared/sim/combat.js: once, however many players roll this)
    return drops;
  }
  // ---- gates and braziers (Frostfang Glacier, shared/glacier.js). A copy with gates gets its own grid; a closed gate's
  // cells are blocked in it, an opened one's are given back. The client draws them from the same data (me.dg.ob)
  gateGrid(D) {
    const base = this.grids[D.key], g = { ...base, blocked: base.blocked.slice() }; this.grids[D.zone] = g;
    for (const gate of DUNGEONS[D.key].gates) this.setGate(D, gate, true);
  }
  setGate(D, gate, closed) {
    const g = this.grids[D.zone], base = this.grids[D.key], pad = gate.w / 2 + AGENT_RADIUS + CELL;
    const xs = gate.segs.flatMap(t => [t.x1, t.x2]), zs = gate.segs.flatMap(t => [t.z1, t.z2]);
    const [c0, r0] = toCell(g, Math.min(...xs) - pad, Math.min(...zs) - pad), [c1, r1] = toCell(g, Math.max(...xs) + pad, Math.max(...zs) + pad);
    for (let r = Math.max(0, r0); r <= Math.min(g.rows - 1, r1); r++) for (let c = Math.max(0, c0); c <= Math.min(g.cols - 1, c1); c++) {
      const [x, z] = cellCenter(g, c, r); if (gateCovers(gate, x, z, AGENT_RADIUS)) g.blocked[r * g.cols + c] = closed ? 1 : base.blocked[r * g.cols + c]; }
  }
  lightBrazier(D, i) {
    if (!D?.ob || D.ob.br[i]) return;
    D.ob.br[i] = 1; const B = DUNGEONS[D.key].braziers[i];
    this.dgTell(D, { e: 'brazier', i, x: B.x, z: B.z, n: D.ob.br.filter(Boolean).length, of: D.ob.br.length });
    if (D.ob.br.every(Boolean)) for (const gate of DUNGEONS[D.key].gates) if (gate.opens === 'braziers') this.openGate(D, gate);
  }
  openGate(D, gate) {
    if (D.ob.open[gate.id]) return;
    D.ob.open[gate.id] = 1; this.setGate(D, gate, false);
    this.dgTell(D, { e: 'gate', g: gate.id, name: gate.name });
    if (gate.opens === 'runes' && !D.boss) this.wakeBoss(D, true);   // the seal breaks and the Colossus wakes
    this.glacierPhase(D); this.dgEach(D, q => this.dungeonProgress(q));
  }
  // quest steps of type 'dungeon' (shared/quests.js): what's done in the copy you're in, told to your quests
  dungeonProgress(p) {
    const D = p?.dg && this.dungeons.get(p.dg); if (!D || p.zone !== D.zone) return;
    const dk = D.key; this.qEvent(p, 'dungeon', { ev: 'enter', dk });
    if (D.ob?.open.icewall) this.qEvent(p, 'dungeon', { ev: 'icewall', dk });
    if (D.ob) this.qEvent(p, 'dungeon', { ev: 'rune', dk, n: D.ob.runes });
    if (D.phase === 'done') this.qEvent(p, 'dungeon', { ev: 'boss', dk });
  }
  // the dungeon's phase from its objectives: the wall, then the runes, then the boss (the tracker shows each)
  glacierPhase(D) {
    if (D.phase === 'done' || !D.ob) return;
    const gates = DUNGEONS[D.key].gates, open = id => !!D.ob.open[id];
    D.phase = gates.some(g => g.opens === 'braziers' && !open(g.id)) ? 'wall' : gates.some(g => g.opens === 'runes' && !open(g.id)) ? 'runes' : 'boss';
  }
  // ---- the guardians (milestone 2). Each holds a Frost Rune; three runes open the Colossus Seal
  spawnMinis(D) {
    for (const M of DUNGEONS[D.key].minis) {
      const L = D.level + 1, e = this.spawnEnemy({ kind: M.kind, x: M.x, z: M.z, lvl: [L, L], pack: 'mini~' + M.id + '~' + D.id }, D.zone, D.id);
      e.mini = M.id; e.home = { x: M.x, z: M.z };
      if (M.pillars) { e.pillarSpots = M.pillars; e.pillars = M.pillars.map(P => this.growPillar(e, P)); e.shield = true; }
    }
  }
  growPillar(e, P) { const pl = this.spawnEnemy({ kind: 'crystal_pillar', x: P.x, z: P.z, lvl: [e.level, e.level], pack: 'pillar~' + e.dg }, e.zone, e.dg); pl.minion = true; pl.rot = 0; return pl.id; }
  miniDown(D, t) {
    if (D.ob.minis[t.mini]) return; D.ob.minis[t.mini] = 1;
    for (const id of t.pillars || []) { const pl = this.ents.get(id); if (pl && pl.hp > 0) this.damage(pl, 1e9, null); }   // her pillars shatter with her
    t.shield = false;
    this.dropLoot(D.zone, t.x, t.z, { qi: 'Frost Rune', owner: D.owner, dg: D.id, rune: true });
    this.dgTell(D, { e: 'minidown', name: t.name, x: +t.x.toFixed(2), z: +t.z.toFixed(2) });
  }
  takeRune(p) {
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob) return;
    const of = DUNGEONS[D.key].minis.length; D.ob.runes = Math.min(of, D.ob.runes + 1);
    this.dgTell(D, { e: 'rune', n: D.ob.runes, of }); this.dgEach(D, q => this.dungeonProgress(q));
    if (D.ob.runes >= of) for (const gate of DUNGEONS[D.key].gates) if (gate.opens === 'runes') this.openGate(D, gate);
  }
  // pushed away from (fx, fz) by up to `far` m along the ground: stops at the last walkable step, so never over an edge
  knockBack(p, fx, fz, far) {
    if (p.S?.leg?.wardenstride || p.S?.ccImmune) return;   // Wardenstride (and the Immovable keystone): nothing knocks you back
    let dx = p.x - fx, dz = p.z - fz, L = Math.hypot(dx, dz); if (L < 0.01) { dx = -Math.sin(p.rot); dz = -Math.cos(p.rot); L = 1; }
    dx /= L; dz /= L; const g = this.grids[p.zone]; let x = p.x, z = p.z;
    for (let s = 0.25; s <= far; s += 0.25) { const nx = p.x + dx * s, nz = p.z + dz * s; if (!walkable(g, nx, nz)) break; x = nx; z = nz; }
    Object.assign(p, { x, z, path: [] }); this.events.push({ e: 'knock', id: p.id, x: +x.toFixed(2), z: +z.toFixed(2) });
  }
  // a hit on every player in a circle; `done` keeps one hit per player per cast
  areaHit(e, x, z, r, mul, done, after) {
    for (const p of this.targets) if (p.zone === e.zone && p.hp > 0 && !(done && done.has(p.id)) && Math.hypot(p.x - x, p.z - z) <= r) {
      done?.add(p.id); const rolled = !!p.roll; this.damage(p, rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * mul, e); if (!rolled && p.hp > 0) after?.(p); }
  }
  // the Crystal Matron: shielded while any of her pillars stands (shoot them: they have their own life); grows one back
  // every 30 s while she fights; and every few seconds a burst of crystal round herself (a red circle: step out)
  tickMatron(e, dt) {
    const B = e.bs ||= { regrowT: PILLAR_REGROW, burstCd: 5, cast: null }, t = this.ents.get(e.aggro);
    e.shield = (e.pillars || []).some(id => this.ents.get(id)?.hp > 0);
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    B.burstCd -= dt;
    if ((B.regrowT -= dt) <= 0) { B.regrowT = PILLAR_REGROW;
      const i = e.pillars.findIndex(id => !(this.ents.get(id)?.hp > 0));
      if (i >= 0) { const P = e.pillarSpots[i]; e.pillars[i] = this.growPillar(e, P); e.shield = true; this.events.push({ e: 'regrow', id: e.id, x: P.x, z: P.z }); } }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { this.areaHit(e, C.x, C.z, C.r, 1.4); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'nova', r: C.r }); B.cast = null; }
      return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.burstCd <= 0 && dist(e, t) < 4) { B.burstCd = rnd(7, 9); B.cast = { t: 1.3, x: e.x, z: e.z, r: 3.6 };
      this.events.push({ e: 'tele', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: 3.6, t: 1.3 }); return true; }
    return false;
  }
  // the Bridge Warden: a heavy slam where you stand (a red circle), and whoever it catches is thrown back a few metres:
  // along the ground, never over the edge of the crevasse, though it can stop right at it
  tickWarden(e, dt) {
    const B = e.bs ||= { slamCd: 3, cast: null }, t = this.ents.get(e.aggro); B.slamCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { this.areaHit(e, C.x, C.z, C.r, 1.5, null, p => { this.knockBack(p, e.x, e.z, 4.5); this.freeze(p, 1, e); });   /* (10 Dec 2026: and frozen where you land) */ this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); B.cast = null; }
      return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.slamCd <= 0 && dist(e, t) < 6) { B.slamCd = rnd(5.5, 7.5); B.cast = { t: 1.2, x: t.x, z: t.z, r: 3.0 }; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.0, t: 1.2 }); return true; }
    return false;
  }
  // the Pale Herald: a slow frost nova round herself (2 s to walk out of the red circle; caught, you're hurt and chilled),
  // and at half her life two Pale Cultists come to her call
  tickHerald(e, dt) {
    const B = e.bs ||= { novaCd: 4, called: false, cast: null }, t = this.ents.get(e.aggro); B.novaCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { if (C.k === 'nova') { this.areaHit(e, C.x, C.z, C.r, 1.3, null, p => this.chill(p, 0.6, 3)); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'nova', r: C.r }); } B.cast = null; }
      return true; }
    if (!B.called && e.hp < e.maxHp * 0.5) {
      B.called = true; const L = Math.max(1, e.level - 1);
      for (const s of [-1, 1]) { const a = e.rot + s * 1.4, x = e.x + Math.sin(a) * 3, z = e.z + Math.cos(a) * 3; const at = walkable(this.grids[e.zone], x, z) ? { x, z } : { x: e.x, z: e.z };
        const c = this.spawnEnemy({ kind: 'pale_cultist', x: at.x, z: at.z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); c.minion = true; c.aggro = t.id; this.events.push({ e: 'aggro', id: c.id }); }
      B.cast = { k: 'roar', t: 1.0 }; this.events.push({ e: 'summon', id: e.id }); return true; }
    if (this.time - (e.swungAt ?? -9) < 0.8) return false;
    if (B.novaCd <= 0 && dist(e, t) < 7) { B.novaCd = rnd(9, 12); B.cast = { k: 'nova', t: 2.0, x: e.x, z: e.z, r: 6 };
      this.events.push({ e: 'tele', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: 6, t: 2.0 }); return true; }
    return false;
  }
  // the Rime Caster (see RIME): keeps its distance, aims along a red line, throws an ice shard you can step aside from;
  // the Bone Archer (see ARROW) the same, but it tracks you while it draws, leads you, and shows no line
  tickCaster(e, dt) {
    const t = this.ents.get(e.aggro); if (!t || t.hp <= 0 || t.zone !== e.zone) { e.bs = null; return false; }
    const B = e.bs ||= { aim: null, repathT: 0 }, d = dist(e, t), g = this.grids[e.zone], speed = e.def.speed * (1 - this.slowOf(e));
    const K = e.def.arrow ? ARROW : RIME;
    if (e.def.arrow) {   // an archer follows you with its eyes: your step since the last tick, for leading the shot
      if (B.px != null && dt > 0) { const k = Math.min(1, dt * 6); B.vx = (B.vx || 0) * (1 - k) + (t.x - B.px) / dt * k; B.vz = (B.vz || 0) * (1 - k) + (t.z - B.pz) / dt * k; }
      B.px = t.x; B.pz = t.z; }
    if (B.aim) { B.aim.t -= dt; e.path = []; e.state = 'fight';
      if (e.def.arrow) { const fl = Math.min(ARROW.LEAD, d / ARROW.SPEED), vv = Math.hypot(B.vx || 0, B.vz || 0) > 12 ? 0 : 1;   // (a blink or a portal isn't a step)
        B.aim.tx = t.x + (B.vx || 0) * fl * vv; B.aim.tz = t.z + (B.vz || 0) * fl * vv; }
      e.rot = Math.atan2(B.aim.tx - e.x, B.aim.tz - e.z); if (B.aim.t <= 0) { this.throwShard(e, B.aim.tx, B.aim.tz); B.aim = null; } return true; }
    if (d < K.BACK) {   // too close: back off
      if (!e.path.length) { const a = Math.atan2(e.x - t.x, e.z - t.z); for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) { const x = e.x + Math.sin(a + turn) * 4, z = e.z + Math.cos(a + turn) * 4; if (walkable(g, x, z)) { this.pathTo(e, x, z); break; } } }
      e.state = this.stepPath(e, speed, dt) ? 'run' : 'fight'; return true; }
    if (d > K.RANGE - 1.5 || !lineOfSight(g, e.x, e.z, t.x, t.z)) {   // out of reach or out of sight: close in
      if ((B.repathT -= dt) <= 0 || !e.path.length) { B.repathT = 0.6; this.pathTo(e, t.x, t.z); }
      e.state = this.stepPath(e, speed, dt) ? 'run' : 'fight'; return true; }
    e.path = []; e.state = 'fight'; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
    if (e.atkCd <= 0) { e.atkCd = e.def.atkRate; e.swungAt = this.time; B.aim = { t: K.AIM, tx: t.x, tz: t.z };
      this.events.push({ e: 'aim', ...(e.def.arrow && { a: 1 }), id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), tx: +t.x.toFixed(2), tz: +t.z.toFixed(2), t: K.AIM }); }
    return true;
  }
  throwShard(e, tx, tz, o = null) {   // o: a creature's bolt (enemy-skills.js): { speed, range, on, mult, el }
    const K = o ? { SPEED: o.speed, RANGE: o.range } : e.def.arrow ? ARROW : RIME, dx = tx - e.x, dz = tz - e.z, L = Math.hypot(dx, dz) || 1, vx = dx / L * K.SPEED, vz = dz / L * K.SPEED, id = 's' + this.nextId++;
    const q = { id, by: e.id, zone: e.zone, x: e.x + dx / L * 0.6, z: e.z + dz / L * 0.6, vx, vz, t: K.RANGE / K.SPEED, dmg: rnd(e.def.dmg[0], e.def.dmg[1]) * e.dmgMul * (o?.mult || 1), arrow: !o && !!e.def.arrow, ...(o && { on: o.on, bolt: o.el }), ...(e.def.arrow && (e.arrowN = (e.arrowN || 0) + 1) % 3 === 0 && { on: { chill: [0.4, 2] }, pin: 1 }) };   // (a Bone Archer's arrow: no chill, but every third pins you: slowed; 10 Dec 2026)
    this.shots.push(q); this.events.push({ e: 'iceshard', ...(q.arrow && { a: 1 }), ...(q.pin && { pin: 1 }), ...(q.bolt && { b: q.bolt }), sid: id, id: e.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2), vx: +vx.toFixed(2), vz: +vz.toFixed(2), t: q.t });
  }
  tickShots(dt) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const q = this.shots[i]; q.x += q.vx * dt; q.z += q.vz * dt; q.t -= dt; let end = q.t <= 0 || !walkable(this.grids[q.zone], q.x, q.z);
      if (!end) for (const p of this.targets || []) if (p.zone === q.zone && p.hp > 0 && Math.hypot(p.x - q.x, p.z - q.z) <= RIME.R) {
        end = true; const rolled = !!p.roll, by = this.ents.get(q.by) || null; this.damage(p, q.dmg, by); if (!rolled && p.hp > 0 && !q.arrow && !q.bolt) this.chill(p, 0.3, 2); if (!rolled && p.hp > 0 && q.on) this.skillOn(p, q.on, by, q.dmg); break; }
      if (end) { this.shots.splice(i, 1); this.events.push({ e: 'shardend', ...(q.arrow && { a: 1 }), ...(q.bolt && { b: q.bolt }), sid: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2) }); }
    }
  }
  // the Glacial Colossus (see COLOSSUS above): true = he acted this tick
  tickColossus(e, dt) {
    const C0 = COLOSSUS, B = e.bs ||= { slamCd: 4, iceCd: 3, ice: [], armourT: 0, whiteCd: 0, phase: 1, fightT: 0, cast: null, raged: false }, t = this.ents.get(e.aggro);
    // falling icicles land whatever else he's doing
    for (let i = B.ice.length - 1; i >= 0; i--) { const I = B.ice[i]; if ((I.t -= dt) > 0) continue; B.ice.splice(i, 1); this.areaHit(e, I.x, I.z, C0.ICICLE_R, 1.1); }
    if (!t || t.hp <= 0 || t.zone !== e.zone) {   // the fight's over (you fell or left): he calms down, and his rage clock starts again
      B.cast = null; B.fightT = 0; if (B.raged) { B.raged = false; e.dmgMul /= C0.ENRAGE_DMG; } return false; }
    B.fightT += dt; B.slamCd -= dt; B.iceCd -= dt;
    if (!B.raged && B.fightT >= C0.ENRAGE_T) { B.raged = true; e.dmgMul *= C0.ENRAGE_DMG; this.events.push({ e: 'enrage', id: e.id }); }
    const ph = e.hp > e.maxHp * 0.6 ? 1 : e.hp > e.maxHp * 0.3 ? 2 : 3;
    if (ph > B.phase) { B.phase = ph; this.events.push({ e: 'phase', id: e.id, n: ph });
      if (ph === 2) { e.armour = true; this.events.push({ e: 'armour', id: e.id, on: 1 }); }
      if (ph === 3) { e.armour = false; e.atkMul = C0.FAST; B.whiteCd = 0; } }
    if (ph === 2) {   // the ice armour: it melts beside a burning brazier, and forms again
      if (e.armour) { const H = dungeonOf(e.zone)?.hallBraziers || []; if (H.some(b => Math.hypot(b.x - e.x, b.z - e.z) <= C0.ARMOUR_REACH)) { e.armour = false; B.armourT = C0.ARMOUR_BACK; this.events.push({ e: 'armour', id: e.id, on: 0, x: +e.x.toFixed(2), z: +e.z.toFixed(2) }); } }
      else if ((B.armourT -= dt) <= 0) { e.armour = true; this.events.push({ e: 'armour', id: e.id, on: 1 }); }
    }
    if (ph === 3 && (B.whiteCd -= dt) <= 0) {   // a whiteout, and Shard Golems out of it (no more than six at once)
      B.whiteCd = C0.WHITEOUT_EVERY; this.events.push({ e: 'whiteout', id: e.dg && this.dungeons.get(e.dg)?.owner, t: C0.WHITEOUT_T });
      const L = Math.max(1, e.level - 2), have = [...this.ents.values()].filter(o => o.minion && o.dg === e.dg && o.hp > 0 && o.kind === 'shard_golem').length;
      for (let i = 0; i < Math.min(3, 6 - have); i++) { const a = Math.random() * Math.PI * 2, x = e.x + Math.sin(a) * 5, z = e.z + Math.cos(a) * 5; if (!walkable(this.grids[e.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: 'shard_golem', x, z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); w.minion = true; w.aggro = t.id; this.events.push({ e: 'aggro', id: w.id }); }
    }
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { if (C.k === 'slam') { this.areaHit(e, C.x, C.z, C.r, 1.7, null, p => this.freeze(p, 1, e)); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); } B.cast = null; }
      return true; }
    if (B.iceCd <= 0) {   // icicles: 3-5 red circles round you (one where you stand); he doesn't stop for it
      B.iceCd = ph === 1 ? rnd(6, 8) : rnd(9, 12); const n = 3 + Math.floor(Math.random() * 3), pts = [[t.x, t.z]];
      for (let i = 1; i < n; i++) { const a = Math.random() * Math.PI * 2, r = rnd(1.8, 4.5); pts.push([t.x + Math.sin(a) * r, t.z + Math.cos(a) * r]); }
      for (const [x, z] of pts) B.ice.push({ x, z, t: C0.ICICLE_T });
      this.events.push({ e: 'icicles', id: e.id, pts: pts.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), r: C0.ICICLE_R, t: C0.ICICLE_T });
    }
    if (this.time - (e.swungAt ?? -9) < (e.combo % 3 === 0 ? 1.3 : 0.8)) return false;
    if (B.slamCd <= 0 && dist(e, t) < 5.5) {   // the slam: a red circle where you stand, a second to get out
      B.slamCd = rnd(6.5, 8.5); B.cast = { k: 'slam', t: 1.1, x: t.x, z: t.z, r: 3.4 }; e.rot = Math.atan2(t.x - e.x, t.z - e.z);
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.4, t: 1.1 }); return true; }
    return false;
  }
  // fire landing at (x, z) within r: lights any brazier it reaches (Explosive Arrow, Incendiary Shot, Flame Vault, burning hits)
  fireAt(p, x, z, r) {
    const D = p?.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone) return;
    DUNGEONS[D.key].braziers.forEach((B, i) => { if (!D.ob.br[i] && Math.hypot(B.x - x, B.z - z) <= r + 0.9) this.lightBrazier(D, i); });
  }
  // the nearest unlit brazier within reach of a player, for the interact key (F)
  brazierNear(p, reach = 2.6) {
    const D = p.dg && this.dungeons.get(p.dg); if (!D?.ob || p.zone !== D.zone) return -1;
    let best = -1, bd = reach; DUNGEONS[D.key].braziers.forEach((B, i) => { const d = Math.hypot(B.x - p.x, B.z - p.z); if (!D.ob.br[i] && d <= bd) { bd = d; best = i; } });
    return best;
  }
  // the Candlewarden (CANDLE; a boss on the main map, at the ruined shrine): a red ring round itself and the scythe sweeping it,
  // candles lit under you and either side that burst a moment later, and Hollow Wraiths called at two thirds and one third of its
  // life. While it's doing one it does nothing else; between them it fights with its scythe. true = it acted this tick
  tickCandle(e, dt) {
    const d = e.def, B = e.bs ||= { sweepCd: 4, flameCd: 2.5, called: 0, cast: null }, t = this.ents.get(e.aggro);
    B.sweepCd -= dt; B.flameCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; if (e.hp >= e.maxHp) B.called = 0; return false; }
    const hitAt = (x, z, r, mul, ign) => { for (const p of this.targets) if (p.zone === e.zone && p.hp > 0 && Math.hypot(p.x - x, p.z - z) <= r) { const rolled = !!p.roll, h = rnd(d.dmg[0], d.dmg[1]) * e.dmgMul * mul; this.damage(p, h, e); if (ign && !rolled && p.hp > 0) this.ignite(p, e, h * ign, 3); } };   // (ign: the candles burn, 10 Dec 2026)
    const C = B.cast;
    if (C) { C.t -= dt; e.path = []; e.state = 'fight';
      if (C.t <= 0) { for (const [x, z] of C.at) { hitAt(x, z, C.r, C.mul, C.k === 'flames' ? 0.6 : 0); this.events.push({ e: 'boom', x: +x.toFixed(2), z: +z.toFixed(2), el: 'void', r: C.r }); } B.cast = null; }
      return true; }
    const want = e.hp < e.maxHp * 0.34 ? 2 : e.hp < e.maxHp * 0.67 ? 1 : 0;
    if (B.called < want) {   // the dead answer it: wraiths rise round it (gone again if nobody fights them)
      B.called++; const L = Math.max(1, e.level - 2);
      for (let i = 0; i < CANDLE.WRAITHS; i++) { const a = e.rot + Math.PI + (i - 1) * 1.1, x = e.x + Math.sin(a) * 3.5, z = e.z + Math.cos(a) * 3.5;
        if (!walkable(this.grids[e.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: 'wraith', x, z, lvl: [L, L], pack: 'candle~' + e.id }, e.zone); w.temp = true; w.minion = true; w.aggro = t.id; this.events.push({ e: 'aggro', id: w.id }); }
      B.cast = { k: 'call', t: 1.2, at: [], r: 0 }; this.events.push({ e: 'summon', id: e.id, w: 1 }); return true; }
    const dd = dist(e, t), face = () => { e.rot = Math.atan2(t.x - e.x, t.z - e.z); };
    if (this.time - (e.swungAt ?? -9) < 0.9) return false;   // let a scythe swing finish first
    const S = CANDLE.SWEEP, F = CANDLE.FLAMES;
    if (B.sweepCd <= 0 && dd < S.r) {   // a red ring round itself: get out before the scythe comes round
      B.sweepCd = rnd(S.cd[0], S.cd[1]); B.cast = { k: 'sweep', t: S.t, at: [[e.x, e.z]], r: S.r, mul: S.mult }; face();
      this.events.push({ e: 'tele', id: e.id, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: S.r, t: S.t, v: 1 }); return true; }
    if (B.flameCd <= 0 && dd < F.range) {   // candles lit under you and either side of you
      B.flameCd = rnd(F.cd[0], F.cd[1]); const a = Math.atan2(t.x - e.x, t.z - e.z), at = [[t.x, t.z]];
      for (const s of [-1, 1]) { const x = t.x + Math.cos(a) * F.spread * s, z = t.z - Math.sin(a) * F.spread * s; if (walkable(this.grids[e.zone], x, z)) at.push([x, z]); }
      B.cast = { k: 'flames', t: F.t, at, r: F.r, mul: F.mult }; face();
      this.events.push({ e: 'candles', id: e.id, at: at.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), r: F.r, t: F.t }); return true; }
    return false;
  }
  // the boss's fighting: a telegraphed slam where you stand, a charge across the chamber, and wolves called in at
  // two thirds and one third of its life. While it's doing one it does nothing else. true = it acted this tick
  tickHollow(e, dt) {
    const d = e.def, B = e.bs ||= { slamCd: 3.5, chargeCd: 6, called: 0, cast: null }, t = this.ents.get(e.aggro);
    B.slamCd -= dt; B.chargeCd -= dt;
    if (!t || t.hp <= 0 || t.zone !== e.zone) { B.cast = null; return false; }
    const hitAll = (x, z, r, mul, done, after) => { for (const p of this.targets) if (p.zone === e.zone && p.hp > 0 && !(done && done.has(p.id)) && Math.hypot(p.x - x, p.z - z) <= r) {
      done?.add(p.id); const rolled = !!p.roll; this.damage(p, rnd(d.dmg[0], d.dmg[1]) * e.dmgMul * mul, e); if (!rolled && p.hp > 0) after?.(p); } };   // (after: the slam stuns, the charge throws you aside; 10 Dec 2026)
    const C = B.cast;
    if (C) {
      C.t -= dt; e.path = [];
      if (C.k === 'slam') { e.state = 'fight'; if (C.t <= 0) { hitAll(C.x, C.z, C.r, 1.7, null, p => this.stun(p, 0.8, e)); this.events.push({ e: 'boom', x: +C.x.toFixed(2), z: +C.z.toFixed(2), el: 'slam' }); B.cast = null; } }
      else if (C.k === 'roar') { e.state = 'fight'; if (C.t <= 0) B.cast = null; }
      else if (C.k === 'charge') {
        if (!C.go) { e.state = 'fight'; if (C.t <= 0) { C.go = true; C.t = 0.8; } }   // winding up
        else {
          e.state = 'run'; const dx = C.tx - e.x, dz = C.tz - e.z, L = Math.hypot(dx, dz), step = Math.min(L, 11 * dt);
          if (L > 0.25) { const nx = e.x + dx / L * step, nz = e.z + dz / L * step; if (walkable(this.grids[e.zone], nx, nz)) { e.x = nx; e.z = nz; } else C.t = 0; }
          hitAll(e.x, e.z, 1.9, 1.3, C.hit, p => this.knockBack(p, e.x - Math.sin(e.rot), e.z - Math.cos(e.rot), 3));
          if (C.t <= 0 || L <= 0.25) B.cast = null;
        }
      }
      return true;
    }
    // calling the pack: at two thirds and one third of its life, three cave wolves come out of the dark
    const want = e.hp < e.maxHp * 0.34 ? 2 : e.hp < e.maxHp * 0.67 ? 1 : 0;
    if (B.called < want) {
      B.called++; const D = this.dungeons.get(e.dg), L = Math.max(1, e.level - 2);
      for (let i = 0; i < 3; i++) { const a = e.rot + Math.PI + (i - 1) * 0.9, x = e.x + Math.sin(a) * 4, z = e.z + Math.cos(a) * 4;
        if (!walkable(this.grids[e.zone], x, z)) continue;
        const w = this.spawnEnemy({ kind: dungeonOf(e.zone)?.minion || 'cave_wolf', x, z, lvl: [L, L], pack: 'call~' + e.dg }, e.zone, e.dg); w.minion = true; w.aggro = t.id; this.events.push({ e: 'aggro', id: w.id }); }
      B.cast = { k: 'roar', t: 1.4 }; this.events.push({ e: 'summon', id: e.id }); return true;
    }
    const dd = dist(e, t), face = () => { e.rot = Math.atan2(t.x - e.x, t.z - e.z); };
    if (this.time - (e.swungAt ?? -9) < (e.combo % 3 === 0 ? 1.3 : 0.8)) return false;   // let a paw swipe (or the two-swipe maul) finish before a skill
    if (B.slamCd <= 0 && dd < 5.5) {   // a red circle where you stand; get out of it within a second
      B.slamCd = rnd(6.5, 8.5); B.cast = { k: 'slam', t: 1.1, x: t.x, z: t.z, r: 3.4 }; face();
      this.events.push({ e: 'tele', id: e.id, x: +t.x.toFixed(2), z: +t.z.toFixed(2), r: 3.4, t: 1.1 }); return true; }
    if (B.chargeCd <= 0 && dd > 5 && dd < 17) {   // lowers its head, then charges through where you stood
      B.chargeCd = rnd(8, 11); const k = (dd + 2.5) / dd; B.cast = { k: 'charge', t: 0.7, tx: e.x + (t.x - e.x) * k, tz: e.z + (t.z - e.z) * k, go: false, hit: new Set() }; face();
      this.events.push({ e: 'charge', id: e.id, x: +B.cast.tx.toFixed(2), z: +B.cast.tz.toFixed(2), t: 0.7 }); return true; }
    return false;
  }
  // what the boss leaves: a pile of gold, a guaranteed Unique (sometimes a Legendary) for your class, and three more
  // items with a big bonus to rarity
  // a guardian's drop: better than an elite's (a Unique for your class, 15% a Legendary, one more item with +100% rarity);
  // its Frost Rune drops separately (dgKill)
  // materials in a drop (15 Nov 2026): Iron Scrap [min, max] (more at higher levels), and a chance of Golden Stones
  stoneDrop([a, b]) { return stoneDrops(a + Math.floor(Math.random() * (b - a + 1))); }   // a to b crafting stones, of random kinds
  matDrops(L, scrap, gstone) { const out = [], k = 1 + L / 30, n = Math.round(rnd(scrap[0], scrap[1]) * k);
    if (n > 0) out.push({ mat: 'scrap', n }); const g = Math.floor(gstone) + (Math.random() < gstone % 1 ? 1 : 0); if (g > 0) out.push({ mat: 'gstone', n: g }); return out; }
  miniLoot(p, t) {
    // a guardian of the wilds 5+ levels below you (GREY, shared/items.js; 17 Dec 2026): less gold, its items at its own level,
    // its sure piece no better than magic most of the time, the second one, the scrap and the gems only now and then
    const f = greyMul(p.level, t.level), grey = f < 1, IL = () => grey ? Math.max(1, t.level + Math.round(rnd(-1, 1))) : dropLevel(p.level);
    const L = t.level, drops = [{ gold: Math.round(rnd(22, 34) * L * (1 + p.S.gf / 100) * f) }];
    const own = Object.keys(LEGENDARIES).find(k => LEGENDARIES[k].boss === t.kind);   // its own Legendary, now and then
    drops.push({ item: own && Math.random() < BOSS_LEG_CHANCE.mini * f ? genItem(IL(), { leg: own, cls: p.cls }) : genItem(IL(), { rarity: grey ? (Math.random() < f ? 2 : 1) : Math.random() < 0.15 ? 3 : 2, cls: p.cls }) });   // items at the player's level
    if (!grey || Math.random() < f) drops.push({ item: genItem(IL(), { mf: greyMf(p.S.mf + 100, f), cls: Math.random() < 0.7 ? p.cls : undefined }) });
    if (Math.random() < 0.5) drops.push({ item: genPotion('hp_potion', 1) });
    if (!grey || Math.random() < f) { drops.push(...this.matDrops(L, [8, 12], 0.3));   // a guardian: some scrap, now and then a Golden Stone
      drops.push(...this.stoneDrop(STONE_DROP.mini));
      drops.push(...gemDrops('mini', p.level, p.cls)); }   // a skill gem (a grade up) and sockets, usually
    return drops;
  }
  bossLoot(p, t) {
    const L = t.level, drops = [{ gold: Math.round(rnd(45, 70) * L * (1 + p.S.gf / 100)) }];
    const own = Object.keys(LEGENDARIES).find(k => LEGENDARIES[k].boss === t.kind);   // the Colossus's own Legendary, now and then
    drops.push({ item: own && Math.random() < BOSS_LEG_CHANCE.boss ? genItem(dropLevel(p.level), { leg: own, cls: p.cls }) : genItem(dropLevel(p.level), { rarity: Math.random() < 0.3 ? 3 : 2, cls: p.cls }) });   // items at the player's level
    for (let i = 0; i < 3; i++) drops.push({ item: genItem(dropLevel(p.level), { mf: p.S.mf + 150, cls: Math.random() < 0.7 ? p.cls : undefined }) });
    drops.push({ item: genPotion('hp_potion', 2) });
    drops.push(...this.matDrops(L, [15, 25], 1.5));   // a boss: a pile of scrap, a Golden Stone and half the time another
    drops.push(...this.stoneDrop(STONE_DROP.boss));
    drops.push(...gemDrops('boss', p.level, p.cls));   // a skill gem (a grade up), often two, a Gem Socket I and often a II
    return drops;
  }
}
