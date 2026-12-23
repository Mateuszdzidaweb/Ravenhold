// Trading between players. Part of the Sim (shared/sim.js): these methods are copied onto Sim.prototype.
// How it goes:
// - Ask: {t:'trade', op:'ask', id}. The other player must be near you (TRADE_RULES.reach) in the same zone, alive, and
//   not trading already. They see "X wants to trade" with Accept / Decline for TRADE_RULES.ask seconds. Once
//   declined, the same player can't ask them again for TRADE_RULES.refused seconds.
// - Offer: each side puts up to TRADE_RULES.slots things from their bag ('put' a bag cell, 'take' it back) and some
// gold
//   ('gold'). What's offered stays in the bag until the end (offers name items by uid), so nothing can be lost midway.
// - Accept: 'ok'. Any change to either offer, or to a thing in it (a stone used, an affix removed), takes both
// acceptances back, and for TRADE_RULES.wait seconds after a
// change
//   'ok' is refused, so an offer can't be swapped just before the other clicks. When both have accepted, the exchange
// happens at once: every item checked to still be in its owner's bag, the gold there, room in both bags; then both are
//   saved straight away (the 'traded' event, server/saving.js).
// - It ends if either cancels, leaves, dies, changes zone or walks off (TRADE_RULES.keep).
// Potions (on your belt) and quest items can't be traded, as they can't go in the stash.
import { canStash } from '../items.js';
import { INV_SIZE } from './character.js';

export const TRADE_RULES = { reach: 12, keep: 20, slots: 12, ask: 30, refused: 30, wait: 2, maxGold: 1e9 };

// `seen`: what is offered, in full, as it was when the offer last changed.
const createOffer = () => ({ uids: [], gold: 0, ok: false, seen: '[]' });

const describeOffered = (player, { uids }) =>
  JSON.stringify(uids.map(uid => player?.inv.find(item => item?.uid === uid) || null));

