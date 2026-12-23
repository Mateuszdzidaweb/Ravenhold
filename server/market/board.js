// What the market keeps: the listings, and what the broker holds for each seller (takings, and items that came back).
// Both are in memory for browsing and in the database (market_listings and market_owed, server/db.js). Every change
// goes through `change`, one transaction with the player's save: a crash can't duplicate or lose an item or gold.
import { MARKET } from './rules.js';

const DAY = 86400000; // milliseconds

const ADD_LISTING = 'INSERT INTO market_listings (id, owner, who, price, at, item) VALUES (?, ?, ?, ?, ?, ?)';
const SET_OWED = `INSERT INTO market_owed (owner, name, gold, items) VALUES (?, ?, ?, ?)
  ON CONFLICT (owner) DO UPDATE SET name = excluded.name, gold = excluded.gold, items = excluded.items`;

export function createBoard(db) {
  let listings; // { id, seller, who, price, at, item }, the oldest first
  let owed; // seller -> { name, gold, items }
  let lastId;
  read();

  function read() {
    listings = db
      .all('SELECT id, owner, who, price, at, item FROM market_listings ORDER BY id')
      .map(({ owner, item, ...rest }) => ({ ...rest, seller: owner, item: JSON.parse(item) }));
    owed = new Map(
      db
        .all('SELECT owner, name, gold, items FROM market_owed')
        .map(({ owner, name, gold, items }) => [owner, { name, gold, items: JSON.parse(items) }]),
    );
    lastId = listings.at(-1)?.id || 0;
  }

  // Runs `makeChanges`: all of it is kept, or none. If the database refuses, the board is read again and the player
  // (or null) is put back as they were. Returns whether it was kept.
  function change(player, makeChanges) {
    const before = player && { inv: [...player.inv], gold: player.gold };
    try {
      db.tx(makeChanges);
      return true;
    } catch (error) {
      console.error('! market change failed:', error.message);
      read();
      if (player) putBack(player, before);
      return false;
    }
  }

  // The rest of what changes the board is only for use inside `change`.

  function add({ seller, who, price, item }) {
    lastId++;
    const listing = { id: lastId, seller, who, price, at: Date.now(), item };
    db.run(ADD_LISTING, listing.id, seller, who, price, listing.at, JSON.stringify(item));
    listings.push(listing);
  }

  function remove(listing) {
    db.run('DELETE FROM market_listings WHERE id = ?', listing.id);
    listings = listings.filter(other => other !== listing);
  }

  // The broker holds this for the seller of a listing.
  function owe({ seller, who }, { gold = 0, items = [] }) {
    const held = owed.get(seller) || { name: who, gold: 0, items: [] };
    held.gold += gold;
    held.items.push(...items);
    owed.set(seller, held);
    writeOwed(seller);
  }

  // Hands over the gold and the first `mostItems` items.
  function takeOwed(seller, mostItems) {
    const held = owed.get(seller);
    const taken = { gold: held.gold, items: held.items.splice(0, mostItems) };
    held.gold = 0;
    writeOwed(seller);
    return taken;
  }

  function writeOwed(seller) {
    const { name, gold, items } = owed.get(seller);
    if (gold || items.length) {
      db.run(SET_OWED, seller, name, gold, JSON.stringify(items));
    } else {
      owed.delete(seller);
      db.run('DELETE FROM market_owed WHERE owner = ?', seller);
    }
  }

  // Listings past their days come off the board and wait for their seller. Returns those listings.
  function expire() {
    const oldest = Date.now() - MARKET.days * DAY;
    const expired = listings.filter(({ at }) => at < oldest);
    if (!expired.length) return [];
    const isKept = change(null, () => {
      for (const listing of expired) {
        remove(listing);
        owe(listing, { items: [listing.item] });
      }
    });
    return isKept ? expired : [];
  }

  return {
    getListings: () => listings,
    find: id => listings.find(listing => listing.id === id),
    listBySeller: seller => listings.filter(listing => listing.seller === seller),
    getOwed: seller => owed.get(seller) || null,
    change,
    add,
    remove,
    owe,
    takeOwed,
    expire,
  };
}

function putBack(player, { inv, gold }) {
  player.inv.splice(0, player.inv.length, ...inv);
  player.gold = gold;
  player.dirty = true;
}
