// Treasure chests, creatures (spawning, levels), test commands (devCmd) and the town portal.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { PARTY } from './party.js';
import { GEMS, SOCKET_STACK, genGem, genSocket, pickGem, gemFits, gemLive, liveGrades } from '../gems.js';
import { ACTIVE, P_RANK } from '../skills.js';
import { bookDrops, genBook } from '../books.js';
import { CHEST_RULES, chestLoot } from '../chests.js';
import { BOUNTY } from '../bounty.js';
import { CAVE, DUNGEONS, dungeonOf } from '../dungeon.js';
import { STONES, STONE_STACK, genItem, genStone, greyMul } from '../items.js';
import { cellCenter, nearestFree, toCell, walkable } from '../path.js';
import { ACT1, QUESTS } from '../quests.js';
import { addToRecord } from '../records.js';
import { DAY, ZONES, regionAt } from '../world.js';
import { BOSS_GROW, COLOSSUS, ENEMY, ENEMY_EASE, ENEMY_GROW, ENEMY_HP, WILD_ELITE_GROW, WILD_GROW, KILL_XP, gearMul, lateMul, DUNGEON_XP, SCALE_NEAR, TP, inTownWalls, rnd } from './common.js';

export class CreaturesPart {
  // ------------------------------------------------------------ treasure chests
  addChest(c) { const id = 'c' + this.nextId++; this.chests.set(id, { id, open: false, t: 0, rot: Math.random() * Math.PI * 2, ...c }); this.chestVer++; return id; }
  placeWildChest() {
    const live = [...this.chests.values()].filter(c => c.zone === 'town');
    let free = this.chestSpots.filter(s => live.every(c => Math.hypot(c.x - s.x, c.z - s.z) >= CHEST_RULES.apart));
    // at least two of the raiders' iron-bound war chests always stand somewhere (18 Nov 2026: "The Stolen Carts" asks for two,
    // and with 16 chests drawn at random from 91 spots there were sometimes none)
    if (live.filter(c => c.kind === 'iron' && !c.open).length < 2 && free.some(s => s.kind === 'iron')) free = free.filter(s => s.kind === 'iron');
    if (!free.length) return; const s = free[Math.floor(Math.random() * free.length)];
    this.addChest({ zone: 'town', x: s.x, z: s.z, kind: s.kind });
  }
  // a few chambers of a new cave copy hold an iron-bound chest, different ones each run (not the mouth, not the throne).
  // A dungeon with chest spots of its own (`chests`, placed in /editor) has a chest on every one of them instead.
  caveChests(D) {
    const DG = DUNGEONS[D.key] || CAVE;
    if (DG.chests?.length) { for (const c of DG.chests) this.addChest({ zone: D.zone, x: c.x, z: c.z, kind: c.kind || 'iron', dg: D.id }); return; }
    const rooms = DG.rooms.filter(r => r !== DG.rooms[0] && !r.arena && r.id !== 'throne').sort(() => Math.random() - 0.5).slice(0, CHEST_RULES.cave);
    for (const r of rooms) for (let k = 0; k < 60; k++) {
      const a = Math.random() * Math.PI * 2, d = r.r * (0.35 + Math.random() * 0.35), x = +(r.x + Math.cos(a) * d).toFixed(1), z = +(r.z + Math.sin(a) * d).toFixed(1);
      if (DG.inside(x, z, 1.4) && walkable(this.grids[D.zone], x, z)) { this.addChest({ zone: D.zone, x, z, kind: 'iron', dg: D.id }); break; }
    }
  }
  openChest(p, c) {
    const guard = [...this.ents.values()].find(e => e.kind !== 'player' && e.kind !== 'escort' && e.hp > 0 && e.zone === c.zone && Math.hypot(e.x - c.x, e.z - c.z) < CHEST_RULES.guard);
    if (guard) { this.events.push({ e: 'deny', id: p.id, msg: 'Guarded: clear the camp first' }); return; }
    c.open = true; c.t = CHEST_RULES.linger; this.chestVer++;
    addToRecord(p, 'chests');
    this.qEvent(p, 'chest', { region: c.dg ? null : regionAt(c.x, c.z)?.id, kind: c.kind });   // quests: chests opened (in a region of the wilds)
    // personal loot (15 Dec 2026): each party member near has their own roll, as for a kill (shared/sim/combat.js)
    const near = this.partyNear(p), n = near.length, share = n > 1 ? (1 + PARTY.bonus * (n - 1)) / n : 1; let k = 0;
    for (const q of near) { if (share < 1 && Math.random() >= share) continue;
      // a chest in the wilds is the level of its area (the top of the region's range); 5+ levels below you it gives far less,
      // at that level (GREY, shared/items.js; 17 Dec 2026). Outside every region, and in a dungeon copy, it is at your level.
      const area = c.dg ? null : regionAt(c.x, c.z), grey = area ? greyMul(q.level, area.lvl[1]) : 1;
      const L = c.dg ? (this.dungeons.get(c.dg)?.level ?? q.level) : grey < 1 ? area.lvl[1] : q.level;
      const drops = chestLoot(c.kind, L, { mf: q.S.mf, gf: q.S.gf, cls: q.cls, grey });
      if (Math.random() < grey) { if (c.kind === 'iron') drops.push(...this.matDrops(L, [3, 6], 0.1)); else if (Math.random() < 0.6) drops.push(...this.matDrops(L, [2, 4], 0)); }   // salvage materials
      drops.push(...bookDrops(c.kind, q));   // now and then a skill book (shared/books.js)
      for (const d of drops) this.retier(q, d.item);   // potions in their size
      // spilled in a fan in front of the lid (each player's a little further out)
      drops.forEach((d, i) => { const a = c.rot + (i - (drops.length - 1) / 2) * 0.55, r = 1.1 + (i % 2) * 0.35 + k * 0.7; this.dropLoot(c.zone, c.x + Math.sin(a) * r, c.z + Math.cos(a) * r, { ...d, own: q.id }); }); k++; }
    this.events.push({ e: 'chestopen', id: p.id, cid: c.id, x: c.x, z: c.z, k: c.kind });
  }
  tickChests(dt) {
    for (const c of this.chests.values()) if (c.open && (c.t -= dt) <= 0) {
      this.chests.delete(c.id); this.chestVer++;
      if (!c.dg) this.chestDue.push(this.time + CHEST_RULES.respawn[0] + Math.random() * (CHEST_RULES.respawn[1] - CHEST_RULES.respawn[0]));
    }
    for (let i = this.chestDue.length - 1; i >= 0; i--) if (this.time >= this.chestDue[i]) { this.chestDue.splice(i, 1); this.placeWildChest(); }
  }

