// Oswin's anvil: forging an item a step higher, and rolling its affixes again. The odds and prices are in
// shared/items.js.
import {
  canForge,
  canReroll,
  forgeChance,
  forgeCost,
  forgeMats,
  itemName,
  itemQuality,
  rerollCost,
  rerollValues,
  upOf,
} from '../../items.js';
import { deny } from './deny.js';
import { findNearVendor } from './shop.js';

const MAX_FORGED = 9;
const TOO_FAR = 'Stand at Oswin the Smith to use the forge';

// A step up when it works, a step down when it doesn't.
export function forgeItem(sim, player, { a: place }, places) {
  if (!findNearVendor(player, 'smith')) {
    deny(sim, player, TOO_FAR);
    return;
  }
  if (!places.isReal(place)) return;
  const item = places.get(place);
  const reason = whyNotForged(player, item);
  if (reason) {
    deny(sim, player, reason);
    return;
  }
  const cost = forgeCost(item);
  const { scrap, gstone } = forgeMats(item);
  const from = upOf(item);
  const ok = Math.random() * 100 < forgeChance(item);
  player.gold -= cost;
  player.mats.scrap -= scrap;
  player.mats.gstone -= gstone;
  item.up = ok ? from + 1 : Math.max(0, from - 1);
  if (!item.up) delete item.up;
  if (place.c === 'eq') sim.recalc(player);
  player.dirty = true;
  sim.events.push({
    e: 'forge',
    id: player.id,
    ok,
    from,
    up: upOf(item),
    name: itemName(item),
    cost,
    uid: item.uid,
  });
  sim.qEvent(player, 'forge');
}

function whyNotForged({ gold, mats }, item) {
  if (!canForge(item)) {
    return item && upOf(item) >= MAX_FORGED ? 'That item is fully forged' : 'That cannot be forged';
  }
  const cost = forgeCost(item);
  const { scrap, gstone } = forgeMats(item);
  if (gold < cost) return `Forging costs ${cost} gold`;
  if (mats.scrap < scrap) return `Forging needs ${scrap} Iron Scrap (you have ${mats.scrap})`;
  if (mats.gstone < gstone) {
    return `Forging needs ${gstone} Golden Stone${gstone > 1 ? 's' : ''} (you have ${mats.gstone})`;
  }
  return null;
}

// Every affix again, within its range.
export function rerollItem(sim, player, { a: place }, places) {
  if (!findNearVendor(player, 'smith')) {
    deny(sim, player, TOO_FAR);
    return;
  }
  if (!places.isReal(place)) return;
  const item = places.get(place);
  if (!item || !canReroll(item)) {
    deny(sim, player, 'That item has nothing to reroll');
    return;
  }
  const cost = rerollCost(item);
  if (player.gold < cost) {
    deny(sim, player, `Rerolling costs ${cost} gold`);
    return;
  }
  const from = itemQuality(item);
  player.gold -= cost;
  rerollValues(item);
  if (place.c === 'eq') sim.recalc(player);
  player.dirty = true;
  const result = { from, to: itemQuality(item), name: itemName(item), cost, uid: item.uid };
  sim.events.push({ e: 'reroll', id: player.id, ...result });
}