export class TradePart {
  tradeOp(player, m) {
    const T = player.trade && this.trades?.get(player.trade);
    const say = (q, msg) => this.events.push({ e: 'tnote', id: q.id, msg });
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    if (m.op === 'ask') {
      const entity = this.ents.get(m.id);
      const why = this.tradeBlock(player, entity, TRADE_RULES.reach);
      if (why) return deny(why);
      if (entity.tAsk?.until > this.time) return deny(`${entity.name} is still answering a request`);
      if (entity.tRefused?.get(player.id) > this.time) return deny(`${entity.name} has just declined to trade`);
      entity.tAsk = { from: player.id, until: this.time + TRADE_RULES.ask };
      say(player, `Trade request sent to ${entity.name}`);
      return;
    }
    if (m.op === 'accept' || m.op === 'decline') {
      const A = player.tAsk && player.tAsk.until > this.time && this.ents.get(player.tAsk.from);
      player.tAsk = null;
      if (!A) return;
      if (m.op === 'decline') {
        player.tRefused ||= new Map(); // who may not ask again yet, and until when
        player.tRefused.set(A.id, this.time + TRADE_RULES.refused);
        return say(A, `${player.name} declined to trade`);
      }
      const why = this.tradeBlock(player, A, TRADE_RULES.reach);
      if (why) return deny(why);
      if (!this.trades) {
        this.trades = new Map();
        this.tradeSeq = 0;
      }
      const t = {
        id: ++this.tradeSeq,
        a: A.id,
        b: player.id,
        off: { [A.id]: createOffer(), [player.id]: createOffer() },
        chg: this.time - TRADE_RULES.wait,
        ver: 1,
      };
      this.trades.set(t.id, t);
      A.trade = player.trade = t.id;
      if (A.tAsk?.from === player.id) A.tAsk = null;
      return;
    }
    if (!T) return;
    const mine = T.off[player.id];
    if (m.op === 'cancel') return this.endTrade(T, `${player.name} cancelled the trade`);
    if (m.op === 'put') {
      const item = Number.isInteger(m.i) && m.i >= 0 && m.i < INV_SIZE ? player.inv[m.i] : null;
      if (!item) return;
      if (!canStash(item)) {
        return deny(item.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot be traded');
      }
      if (mine.uids.includes(item.uid)) return;
      if (mine.uids.length >= TRADE_RULES.slots) {
        return deny(`Up to ${TRADE_RULES.slots} items at a time`);
      }
      mine.uids.push(item.uid);
      return this.tradeChanged(T);
    }
    if (m.op === 'take') {
      const k = mine.uids.indexOf(m.uid);
      if (k < 0) return;
      mine.uids.splice(k, 1);
      return this.tradeChanged(T);
    }
    if (m.op === 'gold') {
      const n = Math.max(0, Math.min(player.gold, TRADE_RULES.maxGold, Math.floor(+m.n) || 0));
      if (n === mine.gold) return;
      mine.gold = n;
      return this.tradeChanged(T);
    }
    if (m.op === 'ok') {
      if (m.on === false) {
        if (mine.ok) {
          mine.ok = false;
          T.ver++;
        }
        return;
      }
      if (this.time - T.chg < TRADE_RULES.wait) {
        return deny('The offer just changed: look it over first');
      }
      if (this.tradePrune(T)) return deny('The offer just changed: look it over first');
      mine.ok = true;
      T.ver++;
      if (T.off[T.a].ok && T.off[T.b].ok) this.doTrade(T);
    }
  }

  // why p and q can't trade (or null): both here, alive, near each other, neither trading already
  tradeBlock(player, q, reach) {
    if (!q || q.kind !== 'player' || q === player) return 'Nobody to trade with';
    if (player.hp <= 0 || q.hp <= 0) return 'Not while fallen';
    if (q.zone !== player.zone || Math.hypot(q.x - player.x, q.z - player.z) > reach) {
      return `Go closer to ${q.name} to trade`;
    }
    if (player.trade) return 'You are trading already';
    if (q.trade) return `${q.name} is trading with someone else`;
    return null;
  }

  tradeChanged(T) {
    T.chg = this.time;
    for (const id of [T.a, T.b]) {
      T.off[id].ok = false;
      T.off[id].seen = describeOffered(this.ents.get(id), T.off[id]);
    }
    T.ver++;
  }

  // drop what's no longer in its owner's bag (sold, dropped, used) and gold they no longer have; true if anything
  // changed, the things themselves too
  tradePrune(T) {
    let changed = false;
    for (const id of [T.a, T.b]) {
      const entity = this.ents.get(id);
      const o = T.off[id];
      if (!entity) continue;
      const keep = o.uids.filter(uid => entity.inv.some(item => item?.uid === uid));
      if (keep.length !== o.uids.length) {
        o.uids = keep;
        changed = true;
      }
      if (o.gold > entity.gold) {
        o.gold = entity.gold;
        changed = true;
      }
      if (describeOffered(entity, o) !== o.seen) changed = true;
    }
    if (changed) this.tradeChanged(T);
    return changed;
  }

  doTrade(T) {
    const entity = this.ents.get(T.a);
    const B = this.ents.get(T.b);
    if (!entity || !B) return this.endTrade(T, 'The trade was called off');
    const cells = (player, o) => o.uids.map(uid => player.inv.findIndex(item => item?.uid === uid));
    const ia = cells(entity, T.off[entity.id]);
    const ib = cells(B, T.off[B.id]);
    if (ia.includes(-1) || ib.includes(-1) || T.off[entity.id].gold > entity.gold || T.off[B.id].gold > B.gold) {
      this.tradePrune(T);
      return;
    }
    const free = player => player.inv.reduce((n, item) => n + (item ? 0 : 1), 0);
    for (const [p, give, get] of [
      [entity, ia, ib],
      [B, ib, ia],
    ]) {
      if (free(p) + give.length < get.length) {
        this.tradeChanged(T);
        const msg = `${p.name}'s bag has no room for the trade`;
        this.events.push({ e: 'deny', id: entity.id, msg }, { e: 'deny', id: B.id, msg });
        return;
      }
    }
    const toB = ia.map(i => entity.inv[i]);
    const toA = ib.map(i => B.inv[i]);
    for (const i of ia) {
      entity.inv[i] = null;
    }
    for (const i of ib) {
      B.inv[i] = null;
    }
    for (const item of toA) {
      this.addToInv(entity, item);
    }
    for (const item of toB) {
      this.addToInv(B, item);
    }
    const gold = T.off[entity.id].gold;
    const gb = T.off[B.id].gold;
    entity.gold += gb - gold;
    B.gold += gold - gb;
    entity.dirty = B.dirty = true;
    this.events.push(
      { e: 'traded', id: entity.id, n: toA.length, g: gb, with: B.name },
      { e: 'traded', id: B.id, n: toB.length, g: gold, with: entity.name },
    );
    this.endTrade(T, null);
  }

  endTrade(T, why) {
    this.trades.delete(T.id);
    for (const id of [T.a, T.b]) {
      const entity = this.ents.get(id);
      if (!entity) continue;
      if (entity.trade === T.id) entity.trade = null;
      if (why) this.events.push({ e: 'tnote', id, msg: why });
    }
  }

  // every tick (only while trades are open): end the ones whose players went apart, fell or left; keep offers honest
  tradeTick() {
    if (!this.trades?.size) return;
    for (const trade of this.trades.values()) {
      const entity = this.ents.get(trade.a);
      const B = this.ents.get(trade.b);
      if (!entity || !B) {
        this.endTrade(trade, 'The other player left');
        continue;
      }
      if (entity.hp <= 0 || B.hp <= 0) {
        this.endTrade(trade, 'The trade ended: someone fell');
        continue;
      }
      if (entity.zone !== B.zone || Math.hypot(entity.x - B.x, entity.z - B.z) > TRADE_RULES.keep) {
        this.endTrade(trade, 'The trade ended: you went too far apart');
        continue;
      }
      this.tradePrune(trade);
    }
  }

  // for privateFor: the open trade (when it changed) and a request waiting for an answer
  tradeView(player, me) {
    const T = player.trade && this.trades?.get(player.trade);
    if (T) {
      if (player.tSent !== T.ver) {
        player.tSent = T.ver;
        const entity = this.ents.get(T.a === player.id ? T.b : T.a);
        const side = (who, o) => ({
          items: o.uids.map(uid => who.inv.find(item => item?.uid === uid)).filter(Boolean),
          gold: o.gold,
          ok: o.ok,
        });
        me.trade = {
          id: T.id,
          who: entity.name,
          lv: entity.level,
          cls: entity.cls,
          mine: side(player, T.off[player.id]),
          theirs: side(entity, T.off[entity.id]),
          wait: +Math.max(0, TRADE_RULES.wait - (this.time - T.chg)).toFixed(1),
        };
      }
    } else if (player.tSent != null) {
      player.tSent = null;
      me.trade = null;
    }
    const ask = player.tAsk && player.tAsk.until > this.time && this.ents.get(player.tAsk.from);
    if (ask && player.tAskSent !== player.tAsk.until) {
      player.tAskSent = player.tAsk.until;
      me.treq = { from: ask.name, s: Math.round(player.tAsk.until - this.time) };
    }
    if (!ask && player.tAsk) player.tAsk = null;
  }
}
