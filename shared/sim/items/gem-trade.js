// The gem trader: TRADE.n gems from the bag for one new one (tradeGems in shared/gems.js).
import { isGem, TRADE, tradeGems } from '../../gems.js';
import { deny } from './deny.js';
import { findNearVendor } from './shop.js';

// `cells`: where the gems are in the bag, each one a different cell.
export function tradeGemsIn(sim, player, { v: vendorId, i: cells }) {
  const vendor = findNearVendor(player, vendorId);
  if (vendor?.kind !== 'gems') return;
  if (!isChoice(player, cells)) {
    deny(sim, player, 'Choose three gems');
    return;
  }
  const gems = cells.map(cell => player.inv[cell]);
  const gained = tradeGems(gems, player.cls);
  for (const cell of cells) {
    player.inv[cell] = null;
  }
  sim.addToInv(player, gained); // it fits: their cells are free now
  sim.events.push({
    e: 'trade',
    id: player.id,
    v: vendor.id,
    from: gems.map(({ base, g, name }) => ({ base, g, name })),
    to: { base: gained.base, g: gained.g, name: gained.name, uid: gained.uid },
  });
}

function isChoice({ inv }, cells) {
  if (!Array.isArray(cells) || new Set(cells).size !== TRADE.n || cells.length !== TRADE.n) return false;
  return cells.every(cell => Number.isInteger(cell) && isGem(inv[cell]));
}
