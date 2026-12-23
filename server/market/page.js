// What the market window shows: a page of the board, your own listings and what the broker holds for you.
import { MARKET, TAB_SLOTS } from './rules.js';

const LONGEST_SEARCH = 40;
const HIGHEST_RARITY = 4;
const SORTS = {
  cheap: (a, b) => a.price - b.price,
  dear: (a, b) => b.price - a.price,
  new: (a, b) => b.at - a.at,
};
const TAB_OF_SLOT = new Map(Object.entries(TAB_SLOTS).flatMap(([tab, slots]) => slots.map(slot => [slot, tab])));

const clamp = (value, least, most) => Math.max(least, Math.min(most, value));

// `seller`: who is looking, or null. `query`: what they asked for, straight from the client.
export function describeMarket(board, seller, query) {
  const tab = Object.hasOwn(TAB_SLOTS, query.cat) || query.cat === 'other' ? query.cat : 'all';
  const words = String(query.q || '')
    .toLowerCase()
    .slice(0, LONGEST_SEARCH)
    .trim();
  const rarity = clamp(query.r | 0, 0, HIGHEST_RARITY);
  const sort = Object.hasOwn(SORTS, query.sort) ? query.sort : 'new';

  const found = board.getListings().filter(listing => isMatch(listing, { tab, words, rarity }));
  found.sort(SORTS[sort]);
  const pages = Math.max(1, Math.ceil(found.length / MARKET.pageSize));
  const page = clamp(query.pg | 0, 0, pages - 1);
  const shown = found.slice(page * MARKET.pageSize, (page + 1) * MARKET.pageSize);

  const describe = listing => describeListing(listing, seller);
  const { gold = 0, items = [] } = (seller && board.getOwed(seller)) || {};
  return {
    t: 'market',
    q: { cat: tab, q: words, r: rarity, sort: query.sort || 'new', pg: page },
    pages,
    n: found.length,
    list: shown.map(describe),
    mine: seller ? board.listBySeller(seller).map(describe) : [],
    owed: { gold, items },
    cut: MARKET.cut,
    max: MARKET.mostListed,
    days: MARKET.days,
  };
}

function isMatch({ item, who }, { tab, words, rarity }) {
  if (tab !== 'all' && tab !== (TAB_OF_SLOT.get(item.slot) || 'other')) return false;
  if ((item.rarity || 0) < rarity) return false;
  return !words || item.name.toLowerCase().includes(words) || who.toLowerCase().includes(words);
}

function describeListing({ id, item, price, who, at, seller }, viewer) {
  return { id, item, price, who, at, ...(seller === viewer && { mine: 1 }) };
}
