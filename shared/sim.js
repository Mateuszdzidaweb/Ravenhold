// Authoritative game simulation. Runs on the Node server (multiplayer) or in the
// browser as an offline fallback — the client never decides outcomes itself.
// Split 17 Nov 2026 so that separate pieces of work touch separate files. This file keeps the core: setting up, input
// from a client (handle), walking, the tick, snapshots. The rest is in shared/sim/: common.js (constants: ENEMY, boss
// tunings...), creatures.js (chests, creatures, test commands, town portal), dungeons.js, players.js (joining, saving,
// stash), items.js (bag, vendors, forge, stones, potions), combat.js (skills, damage, statuses) and quests.js. Their
// methods are copied onto Sim.prototype below, so `this.damage(...)` and the rest work everywhere as before.
import { CHEST_RULES } from './chests.js';
import { DUNGEONS, baseZone, dungeonOf } from './dungeon.js';
import { MATS, STONES, beltCap, itemName } from './items.js';
import { cellCenter, findPath, nearestFree, toCell, walkable } from './path.js';
import { QUESTS, QUEST_NPCS, questState, stepOf, hasHome } from './quests.js';
import { RIFT } from './rift.js';
import { ACTIVE, PATHS, POINT_RANKS, WAVE_LEAD, canAllocate, canPickPath, hasTreePicks, masteries, rankRefund, respecCost, skillMult } from './skills.js';
import { CHEST_SPOTS, ENEMY_SPAWNS, PORTALS, ZONES, buildGrid } from './world.js';
import { ARMOUR_SLOTS, BAR_KEYS, BOSS_AI, CHAT, ENEMY_SKILL, FIGHT, GOLD_REACH, SAFE, SCALE_NEAR, TICK, ZONE_I, dist, homeZone, rnd, xpNeed } from './sim/common.js';
import { CreaturesPart } from './sim/creatures.js';
import { DungeonsPart } from './sim/dungeons.js';
import { PlayersPart } from './sim/players.js';
import { ItemsPart } from './sim/items.js';
import { CombatPart } from './sim/combat.js';
import { QuestsPart } from './sim/quests.js';
import { BountyPart } from './sim/bounty.js';
import { ArmouryPart } from './sim/armoury.js';
import { EnemySkillsPart } from './sim/enemy-skills.js';
import { PartyPart } from './sim/party.js';
import { TradePart } from './sim/trade.js';
export { TICK, INV_SIZE, SAVE_VERSION, BAR_KEYS, SKILLS, ENEMY, CHAT } from './sim/common.js';

export class Sim {
  constructor() {
    // a private dungeon copy ('cave~3') walks on its plain zone's grid ('cave')
    this.grids = new Proxy({}, { get: (g, k) => g[k] ?? g[baseZone(k)] }); for (const z in ZONES) this.grids[z] = buildGrid(z);
    this.dungeons = new Map(); this.dgSeq = 0;
    this.ents = new Map(); this.loot = new Map(); this.events = []; this.nextId = 1; this.time = 0;
    this.stashes = new Map();   // owner -> stash ({ tabs, ver }): shared by every character of an account that's online (attachStash)
    this.shots = []; // creatures' projectiles in flight (the Rime Caster's ice shards)
    this.zones = []; // lasting ground skills: burning ground, gas clouds, storm rods, frozen ground, blizzards
    for (const s of ENEMY_SPAWNS) this.spawnEnemy(s);
    // treasure chests (shared/chests.js): spots by the camps, some of them filled at a time
    this.chests = new Map(); this.chestVer = 1; this.chestDue = [];
    this.chestSpots = CHEST_SPOTS.map(c => ({ x: c.x, z: c.z, kind: c.kind }));   // shared/maps/town.json (one beside each big pack; editable in /editor)
    for (let i = 0; i < CHEST_RULES.wild; i++) this.placeWildChest();
    this.stoneDue = []; for (let i = 0; i < RIFT.wild; i++) this.placeStone('town');   // Rift Stones in the wilds
  }

  // the dev server's map editor saved a new town map (shared/world.js applyTownMap): rebuild what was made from it. The
  // walkable grid, the wild creatures (all of them, at their new spots), the wild chests and Rift Stones; players stay
  // where they are (moved to the nearest walkable spot if something now stands on them)
  // the dungeons file was saved in the map editor (shared/dungeon.js applyDungeons): rebuild their walkable grids. Copies
  // already running keep their creatures; new runs use the new shapes and packs.
  reloadDungeons() {
    for (const k of Object.keys(DUNGEONS)) this.grids[k] = buildGrid(k);
  }
  reloadTown() {
    this.grids.town = buildGrid('town'); const g = this.grids.town;
    for (const [id, e] of this.ents) if (e.kind !== 'player' && e.kind !== 'escort' && e.zone === 'town') this.ents.delete(id);
    for (const s of ENEMY_SPAWNS) this.spawnEnemy(s);
    for (const [id, c] of this.chests) if (c.zone === 'town' && !c.dg) this.chests.delete(id);
    this.chestDue = []; this.chestSpots = CHEST_SPOTS.map(c => ({ x: c.x, z: c.z, kind: c.kind })); this.chestVer++;
    for (let i = 0; i < CHEST_RULES.wild; i++) this.placeWildChest();
    this.stoneDue = []; for (let i = 0; i < RIFT.wild; i++) this.placeStone('town');
    for (const p of this.ents.values()) if (p.kind === 'player' && p.zone === 'town' && !walkable(g, p.x, p.z)) { const [c, r] = toCell(g, p.x, p.z), f = nearestFree(g, c, r, 12); if (f) { const [x, z] = cellCenter(g, f[0], f[1]); Object.assign(p, { x, z, path: [] }); } }
  }