  // ------------------------------------------------------------ enemies
  spawnEnemy(s, zone = 'town', dg = null) {
    const id = 'e' + this.nextId++; const e = { id, kind: s.kind, spawn: s, zone, home: { x: s.x, z: s.z }, hitQ: [], dg };
    this.ents.set(id, e); this.resetEnemy(e); return e;
  }
  resetEnemy(e) {
    e.tactics = null;
    e.combo = 0;
    e.lastDouble = false;
    e.swungAt = null;
    e.repathT = 0;
    const d = ENEMY[e.kind], s = e.spawn, lvl = Math.round(rnd(s.lvl[0], s.lvl[1]));
    Object.assign(e, { name: d.name, x: s.x, z: s.z, rot: Math.random() * 6.28, maxHp: 0, path: [], state: 'idle', atkCd: 0, aggro: null,
      wanderT: rnd(1, 5), respawnT: 0, speed: d.speed, def: d, returning: false, slowT: 0, roarT: 0, fx: null, scaleT: 0, sk: null, bs: null, howlT: 0, atkMul: null, rageT: 0, lastHurt: -99 });   // (sk, bs: its skill and its boss fight start afresh when it comes back)
    this.setLevel(e, lvl); if (e.huntName) e.name = e.huntName;   // a hunted creature keeps its name when it comes back (shared/sim/bounty.js)
  }
  // a creature's level and everything that follows from it; its life keeps the same share of the new maximum
  setLevel(e, lvl) {
    const d = e.def, G = d.boss || d.mini ? BOSS_GROW : e.dg ? ENEMY_GROW : d.elite ? WILD_ELITE_GROW : WILD_GROW, m = (1 + G.hp * (lvl - 1) + (G.hp2 || 0) * (lvl - 1) ** 2) * ENEMY_HP * (d.still ? 1 : ENEMY_EASE.hp * gearMul(lvl)) * lateMul(lvl),   /* (gearMul: fighters only, not Rift Stones or pillars) */ maxHp = Math.round(d.hp * m * (e.hunt ? BOUNTY.hunt.hp : 1)), frac = e.maxHp ? e.hp / e.maxHp : 1;   // (hunt: a bounty's named creature)
    Object.assign(e, { level: lvl, maxHp, hp: frac <= 0 ? e.hp : Math.max(1, Math.round(maxHp * frac)), armor: ENEMY_GROW.armor * lvl, dmgMul: (1 + G.dmg * (lvl - 1)) * ENEMY_EASE.dmg * lateMul(lvl) * gearMul(lvl) * (e.hunt ? BOUNTY.hunt.dmg : 1), xp: Math.round(d.xp * (1 + 0.25 * (lvl - 1)) * KILL_XP * (e.dg ? DUNGEON_XP : 1)) });   // (a quarter in a dungeon copy: DUNGEON_XP)
  }
  // Fixed zone levels (14 Dec 2026, the user, for parties: "maybe we should not scale the enemies to player level"): the
  // creatures of the wilds keep the levels of their spawn spots (1 near the gate up to 15 far out, `lvl` in
  // shared/maps/town.json), so a party of a level 10 and a level 20 fights the same creature, whoever hits first. Only a
  // wild Rift Stone still takes the level of the nearest player within SCALE_NEAR m (and of whoever starts on it), its
  // waves with it. Dungeon copies have their own level (the party's highest: dungeons.js). Experience follows the gap
  // between a creature and you (xpFor, shared/sim/party.js). Before, every wild creature scaled like the stones do.
  scaleTo(e, who) {
    if (e.dg || !who || !e.def.stone) return;
    const p = who.kind === 'player' ? who : who.owner ? this.ents.get(who.owner) : null; if (!p || p.kind !== 'player') return;   // an escort fights at its owner's level
    const lvl = Math.max(1, p.level + (e.spawn.up ?? (e.def.elite ? 1 : 0)));
    if (lvl !== e.level) this.setLevel(e, lvl);
  }

