// Trading between players (15 Dec 2026, the user: click a player, "Trade", a window in two halves where the two can
// exchange items). Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype.
//
// How it goes:
// - Ask: {t:'trade', op:'ask', id}. The other player must be near you (TRADE_RULES.reach) in the same zone, alive, and
//   not trading already. They see "X wants to trade" with Accept / Decline for TRADE_RULES.ask seconds.
// - Offer: each side puts up to TRADE_RULES.slots things from their bag ('put' a bag cell, 'take' it back) and some gold
//   ('gold'). What's offered stays in the bag until the end (offers name items by uid), so nothing can be lost midway.
// - Accept: 'ok'. Any change to either offer takes both acceptances back, and for TRADE_RULES.wait seconds after a change
//   'ok' is refused, so an offer can't be swapped just before the other clicks. When both have accepted, the exchange
//   happens at once: every item checked to still be in its owner's bag, the gold there, room in both bags; then both are
//   saved straight away (the 'traded' event, server.js).
// - It ends if either cancels, leaves, dies, changes zone or walks off (TRADE_RULES.keep).
// Potions (on your belt) and quest items can't be traded, as they can't go in the stash.
import { canStash } from '../items.js';
import { INV_SIZE } from './common.js';

export const TRADE_RULES = { reach: 12, keep: 20, slots: 12, ask: 30, wait: 2, maxGold: 1e9 };

