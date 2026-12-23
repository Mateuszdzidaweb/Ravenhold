// npm run check:market — the market board (server/market.js): no search can break it, a sale moves the item and the
// gold once, a change the database refuses is undone, and unsold items come back. Works in a temporary folder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../server/db.js';
import { createMarket } from '../server/market.js';
import { genItem } from '../shared/items.js';
import { VENDORS } from '../shared/world.js';

const BROKER = VENDORS.find(vendor => vendor.kind === 'market');
const PRICE = 100;
const DAY = 86400000;

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

// The market's regular work is run by hand: `runTimers`.
const timers = [];
globalThis.setInterval = callback => {
  timers.push(callback);
  return {};
};
const runTimers = () => timers.forEach(callback => callback());

const channel = { clients: new Set(), sim: { ents: new Map() } };
let isSavingBroken = false;

function openMarket(db) {
  timers.length = 0;
  return createMarket({
    channels: { list: [channel] },
    db,
    save() {
      if (isSavingBroken) throw new Error('a test of a save that fails');
    },
  });
}

function comeIn(name, { gold = 1000, items = 1 } = {}) {
  const inv = Array.from({ length: 3 }, (_, index) => (index < items ? genItem(5) : null));
  const player = { name, gold, inv, hp: 1, zone: BROKER.zone, x: BROKER.x, z: BROKER.z };
  const ws = {
    playerId: name,
    saveKey: `key-of-${name}`,
    ch: channel,
    readyState: 1,
    player,
    messages: [],
    send(text) {
      this.messages.push(JSON.parse(text));
    },
  };
  channel.clients.add(ws);
  channel.sim.ents.set(name, player);
  return ws;
}

const getBoard = ws => ws.messages.findLast(({ t }) => t === 'market');
const getNote = ws => ws.messages.findLast(({ t }) => t === 'mnote')?.msg;

function listItem(market, ws) {
  const cell = ws.player.inv.findIndex(Boolean);
  market.handle(ws, { op: 'list', i: cell, uid: ws.player.inv[cell].uid, price: PRICE });
}

function checkOddSearches(db) {
  const market = openMarket(db);
  const seller = comeIn('Seller', { items: 3 });
  const looker = comeIn('Looker');
  listItem(market, seller);
  const noText = { toString: 1, valueOf: 1 };
  const searches = [{ cat: 'constructor' }, { cat: noText }, { q: noText }, { r: noText }, { sort: noText }, { pg: noText }];
  for (const [index, q] of [...searches, 'text', null, []].entries()) {
    const visitor = comeIn(`Visitor${index}`);
    let error = null;
    try {
      market.handle(visitor, { op: 'browse', q });
      db.run('UPDATE market_listings SET at = ?', Date.now() - 4 * DAY);
      openMarket(db);
      runTimers();
    } catch (thrown) {
      error = thrown;
    }
    check(!error && getBoard(visitor), `searching for ${JSON.stringify(q)} is answered`, error?.message);
    channel.clients.delete(visitor);
  }
  market.handle(looker, { op: 'open' });
  check(getBoard(looker).pages === 1, 'the board opens for the others');
}

function checkSale(db) {
  const market = openMarket(db);
  const seller = comeIn('Ann');
  const buyer = comeIn('Bo', { items: 0 });
  const [item] = seller.player.inv;
  listItem(market, seller);
  market.handle(buyer, { op: 'open' });
  const { id, price } = getBoard(buyer).list.find(({ who }) => who === 'Ann');

  isSavingBroken = true;
  market.handle(buyer, { op: 'buy', id, price });
  isSavingBroken = false;
  check(buyer.player.gold === 1000 && !buyer.player.inv.some(Boolean), 'a sale that can’t be saved is undone');

  market.handle(buyer, { op: 'buy', id, price });
  market.handle(buyer, { op: 'buy', id, price });
  const bought = buyer.player.inv.filter(Boolean);
  check(bought.length === 1 && bought[0].uid === item.uid, 'the buyer gets the item, once', bought.length);
  check(buyer.player.gold === 1000 - PRICE, 'and pays once', buyer.player.gold);
  market.handle(seller, { op: 'collect' });
  market.handle(seller, { op: 'collect' });
  check(seller.player.gold === 1000 + PRICE * 0.95, 'the seller collects the price less the cut, once', seller.player.gold);
}

function checkUnsold(db) {
  let market = openMarket(db);
  const seller = comeIn('Cy');
  listItem(market, seller);
  db.run('UPDATE market_listings SET at = ? WHERE who = ?', Date.now() - 4 * DAY, 'Cy');
  market = openMarket(db); // as after a restart
  market.handle(seller, { op: 'open' });
  runTimers();
  check(getBoard(seller).owed.items.length === 1, 'an unsold item waits with the broker');

  seller.player.inv = seller.player.inv.map(() => genItem(5));
  market.handle(seller, { op: 'collect' });
  check(getNote(seller) === 'Your bag is full', 'collecting it with a full bag says why not', getNote(seller));
  seller.player.inv[1] = null;
  market.handle(seller, { op: 'collect' });
  check(!!seller.player.inv[1] && !getBoard(seller).owed.items.length, 'and with room it comes back');
}

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'ravenhold-market-'));
const db = openDb(folder);
console.error = () => {}; // the save that fails on purpose is logged
checkOddSearches(db);
checkSale(db);
checkUnsold(db);
db.close();
fs.rmSync(folder, { recursive: true });
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
