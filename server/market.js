// The market board (docs/design/social.md). Hesper Vane the broker keeps it in the Exchange (ZONES.market,
// shared/world.js). A player lists an item from their bag at a price; anyone, in any channel, can buy it while the
// seller is offline. Here in the server, across the channels, like parties and private messages, and kept in the
// database (server/db.js: market_listings, market_owed). Each change is one transaction with the player's save: a sale
// takes the listing off the board, adds the seller's takings and saves the buyer, together or not at all, so a crash
// can't duplicate or lose the item or the gold.
// - List: the item leaves your bag and waits on the board for MARKET.days days, at most MARKET.mine of yours at once.
//   Potions and quest items can't be listed (as they can't be traded or stashed).
// - Buy: the price leaves your bag's gold, the item goes into your bag. The seller's takings (the price less the
// broker's
//   MARKET.cut) wait with her, whether they're online or not; online, they're told at once.
// - Take down: your listing comes back to your bag. One left unsold for MARKET.days days comes off the board and waits
// too.
// - Collect: the takings and anything that came back, into your bag (as much as fits).
// Every op needs you in the Exchange within MARKET.reach m of her. Sellers are known by a hash of their character's
// save key (`own`), never sent to anyone; the board shows the seller's name.
import crypto from 'node:crypto';
import { canStash } from '../shared/items.js';
import { isLocked, lockedMessage } from '../shared/item-lock.js';
import { VENDORS } from '../shared/world.js';

export const MARKET = {
  reach: 4.5,
  mine: 10,
  cut: 0.05,
  days: 3,
  page: 24,
  minPrice: 1,
  maxPrice: 1e9,
  maxAll: 5000,
  per: 4,
  burst: 8,
};

const CAT = {
  weapon: ['weapon', 'offhand'],
  armour: ['helmet', 'body', 'gloves', 'boots', 'legs', 'belt'],
  jewel: ['amulet', 'ring'],
  other: null,
}; // what the board's tabs hold

