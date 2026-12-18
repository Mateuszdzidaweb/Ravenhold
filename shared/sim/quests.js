// Quests (Act 1, shared/quests.js), escorts and experience.
// Part of the Sim (shared/sim.js, split 17 Nov 2026): these methods are copied onto Sim.prototype, so `this` is the Sim
// and they call each other and the rest of it as before.
import { SLOTS, genItem, genStone, vendorStock } from '../items.js';
import { baseZone } from '../dungeon.js';
import { ACT1, QUESTS, QUEST_NPCS, questMats, questRewardItem, questState, stepGift, stepGoal, stepOf } from '../quests.js';
import { isMonster } from '../records.js';
import { ESCORT, dist, xpNeed } from './common.js';

// A kill step without `kinds` counts every monster.
function countsAsKill(step, death) {
  return step.kinds ? step.kinds.includes(death.kind) : death.ofMonster;
}

// A step for any dungeon counts how many are cleared, so it must see each clear once: what `dungeonProgress` repeats about
// the copy a player is in does not count.
function countsForDungeonStep(step, event) {
  if (step.dk === 'any') return event.justCleared === true;
  return (step.dk || 'glacier') === event.dk;
}

export class QuestsPart {
  // ------------------------------------------------------------ quests (Act 1, shared/quests.js)
  startQuest(p, id) { p.qstate[id] = { s: 0, n: 0, got: [] }; p.dirty = true; this.events.push({ e: 'questaccept', id: p.id, q: id }); this.onStep(p, id); }
  // quests marked auto (the tutorial) start as soon as they can
  autoQuests(p) { for (const id of ACT1) if (QUESTS[id].auto && questState(p, id) === 'offer') this.startQuest(p, id); }
  // something happened that a quest step may be waiting for
  qEvent(p, type, d = {}) {
    for (const id of Object.keys(p.qstate)) {
      const step = QUESTS[id].steps[p.qstate[id].s]; if (!step || step.type !== type) continue;
      if (type === 'kill' && !countsAsKill(step, d)) continue;
      if (type === 'loot' && !step.kinds.includes(d.kind)) continue;
      if (type === 'talk' && step.npc !== d.npc) continue;
      if (type === 'tut' && step.k !== d.k) continue;                                     // a control learned (tutorial)
      if (type === 'chest' && ((step.region && step.region !== d.region) || (step.kind && step.kind !== d.kind))) continue;   // a chest in that region / of that kind
      if (type === 'stone' && step.dk && step.dk !== d.dk) continue;                       // a Rift Stone inside that dungeon
      if (type === 'way' && step.id !== d.id) continue;                                    // that waystone lit (shared/waystones.js)
      if (type === 'dungeon') { if (step.ev !== d.ev || !countsForDungeonStep(step, d)) continue;   // a dungeon's objectives (Frostfang Glacier): counts can only go up
        const want = d.n ?? p.qstate[id].n + 1, k = want - p.qstate[id].n; if (k > 0) this.qAdvance(p, id, k); continue; }
      if (type === 'loot') { this.dropQuestItem(p, id, step, d); continue; }
      this.qAdvance(p, id, 1);
    }
  }
  // a creature's death, for the quests of one player
  questKill(p, creature) {
    const { kind, zone, x, z } = creature;
    this.qEvent(p, 'kill', { kind, ofMonster: isMonster(creature) });
    this.qEvent(p, 'loot', { kind, zone, x, z });
  }
  // a "collect from enemies" step: the item drops at the body for that player only, to be picked up by hand.
  // Every miss raises the next chance by a quarter, so a pack of spawns always gives enough before it's cleared.
  dropQuestItem(p, id, step, d) {
    const st = p.qstate[id], onGround = [...this.loot.values()].filter(l => l.qi && l.owner === p.id && l.q === id).length;
    if (st.n + onGround >= step.goal) return;
    if (Math.random() >= step.chance + 0.25 * (st.miss || 0)) { st.miss = (st.miss || 0) + 1; return; }
    st.miss = 0;
    const a = Math.random() * Math.PI * 2;
    this.dropLoot(d.zone, d.x + Math.cos(a) * 0.6, d.z + Math.sin(a) * 0.6, { qi: step.item, q: id, owner: p.id });
  }
  qReach(p) {   // a place in town, or (zone 'home') in your house
    for (const id of Object.keys(p.qstate)) { const step = stepOf(p, id); if (step?.type === 'reach' && baseZone(p.zone) === (step.zone || 'town') && Math.hypot(p.x - step.x, p.z - step.z) < step.r) this.qAdvance(p, id, 1); }
  }
  qAdvance(p, id, k) {
    const Q = QUESTS[id], st = p.qstate[id], step = Q.steps[st.s]; if (!step) return;
    st.n += k; p.dirty = true; this.events.push({ e: 'qprog', id: p.id, q: id, s: st.s, n: st.n });
    if (st.n < stepGoal(step)) return;
    st.s++; st.n = 0; st.got = [];
    if (st.s < Q.steps.length) { this.events.push({ e: 'qstep', id: p.id, q: id, s: st.s }); this.onStep(p, id); }
    else if (!Q.to) this.completeQuest(p, id);
    else this.events.push({ e: 'qready', id: p.id, q: id });
  }
  // a step begins: an escort sets off; a tutorial step already done counts at once
  onStep(p, id) {
    const step = stepOf(p, id); if (!step) return;
    if (step.give) this.giveStep(p, id, step);
    if (step.type === 'escort') this.spawnEscort(p, id);
    else if (step.type === 'equip' && SLOTS.some(sl => sl !== 'weapon' && sl !== 'body' && p.equip[sl])) this.qAdvance(p, id, 1);
    else if (step.type === 'dungeon') this.dungeonProgress(p);   // already done in the copy you're in: it counts at once
    else if (step.type === 'home' && baseZone(p.zone) === 'home') this.qAdvance(p, id, 1);   // already in your house
    else if (step.type === 'way' && p.flags.ways?.includes(step.id)) this.qAdvance(p, id, 1);   // that waystone is already lit
    // (15 Dec 2026, found by the playtest bot) a point spent before the step began counts: a player who spends the level-2
    // skill point or the first passive point at once would otherwise wait a whole level for "learn a skill" / "spend a passive point"
    else if (step.type === 'learn' && (Object.keys(p.paths || {}).length || Object.values(p.skills).some(r => r > 1))) this.qAdvance(p, id, 1);
    else if (step.type === 'passive' && p.passives.size > 1) this.qAdvance(p, id, 1);
    // "pick up what the wolves dropped" (15 Dec 2026): so the lesson never waits on a lucky drop, something falls at your
    // feet as it begins (yours alone); anything you pick up counts
    else if (step.type === 'tut' && step.k === 'pickup' && p.hp > 0) { const a = Math.random() * Math.PI * 2;
      this.dropLoot(p.zone, p.x + Math.cos(a) * 1.4, p.z + Math.sin(a) * 1.4, { item: genItem(Math.max(1, p.level), { rarity: 0 }), own: p.id }); }
  }
  // (16 Dec 2026, a playtest of all seven builds: two bots could not forge for 'fireice' with no Golden Stone) a step's `give`
  // (shared/quests.js stepGift), handed over once: onStep also runs at every login, so qstate.gave.at keeps the steps that gave
  giveStep(p, id, step) {
    const st = p.qstate[id], g = st.gave ||= { scrap: 0, gstone: 0, at: [] }; if (g.at.includes(st.s)) return;
    const G = stepGift(p, step); g.at.push(st.s); g.scrap += G.scrap; g.gstone += G.gstone; p.dirty = true;
    if (G.scrap || G.gstone) { p.mats.scrap += G.scrap; p.mats.gstone += G.gstone; this.events.push({ e: 'mats', id: p.id, scrap: G.scrap, gstone: G.gstone, why: 'quest' }); }
    for (const r of G.items) { const it = genStone(r.stone, r.qty || 1), got = this.addToInv(p, it);
      if (got !== true) this.dropLoot(p.zone, p.x, p.z, { item: it, own: p.id });   // a full bag: at your feet
      this.events.push({ e: 'picked', id: p.id, n: `${it.name} ×${r.qty || 1}`, r: 0 }); }
  }
  // hand in: gold, items and experience
  completeQuest(p, id) {
    const R = QUESTS[id].reward, M = questMats(p, id); p.quests[id] = true; delete p.qstate[id];   // M: the mats less what its steps gave (16 Dec 2026)
    if (R.gold) { p.gold += R.gold; this.events.push({ e: 'gold', id: p.id, amt: R.gold, why: 'quest' }); }
    if (R.stats) this.recalc(p);   // a bonus for good (lastingStats), from this moment on
    if (R.passive) { p.passivePts += R.passive; this.events.push({ e: 'qpassive', id: p.id, n: R.passive }); }   // a boss quest: a passive point (the v4 tree)
    if (M && (M.scrap || M.gstone)) { p.mats.scrap += M.scrap; p.mats.gstone += M.gstone; this.events.push({ e: 'mats', id: p.id, scrap: M.scrap, gstone: M.gstone, why: 'quest' }); }   // Iron Scrap and Golden Stones
    for (const [i, r] of R.items.entries()) {
      const it = this.retier(p, questRewardItem(p, id, i)), got = this.addToInv(p, it);
      if (got !== true) this.dropLoot(p.zone, p.x, p.z, { item: it, own: p.id }); // bag (or belt) full: it, or what's left of it, lands at your feet
      this.events.push({ e: 'picked', id: p.id, n: r.potion || r.stone ? `${it.name} ×${r.qty || 1}` : it.name, r: it.rarity || 0 });
    }
    this.giveXp(p, R.xp); p.dirty = true; this.events.push({ e: 'questdone', id: p.id, q: id });
    this.autoQuests(p);
  }
  // ---- escorts: someone walks a path while you keep them alive; they wait whenever you're more than 10 m away
  spawnEscort(p, qid) {
    const step = stepOf(p, qid), N = QUEST_NPCS[step.npc], id = 'x' + this.nextId++, [x, z] = step.path[0];
    for (const e of [...this.ents.values()]) if (e.kind === 'escort' && e.owner === p.id && e.qid === qid) this.ents.delete(e.id);
    this.ents.set(id, { id, kind: 'escort', owner: p.id, qid, npc: step.npc, name: N.name, look: N.look, zone: 'town', x, z, rot: 0, level: p.level, hp: step.hp, maxHp: step.hp,
      armor: 2 * p.level, path: [], wp: 1, repathT: 0, atkCd: 0, state: 'idle', hitQ: [], lastHurt: -99, fx: null, def: {}, buffs: [] });
  }
  tickEscort(e, dt) {
    const p = this.ents.get(e.owner), step = p?.qstate?.[e.qid] && stepOf(p, e.qid);
    if (!step || step.type !== 'escort') { this.ents.delete(e.id); return; }
    if (e.hp < e.maxHp && this.time - e.lastHurt > 4) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.02 * dt);
    // fights back when something comes for him, with weak blows: you are the one who has to win the fight
    e.atkCd = Math.max(0, e.atkCd - dt);
    let foe = null, fd = ESCORT.fightRange;
    for (const o of this.ents.values()) if (o.aggro === e.id && o.hp > 0 && o.zone === e.zone) { const d = dist(o, e); if (d < fd) { fd = d; foe = o; } }
    if (foe) {
      e.rot = Math.atan2(foe.x - e.x, foe.z - e.z);
      if (fd > ESCORT.reach) { if (!e.path.length || (e.repathT -= dt) <= 0) { this.pathTo(e, foe.x, foe.z); e.repathT = 0.4; } e.state = this.stepPath(e, ESCORT.speed, dt) ? 'walk' : 'fight'; }
      else { e.path = []; e.state = 'fight'; if (e.atkCd <= 0) { e.atkCd = ESCORT.atkRate; this.events.push({ e: 'swing', id: e.id }); this.damage(foe, ESCORT.dmg[0] + Math.random() * (ESCORT.dmg[1] - ESCORT.dmg[0]) + e.level * ESCORT.dmgLvl, e, false, 'escort'); } }
      return;
    }
    if (p.zone !== e.zone || p.hp <= 0 || dist(p, e) > ESCORT.leash) { e.path = []; e.state = 'idle'; return; } // waits for you
    let [gx, gz] = step.path[e.wp];
    if (Math.hypot(gx - e.x, gz - e.z) < 1) {
      if (++e.wp >= step.path.length) { this.ents.delete(e.id); this.events.push({ e: 'escorted', id: p.id, q: e.qid }); this.qAdvance(p, e.qid, 1); return; }
      [gx, gz] = step.path[e.wp]; e.path = [];
    }
    if (!e.path.length || (e.repathT -= dt) <= 0) { this.pathTo(e, gx, gz); e.repathT = 1; }
    e.state = this.stepPath(e, ESCORT.speed * (1 - this.slowOf(e)), dt) ? 'walk' : 'idle'; // well under the player's 2.85, so you can keep up
  }
  escortDied(e) {
    const p = this.ents.get(e.owner); this.ents.delete(e.id);
    for (const o of this.ents.values()) if (o.aggro === e.id) o.aggro = null;
    if (p?.qstate?.[e.qid]) { delete p.qstate[e.qid]; p.dirty = true; this.events.push({ e: 'questfail', id: p.id, q: e.qid, npc: e.npc }); }
  }

  giveXp(p, xp) {
    p.xp += xp; this.events.push({ e: 'xp', id: p.id, amt: xp });
    while (p.xp >= xpNeed(p.level)) {
      p.xp -= xpNeed(p.level); p.level++; p.skillPts++; p.passivePts++;
      p.vendor = vendorStock(p.level, p.cls); // the smith restocks every time you level
      this.recalc(p); p.hp = p.maxHp; p.mp = p.maxMp;
      this.events.push({ e: 'lvl', id: p.id, lvl: p.level });
      this.autoQuests(p); // some tutorial quests wait for a level
    }
    p.dirty = true;
  }
}