  // ------------------------------------------------------------ input from a client
  handle(id, m) {
    const p = this.ents.get(id); if (!p || p.kind !== 'player') return;
    if (m.t === 'chat') {   // chat (17 Nov 2026): everyone reads it in the log, and it shows over your head to those near you
      const text = String(m.text || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT.len); if (!text) return;
      const P = this.ents.get(id); if (!P) return; const now = this.time, T = P.chatT ||= []; while (T.length && T[0] < now - CHAT.per) T.shift();
      if (T.length >= CHAT.max) return void this.events.push({ e: 'deny', id, msg: 'You are sending messages too fast' });
      T.push(now); this.events.push({ e: 'chat', id, text }); return; }
    // quests (shared/quests.js): the server decides; the client only asks
    // ids from a message are looked up only as the object's own keys: '__proto__' or 'constructor' must find nothing
    const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : undefined;
    const nearNpc = npc => { const N = own(QUEST_NPCS, npc); return N && p.zone === 'town' && Math.hypot(p.x - N.x, p.z - N.z) < 5; };
    if (m.t === 'questaccept') { const Q = own(QUESTS, m.id); if (Q && !Q.auto && questState(p, m.id) === 'offer' && nearNpc(Q.from)) this.startQuest(p, m.id); return; }
    if (m.t === 'quest') { const Q = own(QUESTS, m.id); if (Q && Q.to && questState(p, m.id) === 'ready' && nearNpc(Q.to)) this.completeQuest(p, m.id); return; }
    if (m.t === 'talk') { if (nearNpc(m.npc)) this.qEvent(p, 'talk', { npc: m.npc }); return; }
    if (m.t === 'arms') { if (nearNpc(QUESTS.armoury.to)) this.handOverArms(p, m.uids); return; }
    if (m.t === 'bounty') { this.bountyOp(p, m); return; }   // the bounty board (26 Nov 2026; shared/sim/bounty.js): take, claim, drop
    // the controls tutorial (18 Nov 2026): the client says when you held to walk, zoomed, turned the camera, opened the map or journal
    if (m.t === 'tut') { if (['hold', 'zoom', 'turn', 'map', 'journal'].includes(m.k)) this.qEvent(p, 'tut', { k: m.k }); return; }
    if (m.t === 'gather') { // pick up a quest item lying in the world
      const st = own(p.qstate, m.q), step = st && stepOf(p, m.q), spot = step?.type === 'collect' && step.spots[m.i];
      if (!spot || st.got.includes(m.i) || baseZone(p.zone) !== (step.zone || 'town') || Math.hypot(p.x - spot[0], p.z - spot[1]) > 2.5) return;   // in town, or (zone 'home') in your house
      st.got.push(m.i); this.events.push({ e: 'gather', id, q: m.q, i: m.i, s: st.s, item: step.item }); this.qAdvance(p, m.q, 1); return;
    }
    if (m.t === 'pvp') { p.pvp = !!m.on; p.dirty = true; this.events.push({ e: 'pvp', id, on: p.pvp }); return; }
    if (m.t === 'dev' && this.dev) {   // testing only: the server must be started with RAVENHOLD_DEV=1
      try { return this.devCmd(p, m); } catch (err) { this.events.push({ e: 'deny', id: p.id, msg: `Test command failed: ${err.message}` }); return; } }   // a bad test command (a typo, a potion as an item base) mustn't take the server down
    if (m.t === 'inv') return this.invOp(p, m);
    if (m.t === 'trade') return this.tradeOp(p, m);   // trading with another player (shared/sim/trade.js)
    if (m.t === 'book') return this.readBook(p, m.s);   // a skill book (shared/books.js)
    if (m.t === 'gem') return this.gemOp(p, m);   // sockets and skill gems (shared/gems.js, shared/sim/items.js)
    if (m.t === 'learn') return this.learn(p, m.s);
    if (m.t === 'bind') { if (BAR_KEYS.includes(m.key) && (m.s === null || own(p.skills, m.s))) { for (const k of BAR_KEYS) if (p.bar[k] === m.s && m.s) p.bar[k] = null; p.bar[m.key] = m.s; p.dirty = true; if (m.s) this.qEvent(p, 'bind'); } return; }
    if (m.t === 'passive') return this.allocPassive(p, m);     // one node, or the whole route to it (shared/sim/players.js)
    if (m.t === 'unpassive') return this.refundPassive(p, m);  // give one back, in town, for gold
    if (m.t === 'respec') { // reset the skill tree (an archer's or a warrior's), in town, for gold: every rank above the free first one comes back as points
      const deny = msg => this.events.push({ e: 'deny', id, msg });
      if (!hasTreePicks(p)) return deny('Nothing to reset');   // (the warrior's tree too, since 6 Dec 2026: with three ways, changing your mind matters)
      if (!SAFE(p.zone, p.x)) return deny('The skill tree can only be reset in town');
      const cost = respecCost(p); if (p.gold < cost) return deny(`Resetting costs ${cost} gold`);
      const pts0 = p.skillPts;
      for (const k in p.skills) if (ACTIVE[k]?.path) { this.unsocketAll(p, k); if (p.skills[k] > POINT_RANKS) (p.mem ||= {})[k] = p.skills[k]; p.skillPts += rankRefund(p.skills[k]); delete p.skills[k]; }   // (its gems go back to the bag; what books raised it to is remembered, p.mem)
      p.skillPts = Math.min(p.skillPts, Math.max(pts0, p.level - 1));   // (never more than its levels gave: an old save's ranks were carried over stronger than their points)
      for (const k of BAR_KEYS) if (!p.skills[p.bar[k]]) p.bar[k] = null;
      p.paths = {}; p.mastery = []; p.buffs = p.buffs.filter(b => !ACTIVE[b.s]?.path); p.gold -= cost; this.recalc(p);
      this.events.push({ e: 'respec', id, cost }); return;
    }
    if (m.t === 'path') { // unlock a skill in the archer tree, at rank 1
      if (!canPickPath(p, m.lvl, m.el)) return;
      const s = PATHS[+m.lvl][m.el]; p.paths[+m.lvl] = m.el; p.skills[s] = 1; p.mastery = masteries(p); this.recalc(p); p.dirty = true;   // (recalc: the warrior's masteries are stats)
      const free = BAR_KEYS.find(k => !p.bar[k]); if (free) p.bar[free] = s;
      this.qEvent(p, 'learn');
      this.events.push({ e: 'pathpick', id, lvl: +m.lvl, el: m.el, s }); return;
    }
    if (p.hp <= 0) return;
    if (m.t === 'potion') return this.drink(p, m.kind === 'mp' ? 'mp_potion' : 'hp_potion');
    if (m.t === 'roll') { if (p.tpCast > 0) this.cancelTownPortal(p); const r = this.startRoll(p, +m.x, +m.z); if (p.roll) this.qEvent(p, 'tut', { k: 'roll' }); return r; }
    if (p.roll || p.leap) return; // committed to a roll/leap
    const clear = () => { p.target = null; p.skill = null; p.skillPos = null; p.portal = null; p.pickup = null; p.chest = null; p.brz = null; if (p.tpCast > 0) this.cancelTownPortal(p); };
    if (m.t === 'move') { clear(); this.pathTo(p, +m.x, +m.z); if (!p.path.length && Math.hypot(+m.x - p.x, +m.z - p.z) > 2) this.gateHint(p, true); }   // no way there: if a gate is shut, say what opens it
    else if (m.t === 'attack') { const t = this.ents.get(m.id); if (this.canHurt(p, t)) { clear(); p.target = t.id; p.repathT = 0; } }
    else if (m.t === 'portal' && (m.id === 'tp-back' || m.id === 'tp-home')) {   // your town portal: the town end takes you back, the far end home
      const T = p.tp, at = !T ? null : m.id === 'tp-back' && p.zone === 'town' ? T.home : m.id === 'tp-home' && p.zone === T.from.zone ? T.from : null;
      if (at) { clear(); p.portal = m.id; this.pathTo(p, at.x, at.z); } }
    else if (m.t === 'portal' && m.id === 'dg-home') { const D = p.dg && this.dungeons.get(p.dg); if (D?.home && p.zone === D.zone) { clear(); p.portal = 'dg-home'; this.pathTo(p, D.home.x, D.home.z); } }   // the way out after the boss
    else if (m.t === 'portal') { const po = PORTALS.find(q => q.id === m.id && q.zone === baseZone(p.zone));
      if (po?.to === 'home' && !hasHome(p)) { this.events.push({ e: 'deny', id: p.id, msg: 'Locked. Ysolde Marr, the town clerk, holds the key' }); return; }   // your house: yours once its quest starts
      if (po) { clear(); p.portal = po.id; this.pathTo(p, po.x, po.z); } }
    else if (m.t === 'townportal') this.startTownPortal(p);
    else if (m.t === 'way') { clear(); this.wayTravel(p, m.to); }   // a waystone's journey (shared/waystones.js; shared/sim/players.js)
    else if (m.t === 'pickup') { const l = this.loot.get(m.id); if (l && l.zone === p.zone) { clear(); p.pickup = l.id; this.pathTo(p, l.x, l.z); } }
    else if (m.t === 'chest') { const c = this.chests.get(m.id); if (c && c.zone === p.zone && !c.open) { clear(); p.chest = c.id; if (Math.hypot(p.x - c.x, p.z - c.z) > CHEST_RULES.reach) this.pathTo(p, c.x, c.z); } }
    else if (m.t === 'cast') { if (p.tpCast > 0) this.cancelTownPortal(p); this.cast(p, m); }
    else if (m.t === 'interact') { const i = this.brazierNear(p); if (i >= 0) this.lightBrazier(this.dungeons.get(p.dg), i); }   // F
    else if (m.t === 'brazier') { const D = p.dg && this.dungeons.get(p.dg), B = D?.ob && DUNGEONS[D.key].braziers[m.i]; if (B && !D.ob.br[m.i]) { clear(); p.brz = m.i; if (Math.hypot(p.x - B.x, p.z - B.z) > 2.2) this.pathTo(p, B.x, B.z); } }   // clicked: walk up and light it
  }