export function createMarket({ channels, db, save }) {
  // the board in memory (for browsing), read from the tables at start; every change writes through, in a transaction
  let M;
  const load = () => {
    M = {
      list: db
        .all('SELECT id, owner, who, price, at, item FROM market_listings ORDER BY id')
        .map(r => ({ id: r.id, own: r.owner, who: r.who, price: r.price, at: r.at, item: JSON.parse(r.item) })),
      owed: Object.fromEntries(
        db
          .all('SELECT owner, name, gold, items FROM market_owed')
          .map(r => [r.owner, { gold: r.gold, items: JSON.parse(r.items), name: r.name }]),
      ),
    };
    M.seq = db.get('SELECT MAX(id) AS m FROM market_listings')?.m || 0;
  };
  load();
  const putListing = l =>
    db.run(
      'INSERT INTO market_listings (id, owner, who, price, at, item) VALUES (?, ?, ?, ?, ?, ?)',
      l.id,
      l.own,
      l.who,
      l.price,
      l.at,
      JSON.stringify(l.item),
    );
  const dropListing = id => db.run('DELETE FROM market_listings WHERE id = ?', id);
  const putOwed = own => {
    const o = M.owed[own];
    if (!o || (!o.gold && !o.items.length)) {
      delete M.owed[own];
      db.run('DELETE FROM market_owed WHERE owner = ?', own);
    } else {
      db.run(
        'INSERT INTO market_owed (owner, name, gold, items) VALUES (?, ?, ?, ?) ON CONFLICT (owner) DO UPDATE SET name = excluded.name, gold = excluded.gold, items = excluded.items',
        own,
        o.name,
        o.gold,
        JSON.stringify(o.items),
      );
    }
  };
  // one change: the board, the player and their save together. If the database refuses (it shouldn't), nothing is kept:
  // the board is read again and the player is put back as they were
  function change(p, fn) {
    const inv = p && [...p.inv];
    const gold = p?.gold;
    try {
      return db.tx(fn);
    } catch (error) {
      console.error('! market change failed:', error.message);
      load();
      if (p) {
        p.inv.splice(0, p.inv.length, ...inv);
        p.gold = gold;
        p.dirty = true;
      }
      return null;
    }
  }
  setInterval(() => expire(), 10000).unref?.();

  const send = (ws, o) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(o));
  };
  const deny = (ws, msg) => send(ws, { t: 'mnote', msg, bad: 1 });
  const playerOf = ws => ws.ch?.sim.ents.get(ws.playerId) || null;
  const ownOf = ws =>
    ws.saveKey
      ? (ws.mOwn ||= crypto
          .createHash('sha256')
          .update('m:' + ws.saveKey)
          .digest('hex')
          .slice(0, 24))
      : null;
  const wsOf = own => {
    for (const ch of channels.list) {
      for (const client of ch.clients) {
        if (ownOf(client) === own) return client;
      }
    }
    return null;
  };
  const BROKER = VENDORS.find(vendor => vendor.kind === 'market');
  const near = p =>
    p && BROKER && p.zone === BROKER.zone && p.hp > 0 && Math.hypot(p.x - BROKER.x, p.z - BROKER.z) <= MARKET.reach;
  const owe = (own, name) => (M.owed[own] ||= { gold: 0, items: [], name });
  const free = p => p.inv.reduce((n, item) => n + (item ? 0 : 1), 0);

  // listings past their days come off the board and wait for their seller
  function expire() {
    const old = Date.now() - MARKET.days * 864e5;
    if (!M.list.some(l => l.at < old)) return;
    const gone = M.list.filter(l => l.at < old);
    if (
      !change(null, () => {
        for (const l of gone) {
          dropListing(l.id);
          owe(l.own, l.who).items.push(l.item);
          putOwed(l.own);
        }
        return true;
      })
    ) {
      return;
    }
    M.list = M.list.filter(l => l.at >= old);
    for (const l of gone) {
      const w = wsOf(l.own);
      if (w) send(w, { t: 'mnote', msg: `${l.item.name} didn't sell: Hesper Vane holds it for you` });
    }
    for (const ch of channels.list) {
      for (const client of ch.clients) {
        if (client.mOpen) view(client);
      }
    }
  }
  const entry = (l, own) => ({
    id: l.id,
    item: l.item,
    price: l.price,
    who: l.who,
    at: l.at,
    ...(l.own === own && { mine: 1 }),
  });
  // what the window shows: a page of the board (its tab, words, sort), your own listings and what waits for you
  function view(ws, q = ws.mQ || {}) {
    const own = ownOf(ws);
    ws.mQ = q;
    const cat = CAT[q.cat] !== undefined ? q.cat : 'all';
    const words = String(q.q || '')
      .toLowerCase()
      .slice(0, 40)
      .trim();
    const rar = Math.max(0, Math.min(4, q.r | 0));
    let L = M.list.filter(
      l =>
        (cat === 'all' ||
          (CAT[cat]
            ? CAT[cat].includes(l.item.slot)
            : !Object.values(CAT).flat().filter(Boolean).includes(l.item.slot))) &&
        (l.item.rarity || 0) >= rar &&
        (!words || l.item.name.toLowerCase().includes(words) || l.who.toLowerCase().includes(words)),
    );
    if (q.sort === 'cheap') {
      L = L.sort((a, b) => a.price - b.price);
    } else if (q.sort === 'dear') {
      L = L.sort((a, b) => b.price - a.price);
    } else {
      L = L.sort((a, b) => b.at - a.at);
    }
    const pages = Math.max(1, Math.ceil(L.length / MARKET.page));
    const pg = Math.max(0, Math.min(pages - 1, q.pg | 0));
    const o = own && M.owed[own];
    send(ws, {
      t: 'market',
      q: { cat, q: words, r: rar, sort: q.sort || 'new', pg },
      pages,
      n: L.length,
      list: L.slice(pg * MARKET.page, (pg + 1) * MARKET.page).map(l => entry(l, own)),
      mine: own ? M.list.filter(l => l.own === own).map(l => entry(l, own)) : [],
      owed: { gold: o?.gold || 0, items: o?.items || [] },
      cut: MARKET.cut,
      max: MARKET.mine,
      days: MARKET.days,
    });
  }
  const refresh = () => {
    for (const ch of channels.list) {
      for (const client of ch.clients) {
        if (client.mOpen) view(client);
      }
    }
  };

  return {
    handle(ws, m) {
      const p = playerOf(ws);
      if (!p) return;
      const now = Date.now();
      const T = (ws.mT ||= []);
      while (T.length && T[0] < now - (1000 * MARKET.burst) / MARKET.per) {
        T.shift();
      }
      if (T.length >= MARKET.burst) return;
      T.push(now);
      if (m.op === 'close') {
        ws.mOpen = false;
        return;
      }
      if (!near(p)) {
        ws.mOpen = false;
        return deny(ws, 'Talk to Hesper Vane in the Exchange to use the market');
      }
      const own = ownOf(ws);
      if (m.op === 'open' || m.op === 'browse') {
        ws.mOpen = true;
        return view(ws, m.op === 'browse' && m.q && typeof m.q === 'object' ? m.q : ws.mQ);
      }
      if (!own) return deny(ws, 'Only a saved character can trade on the market');
      if (m.op === 'list') {
        const i = m.i | 0;
        const item = p.inv[i];
        const price = Math.floor(+m.price);
        if (!item || item.uid !== m.uid) return view(ws);
        if (isLocked(item)) return deny(ws, lockedMessage('sell'));
        if (!canStash(item)) {
          return deny(
            ws,
            item.slot === 'potion' ? "Potions can't be sold on the market" : "That can't be sold on the market",
          );
        }
        if (!(price >= MARKET.minPrice && price <= MARKET.maxPrice)) {
          return deny(ws, 'Set a price of at least 1 gold');
        }
        if (M.list.filter(l => l.own === own).length >= MARKET.mine) {
          return deny(ws, `You can have at most ${MARKET.mine} items on the board`);
        }
        if (M.list.length >= MARKET.maxAll) return deny(ws, 'The board is full: try again later');
        if (p.trade) return deny(ws, 'Finish your trade first');
        const l = { id: M.seq + 1, own, who: p.name, item: item, price, at: now };
        if (
          !change(p, () => {
            p.inv[i] = null;
            p.dirty = true;
            putListing(l);
            save(ws);
            return true;
          })
        ) {
          return deny(ws, 'The market is closed for a moment: try again');
        }
        M.seq = l.id;
        M.list.push(l);
        send(ws, { t: 'mnote', msg: `${item.name} is on the board for ${price.toLocaleString('en')} gold` });
        return refresh();
      }
      if (m.op === 'buy') {
        const index = M.list.findIndex(l => l.id === m.id);
        const l = M.list[index];
        if (!l) {
          deny(ws, 'Someone bought that first');
          return view(ws);
        }
        if (l.own === own) return deny(ws, "That's your own: take it down instead");
        // (the price shown was out of date)
        if (m.price !== l.price) return view(ws);
        if (p.gold < l.price) return deny(ws, 'Not enough gold');
        if (!free(p)) return deny(ws, 'Your bag is full');
        const got = Math.floor(l.price * (1 - MARKET.cut));
        const o0 = M.owed[l.own] && { ...M.owed[l.own], items: [...M.owed[l.own].items] };
        if (
          !change(p, () => {
            dropListing(l.id);
            p.gold -= l.price;
            p.inv[p.inv.indexOf(null)] = l.item;
            p.dirty = true;
            owe(l.own, l.who).gold += got;
            putOwed(l.own);
            save(ws);
            return true;
          })
        ) {
          if (o0) M.owed[l.own] = o0;
          else delete M.owed[l.own];
          return deny(ws, 'The market is closed for a moment: try again');
        }
        M.list.splice(index, 1);
        send(ws, { t: 'mnote', msg: `You bought ${l.item.name} for ${l.price.toLocaleString('en')} gold`, buy: 1 });
        const sw = wsOf(l.own);
        if (sw) {
          send(sw, {
            t: 'mnote',
            msg: `${p.name} bought your ${l.item.name}: ${got.toLocaleString('en')} gold waits with Hesper Vane`,
            sold: 1,
          });
        }
        return refresh();
      }
      if (m.op === 'cancel') {
        const index = M.list.findIndex(l => l.id === m.id && l.own === own);
        const l = M.list[index];
        if (!l) return view(ws);
        if (!free(p)) return deny(ws, 'Your bag is full');
        if (
          !change(p, () => {
            dropListing(l.id);
            p.inv[p.inv.indexOf(null)] = l.item;
            p.dirty = true;
            save(ws);
            return true;
          })
        ) {
          return deny(ws, 'The market is closed for a moment: try again');
        }
        M.list.splice(index, 1);
        return refresh();
      }
      if (m.op === 'collect') {
        const o = M.owed[own];
        if (!o) return view(ws);
        const gold = o.gold;
        const keep = { ...o, items: [...o.items] };
        let n = 0;
        if (
          !change(p, () => {
            p.gold += gold;
            o.gold = 0;
            while (o.items.length && p.inv.includes(null)) {
              p.inv[p.inv.indexOf(null)] = o.items.shift();
              n++;
            }
            p.dirty = true;
            putOwed(own);
            save(ws);
            return true;
          })
        ) {
          M.owed[own] = keep;
          return deny(ws, 'The market is closed for a moment: try again');
        }
        send(ws, {
          t: 'mnote',
          msg:
            [gold && `${gold.toLocaleString('en')} gold`, n && `${n} item${n > 1 ? 's' : ''}`]
              .filter(Boolean)
              .join(' and ') +
            ' collected' +
            (o.items.length ? ` (${o.items.length} more wait: your bag is full)` : ''),
          buy: 1,
        });
        return view(ws);
      }
    },
    left(ws) {
      ws.mOpen = false;
    },
    // for tests
    get state() {
      return M;
    },
  };
}
