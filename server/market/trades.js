// Listing, buying, taking down and collecting. Each takes { ws, player, seller, message } and returns { refusal } (why
// not), { hasChangedBoard } when everyone's page needs drawing again, or {} when only the player's own does.
import { isLocked, lockedMessage } from '../../shared/item-lock.js';
import { canStash } from '../../shared/items.js';
import { sendTo } from '../players/people.js';
import { MARKET } from './rules.js';

const BAG_FULL = { refusal: 'Your bag is full' };
const NOT_KEPT = { refusal: 'The market is closed for a moment: try again' };
const BOARD_CHANGED = { hasChangedBoard: true };

const formatGold = gold => `${gold.toLocaleString('en')} gold`;
const countFreeCells = ({ inv }) => inv.filter(item => !item).length;

// `save(ws)` writes a player's character. `findSeller(seller)`: their connection, when they are online.
export function createTrades({ board, save, findSeller }) {
  function list({ ws, player, seller, message }) {
    const cell = message.i | 0;
    const item = player.inv[cell];
    const price = Math.floor(+message.price);
    if (!item || item.uid !== message.uid) return {};
    const refusal = whyNotListed({ board, player, seller, item, price });
    if (refusal) return { refusal };

    const isKept = board.change(player, () => {
      player.inv[cell] = null;
      player.dirty = true;
      board.add({ seller, who: player.name, price, item });
      save(ws);
    });
    if (!isKept) return NOT_KEPT;
    sendTo(ws, { t: 'mnote', msg: `${item.name} is on the board for ${formatGold(price)}` });
    return BOARD_CHANGED;
  }

  function buy({ ws, player, seller, message }) {
    const listing = board.find(message.id);
    if (!listing) {
      sendTo(ws, { t: 'mnote', msg: 'Someone bought that first', bad: 1 });
      return {};
    }
    const { item, price } = listing;
    if (listing.seller === seller) return { refusal: "That's your own: take it down instead" };
    if (message.price !== price) return {}; // the price they saw was out of date
    if (player.gold < price) return { refusal: 'Not enough gold' };
    if (!countFreeCells(player)) return BAG_FULL;

    const takings = Math.floor(price * (1 - MARKET.cut));
    const isKept = board.change(player, () => {
      board.remove(listing);
      player.gold -= price;
      putInBag(player, item);
      board.owe(listing, { gold: takings });
      save(ws);
    });
    if (!isKept) return NOT_KEPT;
    sendTo(ws, { t: 'mnote', msg: `You bought ${item.name} for ${formatGold(price)}`, buy: 1 });
    const msg = `${player.name} bought your ${item.name}: ${formatGold(takings)} waits with Hesper Vane`;
    sendTo(findSeller(listing.seller), { t: 'mnote', msg, sold: 1 });
    return BOARD_CHANGED;
  }

  function cancel({ ws, player, seller, message }) {
    const listing = board.find(message.id);
    if (listing?.seller !== seller) return {};
    if (!countFreeCells(player)) return BAG_FULL;
    const isKept = board.change(player, () => {
      board.remove(listing);
      putInBag(player, listing.item);
      save(ws);
    });
    return isKept ? BOARD_CHANGED : NOT_KEPT;
  }

  function collect({ ws, player, seller }) {
    const held = board.getOwed(seller);
    if (!held) return {};
    if (!held.gold && !countFreeCells(player)) return BAG_FULL;
    let taken;
    const isKept = board.change(player, () => {
      taken = board.takeOwed(seller, countFreeCells(player));
      player.gold += taken.gold;
      player.dirty = true;
      for (const item of taken.items) {
        putInBag(player, item);
      }
      save(ws);
    });
    if (!isKept) return NOT_KEPT;
    const waiting = board.getOwed(seller)?.items.length || 0;
    sendTo(ws, { t: 'mnote', msg: describeCollected(taken, waiting), buy: 1 });
    return {};
  }

  return { list, buy, cancel, collect };
}

function whyNotListed({ board, player, seller, item, price }) {
  if (isLocked(item)) return lockedMessage('sell');
  if (!canStash(item)) {
    return item.slot === 'potion' ? "Potions can't be sold on the market" : "That can't be sold on the market";
  }
  if (!(price >= MARKET.minPrice && price <= MARKET.maxPrice)) return 'Set a price of at least 1 gold';
  if (board.listBySeller(seller).length >= MARKET.mostListed) {
    return `You can have at most ${MARKET.mostListed} items on the board`;
  }
  if (board.getListings().length >= MARKET.mostOnBoard) return 'The board is full: try again later';
  if (player.trade) return 'Finish your trade first';
  return null;
}

function putInBag(player, item) {
  player.inv[player.inv.indexOf(null)] = item;
  player.dirty = true;
}

function describeCollected({ gold, items }, waiting) {
  const parts = [];
  if (gold) parts.push(formatGold(gold));
  if (items.length) parts.push(`${items.length} item${items.length > 1 ? 's' : ''}`);
  const rest = waiting ? ` (${waiting} more wait: your bag is full)` : '';
  return `${parts.join(' and ')} collected${rest}`;
}
