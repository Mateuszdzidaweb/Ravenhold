// Players: joining, saving and loading, the stash, stats, the bag's potion belt, who can hurt whom.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { MAX_SOCKETS, SOCKET_STACK, gemFam, gemFits, gemId, gemMods, isGem, migrateGem } from '../gems.js';
import { CAVE, DUNGEONS, baseZone, dungeonOf } from '../dungeon.js';
import {
  BELT, POTION_TIERS, SLOTS, STONE_STACK, beltCap, cleanStash, genItem, genPotion, potionTier,
  restoreItem, sellPrice, vendorStock,
} from '../items.js';
import { cellCenter, nearestFree, toCell, walkable } from '../path.js';
import { ACT1, QUESTS, QUEST_VERSION, lastingStats, questPassivePts } from '../quests.js';
import { newRecord, restoreRecord } from '../records.js';
import { WAY, WAYSTONES, litWays, wayById } from '../waystones.js';
import { canAllocate, canRefund, refundCost, routeTo } from '../passive-tree.js';
import { ACTIVE, CLASSES, MAX_RANK, PASSIVES, PATHS, PATH_LEVELS, POINT_RANKS, ROOT_SKILL, SKILL_RENAMES, SKILL_SAVE, canPickPath, computeStats, masteries, oldRank, rankRefund } from '../skills.js';
import { BOOK_STACK } from '../books.js';
import { ZONES } from '../world.js';
import { BAR_KEYS, INV_SIZE, SAFE, SAVE_VERSION, TREE_VERSION, homeZone, rnd, xpNeed } from './common.js';

// each class's starting body armour ('body' is the warrior's, 'a_body' the archer's leather)
const STARTER_BODY = { warrior: 'body', archer: 'a_body' };

