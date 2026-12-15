// The market board (15 Dec 2026, the user: "make one of the buildings accessible, add an NPC which will be a marketplace";
// docs/design/social.md). Hesper Vane the broker keeps it in the Exchange (ZONES.market, shared/world.js). A player lists
// an item from their bag at a price; anyone, in any channel, can buy it while the seller is offline. Here in the server,
// across the channels, like parties and private messages, and saved in data/market.json.
//
// - List: the item leaves your bag and waits on the board for MARKET.days days, at most MARKET.mine of yours at once.
//   Potions and quest items can't be listed (as they can't be traded or stashed).
// - Buy: the price leaves your bag's gold, the item goes into your bag. The seller's takings (the price less the broker's
//   MARKET.cut) wait with her, whether they're online or not; online, they're told at once.
// - Take down: your listing comes back to your bag. One left unsold for MARKET.days days comes off the board and waits too.
// - Collect: the takings and anything that came back, into your bag (as much as fits).
// Every op needs you in the Exchange within MARKET.reach m of her. Sellers are known by a hash of their character's save
// key (`own`), never sent to anyone; the board shows the seller's name.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { canStash } from '../shared/items.js';
import { VENDORS } from '../shared/world.js';

export const MARKET = { reach: 4.5, mine: 10, cut: 0.05, days: 3, page: 24, minPrice: 1, maxPrice: 1e9, maxAll: 5000, per: 4, burst: 8 };
const CAT = { weapon: ['weapon', 'offhand'], armour: ['helmet', 'body', 'gloves', 'boots', 'belt'], jewel: ['amulet', 'ring'], other: null };   // what the board's tabs hold