  // ------------------------------------------------------------ core
  pathTo(e, x, z) { e.path = findPath(this.grids[e.zone], e.x, e.z, x, z) || []; }
  stepPath(e, speed, dt) {
    if (!e.path.length) return false;
    let budget = speed * dt;
    while (budget > 0 && e.path.length) {
      const w = e.path[0], dx = w.x - e.x, dz = w.z - e.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { e.path.shift(); continue; }
      e.rot = Math.atan2(dx, dz);
      if (d <= budget) { e.x = w.x; e.z = w.z; budget -= d; e.path.shift(); } else { e.x += dx / d * budget; e.z += dz / d * budget; budget = 0; }
    }
    return true;
  }

  tick(dt = TICK) {
    this.time += dt;
    this.tradeTick();   // open trades: ended when the two part (shared/sim/trade.js)
    // who creatures can go for (players and escorts), gathered once a tick instead of every creature searching everything
    const tg = this.targets ||= []; tg.length = 0; for (const e of this.ents.values()) if ((e.kind === 'player' || e.kind === 'escort') && e.hp > 0) tg.push(e);
    for (const e of this.ents.values()) {
      for (let i = e.hitQ.length - 1; i >= 0; i--) {
        const h = e.hitQ[i]; h.t -= dt;
        if (h.t <= 0) {
          e.hitQ.splice(i, 1); const t = this.ents.get(h.tid);
          const reach = e.kind === 'player' ? (h.any ? 99 : e.S.range + 1.2) : 2.4;
          if (t && e.hp > 0 && t.zone === e.zone && dist(e, t) < reach && (e.kind !== 'player' || this.canHurt(e, t))) {
            if (h.arc) this.events.push({ e: 'arc', id: h.arc, to: t.id, ...(h.bolt && { b: 1 }), ...(h.el && { el: h.el }) });   // a Chain gem's leap: b: drawn as a bolt (lightning), else a streak in el's colour
            if (h.snare) this.snareHit(e, t, h);
            else this.damage(t, h.dmg, e, h.crit, h.src);
            if (h.stun && t.hp > 0) { this.stun(t, h.stun, e); if (h.conc) for (const o of this.hitTargets(e, t.x, t.z, h.conc)) if (o !== t) this.stun(o, h.stun / 2, e); }   // the warrior's stuns (a Concussion gem spreads a Shield Bash's)
            if (h.sunder) this.sunder(t, h.sunder);   // a Sunder gem
            if (h.prime && e.kind === 'player') { this.strikeGems(e, t, h); this.quakeEcho(e, t, h); }   // the skill's Strike gems; Bedrock Roar's aftershock (combat.js)
            if (h.splash) for (const o of this.hitTargets(e, t.x, t.z, h.splash.r)) if (o !== t) this.damage(o, h.dmg * h.splash.share, e, false, 'hail');   // Hail Barrage's splash
          }
        }
      }
      if (e.fx && e.hp > 0) this.tickStatus(e, dt);
      if (e.kind === 'player') this.tickPlayer(e, dt); else if (e.kind === 'escort') this.tickEscort(e, dt); else this.tickEnemy(e, dt);
    }
    if (this.zones.length) this.tickZones(dt);
    if (this.hazards?.length) this.tickHazards(dt);   // creatures' lasting ground (a Rotting Dead's bile; enemy-skills.js)
    if (this.shots.length) this.tickShots(dt);
    this.tickChests(dt);
    for (let i = this.stoneDue.length - 1; i >= 0; i--) if (this.time >= this.stoneDue[i]) { this.stoneDue.splice(i, 1); this.placeStone('town'); }
    for (const l of this.loot.values()) { l.t -= dt; if (l.t <= 0) this.loot.delete(l.id); }
    this.separate();
  }