export class PlayersPart {
  // ------------------------------------------------------------ players
  addPlayer(id, name, look, cls, save = null) {
    const p = this.makePlayer(id, name, look, cls, save);
    this.ents.set(id, p);
    this.autoQuests(p); for (const q in p.qstate) this.onStep(p, q); // the tutorial starts by itself; an escort under way starts again
    return p;
  }
  // a saved character as the dashboard shows it, without putting them in the world (server: POST /api/summary)
  preview(save) {
    const p = this.makePlayer('preview', save?.name, save?.look, save?.cls, save);
    const S = { ...p.S }; delete S.leg; delete S.sets;
    return { name: p.name, cls: p.cls, look: p.look, level: p.level, xp: p.xp, xpn: xpNeed(p.level), gold: p.gold, kills: p.kills, stats: S, equip: p.equip, quests: p.quests, qstate: p.qstate, play: p.play, zone: p.zone, savedAt: save?.savedAt || null };
  }
  makePlayer(id, name, look, cls, save = null) {
    if (save && CLASSES[save.cls]) { name = save.name; look = save.look; cls = save.cls; }
    cls = CLASSES[cls] ? cls : 'warrior';
    const sp = ZONES.town.spawn;
    const p = { id, kind: 'player', cls, name: (typeof name === 'string' && name.trim() ? name.trim() : 'Stranger').slice(0, 18), look: look | 0, zone: 'town',
      x: sp.x + rnd(-1.5, 1.5), z: sp.z + rnd(-1.5, 1.5), rot: 0, level: 1, xp: 0, gold: 50,
      path: [], state: 'idle', target: null, skill: null, skillPos: null, portal: null, pickup: null, atkCd: 0, repathT: 0,
      lastHurt: -99, deadT: 0, hitQ: [], kills: 0, record: newRecord(), dry: 0, quests: {}, qstate: {}, flags: {}, qv: QUEST_VERSION, emberN: 0, oathN: 0, shroudT: 0, pilgrimT: 0,
      inv: new Array(INV_SIZE).fill(null), equip: Object.fromEntries(SLOTS.map(s => [s, null])),
      skills: {}, bar: { rmb: null, k1: null, k2: null, k3: null, k4: null, k5: null }, skillPts: 1, passives: new Set(['root']), passivePts: 0, attrPick: {}, paths: {}, mastery: [],
      cds: {}, buffs: [], roll: null, rollCd: 0, leap: null, pvp: false, potCd: 0, vendor: [], dirty: true,
      play: { total: 0, days: {}, session: 0, last: 0 }, playMark: Date.now() };   // playtime in seconds: all time, per day (last 14 days), this session, the previous session
    // starting kit
    if (cls === 'warrior') { p.equip.weapon = genItem(1, { base: 'sword1', rarity: 0 }); p.equip.offhand = genItem(1, { base: 'shield', rarity: 0 }); p.skills.heavy = 1; p.bar.rmb = 'heavy'; }
    else { p.equip.weapon = genItem(1, { base: 'bow', rarity: 0 }); p.skills.power = 1; p.bar.rmb = 'power'; }
    p.skillPts = 0;
    p.equip.body = genItem(1, { base: STARTER_BODY[cls] || 'body', rarity: 0 });   // the class's own (18 Nov 2026: every class got the warrior's)
    p.ptier = { hp_potion: 1, mp_potion: 1 };
    p.mats = { scrap: 0, gstone: 0 };   // salvage materials (Iron Scrap, Golden Stones)   // the potion size you've reached (bigger bottles are bought from Mira)
    this.addToInv(p, genPotion('hp_potion', 4)); this.addToInv(p, genPotion('mp_potion', 3));
    p.vendor = vendorStock(1, cls);
    if (save) this.restore(p, save);
    this.recalc(p); p.hp = p.S.maxHp; p.mp = p.S.maxMp;
    return p;
  }
  // time played, counted up to now (called when the character is saved)
  tally(p) {
    const now = Date.now(), add = Math.max(0, Math.min(3600, (now - (p.playMark || now)) / 1000)); p.playMark = now;
    const P = p.play ||= { total: 0, days: {}, session: 0, last: 0 }, day = new Date(now).toISOString().slice(0, 10);
    P.total += add; P.session += add; P.days[day] = (P.days[day] || 0) + add;
    for (const d of Object.keys(P.days).sort().slice(0, -14)) delete P.days[d];
  }
  // the same up to this moment, without writing it down: the total itself only moves at a save
  secondsPlayed(p) {
    const sinceSave = Math.max(0, Math.min(3600, (Date.now() - p.playMark) / 1000));
    return Math.round(p.play.total + sinceSave);
  }
  // ---- waystones (15 Dec 2026; shared/waystones.js): lit by walking up to one, then travelled between; you wake at the nearest
  wayTouch(p) {
    if (p.zone !== 'town' || p.hp <= 0) return;
    for (const W of WAYSTONES) {
      if (W.id === 'town' || Math.abs(p.x - W.x) > WAY.light || Math.abs(p.z - W.z) > WAY.light || Math.hypot(p.x - W.x, p.z - W.z) > WAY.light) continue;
      if (!(p.flags.ways ||= []).includes(W.id)) { p.flags.ways.push(W.id); p.dirty = true; this.events.push({ e: 'waylit', id: p.id, w: W.id }); }
      this.qEvent(p, 'way', { id: W.id });   // (a "light it" step that began after it was lit counts too: see onStep)
    }
  }
  // where you stand after a journey or on waking: just south of the stone, on open ground
  wayLanding(W) {
    const g = this.grids.town; let x = W.x, z = W.z + 1.8;
    if (!walkable(g, x, z)) { const [c, r] = toCell(g, x, z), f = nearestFree(g, c, r, 6); if (f) [x, z] = cellCenter(g, f[0], f[1]); }
    return { x, z };
  }
  wayTravel(p, to) {
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), W = wayById(to);
    if (p.hp <= 0 || p.zone !== 'town' || !W) return;
    const lit = litWays(p), here = lit.find(w => Math.hypot(p.x - w.x, p.z - w.z) <= WAY.reach);
    if (!here) return deny('Stand at a lit waystone to travel');
    if (!lit.includes(W)) return deny(`You have not lit the waystone at ${W.name}`);
    if (W === here) return;
    if (this.time - p.lastHurt < 4) return deny('You cannot travel in the middle of a fight');
    const at = this.wayLanding(W);
    Object.assign(p, { x: at.x, z: at.z, rot: 0, path: [], target: null, skill: null, skillPos: null, portal: null, pickup: null, chest: null });
    for (const e of this.ents.values()) if (e.aggro === p.id) e.aggro = null;   // what was chasing you loses you
    this.events.push({ e: 'portal', id: p.id, zone: 'town', via: 'way', w: W.id }); this.qEvent(p, 'travel', { to: W.id });
  }
  // dying in the wilds: the nearest lit outpost stone, if it's nearer than the town square
  wakeWay(p, sp) {
    let best = null, bd = Math.hypot(p.x - sp.x, p.z - sp.z);
    for (const W of litWays(p)) { if (W.id === 'town') continue; const d = Math.hypot(p.x - W.x, p.z - W.z); if (d < bd) { bd = d; best = W; } }
    return best;
  }
  // ---- saving: everything a character keeps between sessions, and where they were (fights are not kept)
  // where to put a character next time: where they stand; outside the cave mouth if they were in the dungeon (their
  // copy ends when they go); nowhere (the town square) if they quit while dead outside it
  placeOf(p) {
    const DG = dungeonOf(p.zone), inCaveNow = p.dg || !!DG, O = (DG || CAVE).outside, out = { zone: 'town', x: O.x, z: O.z, rot: 0 };
    if (p.hp <= 0) return inCaveNow ? out : null;
    if (inCaveNow) return out;
    return { zone: baseZone(p.zone) === 'home' ? 'home' : p.zone, x: +p.x.toFixed(2), z: +p.z.toFixed(2), rot: +(p.rot || 0).toFixed(2) };   // your house: its own copy again next time
  }
  serialize(p) {
    this.tally(p);
    return { v: SAVE_VERSION, pos: this.placeOf(p), name: p.name, cls: p.cls, look: p.look, level: p.level, xp: Math.floor(p.xp), gold: p.gold, kills: p.kills, record: p.record, dry: p.dry || 0, play: p.play,
      quests: p.quests, qstate: p.qstate, flags: p.flags, qv: p.qv, inv: p.inv, equip: p.equip, skills: p.skills, skv: SKILL_SAVE, mem: p.mem || {}, bar: p.bar, skillPts: p.skillPts, sockets: p.sockets || {}, gems: p.gems || {},
      passives: [...p.passives], passivePts: p.passivePts, attrPick: p.attrPick || {}, paths: p.paths, tree: TREE_VERSION, vendor: p.vendor, clears: p.clears || {}, ptier: p.ptier, mats: p.mats, bounty: this.bountySave(p), savedAt: Date.now() };
  }
  restore(p, s) {
    const num = (v, d, lo = 0, hi = 1e9) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : d;
    p.level = num(s.level, 1, 1, 100); p.xp = num(s.xp, 0); p.gold = num(s.gold, 0); p.kills = num(s.kills, 0); p.dry = num(s.dry, 0, 0, 1000);
    if (s.play && typeof s.play === 'object') { const P = s.play, days = {}; for (const [d, v] of Object.entries(P.days || {})) if (/^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v)) days[d] = Math.max(0, v);
      p.play = { total: num(P.total, 0), days, session: 0, last: num(P.session, 0) || num(P.last, 0) }; }   // the session that just ended becomes "last"; a new one starts at 0
    if (s.quests && typeof s.quests === 'object') p.quests = { ...s.quests };
    if (s.clears && typeof s.clears === 'object') p.clears = Object.fromEntries(Object.entries(s.clears).filter(([k, v]) => DUNGEONS[k] && Number.isFinite(v)).map(([k, v]) => [k, num(v, 0)]));   // dungeons cleared (first-clear rewards)
    p.record = restoreRecord(s.record, p.clears);
    // quests in progress: kills counted so far, for quests that exist and aren't done
    if (s.qstate && typeof s.qstate === 'object') for (const [k, st] of Object.entries(s.qstate)) if (QUESTS[k] && !p.quests[k] && st && typeof st === 'object')
      p.qstate[k] = { s: num(st.s, 0, 0, QUESTS[k].steps.length), n: num(st.n, 0), got: Array.isArray(st.got) ? st.got.filter(Number.isInteger) : [],
        ...(st.gave && typeof st.gave === 'object' && { gave: { scrap: num(st.gave.scrap, 0), gstone: num(st.gave.gstone, 0), at: Array.isArray(st.gave.at) ? st.gave.at.filter(Number.isInteger) : [] } }) };   // what its steps handed over (16 Dec 2026, a playtest of all seven builds: Sim.giveStep)
    if (p.qstate.armoury) this.restoreArmoury(p, s.qstate.armoury);
    if (s.flags && typeof s.flags === 'object') p.flags = { home: !!s.flags.home, ways: Array.isArray(s.flags.ways) ? s.flags.ways.filter(w => wayById(w) && w !== 'town') : [] };
    // a character from before the questline was rebuilt (18 Nov 2026, QUEST_VERSION 2; again on 15 Dec 2026, version 3): they keep
    // their house and stash, and every quest below their level counts as done (main and side), so they pick the story up at
    // their own level. Quests under way start afresh (their steps changed).
    if (s.qv !== QUEST_VERSION) { p.flags.home = true; p.quests = {}; p.qstate = {}; for (const id of ACT1) if (QUESTS[id].level < p.level && !QUESTS[id].reward.stats) p.quests[id] = true; }   // (a lasting bonus is never given away)
    p.qv = QUEST_VERSION;
    // a waystone whose "light it" mission is done is lit (characters caught up past it never walked up to it)
    for (const id of ACT1) if (p.quests[id]) for (const st of QUESTS[id].steps) if (st.type === 'way' && !(p.flags.ways ||= []).includes(st.id)) p.flags.ways.push(st.id);
    if (Array.isArray(s.inv)) {
      p.inv = new Array(INV_SIZE).fill(null);
      s.inv.slice(0, INV_SIZE).forEach((item, index) => {
        if (item && typeof item === 'object') p.inv[index] = restoreItem(item);
      });
    }
    if (s.equip && typeof s.equip === 'object') {
      for (const slot of SLOTS) {
        const item = s.equip[slot];
        p.equip[slot] = item && typeof item === 'object' ? restoreItem(item) : null;
      }
    }
    // gear the class can't wear (18 Nov 2026: new characters of every class were given the warrior's body armour): the
    // untouched starting piece is swapped for the class's own; anything else goes to the bag if there's room
    for (const k of SLOTS) { const it = p.equip[k]; if (!it || !it.cls || it.cls === 'any' || it.cls === p.cls) continue;
      if (k === 'body' && it.base === 'body' && !(it.rarity | 0) && (it.lvl | 0) <= 1 && STARTER_BODY[p.cls]) { p.equip.body = genItem(1, { base: STARTER_BODY[p.cls], rarity: 0 }); continue; }
      const i = p.inv.indexOf(null); if (i >= 0) { p.inv[i] = it; p.equip[k] = null; } }
    // the potion belt (15 Nov 2026): a save from before it may carry more than fits (BELT, plus a worn belt's bonus); the rest are sold for you
    for (const base of ['hp_potion', 'mp_potion']) { let have = 0;
      for (let i = 0; i < p.inv.length; i++) { const it = p.inv[i]; if (!it || it.base !== base) continue; it.tier = potionTier(it); const keep = Math.max(0, Math.min(it.qty, beltCap(p.equip, base) - have));
        if (keep < it.qty) p.gold += sellPrice({ ...it, qty: it.qty - keep }); have += keep; if (keep) it.qty = keep; else p.inv[i] = null; } }
    if (s.mats && typeof s.mats === 'object') p.mats = { scrap: num(s.mats.scrap, 0), gstone: num(s.mats.gstone, 0) };
    this.bountyRestore(p, s.bounty, num);   // the bounty board's contracts, from their ids (shared/sim/bounty.js)
    if (s.ptier && typeof s.ptier === 'object') for (const b of ['hp_potion', 'mp_potion']) p.ptier[b] = num(s.ptier[b], 1, 1, POTION_TIERS.length);
    for (const it of p.inv) if (it?.slot === 'potion') p.ptier[it.base] = Math.max(p.ptier[it.base] || 1, potionTier(it));   // at least the size you carry
    // a skill that was replaced (SKILL_RENAMES: Toxic Bloom became Plague Swarm, 24 Nov 2026): its ranks, bar slots, sockets and gems carry over under the new id
    const SK = k => SKILL_RENAMES[k] || k, keyed = o => o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [SK(k), v])) : o;
    s = { ...s, skills: keyed(s.skills), sockets: keyed(s.sockets), gems: keyed(s.gems), bar: s.bar && typeof s.bar === 'object' ? Object.fromEntries(Object.entries(s.bar).map(([k, v]) => [k, typeof v === 'string' ? SK(v) : v])) : s.bar };
    if (s.skills && typeof s.skills === 'object') { p.skills = {}; for (const [k, r] of Object.entries(s.skills)) if (ACTIVE[k]?.cls === p.cls) p.skills[k] = num(r, 1, 1, MAX_RANK); }
    if (s.bar && typeof s.bar === 'object') for (const k of BAR_KEYS) p.bar[k] = p.skills[s.bar[k]] ? s.bar[k] : null;
    p.skillPts = num(s.skillPts, 0, 0, 200);
    // the passive tree was redone on 14 Nov 2026 (TREE_VERSION 2): a character from the old one gets every point back to
    // spend afresh; after that, only nodes that no longer exist are refunded
    let lost = 0;
    if (Array.isArray(s.passives)) { p.passives = new Set(['root']); for (const n of s.passives) { if (n === 'root') continue; if (s.tree === TREE_VERSION && PASSIVES[n]) p.passives.add(n); else lost++; } }
    p.passivePts = num(s.passivePts, 0, 0, 200) + lost;
    p.attrPick = {}; if (s.tree === TREE_VERSION && s.attrPick && typeof s.attrPick === 'object') for (const [n, a] of Object.entries(s.attrPick)) if (p.passives.has(n) && PASSIVES[n]?.kind === 'attr' && ['str', 'dex', 'int'].includes(a)) p.attrPick[n] = a;
    // the v4 tree (10 Dec 2026): a character from an older one gets every point back, a point a level and one for each boss
    // quest done (QUESTS[...].reward.passive), with a note when they next open the game
    if (Array.isArray(s.passives) && s.tree !== TREE_VERSION) { p.passives = new Set(['root']); p.passivePts = Math.max(0, p.level - 1) + questPassivePts(p.quests); if (s.tree) p.treeReset = true; }
    // back where they left off: a zone that exists (not a dungeon copy), on walkable ground; if the map has changed
    // under them, the nearest walkable spot; failing that, the town square
    const P = s.pos;
    if (P && typeof P === 'object' && ZONES[P.zone] && !ZONES[P.zone].cave && Number.isFinite(P.x) && Number.isFinite(P.z)) {
      const g = this.grids[P.zone], [c, r] = toCell(g, P.x, P.z), free = walkable(g, P.x, P.z) ? [c, r] : nearestFree(g, c, r, 8);
      if (free) { const [x, z] = free[0] === c && free[1] === r ? [P.x, P.z] : cellCenter(g, free[0], free[1]); Object.assign(p, { zone: P.zone === 'home' ? homeZone(p) : P.zone, x, z, rot: Number.isFinite(P.rot) ? P.rot : 0 }); }
    }
    // archer skill tree: picks are replayed in order through the same rule as picking, so a bad save can't
    // skip one. A save from before the tree (no `tree`) gets every skill but Power Shot refunded to choose again.
    p.paths = {};
    if (ROOT_SKILL[p.cls]) {   // (the warrior's tree too, since 26 Nov 2026: an old warrior save with skills learned the old way has them refunded)
      if (s.tree && s.paths && typeof s.paths === 'object') {
        for (const l of PATH_LEVELS) if (canPickPath(p, l, s.paths[l])) p.paths[l] = s.paths[l];
        for (const [k, r] of Object.entries(s.skills || {})) if (!ACTIVE[k]) p.skillPts += Math.max(0, (r | 0) - 1); // a tree skill that was replaced
      }
      else for (const k in p.skills) if (k !== ROOT_SKILL[p.cls]) { p.skillPts += p.skills[k]; delete p.skills[k]; }
      const picked = new Set(PATH_LEVELS.map(l => PATHS[l][p.paths[l]]).filter(Boolean));
      for (const k in p.skills) if (ACTIVE[k].path && !picked.has(k)) { p.skillPts += rankRefund(p.skills[k]); delete p.skills[k]; } // rank 1 came free with the pick
      for (const k of picked) p.skills[k] ||= 1;
      // ranks (11 Dec 2026): a save from when skills went to rank 5 is carried over as strong as it was (anything above 5 refunded first)
      if (s.skv !== SKILL_SAVE) for (const k in p.skills) { if (p.skills[k] > 5) p.skillPts += p.skills[k] - 5; if (p.skills[k] > 1 || ACTIVE[k].path || p.level > 1) p.skills[k] = oldRank(Math.min(5, p.skills[k])); }
      p.mem = {}; if (s.mem && typeof s.mem === 'object') for (const [k, r] of Object.entries(s.mem)) if (ACTIVE[k]?.cls === p.cls) p.mem[k] = num(r, POINT_RANKS, POINT_RANKS, MAX_RANK);   // what books had raised a skill to before the tree was reset
      for (const k of BAR_KEYS) if (!p.skills[p.bar[k]]) p.bar[k] = null;
    }
    // gem sockets and gems (shared/gems.js): sockets of known skills, gems in open sockets (one of a kind each); a gem that
    // no longer fits goes back to the bag
    p.sockets = {}; p.gems = {}; const stray = [];
    if (s.sockets && typeof s.sockets === 'object') for (const [k, n] of Object.entries(s.sockets)) if (ACTIVE[k]?.cls === p.cls && num(n, 0, 0, MAX_SOCKETS)) p.sockets[k] = num(n, 0, 0, MAX_SOCKETS);
    if (s.gems && typeof s.gems === 'object') for (const [k, arr] of Object.entries(s.gems)) { if (!Array.isArray(arr)) continue; const ok = ACTIVE[k]?.cls === p.cls && !!p.skills[k], out = [null, null];
      arr.slice(0, MAX_SOCKETS).forEach((it, i) => { it = migrateGem(it); if (!isGem(it)) return; const g = { ...it, g: num(it.g, 1, 1, 3), qty: 1 }; if (ok && i < (p.sockets[k] | 0) && !out.some(x => x && x.base === g.base) && gemFits(gemId(g), ACTIVE[k]?.kind, ACTIVE[k]?.el, k) && !(gemFam(g) && gemFam(g) !== 'strike' && out.some(x => x && gemFam(x) === gemFam(g)))) out[i] = g; else stray.push(g); });   // (a gem that doesn't fit the skill any more, or a second shape/element gem: into the bag)
      if (out.some(Boolean)) p.gems[k] = out; }
    for (const g of stray) { const j = p.inv.indexOf(null); if (j >= 0) p.inv[j] = g; }
    p.mastery = masteries(p);
    p.vendor = Array.isArray(s.vendor) && s.vendor.length ? s.vendor : vendorStock(p.level, p.cls);
  }
  // ---- the stash (17 Nov 2026; rules in shared/items.js). The server attaches each player to their owner's stash after
  // addPlayer (an account's: 'a:<user>', a guest's own: 'g:<key>'); characters of one account online at once share the
  // same object. Every change bumps `ver` (privateFor sends it again) and pushes a 'stash' event (the server saves).
  attachStash(p, owner, data) {
    let st = this.stashes.get(owner); if (!st) { st = cleanStash(data); this.stashes.set(owner, st); }
    p.stashOwner = owner; p.stashSent = 0; return st;
  }
  stashOf(p) { return p?.stashOwner ? this.stashes.get(p.stashOwner) || null : null; }
  stashChanged(p) { const st = this.stashOf(p); if (!st) return; st.ver++; this.events.push({ e: 'stash', id: p.id }); }   // never the owner: events go to everyone, and a guest's owner holds their save key
  // when nobody of that owner is online any more: what to save, and the stash leaves memory
  releaseStash(owner) { for (const e of this.ents.values()) if (e.kind === 'player' && e.stashOwner === owner) return null; const st = this.stashes.get(owner); this.stashes.delete(owner); return st || null; }
  removePlayer(id) { const pl = this.ents.get(id); if (pl?.dg) this.exitCopy(pl); this.ents.delete(id); for (const e of [...this.ents.values()]) { if (e.hunt === id) { this.ents.delete(e.id); continue; } if (e.aggro === id) e.aggro = null; if (e.kind === 'escort' && e.owner === id) this.ents.delete(e.id); } }
  // the passive tree (v4): take a node next to what you have, or (route) every node on the shortest way to a far one, if
  // you have the points; an attribute node takes the attribute you picked (m.attr), else its region's
  allocPassive(p, m) {
    const have = p.passives, id = m.id, route = canAllocate(have, id) ? [id] : m.route ? routeTo(have, id) : null;
    if (!route?.length) return;
    if (route.length > p.passivePts) { this.events.push({ e: 'deny', id: p.id, msg: `That takes ${route.length} passive points; you have ${p.passivePts}` }); return; }
    for (const n of route) { have.add(n); if (PASSIVES[n].kind === 'attr' && n === id && ['str', 'dex', 'int'].includes(m.attr)) (p.attrPick ||= {})[n] = m.attr; }
    p.passivePts -= route.length; p.treeReset = false; this.recalc(p); p.dirty = true; this.qEvent(p, 'passive');
    this.events.push({ e: 'passive', id: p.id, n: route.length });
  }
  // give one node back: in town, for gold, and only if everything else you have still joins the medallion without it
  refundPassive(p, m) {
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg }), id = m.id;
    if (!p.passives.has(id) || id === 'root') return;
    if (!SAFE(p.zone, p.x)) return deny('Passives can only be refunded in town');
    if (!canRefund(p.passives, id)) return deny('Other passives you have hang on this one: refund those first');
    const cost = refundCost(p); if (p.gold < cost) return deny(`Refunding costs ${cost} gold`);
    p.gold -= cost; p.passives.delete(id); if (p.attrPick) delete p.attrPick[id]; p.passivePts++;
    this.recalc(p); p.dirty = true; this.events.push({ e: 'unpassive', id: p.id, cost });
  }
  recalc(p) { p.G = {}; for (const s in p.gems || {}) if (p.gems[s]?.some(Boolean)) p.G[s] = gemMods(p.gems[s], s);   // the skills' gems (shared/gems.js; s: a Cascade gem reads the skill)
    p.S = computeStats(p, lastingStats(p)); p.maxHp = p.S.maxHp; p.maxMp = p.S.maxMp; p.maxSt = p.S.maxSt; p.hp = Math.min(p.hp ?? p.maxHp, p.maxHp); p.mp = Math.min(p.mp ?? p.maxMp, p.maxMp); p.st = Math.min(p.st ?? p.maxSt, p.maxSt); p.dirty = true; }
  // potions go on the belt: at most BELT of each kind (any sizes together), more with a belt worn (beltCap). Returns true when all of it went in; 'part'
  // when only some did (the rest stays in `it`, which then holds what's left over); false when none did
  addToInv(p, it) {
    if (it.slot === 'potion') {
      const room = beltCap(p.equip, it.base) - this.potCount(p, it.base); if (room <= 0) return false;
      const n = Math.min(it.qty, room), st = p.inv.find(x => x && x.base === it.base && potionTier(x) === potionTier(it));
      if (st) st.qty += n; else { const i = p.inv.indexOf(null); if (i < 0) return false; p.inv[i] = { ...it, qty: n, uid: it.qty > n ? it.uid + 'b' : it.uid }; }
      p.dirty = true; if (n < it.qty) { it.qty -= n; return 'part'; } return true;
    }
    if (it.slot === 'stone' || it.slot === 'socket' || it.slot === 'book') {   // crafting stones and gem sockets: onto the stacks of that kind you have (up to the cap each), then into empty cells
      const total = it.qty, CAP = it.slot === 'stone' ? STONE_STACK : it.slot === 'book' ? BOOK_STACK : SOCKET_STACK;
      for (const x of p.inv) if (x && x.slot === it.slot && x.base === it.base && x.qty < CAP && it.qty > 0) { const n = Math.min(it.qty, CAP - x.qty); x.qty += n; it.qty -= n; }
      while (it.qty > 0) { const i = p.inv.indexOf(null); if (i < 0) break; const n = Math.min(it.qty, CAP); p.inv[i] = { ...it, qty: n, uid: it.uid + (it.qty > n ? 's' + i : '') }; it.qty -= n; }
      if (it.qty < total) p.dirty = true;
      return it.qty <= 0 ? true : it.qty < total ? 'part' : false;
    }
    const i = p.inv.indexOf(null); if (i < 0) return false; p.inv[i] = it; p.dirty = true; return true;
  }
  potCount(p, base) { return p.inv.reduce((a, x) => a + (x && x.base === base ? x.qty : 0), 0); }
  // a potion found or given comes in your size: the biggest bottle of that kind you've bought (p.ptier)
  retier(p, it) { if (it?.slot !== 'potion' || !p?.ptier) return it; const t = p.ptier[it.base] || 1; if (potionTier(it) !== t) Object.assign(it, genPotion(it.base, it.qty, t), { uid: it.uid }); return it; }
  canHurt(a, t) { // PvP only between flagged players outside the walls
    if (t?.kind === 'escort') return false; // the people you escort are never targets for players
    if (!t || t === a || t.hp <= 0 || t.zone !== a.zone) return false;
    if (t.kind !== 'player') return a.kind === 'player';
    if (this.sameParty(a, t)) return false;   // never your own party (shared/sim/party.js)
    return a.kind === 'player' && a.pvp && t.pvp && !SAFE(a.zone, a.x) && !SAFE(t.zone, t.x);
  }
}
