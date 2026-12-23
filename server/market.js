// The market board (docs/design/social.md). Hesper Vane the broker keeps it in the Exchange (ZONES.market,
// shared/world.js). A player lists an item from their bag at a price; anyone, in any channel, can buy it while the
// seller is offline. It is kept here in the server, across the channels, like parties and private messages.
// - List: the item leaves your bag and waits on the board. Potions and quest items can't be listed.
// - Buy: the price leaves your gold and the item goes into your bag. The seller's takings, less the broker's cut, wait
//   with her; a seller who is online is told at once.
// - Cancel: your listing comes back to your bag. One left unsold too long comes off the board and waits with her.
// - Collect: the takings and anything that came back, into your bag (as much as fits).
// All of it only next to her. The numbers are in market/rules.js, what is kept in market/board.js.
import crypto from 'node:crypto';
import { VENDORS } from '../shared/world.js';
import { createBoard } from './market/board.js';
import { describeMarket, readQuery } from './market/page.js';
import { MARKET } from './market/rules.js';
import { createTrades } from './market/trades.js';
import { getPlayer, listConnections, sendTo } from './players/people.js';
import { createRecentLimit } from './players/recent-limit.js';

const EXPIRE_EVERY = 10_000; // milliseconds
const BROKER = VENDORS.find(vendor => vendor.kind === 'market');

// `save(ws)` writes a player's character to the database.
export function createMarket({ channels, db, save }) {
  const board = createBoard(db);
  const isAllowed = createRecentLimit(MARKET.requests);
  const windows = new WeakMap(); // connection -> { isOpen, query }, once they have looked at the board
  const trades = createTrades({ board, save, findSeller });

  setInterval(expire, EXPIRE_EVERY).unref?.();

  function findSeller(seller) {
    return listConnections(channels).find(ws => getSellerId(ws) === seller) || null;
  }

  const getQuery = ws => windows.get(ws)?.query || readQuery({});

  function show(ws) {
    sendTo(ws, describeMarket(board, getSellerId(ws), getQuery(ws)));
  }

  function showEveryone() {
    for (const ws of listConnections(channels)) {
      if (windows.get(ws)?.isOpen) show(ws);
    }
  }

  function open(ws, query = getQuery(ws)) {
    windows.set(ws, { isOpen: true, query });
    show(ws);
  }

  function close(ws) {
    const view = windows.get(ws);
    if (view) view.isOpen = false;
  }

  function expire() {
    const expired = board.expire();
    if (!expired.length) return;
    for (const { seller, item } of expired) {
      sendTo(findSeller(seller), { t: 'mnote', msg: `${item.name} didn't sell: Hesper Vane holds it for you` });
    }
    showEveryone();
  }

  function handle(ws, message) {
    const player = getPlayer(ws);
    if (!player || !isAllowed(ws)) return;
    const { op } = message;
    if (op === 'close') {
      close(ws);
    } else if (!isAtBroker(player)) {
      close(ws);
      refuse(ws, 'Talk to Hesper Vane in the Exchange to use the market');
    } else if (op === 'open') {
      open(ws);
    } else if (op === 'browse') {
      open(ws, message.q && typeof message.q === 'object' ? readQuery(message.q) : undefined);
    } else {
      trade(ws, player, message);
    }
  }

  function trade(ws, player, message) {
    const seller = getSellerId(ws);
    if (!seller) {
      refuse(ws, 'Only a saved character can trade on the market');
      return;
    }
    if (!Object.hasOwn(trades, message.op)) return;
    const { refusal, hasChangedBoard } = trades[message.op]({ ws, player, seller, message });
    if (refusal) refuse(ws, refusal);
    else if (hasChangedBoard) showEveryone();
    else show(ws);
  }

  return { handle, left: close };
}

const refuse = (ws, msg) => sendTo(ws, { t: 'mnote', msg, bad: 1 });

function isAtBroker(player) {
  if (player.zone !== BROKER.zone || player.hp <= 0) return false;
  return Math.hypot(player.x - BROKER.x, player.z - BROKER.z) <= MARKET.reach;
}

// Who a seller is on the board: a hash of their character's secret save key, which is never sent to anyone.
const sellerIds = new WeakMap(); // connection -> id

function getSellerId(ws) {
  if (!ws.saveKey) return null;
  if (!sellerIds.has(ws)) sellerIds.set(ws, hashKey(ws.saveKey));
  return sellerIds.get(ws);
}

const hashKey = key => crypto.createHash('sha256').update(`m:${key}`).digest('hex').slice(0, 24);