  tickPlayer(p, dt) {
    for (const k in p.cds) p.cds[k] = Math.max(0, p.cds[k] - dt);
    p.atkCd = Math.max(0, p.atkCd - dt * (1 - this.slowOf(p))); p.rollCd = Math.max(0, p.rollCd - dt); p.potCd = Math.max(0, p.potCd - dt);
    if ((p.qReachT = (p.qReachT || 0) + dt) > 0.25) { p.qReachT = 0; this.qReach(p); this.gateHint(p); this.wayTouch(p); } // "go to a place" steps, four times a second
    if (p.buffs.length) { let ch = false; for (const b of p.buffs) b.t -= dt; const before = p.buffs.length; p.buffs = p.buffs.filter(b => b.t > 0); if (p.buffs.length !== before) ch = true; if (ch) this.recalc(p); }   // (recalc clamps life: a Shield Wall's extra life goes with it)
    if (p.hp <= 0) {
      p.deadT -= dt;
      if (p.deadT <= 0) {
        const DG = p.dg && dungeonOf(p.zone), inCave = !!DG, sp = inCave ? DG.outside : ZONES.town.spawn;   // died in a dungeon: you wake outside its door, and it starts afresh
        const D = DG && this.dungeons.get(p.dg), mates = D && [...D.members].some(i => i !== p.id && this.ents.get(i)?.dg === D.id && this.ents.get(i).zone === D.zone);
        if (D && (DG.checkpoint || mates)) {   // ...except where it keeps a checkpoint (Frostfang Glacier), or your party is still in there: back at its start, all you've done still done
          Object.assign(p, { x: DG.start.x, z: DG.start.z, rot: Math.PI / 2, hp: p.maxHp, mp: p.maxMp, path: [], state: 'idle', target: null, skill: null });
          this.events.push({ e: 'respawn', id: p.id, cp: 1 }); return; }
        if (inCave) { if (p.tp) this.closeTownPortal(p); this.exitCopy(p); }
        const W = !inCave && p.zone === 'town' ? this.wakeWay(p, sp) : null, at = W ? this.wayLanding(W) : sp;   // (15 Dec 2026: the outposts' waystones)
        Object.assign(p, { zone: 'town', x: at.x, z: at.z, hp: p.maxHp, mp: p.maxMp, path: [], state: 'idle' }); this.events.push({ e: 'respawn', id: p.id, ...(W ? { way: W.id } : {}) }); }
      return;
    }
    if (p.x !== p.lastX || p.z !== p.lastZ) { p.lastX = p.x; p.lastZ = p.z; p.movedAt = this.time; }   // (Deadly Momentum)
    p.hp = Math.min(p.maxHp, p.hp + ((this.time - p.lastHurt > 5 ? p.S.regen + 2 : p.S.regen) + p.maxHp * (p.S.regenPct || 0) / 100) * dt);   // (regenPct: Unbreakable)
    p.mp = Math.min(p.maxMp, p.mp + p.S.manaRegen * dt);
    for (const [H, k, m] of [[p.hotHp, 'hp', 'maxHp'], [p.hotMp, 'mp', 'maxMp']]) if (H?.left > 0) { const d = Math.min(H.left, H.rate * dt); H.left -= d; p[k] = Math.min(p[m], p[k] + d); if (H.left <= 0) H.rate = 0; }   // potions restoring
    if (p.tpCast > 0) { p.path = []; if ((p.tpCast -= dt) <= 0) this.openTownPortal(p); }   // casting the town portal
    if (p.shroudT > 0) p.shroudT -= dt; if (p.pilgrimT > 0) p.pilgrimT -= dt;                 // Legendary timers (Nightfall, the Grey Pilgrim)
    if (p.tp && (p.tp.t -= dt) <= 0) this.closeTownPortal(p);                            // left open too long
    if ((p.stWait = Math.max(0, (p.stWait || 0) - dt)) <= 0) p.st = Math.min(p.maxSt, p.st + p.S.stRegen * dt);   // stamina refills a moment after the last roll
    if (p.echoQ?.length) this.tickEcho(p, dt);   // an Echo gem's recasts (combat.js)
    // delayed ground effects (explosive arrow, rain, Ice Shot's crystal: frz freezes what it hits)
    if (p.delayed?.length) for (let i = p.delayed.length - 1; i >= 0; i--) { const d = p.delayed[i]; d.t -= dt;
      if (d.wave != null && !d.told && d.t <= WAVE_LEAD) { d.told = 1; if (d.tid) { const t = this.ents.get(d.tid); if (t && t.hp > 0 && t.zone === p.zone) { d.x = t.x; d.z = t.z; } } this.events.push({ e: 'wave', id: p.id, s: d.src, zn: p.zone, x: +d.x.toFixed(2), z: +d.z.toFixed(2), r: +d.r.toFixed(1), n: d.wave, rank: d.rank }); }   // a wave of Toxic Rain, announced WAVE_LEAD s before it lands so the client's arrows fall in time (a Downpour gem's waves follow the enemy nearest the spot: tid)
      if (d.t <= 0) { p.delayed.splice(i, 1); if (ACTIVE[d.src]?.el === 'fire' || d.after?.k === 'fire') this.fireAt(p, d.x, d.z, d.r); if (d.fx) this.events.push({ e: 'quake', id: p.id, k: d.fx, zn: p.zone, x: +d.x.toFixed(2), z: +d.z.toFixed(2), r: +d.r.toFixed(1) }); let first = true;   /* fx: Earthbreaker's eruptions, aftershocks, rift and maul landing (the client draws them, events.js) */ for (const t of this.hitTargets(p, d.x, d.z, d.r)) { const h = this.rollHit(p, d.mult); this.damage(t, h.dmg, p, h.crit, d.src); if (d.frz && t.hp > 0) this.freeze(t, d.frz, p); if (d.stun && t.hp > 0) this.stun(t, d.stun, p); if (d.imb) this.imbue(p, t, h.dmg, h.dmg, d.imb, 1, d.src); if (d.prime && first) { first = false; this.strikeGems(p, t, { ...h, src: d.src, cast: d.cast, mult: d.mult }); this.quakeEcho(p, t, { src: d.src, cast: d.cast, mult: d.mult }); } } if (d.after) this.spawnZone(p, d.src, d.x, d.z, d.after.mult * skillMult(d.src, p.skills[d.src] || 1) / ACTIVE[d.src].mult, 0, d.after); } }
    // dodge roll
    if (p.roll) {
      const g = this.grids[p.zone], step = 9 * dt, nx = p.x + p.roll.dx * step, nz = p.z + p.roll.dz * step;
      if (walkable(g, nx, nz)) { p.x = nx; p.z = nz; }
      p.roll.t -= dt; if (p.roll.t <= 0) p.roll = null; p.state = 'roll'; return;
    }
    if (p.fx?.stun > 0 || p.fx?.frz > 0) { p.path = []; p.state = p.fx.frz > 0 ? 'frozen' : 'stunned'; return; }   // stunned or frozen by a creature (10 Dec 2026): no walking, swinging or casting; potions still work
    // leap
    if (p.leap) {
      const L = p.leap; L.t += dt; const k = Math.min(1, L.t / L.dur);
      p.x = L.fx + (L.tx - L.fx) * k; p.z = L.fz + (L.tz - L.fz) * k; p.state = 'leap';
      if (k >= 1) { p.leap = null; if (L.charge) this.chargeLand(p, L); else { if (L.el === 'fire') this.fireAt(p, p.x, p.z, L.r); for (const t of this.hitTargets(p, p.x, p.z, L.r)) { const h = this.rollHit(p, L.mult); this.damage(t, h.dmg, p, h.crit, L.src); if (L.imb) this.imbue(p, t, h.dmg, h.dmg, L.imb); if (L.stun && t.hp > 0) this.stun(t, L.stun, p); } } /* charge: Shield Charge's arrival (combat.js chargeLand); stun: a Shockwave gem */ this.events.push({ e: 'land', id: p.id, ...(L.charge && { ch: 1 }), ...(L.src && { r: +L.r.toFixed(1), el: L.el }) }); }   // (src, imb, el, r: a Comet gem's Flame Vault lands in a burst of fire, combat.js)
      return;
    }

    let acting = false;
    // ground-targeted skill: walk into range then fire
    if (p.skill && p.skillPos) {
      const S = ACTIVE[p.skill], d = Math.hypot(p.skillPos.x - p.x, p.skillPos.z - p.z);
      if (d <= S.range) { p.path = []; p.rot = Math.atan2(p.skillPos.x - p.x, p.skillPos.z - p.z); acting = true; if (p.atkCd <= 0.15) { this.fire(p, p.skill, null, p.skillPos); p.skill = null; p.skillPos = null; } }   // at attack speed, like a targeted skill
      else { p.repathT -= dt; if (p.repathT <= 0 || !p.path.length) { this.pathTo(p, p.skillPos.x, p.skillPos.z); p.repathT = 0.3; } }
    } else if (p.target) {
      const t = this.ents.get(p.target);
      if (!this.canHurt(p, t)) { p.target = null; p.skill = null; }
      else {
        p.lastTarget = t.id;
        const range = p.skill ? this.skillRange(p, p.skill) : p.S.range, d = dist(p, t);
        if (d <= range) {
          p.path = []; p.rot = Math.atan2(t.x - p.x, t.z - p.z); acting = true;
          if (p.skill) { if (p.atkCd <= 0.15) { this.fire(p, p.skill, t, null); p.skill = null; } }
          else if (p.atkCd <= 0) {
            const h = this.rollHit(p, 1); p.atkCd = 1 / this.apsNow(p);   // (apsNow: Deadly Momentum)
            if (p.S.ranged) { this.events.push({ e: 'shoot', id: p.id, tid: t.id, w: p.S.weapon, el: p.mastery?.[0] }); p.hitQ.push({ t: 0.18 + d / 32, tid: t.id, ...h, any: true, src: 'atk' }); this.attackExtras(p, t, h, 0.18 + d / 32, 'atk'); }
            else { this.events.push({ e: 'swing', id: p.id }); p.hitQ.push({ t: 0.26, tid: t.id, ...h, src: 'atk' }); this.attackExtras(p, t, h, 0.26, 'atk');
              if (p.S.leg?.oathbreaker && ++p.oathN % 3 === 0) {   // Oathbreaker: every 3rd blow cleaves all around
                this.events.push({ e: 'skill', id: p.id, s: 'cleave' });
                for (const o of this.hitTargets(p, p.x, p.z, 2.8)) if (o !== t) p.hitQ.push({ t: 0.3, tid: o.id, dmg: h.dmg * 0.5, crit: h.crit, any: true, src: 'oath' });
              } }
          }
        } else { p.repathT -= dt; if (p.repathT <= 0 || !p.path.length) { this.pathTo(p, t.x, t.z); p.repathT = 0.3; } }
      }
    }
    const moving = this.stepPath(p, p.S.ms * (1 - this.slowOf(p)), dt);
    p.state = moving ? 'run' : acting ? 'fight' : 'idle';
    // gold is picked up just by walking over it; items still need a click
    if (p.hp > 0) for (const l of this.loot.values()) {
      if (l.gold && l.zone === p.zone && (!l.own || l.own === p.id) && Math.abs(p.x - l.x) < GOLD_REACH && Math.abs(p.z - l.z) < GOLD_REACH && Math.hypot(p.x - l.x, p.z - l.z) < GOLD_REACH) {
        p.gold += l.gold; this.loot.delete(l.id); this.events.push({ e: 'gold', id: p.id, amt: l.gold }); p.dirty = true;
        if (p.pickup === l.id) p.pickup = null;
      }
    }
    if (p.brz != null) {   // walking to a brazier: light it on arrival
      const D = p.dg && this.dungeons.get(p.dg), B = D?.ob && DUNGEONS[D.key].braziers[p.brz];
      if (!B || D.ob.br[p.brz] || p.zone !== D.zone) p.brz = null;
      else if (Math.hypot(p.x - B.x, p.z - B.z) <= 2.2) { this.lightBrazier(D, p.brz); p.brz = null; p.path = []; }
      else if (!moving) this.pathTo(p, B.x, B.z);
    }
    if (p.chest) {   // walking to a chest: open it on arrival
      const c = this.chests.get(p.chest);
      if (!c || c.open || c.zone !== p.zone) p.chest = null;
      else if (Math.hypot(p.x - c.x, p.z - c.z) <= CHEST_RULES.reach) { p.chest = null; p.path = []; this.openChest(p, c); }
      else if (!moving) this.pathTo(p, c.x, c.z);
    }
    if (p.pickup) {
      const l = this.loot.get(p.pickup);
      if (!l || l.zone !== p.zone || (l.own && l.own !== p.id)) p.pickup = null;   // (someone else's loot: only they can take it)
      else if (Math.hypot(p.x - l.x, p.z - l.z) < 1.3) {
        p.pickup = null;
        if (l.gold) { p.gold += l.gold; this.loot.delete(l.id); this.events.push({ e: 'gold', id: p.id, amt: l.gold }); p.dirty = true; }
        else if (l.mat) { p.mats[l.mat] = (p.mats[l.mat] || 0) + l.n; this.loot.delete(l.id); this.events.push({ e: 'picked', id: p.id, n: `${MATS[l.mat].name} ×${l.n}`, r: l.mat === 'gstone' ? 2 : 0 }); p.dirty = true; this.qEvent(p, 'tut', { k: 'pickup' }); }
        else if (l.qi) { // a quest item: only the player it dropped for, and only while the quest still wants it
          if (l.owner !== p.id && !(l.dg && l.dg === p.dg)) this.events.push({ e: 'deny', id: p.id, msg: 'That is not yours' });
          else if (l.rune) { this.loot.delete(l.id); this.takeRune(p); }
          else { this.loot.delete(l.id); const step = p.qstate[l.q] && stepOf(p, l.q); if (step?.type === 'loot' && step.item === l.qi) { this.events.push({ e: 'qitem', id: p.id, q: l.q, item: l.qi }); this.qAdvance(p, l.q, 1); } }
        }
        else { const q0 = l.item.qty, stone = l.item.slot === 'stone' || l.item.slot === 'book', got = this.addToInv(p, l.item);
          if (got === true) { this.loot.delete(l.id); this.events.push({ e: 'picked', id: p.id, n: stone ? `${l.item.name} ×${q0}` : itemName(l.item), r: l.item.rarity, ...(stone ? { c: STONES[l.item.base]?.col } : {}) }); this.qEvent(p, 'tut', { k: 'pickup' }); }
          else if (got === 'part') this.events.push({ e: 'picked', id: p.id, n: stone ? `${l.item.name} ×${q0 - l.item.qty} (your bag is full)` : itemName(l.item) + ' (your belt is full)', r: 0, ...(stone ? { c: STONES[l.item.base]?.col } : {}) });
          else this.events.push({ e: 'deny', id: p.id, msg: l.item.slot === 'potion' ? `Your belt holds ${beltCap(p.equip, l.item.base)} ${l.item.base === 'hp_potion' ? 'healing' : 'mana'} potions` : 'Inventory full' }); }
      } else if (!moving) this.pathTo(p, l.x, l.z);
    }
    if (p.portal === 'tp-back' || p.portal === 'tp-home') {
      const T = p.tp, at = !T ? null : p.portal === 'tp-back' ? T.home : T.from;
      if (!at || (p.portal === 'tp-back' ? p.zone !== 'town' : p.zone !== T.from.zone)) p.portal = null;
      else if (Math.hypot(p.x - at.x, p.z - at.z) < 0.9) {
        if (p.portal === 'tp-back') this.useTownPortal(p);
        else { p.portal = null; Object.assign(p, { zone: 'town', x: T.home.x + 0.8, z: T.home.z + 0.8, path: [] }); this.events.push({ e: 'portal', id: p.id, zone: 'town', via: 'tp' }); }
      } else if (!moving) p.portal = null;
    }
    else if (p.portal === 'dg-home') { const D = p.dg && this.dungeons.get(p.dg);
      if (!D?.home) p.portal = null; else if (Math.hypot(p.x - D.home.x, p.z - D.home.z) < 0.9) { p.portal = null; this.leaveDungeon(p); } else if (!moving) p.portal = null; }
    else if (p.portal) {
      const po = PORTALS.find(q => q.id === p.portal);
      if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6 && po.dungeon) { p.portal = null; this.enterDungeon(p, po.dungeon); }
      else if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6 && po.leave) { p.portal = null; this.leaveDungeon(p); }
      else if (po && Math.hypot(p.x - po.x, p.z - po.z) < 0.6) { const to = po.to === 'home' ? homeZone(p) : po.to;
        Object.assign(p, { zone: to, x: po.tx, z: po.tz, path: [], portal: null, rot: po.to === 'tavern' || po.to === 'home' || po.to === 'farm' || po.to === 'market' ? Math.PI : 0 }); this.events.push({ e: 'portal', id: p.id, zone: to });
        if (po.to === 'home') this.qEvent(p, 'home'); }
      else if (!moving) p.portal = null;
    }
  }

  tickEnemy(e, dt) {
    if (e.hp <= 0) { if (e.temp || e.def.stone) { if ((e.goneT = (e.goneT ?? 3) - dt) <= 0) this.ents.delete(e.id); return; }   // a broken Rift Stone, a wave creature: gone, not back
      if (e.dg) return; e.respawnT -= dt; if (e.respawnT <= 0) this.resetEnemy(e); return; }   // dungeon monsters never come back
    if (e.def.still) {   // a thing, not a creature (the Matron's crystal pillars, Rift Stones)
      e.state = 'idle'; e.aggro = null;
      if (e.def.stone && !e.dg && e.hp >= e.maxHp && (e.scaleT -= dt) <= 0) {   // a wild Rift Stone, untouched, keeps to the level of the nearest player (as the wild creatures do)
        e.scaleT = 1; let near = null, nd = SCALE_NEAR;
        for (const p of this.targets) if (p.zone === e.zone) { const dd = dist(p, e); if (dd < nd) { nd = dd; near = p; } }
        if (near) this.scaleTo(e, near);
      }
      return;
    }
    if (e.temp && !e.aggro && (e.idleT = (e.idleT || 0) + dt) > RIFT.fade) { this.ents.delete(e.id); return; } else if (e.aggro) e.idleT = 0;   // a wave creature left alone goes back into the rift
    const slow = this.slowOf(e); e.atkCd = Math.max(0, e.atkCd - dt * (1 - slow));
    if (e.howlT > 0 && (e.howlT -= dt) <= 0) e.atkMul = null;
    if (e.rageT > 0 && (e.rageT -= dt) <= 0) e.rageSpd = 0;   // a rage wearing off (enemy-skills.js)   // a Pack Leader's howl wearing off (enemy-skills.js)
    if (e.pull) { const P = e.pull, k = Math.min(1, dt / P.t); e.x += (P.x - e.x) * k; e.z += (P.z - e.z) * k; if ((P.t -= dt) <= 0) e.pull = null; return; }   // dragged in by a Vortex gem's Frost Nova (combat.js vortex): slides to its spot, then goes on
    if (e.fx?.frz > 0 || e.fx?.stun > 0) { if (e.sk?.cast && !e.sk.cast.go) e.sk.cast = null; e.state = e.fx.frz > 0 ? 'frozen' : 'stunned'; return; }   // (stunned or frozen mid-skill: the skill is broken off) // frozen solid, or stunned (the warrior): no moving, no swinging
    const d = e.def;
    if (!e.aggro && !e.returning) {
      let best = null, bd = d.aggro;
      // on the main map (18 Nov 2026, the user): creatures leave players alone until attacked (damage() makes them, and
      // their pack, fight back); they still go for someone you escort. In the dungeons they attack on sight, as before.
      for (const p of this.targets) if (p.hp > 0 && p.zone === e.zone && (e.dg || p.kind !== 'player')) { const dd = dist(p, e); if (dd < bd) { bd = dd; best = p; } }
      if (best) this.engage(e, best.id);
    }
    if (e.roarT > 0) { e.roarT -= dt; e.state = 'fight'; if (e.aggro) { const t = this.ents.get(e.aggro); if (t) e.rot = Math.atan2(t.x - e.x, t.z - e.z); } return; }
    let moving = false, acting = false;
    if (e.aggro) {
      const t = this.ents.get(e.aggro);
      if (ENEMY_SKILL[e.kind] && this.tickSkill(e, dt, t)) return;   // its own skill (shared/sim/enemy-skills.js, 10 Dec 2026)
      const ai = BOSS_AI[e.kind]; if (ai && this[ai](e, dt)) return;   // a boss's or a guardian's own abilities
      // (15 Dec 2026, a playtest: a kiting archer dragged Warlord Brannoc past 24 m again and again, so he healed to full and was never killed)
      // in the wilds a creature still being hit (in the last 5 s) keeps fighting up to 60 m from home; left alone, it goes back from 24 m as before
      const far = dist(e, e.home), leash = e.dg ? far > 60 : far > 60 || (far > 24 && this.time - (e.lastHurt ?? -99) > 5);
      if (!t || t.hp <= 0 || t.zone !== e.zone || leash) { e.aggro = null; e.returning = true; this.pathTo(e, e.home.x, e.home.z); }
      else if (dist(e, t) <= (d.reach || 1.6)) {
        e.path = []; e.rot = Math.atan2(t.x - e.x, t.z - e.z); acting = true;
        if (e.atkCd <= 0) { e.atkCd = d.atkRate * FIGHT.swing * (e.atkMul || (d.boss && e.hp < e.maxHp * 0.25 ? 0.7 : 1)); /* a boss below a quarter of its life: enraged */
          const hit = rnd(d.dmg[0], d.dmg[1]) * e.dmgMul; e.swungAt = this.time;
          if (d.boss && (e.combo = (e.combo || 0) + 1) % 3 === 0) {   // the boss: every third blow is a two-swipe maul (a second, lighter swipe 0.5 s later)
            this.events.push({ e: 'swing', id: e.id, big: 1, c: 0.5 }); e.hitQ.push({ t: d.hit || 0.32, tid: t.id, dmg: hit }, { t: (d.hit || 0.32) + 0.5, tid: t.id, dmg: hit * 0.7 }); e.atkCd += 0.5;
          } else { this.events.push(d.boss ? { e: 'swing', id: e.id, big: 1 } : { e: 'swing', id: e.id }); e.hitQ.push({ t: d.hit || 0.32, tid: t.id, dmg: hit }); } }
      } else {
        e.repathT = (e.repathT || 0) - dt;
        if (e.repathT <= 0 || !e.path.length) { this.pathTo(e, t.x, t.z); e.repathT = 0.4; }
        moving = this.stepPath(e, d.speed * FIGHT.speed * (1 - slow) * (e.rageT > 0 ? e.rageSpd : 1), dt);
      }
    } else if (e.returning) {
      if (this.time - (e.lastHurt ?? -99) > 5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt);   // (15 Dec 2026) no healing while still being shot at (a kiter past the 60 m cap)
      moving = this.stepPath(e, d.speed * 1.1, dt); if (!moving) e.returning = false;
    } else {
      e.wanderT -= dt;
      if (e.wanderT <= 0) { e.wanderT = rnd(3, 7); const a = Math.random() * 6.28, r = rnd(1, 4), x = e.home.x + Math.cos(a) * r, z = e.home.z + Math.sin(a) * r; if (walkable(this.grids[e.zone], x, z)) this.pathTo(e, x, z); }
      moving = this.stepPath(e, 0.55, dt); if (moving) { e.state = 'walk'; return; } // an idle stroll
    }
    e.state = moving ? 'run' : acting ? 'fight' : 'idle';
  }

  // an enemy notices a player: bears roar first, wolves call the rest of their pack
  engage(e, pid) {
    if (e.aggro === pid) return;
    const fresh = !e.aggro, who = this.ents.get(pid); if (fresh) this.scaleTo(e, who);
    e.aggro = pid; e.returning = false; this.events.push({ e: 'aggro', id: e.id });
    if (fresh && e.def.roar) e.roarT = e.def.roar;
    if (e.def.pack && e.spawn.pack) for (const o of this.ents.values())
      if (o !== e && o.kind !== 'player' && o.hp > 0 && !o.aggro && o.spawn?.pack === e.spawn.pack && dist(o, e) < 7) { this.scaleTo(o, who); o.aggro = pid; o.returning = false; this.events.push({ e: 'aggro', id: o.id }); }
  }

  // keep creatures and players from standing inside each other. A grid of 0.75 m cells, so each one is only checked
  // against its neighbours (comparing every pair grew with the square of the number of creatures)
  separate() {
    const arr = this._sepArr ||= [], grid = this._sepGrid ||= new Map(), C = 0.75; arr.length = 0; grid.clear();
    for (const e of this.ents.values()) if (e.hp > 0 && !e.roll && !e.leap) arr.push(e);
    const key = (e, dx, dz) => (ZONE_I[e.zone] ?? 9) * 4e6 + (Math.floor(e.x / C) + dx + 1000) * 2000 + (Math.floor(e.z / C) + dz + 1000);
    for (let i = 0; i < arr.length; i++) { const e = arr[i], k = key(e, 0, 0); e._si = i; let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(e); }
    for (let i = 0; i < arr.length; i++) {
      const a = arr[i];
      for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) {
        const cell = grid.get(key(a, ox, oz)); if (!cell) continue;
        for (const b of cell) {
          if (b._si <= i) continue;   // each pair once
          const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = 0.75;
          if (d > 0.001 && d < min) {
            const push = (min - d) / 2, nx = dx / d * push, nz = dz / d * push, g = this.grids[a.zone];
            if (!a.def?.still && walkable(g, a.x - nx, a.z - nz)) { a.x -= nx; a.z -= nz; }
            if (!b.def?.still && walkable(g, b.x + nx, b.z + nz)) { b.x += nx; b.z += nz; }
          }
        }
      }
    }
  }

  // shared state (everyone sees this)
  // every chest (a few dozen at most); sent only when something changed (server.js)
  chestList() { return [...this.chests.values()].map(c => ({ id: c.id, zn: c.zone, x: c.x, z: c.z, r: +c.rot.toFixed(2), k: c.kind, o: c.open ? 1 : 0 })); }
  snapshot() {
    const ents = [];
    for (const e of this.ents.values()) {
      const o = { id: e.id, k: e.kind, n: e.name, zn: e.zone, x: +e.x.toFixed(2), z: +e.z.toFixed(2), r: +e.rot.toFixed(2), hp: Math.ceil(e.hp), mhp: e.maxHp, st: e.state, lv: e.level };
      if (e.hunt) o.hn = 1;   // a bounty's hunted creature (shared/sim/bounty.js): named on its label for everyone
      if (e.shield) o.ms = 1;   // the Crystal Matron's shield is up ('sh' is a player's shield item)
      if (e.armour) o.ia = 1;   // the Colossus's ice armour ('ar' is a player's armour pieces)
      if (e.fx) { const f = e.fx, b = (f.ign ? 1 : 0) | (f.psn ? 2 : 0) | (f.chill ? 4 : 0) | (f.frz > 0 ? 8 : 0) | (f.mark > 0 ? 16 : 0) | (f.shock ? 32 : 0) | (f.infect ? 64 : 0) | (f.stun > 0 ? 128 : 0) | (f.sunder ? 256 : 0) | (f.shock?.next ? 512 : 0) | (f.hunt ? 1024 : 0); if (b) { o.fx = b; if (f.psn) o.ps = f.psn.length; if (f.shock) o.sk = f.shock.n; } } // 1 burning, 2 poisoned (o.ps stacks), 4 chilled, 8 frozen, 16 marked, 32 shocked (o.sk stacks), 64 infected (Contagion Shot), 1024 the party's quarry (Power Shot in a party, shared/sim/party.js), 512 a charged Shock (its next hit lands harder, 9 Dec 2026)
      if (e.kind === 'escort') o.lk = e.look;
      if (e.kind !== 'player' && e.kind !== 'escort' && (e.dg || e.aggro)) o.ag = 1;   // hostile: in a dungeon, or fighting someone (main-map creatures are passive until attacked)
      if (e.aggro && e.kind !== 'player' && e.kind !== 'escort') o.fg = 1;   // fighting someone right now: the only creatures a skill picks by itself (auto-target, 18 Nov 2026)
      if (e.kind === 'player') {
        Object.assign(o, { lk: e.look, cls: e.cls, xp: e.xp, xpn: xpNeed(e.level), mp: Math.floor(e.mp), mmp: e.maxMp, tg: e.target, dt: +e.deadT.toFixed(1), pvp: e.pvp,
          wp: e.S.weapon, sh: e.S.shield, wq: e.equip.weapon ? Math.min(4, Math.floor((e.equip.weapon.lvl - 1) / 4)) * 4 + e.equip.weapon.rarity + 1 : 0, wl: e.equip.weapon?.leg || e.equip.weapon?.set || undefined, sq: e.equip.offhand ? Math.min(4, Math.floor((e.equip.offhand.lvl - 1) / 4)) * 4 + e.equip.offhand.rarity + 1 : 0, ar: ARMOUR_SLOTS.map(k => { const it = e.equip[k]; return it ? Math.min(4, Math.floor((it.lvl - 1) / 4)) * 4 + it.rarity + 1 : 0; }), bf: e.buffs.map(b => b.s), lp: e.leap ? +(e.leap.t / e.leap.dur).toFixed(2) : undefined,
          cd: { p: 0, h: +e.potCd.toFixed(2) } });
      }
      ents.push(o);
    }
    const loot = [];
    for (const l of this.loot.values()) { const o = l.gold ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), g: l.gold } : l.mat ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), m: l.mat, mn: l.n } : l.qi ? { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), qi: l.qi, o: l.owner } : { id: l.id, zn: l.zone, x: +l.x.toFixed(2), z: +l.z.toFixed(2), n: itemName(l.item), r: l.item.rarity, b: l.item.base, q: l.item.qty, lv: l.item.lvl }; if (l.own) o.ow = l.own; loot.push(o); }   // ow: whose it is (personal loot: server.js sends it to them alone)
    const tps = [];   // open town portals, both ends: [owner id, owner name, zone, x, z, 1 if the town end]
    for (const e of this.ents.values()) if (e.kind === 'player' && e.tp) { const T = e.tp;
      tps.push([e.id, e.name, 'town', +T.home.x.toFixed(2), +T.home.z.toFixed(2), 1], [e.id, e.name, T.from.zone, +T.from.x.toFixed(2), +T.from.z.toFixed(2), 0]); }
    const ev = this.events; this.events = [];
    return { t: 'snap', time: +this.time.toFixed(2), dp: +this.dayPhase().toFixed(5), ents, loot, tps, ev, chestVer: this.chestVer };
  }

  // private state for one player (sent only to them). Full inventory only when it changed.
  privateFor(id) {
    const p = this.ents.get(id); if (!p || p.kind !== 'player') return null;
    const me = { cds: Object.fromEntries(Object.entries(p.cds).map(([k, v]) => [k, +v.toFixed(2)])), roll: +p.rollCd.toFixed(2), pot: +p.potCd.toFixed(2),
      buffs: p.buffs.map(b => ({ s: b.s, t: +b.t.toFixed(1), ...(b.d && { d: +b.d.toFixed(1) }), ...(b.stats && Object.keys(b.stats).length && { st: b.stats }), ...(b.from && { from: 1 }), ...(b.n && { n: b.n }) })),   // (d, st: the buff bar's full length and what it gives, 30 Nov 2026)
      hp: Math.ceil(p.hp), mp: Math.floor(p.mp), st: Math.floor(p.st), mst: p.maxSt,
      ...(p.hotHp?.left > 0 && { hpp: Math.round(p.hotHp.left) }), ...(p.hotMp?.left > 0 && { mpp: Math.round(p.hotMp.left) }), ptier: p.ptier };   // hpp/mpp: what potions are still restoring
    const D = p.dg && this.dungeons.get(p.dg); me.dg = D ? { k: D.killed, n: D.total, ph: D.phase, dk: D.key, ...(D.home && { ho: [D.home.x, D.home.z] }), ...(D.ob && { br: D.ob.br, open: Object.keys(D.ob.open), ru: D.ob.runes, mini: D.ob.minis }), ...(D.boss?.bs?.phase && D.boss.hp > 0 && { bp: D.boss.bs.phase, ba: D.boss.armour ? 1 : 0 }) } : null;   // the cave's objective, for the tracker
    const st = this.stashOf(p); if (st && p.stashSent !== st.ver) { p.stashSent = st.ver; me.stash = st.tabs; }   // the whole stash, when it has changed
    this.tradeView(p, me);   // an open trade, a trade request
    const bounty = this.bountyBoard(p), hunt = this.huntPos(p); if (hunt) me.hunt = hunt;   // the board (new contracts at dawn) and where your hunted creature is
    if (p.dirty) {
      p.dirty = false;
      Object.assign(me, { full: true, name: p.name, cls: p.cls, level: p.level, gold: p.gold, mats: p.mats, inv: p.inv, equip: p.equip, skills: p.skills, bar: p.bar, skillPts: p.skillPts, sockets: p.sockets || {}, gems: p.gems || {},
        passives: [...p.passives], passivePts: p.passivePts, attrPick: p.attrPick || {}, ...(p.treeReset && { treeReset: 1 }), paths: p.paths, stats: p.S, vendor: p.vendor, pvp: p.pvp, kills: p.kills, record: p.record, played: this.secondsPlayed(p), quests: p.quests, qstate: p.qstate, flags: p.flags, bounty, dawn: this.bountyDawnIn() });
    }
    return me;
  }
}

// the parts' methods onto the Sim (each part is a class only to hold its methods); a name in two places is an error
for (const P of [CreaturesPart, DungeonsPart, PlayersPart, ItemsPart, CombatPart, QuestsPart, BountyPart, ArmouryPart, EnemySkillsPart, PartyPart, TradePart]) for (const k of Object.getOwnPropertyNames(P.prototype)) {
  if (k === 'constructor') continue;
  if (Object.prototype.hasOwnProperty.call(Sim.prototype, k)) throw new Error('Sim: ' + k + ' is defined twice');
  Object.defineProperty(Sim.prototype, k, Object.getOwnPropertyDescriptor(P.prototype, k));
}