export function createMarket({ channels, dir, save }) {
  const file = path.join(dir, 'market.json');
  let M = { v: 1, seq: 0, list: [], owed: {} };   // owed: own → { gold, items: [], name }
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); if (d?.list) M = { v: 1, seq: d.seq || 0, list: d.list, owed: d.owed || {} }; } catch {}
  let dirty = false;
  const flush = () => { if (!dirty) return; dirty = false; const tmp = file + '.tmp';
    try { fs.writeFileSync(tmp, JSON.stringify(M)); fs.renameSync(tmp, file); } catch (e) { console.error('market save failed:', e.message); } };
  setInterval(() => { expire(); flush(); }, 10000).unref?.();

  const send = (ws, o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
  const deny = (ws, msg) => send(ws, { t: 'mnote', msg, bad: 1 });
  const playerOf = ws => ws.ch?.sim.ents.get(ws.playerId) || null;
  const ownOf = ws => ws.saveKey ? (ws.mOwn ||= crypto.createHash('sha256').update('m:' + ws.saveKey).digest('hex').slice(0, 24)) : null;
  const wsOf = own => { for (const ch of channels.list) for (const w of ch.clients) if (ownOf(w) === own) return w; return null; };
  const BROKER = VENDORS.find(v => v.kind === 'market');
  const near = p => p && BROKER && p.zone === BROKER.zone && p.hp > 0 && Math.hypot(p.x - BROKER.x, p.z - BROKER.z) <= MARKET.reach;
  const owe = (own, name) => (M.owed[own] ||= { gold: 0, items: [], name });
  const free = p => p.inv.reduce((n, it) => n + (it ? 0 : 1), 0);

  // listings past their days come off the board and wait for their seller
  function expire() {
    const old = Date.now() - MARKET.days * 864e5; if (!M.list.some(l => l.at < old)) return;
    M.list = M.list.filter(l => { if (l.at >= old) return true; owe(l.own, l.who).items.push(l.item); const w = wsOf(l.own); if (w) send(w, { t: 'mnote', msg: `${l.item.name} didn't sell: Hesper Vane holds it for you` }); return false; });
    dirty = true; for (const ch of channels.list) for (const w of ch.clients) if (w.mOpen) view(w);
  }
  const entry = (l, own) => ({ id: l.id, item: l.item, price: l.price, who: l.who, at: l.at, ...(l.own === own && { mine: 1 }) });
  // what the window shows: a page of the board (its tab, words, sort), your own listings and what waits for you
  function view(ws, q = ws.mQ || {}) {
    const own = ownOf(ws); ws.mQ = q;
    const cat = CAT[q.cat] !== undefined ? q.cat : 'all', words = String(q.q || '').toLowerCase().slice(0, 40).trim(), rar = Math.max(0, Math.min(4, q.r | 0));
    let L = M.list.filter(l => (cat === 'all' || (CAT[cat] ? CAT[cat].includes(l.item.slot) : !Object.values(CAT).flat().filter(Boolean).includes(l.item.slot)))
      && (l.item.rarity || 0) >= rar && (!words || l.item.name.toLowerCase().includes(words) || l.who.toLowerCase().includes(words)));
    L = q.sort === 'cheap' ? L.sort((a, b) => a.price - b.price) : q.sort === 'dear' ? L.sort((a, b) => b.price - a.price) : L.sort((a, b) => b.at - a.at);
    const pages = Math.max(1, Math.ceil(L.length / MARKET.page)), pg = Math.max(0, Math.min(pages - 1, q.pg | 0));
    const o = own && M.owed[own];
    send(ws, { t: 'market', q: { cat, q: words, r: rar, sort: q.sort || 'new', pg }, pages, n: L.length, list: L.slice(pg * MARKET.page, (pg + 1) * MARKET.page).map(l => entry(l, own)),
      mine: own ? M.list.filter(l => l.own === own).map(l => entry(l, own)) : [], owed: { gold: o?.gold || 0, items: o?.items || [] }, cut: MARKET.cut, max: MARKET.mine, days: MARKET.days });
  }
  const refresh = () => { for (const ch of channels.list) for (const w of ch.clients) if (w.mOpen) view(w); };

  return {
    handle(ws, m) {
      const p = playerOf(ws); if (!p) return;
      const now = Date.now(), T = ws.mT ||= []; while (T.length && T[0] < now - 1000 * MARKET.burst / MARKET.per) T.shift(); if (T.length >= MARKET.burst) return; T.push(now);
      if (m.op === 'close') { ws.mOpen = false; return; }
      if (!near(p)) { ws.mOpen = false; return deny(ws, 'Talk to Hesper Vane in the Exchange to use the market'); }
      const own = ownOf(ws);
      if (m.op === 'open' || m.op === 'browse') { ws.mOpen = true; return view(ws, m.op === 'browse' && m.q && typeof m.q === 'object' ? m.q : ws.mQ); }
      if (!own) return deny(ws, 'Only a saved character can trade on the market');
      if (m.op === 'list') {
        const i = m.i | 0, it = p.inv[i], price = Math.floor(+m.price);
        if (!it || it.uid !== m.uid) return view(ws);
        if (!canStash(it)) return deny(ws, it.slot === 'potion' ? 'Potions can\'t be sold on the market' : 'That can\'t be sold on the market');
        if (!(price >= MARKET.minPrice && price <= MARKET.maxPrice)) return deny(ws, 'Set a price of at least 1 gold');
        if (M.list.filter(l => l.own === own).length >= MARKET.mine) return deny(ws, `You can have at most ${MARKET.mine} items on the board`);
        if (M.list.length >= MARKET.maxAll) return deny(ws, 'The board is full: try again later');
        if (p.trade) return deny(ws, 'Finish your trade first');
        p.inv[i] = null; p.dirty = true;
        M.list.push({ id: ++M.seq, own, who: p.name, item: it, price, at: now }); dirty = true;
        send(ws, { t: 'mnote', msg: `${it.name} is on the board for ${price.toLocaleString('en')} gold` }); save(ws); flush(); return refresh();
      }
      if (m.op === 'buy') {
        const k = M.list.findIndex(l => l.id === m.id), l = M.list[k]; if (!l) { deny(ws, 'Someone bought that first'); return view(ws); }
        if (l.own === own) return deny(ws, 'That\'s your own: take it down instead');
        if (m.price !== l.price) return view(ws);   // (the price shown was out of date)
        if (p.gold < l.price) return deny(ws, 'Not enough gold');
        if (!free(p)) return deny(ws, 'Your bag is full');
        M.list.splice(k, 1); p.gold -= l.price; p.inv[p.inv.indexOf(null)] = l.item; p.dirty = true;
        const got = Math.floor(l.price * (1 - MARKET.cut)); owe(l.own, l.who).gold += got; dirty = true;
        send(ws, { t: 'mnote', msg: `You bought ${l.item.name} for ${l.price.toLocaleString('en')} gold`, buy: 1 });
        const sw = wsOf(l.own); if (sw) send(sw, { t: 'mnote', msg: `${p.name} bought your ${l.item.name}: ${got.toLocaleString('en')} gold waits with Hesper Vane`, sold: 1 });
        save(ws); flush(); return refresh();
      }
      if (m.op === 'cancel') {
        const k = M.list.findIndex(l => l.id === m.id && l.own === own), l = M.list[k]; if (!l) return view(ws);
        if (!free(p)) return deny(ws, 'Your bag is full');
        M.list.splice(k, 1); p.inv[p.inv.indexOf(null)] = l.item; p.dirty = true; dirty = true;
        save(ws); flush(); return refresh();
      }
      if (m.op === 'collect') {
        const o = M.owed[own]; if (!o) return view(ws);
        const g = o.gold; p.gold += g; o.gold = 0; let n = 0;
        while (o.items.length && p.inv.includes(null)) { p.inv[p.inv.indexOf(null)] = o.items.shift(); n++; }
        if (!o.gold && !o.items.length) delete M.owed[own];
        p.dirty = true; dirty = true;
        send(ws, { t: 'mnote', msg: [g && `${g.toLocaleString('en')} gold`, n && `${n} item${n > 1 ? 's' : ''}`].filter(Boolean).join(' and ') + ' collected' + (o.items.length ? ` (${o.items.length} more wait: your bag is full)` : ''), buy: 1 });
        save(ws); flush(); return view(ws);
      }
    },
    left(ws) { ws.mOpen = false; },
    flush,
    // for tests
    get state() { return M; },
  };
}