export class TradePart {
  tradeOp(p, m) {
    const T = p.trade && this.trades?.get(p.trade), say = (q, msg) => this.events.push({ e: 'tnote', id: q.id, msg });
    const deny = msg => this.events.push({ e: 'deny', id: p.id, msg });
    if (m.op === 'ask') {
      const q = this.ents.get(m.id), why = this.tradeBlock(p, q, TRADE_RULES.reach); if (why) return deny(why);
      if (q.tAsk && q.tAsk.until > this.time && q.tAsk.from !== p.id) return deny(`${q.name} is answering another request`);
      q.tAsk = { from: p.id, until: this.time + TRADE_RULES.ask }; say(p, `Trade request sent to ${q.name}`); return;
    }
    if (m.op === 'accept' || m.op === 'decline') {
      const A = p.tAsk && p.tAsk.until > this.time && this.ents.get(p.tAsk.from); p.tAsk = null; if (!A) return;
      if (m.op === 'decline') return say(A, `${p.name} declined to trade`);
      const why = this.tradeBlock(p, A, TRADE_RULES.reach); if (why) return deny(why);
      if (!this.trades) { this.trades = new Map(); this.tradeSeq = 0; }
      const t = { id: ++this.tradeSeq, a: A.id, b: p.id, off: { [A.id]: { uids: [], gold: 0, ok: false }, [p.id]: { uids: [], gold: 0, ok: false } }, chg: this.time - TRADE_RULES.wait, ver: 1 };
      this.trades.set(t.id, t); A.trade = p.trade = t.id; if (A.tAsk?.from === p.id) A.tAsk = null; return;
    }
    if (!T) return;
    const mine = T.off[p.id];
    if (m.op === 'cancel') return this.endTrade(T, `${p.name} cancelled the trade`);
    if (m.op === 'put') {
      const it = Number.isInteger(m.i) && m.i >= 0 && m.i < INV_SIZE ? p.inv[m.i] : null; if (!it) return;
      if (!canStash(it)) return deny(it.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot be traded');
      if (mine.uids.includes(it.uid)) return; if (mine.uids.length >= TRADE_RULES.slots) return deny(`Up to ${TRADE_RULES.slots} items at a time`);
      mine.uids.push(it.uid); return this.tradeChanged(T);
    }
    if (m.op === 'take') { const k = mine.uids.indexOf(m.uid); if (k < 0) return; mine.uids.splice(k, 1); return this.tradeChanged(T); }
    if (m.op === 'gold') { const n = Math.max(0, Math.min(p.gold, TRADE_RULES.maxGold, Math.floor(+m.n) || 0)); if (n === mine.gold) return; mine.gold = n; return this.tradeChanged(T); }
    if (m.op === 'ok') {
      if (m.on === false) { if (mine.ok) { mine.ok = false; T.ver++; } return; }
      if (this.time - T.chg < TRADE_RULES.wait) return deny('The offer just changed: look it over first');
      if (this.tradePrune(T)) return deny('Something offered is no longer there');
      mine.ok = true; T.ver++;
      if (T.off[T.a].ok && T.off[T.b].ok) this.doTrade(T);
    }
  }
  // why p and q can't trade (or null): both here, alive, near each other, neither trading already
  tradeBlock(p, q, reach) {
    if (!q || q.kind !== 'player' || q === p) return 'Nobody to trade with';
    if (p.hp <= 0 || q.hp <= 0) return 'Not while fallen';
    if (q.zone !== p.zone || Math.hypot(q.x - p.x, q.z - p.z) > reach) return `Go closer to ${q.name} to trade`;
    if (p.trade) return 'You are trading already';
    if (q.trade) return `${q.name} is trading with someone else`;
    return null;
  }
  tradeChanged(T) { T.chg = this.time; T.off[T.a].ok = T.off[T.b].ok = false; T.ver++; }
  // drop what's no longer in its owner's bag (sold, dropped, used) and gold they no longer have; true if anything changed
  tradePrune(T) {
    let changed = false;
    for (const id of [T.a, T.b]) { const p = this.ents.get(id), o = T.off[id]; if (!p) continue;
      const keep = o.uids.filter(u => p.inv.some(it => it?.uid === u)); if (keep.length !== o.uids.length) { o.uids = keep; changed = true; }
      if (o.gold > p.gold) { o.gold = p.gold; changed = true; } }
    if (changed) this.tradeChanged(T);
    return changed;
  }
  doTrade(T) {
    const A = this.ents.get(T.a), B = this.ents.get(T.b); if (!A || !B) return this.endTrade(T, 'The trade was called off');
    const cells = (p, o) => o.uids.map(u => p.inv.findIndex(it => it?.uid === u));
    const ia = cells(A, T.off[A.id]), ib = cells(B, T.off[B.id]);
    if (ia.includes(-1) || ib.includes(-1) || T.off[A.id].gold > A.gold || T.off[B.id].gold > B.gold) { this.tradePrune(T); return; }
    const free = p => p.inv.reduce((n, it) => n + (it ? 0 : 1), 0);
    for (const [p, give, get] of [[A, ia, ib], [B, ib, ia]]) if (free(p) + give.length < get.length) {
      this.tradeChanged(T); const msg = `${p.name}'s bag has no room for the trade`; this.events.push({ e: 'deny', id: A.id, msg }, { e: 'deny', id: B.id, msg }); return; }
    const toB = ia.map(i => A.inv[i]), toA = ib.map(i => B.inv[i]);
    for (const i of ia) A.inv[i] = null; for (const i of ib) B.inv[i] = null;
    for (const it of toA) this.addToInv(A, it); for (const it of toB) this.addToInv(B, it);
    const ga = T.off[A.id].gold, gb = T.off[B.id].gold; A.gold += gb - ga; B.gold += ga - gb;
    A.dirty = B.dirty = true;
    this.events.push({ e: 'traded', id: A.id, n: toA.length, g: gb, with: B.name }, { e: 'traded', id: B.id, n: toB.length, g: ga, with: A.name });
    this.endTrade(T, null);
  }
  endTrade(T, why) {
    this.trades.delete(T.id);
    for (const id of [T.a, T.b]) { const p = this.ents.get(id); if (!p) continue; if (p.trade === T.id) p.trade = null; if (why) this.events.push({ e: 'tnote', id, msg: why }); }
  }
  // every tick (only while trades are open): end the ones whose players went apart, fell or left; keep offers honest
  tradeTick() {
    if (!this.trades?.size) return;
    for (const T of this.trades.values()) {
      const A = this.ents.get(T.a), B = this.ents.get(T.b);
      if (!A || !B) { this.endTrade(T, 'The other player left'); continue; }
      if (A.hp <= 0 || B.hp <= 0) { this.endTrade(T, 'The trade ended: someone fell'); continue; }
      if (A.zone !== B.zone || Math.hypot(A.x - B.x, A.z - B.z) > TRADE_RULES.keep) { this.endTrade(T, 'The trade ended: you went too far apart'); continue; }
      this.tradePrune(T);
    }
  }
  // for privateFor: the open trade (when it changed) and a request waiting for an answer
  tradeView(p, me) {
    const T = p.trade && this.trades?.get(p.trade);
    if (T) { if (p.tSent !== T.ver) { p.tSent = T.ver; const q = this.ents.get(T.a === p.id ? T.b : T.a);
        const side = (who, o) => ({ items: o.uids.map(u => who.inv.find(it => it?.uid === u)).filter(Boolean), gold: o.gold, ok: o.ok });
        me.trade = { id: T.id, who: q.name, lv: q.level, cls: q.cls, mine: side(p, T.off[p.id]), theirs: side(q, T.off[q.id]), wait: +Math.max(0, TRADE_RULES.wait - (this.time - T.chg)).toFixed(1) }; } }
    else if (p.tSent != null) { p.tSent = null; me.trade = null; }
    const ask = p.tAsk && p.tAsk.until > this.time && this.ents.get(p.tAsk.from);
    if (ask && p.tAskSent !== p.tAsk.until) { p.tAskSent = p.tAsk.until; me.treq = { from: ask.name, s: Math.round(p.tAsk.until - this.time) }; }
    if (!ask && p.tAsk) p.tAsk = null;
  }
}