  // test commands (RAVENHOLD_DEV=1 only): tp x z, tough (lots of life), gold (+100,000), clear (kill every monster in your cave copy but the boss), boss (kill the boss), die, time h (set the hour), item r base [lvl] [set], xp n
  devCmd(p, m) {
    if (m.c === 'tp') Object.assign(p, { x: +m.x, z: +m.z, path: [] });
    else if (m.c === 'stone') { const st = [...this.ents.values()].filter(e => e.def?.stone && e.zone === p.zone && e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; if (st) Object.assign(p, { x: st.x - 6, z: st.z, path: [], target: null }); }   // go to the nearest Rift Stone
    else if (m.c === 'tough') { p.maxHp = p.hp = 50000; }
    if (m.c === 'cd') { p.cds = {}; p.atkCd = 0; return; }   // every cooldown cleared (a second Storm Rod for the camera, 21 Nov 2026)
    else if (m.c === 'gold') { p.gold += 100000; p.dirty = true; }
    else if (m.c === 'clear') { for (const e of [...this.ents.values()]) if (e.dg && e.dg === p.dg && e.hp > 0 && !e.def?.boss && e.kind !== 'player') this.damage(e, 1e9, p); }
    else if (m.c === 'time') { this.dayShift = (this.dayShift || 0) + ((((+m.h / 24) - this.dayPhase()) % 1 + 1) % 1) * DAY.len; }   // set the hour for everyone
    else if (m.c === 'wyrd' || m.c === 'stones') { const k = STONES[m.k] ? m.k : 'wyrd'; for (let n = Math.min(+m.n || 10, 5000); n > 0; n -= STONE_STACK) this.addToInv(p, genStone(k, Math.min(n, STONE_STACK))); p.dirty = true; }   // crafting stones for testing: k kind (wyrd, graft, hollow, crown, seal), n of them
    else if (m.c === 'item') { let it, n = 0; do { it = genItem(+m.lvl || p.level, { rarity: +m.r || 0, base: m.base, cls: p.cls, leg: m.leg }); } while (m.set && (m.set === 1 ? !it.set : it.set !== m.set) && ++n < 200); if (+m.up) it.up = Math.min(9, +m.up); this.addToInv(p, it); p.dirty = true; }   // an item for testing (set: 1 = keep rolling until a set piece, or a set's id; leg: a Legendary's id; up: forged to +N)
    else if (m.c === 'xp') this.giveXp(p, Math.max(0, +m.n || 0));   // levels, for testing
    else if (m.c === 'gem') { const id = GEMS[m.k] ? m.k : pickGem(); for (let i = 0; i < Math.min(+m.n || 1, 20); i++) this.addToInv(p, genGem(id, +m.g || 1)); p.dirty = true; }   // skill gems for testing: k kind, g grade, n of them
    else if (m.c === 'gemkit') {   // (30 Nov 2026, the user: every gem a warrior's skills can take, to test them) every gem in play that fits a skill of your class, at every grade in play, and a stack of each socket
      const mine = Object.entries(ACTIVE).filter(([, A]) => A.cls === p.cls), n = mine.length;
      for (const id of Object.keys(GEMS)) if (gemLive(id) && mine.some(([s, A]) => gemFits(id, A.kind, A.el, s))) for (const g of liveGrades()) this.addToInv(p, genGem(id, g));
      this.addToInv(p, genSocket(1, Math.min(n, SOCKET_STACK))); this.addToInv(p, genSocket(2, Math.min(n, SOCKET_STACK))); p.dirty = true; }
    else if (m.c === 'book') { const s = ACTIVE[m.s] ? m.s : p.bar.rmb; if (s) { this.addToInv(p, genBook(s, +m.n || 1)); p.dirty = true; } }   // skill books for testing: s the skill, n how many
    else if (m.c === 'rank') { for (const s of m.s ? [m.s] : Object.keys(p.skills)) if (p.skills[s]) p.skills[s] = Math.max(1, Math.min(P_RANK, +m.r || 1)); p.dirty = true; }   // a skill's rank (or every skill's), for testing: s, r (11-20 = M1-M10, 21 = P)
    else if (m.c === 'socket') { this.addToInv(p, genSocket(+m.n === 2 ? 2 : 1, Math.min(+m.q || 1, SOCKET_STACK))); p.dirty = true; }   // gem sockets for testing: n 1|2, q how many
    else if (m.c === 'dungeon') { const key = DUNGEONS[m.k] ? m.k : 'glacier', lv = p.level; if (+m.lv) { p.level = Math.max(p.level, +m.lv); this.recalc(p); } this.enterDungeon(p, key); if (+m.lv && lv !== p.level) p.dirty = true; }   // straight into a fresh copy: dungeon [cave|glacier] [lvl]
    else if (m.c === 'room') { const DG = dungeonOf(p.zone), r = DG?.rooms.find(q => q.id === m.r) || DG?.polys?.find(q => q.id === m.r); if (r) Object.assign(p, { x: r.x, z: r.z + Math.min(2, r.r * 0.3), path: [] }); else this.events.push({ e: 'deny', id: p.id, msg: DG ? 'Rooms: ' + [...DG.rooms, ...(DG.polys || [])].map(q => q.id).join(' ') : 'Not in a dungeon' }); }   // room <id>: jump to a room of the dungeon you're in
    else if (m.c === 'pack') { const near = [...this.ents.values()].filter(e => e.kind !== 'player' && e.kind !== 'escort' && e.hp > 0 && e.zone === p.zone && !e.def?.stone && (!m.k || e.kind === m.k)).sort((a, b) => Math.hypot(a.x - +m.x, a.z - +m.z) - Math.hypot(b.x - +m.x, b.z - +m.z)).slice(0, Math.min(+m.n || 3, 8)); if (m.alone) for (const e of [...this.ents.values()]) if (e.kind !== 'player' && e.kind !== 'escort' && !near.includes(e) && e.zone === p.zone && !e.def?.stone && Math.hypot(e.x - +m.x, e.z - +m.z) < 45) this.ents.delete(e.id);   // (alone: the other creatures round there gone until a restart) the nearest n creatures, hard to kill, gathered at (x, z): a target for filming skills (tools/film-skills.mjs)
      near.forEach((e, i) => { const a = i * 2.4, r = i ? 1.3 + 0.25 * i : 0; Object.assign(e, { x: +m.x + Math.sin(a) * r, z: +m.z + Math.cos(a) * r, hp: 1e6, maxHp: 1e6, fx: null, path: [], aggro: p.id, returning: false, atkCd: 1.5, sk: { cd: 99, cast: null }, state: 'idle', home: { x: +m.x, z: +m.z } }); if (m.slow) e.def = { ...e.def, speed: +m.slow }; }); }
    else if (m.c === 'killnear') { for (const e of [...this.ents.values()]) if (e.kind !== 'player' && e.kind !== 'escort' && e.hp > 0 && e.zone === p.zone && Math.hypot(e.x - p.x, e.z - p.z) < (+m.r || 8)) this.damage(e, 1e9, p); }   // clear a camp, for testing chests
    else if (m.c === 'runes') { const D = p.dg && this.dungeons.get(p.dg); if (D?.ob) for (let i = D.ob.runes; i < DUNGEONS[D.key].minis.length; i++) this.takeRune(p); }   // all three Frost Runes
    else if (m.c === 'mini') { const D = p.dg && this.dungeons.get(p.dg), M = D && DUNGEONS[D.key].minis?.find(q => q.id === m.m);   // beside a guardian: mini matron|warden|herald
      if (M) { const e = [...this.ents.values()].find(o => o.dg === D.id && o.mini === M.id && o.hp > 0) || M, a = Math.atan2(M.x - 800, M.z - 6); const g = this.grids[p.zone], [c, r] = toCell(g, e.x - Math.sin(a) * 5, e.z - Math.cos(a) * 5), f = nearestFree(g, c, r, 12); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); Object.assign(p, { x, z, path: [] }); } } }
    else if (m.c === 'hp') { const D = p.dg && this.dungeons.get(p.dg); for (const e of this.ents.values()) if (e.kind !== 'player' && e.dg === D?.id && e.hp > 0 && (e.def?.boss || e.def?.mini) && (!m.k || e.kind === m.k || e.mini === m.k)) e.hp = Math.max(1, Math.round(e.maxHp * (+m.f || 0.5))); }   // set a boss's or guardian's life: hp {k, f}
    else if (m.c === 'phase') { const D = p.dg && this.dungeons.get(p.dg), e = D?.boss; if (e && e.hp > 0) e.hp = Math.round(e.maxHp * ({ 1: 0.95, 2: 0.55, 3: 0.25 }[m.n] || 0.95)); }   // the Colossus to a phase: phase {n: 1|2|3}
    else if (m.c === 'enrage') { const e = p.dg && this.dungeons.get(p.dg)?.boss; if (e?.bs) e.bs.fightT = COLOSSUS.ENRAGE_T - 1; }   // the Colossus about to rage
    else if (m.c === 'act1') { for (const id of ACT1) if (QUESTS[id].chapter < 5 && !QUESTS[id].deed && !QUESTS[id].reward.stats) { p.quests[id] = true; delete p.qstate[id]; } p.dirty = true; this.events.push({ e: 'deny', id: p.id, msg: 'Act 1 marked done' }); }   // test: as if Act 1 were finished
    else if (m.c === 'braziers') { const D = p.dg && this.dungeons.get(p.dg); if (D?.ob) D.ob.br.forEach((_, i) => this.lightBrazier(D, i)); }   // light every brazier in your copy
    else if (m.c === 'chests') { const near = [...this.chests.values()].filter(c => c.zone === p.zone).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); this.events.push({ e: 'deny', id: p.id, msg: near.slice(0, 3).map(c => `${c.kind} ${c.x},${c.z}`).join(' | ') }); }
    else if (m.c === 'die') { p.hp = 1; this.damage(p, 1e9, null); }
    else if (m.c === 'boss') { for (const e of [...this.ents.values()]) if (e.dg && e.dg === p.dg && e.hp > 0 && e.def?.boss) this.damage(e, 1e9, p); }
  }

  // the time of day, 0 (midnight) to 1, for everyone (DAY in shared/world.js); from the wall clock, so a restart keeps it
  dayPhase() { const t = Date.now() / 1000 + (this.dayShift || 0); return ((t % DAY.len) + DAY.len) % DAY.len / DAY.len; }

  // ------------------------------------------------------------ town portal (TP above)
  startTownPortal(p) {
    if (p.hp <= 0 || p.tpCast > 0) return;
    if (inTownWalls(p)) return this.events.push({ e: 'deny', id: p.id, msg: 'You are already in town' });
    Object.assign(p, { tpCast: TP.cast, path: [], target: null, skill: null, skillPos: null, portal: null, pickup: null });
    this.events.push({ e: 'tpcast', id: p.id, t: TP.cast });
  }
  cancelTownPortal(p, why) { p.tpCast = 0; this.events.push({ e: 'tpcancel', id: p.id, why }); }
  // the cast is done: a portal where you stand, its other end on the town square, and you step through
  openTownPortal(p) {
    p.tpCast = 0; if (p.tp) this.closeTownPortal(p);   // one portal at a time
    const used = new Set([...this.ents.values()].filter(o => o.kind === 'player' && o.tp && o !== p).map(o => o.tp.slot)), g = this.grids.town, sp = ZONES.town.spawn;
    let slot = 0; while (used.has(slot) && slot < 11) slot++;
    const a = slot / 12 * Math.PI * 2; let home = { x: sp.x + Math.sin(a) * TP.ring, z: sp.z + Math.cos(a) * TP.ring };
    if (!walkable(g, home.x, home.z)) { const [c, r] = toCell(g, home.x, home.z), f = nearestFree(g, c, r, 6); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); home = { x, z }; } }
    p.tp = { slot, from: { zone: p.zone, x: p.x, z: p.z, dg: p.dg || null }, home, t: TP.life };
    const out = { x: home.x + (sp.x - home.x) * 0.35, z: home.z + (sp.z - home.z) * 0.35 };   // a step out of it, towards the square
    Object.assign(p, { zone: 'town', x: out.x, z: out.z, rot: Math.atan2(sp.x - home.x, sp.z - home.z), path: [], target: null, skill: null, portal: null, pickup: null });
    this.events.push({ e: 'portal', id: p.id, zone: 'town', via: 'tp' }); this.qEvent(p, 'tut', { k: 'portal' });
  }
  // through the town end: back where you were (a dungeon copy that has ended closes the portal instead)
  useTownPortal(p) {
    const T = p.tp, F = T.from; p.portal = null; p.tp = null;
    if (F.dg && (!this.dungeons.has(F.dg) || p.dg !== F.dg)) { this.events.push({ e: 'deny', id: p.id, msg: 'The way back has closed' }); return; }
    Object.assign(p, { zone: F.zone, x: F.x, z: F.z, path: [], target: null, skill: null, pickup: null });
    this.events.push({ e: 'portal', id: p.id, zone: F.zone, via: 'tpback' });
  }
  closeTownPortal(p) { if (!p.tp) return; const F = p.tp.from; p.tp = null; if (F.dg && p.dg === F.dg && p.zone !== F.zone) this.exitCopy(p); }
}
