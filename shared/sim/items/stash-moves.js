// The stash's right-clicks, and its extra tabs.
import { canStash, STASH_SIZE, STASH_TAB_COST, STASH_TABS, STONE_STACK } from '../../items.js';
import { deny } from './deny.js';

// From the bag into the open tab (`tab`), or else any tab with room; stones onto their stacks first.
export function depositItem(sim, player, { i, tab }) {
  const item = player.inv[i];
  if (!item) return;
  if (!canStash(item)) {
    deny(sim, player, item.slot === 'potion' ? 'Potions stay on your belt' : 'That cannot go in the stash');
    return;
  }
  const tabs = openTabFirst(sim.stashOf(player).tabs, tab);
  if (item.slot === 'stone') fillStacks(tabs, item);
  const isAllIn = item.qty === 0 || putInFreeCell(tabs, item);
  if (isAllIn) player.inv[i] = null;
  player.dirty = true;
  sim.stashChanged(player);
  if (isAllIn) sim.qEvent(player, 'stash');
  else deny(sim, player, 'Your stash is full');
}

function openTabFirst(tabs, open) {
  const first = (Number.isInteger(open) && tabs[open]) || tabs[0];
  return [first, ...tabs.filter(tab => tab !== first)];
}

function fillStacks(tabs, stone) {
  for (const stack of tabs.flat()) {
    if (stack?.slot !== 'stone' || stack.base !== stone.base || stack.qty >= STONE_STACK) continue;
    const count = Math.min(stone.qty, STONE_STACK - stack.qty);
    stack.qty += count;
    stone.qty -= count;
  }
}

function putInFreeCell(tabs, item) {
  const tab = tabs.find(cells => cells.includes(null));
  if (!tab) return false;
  tab[tab.indexOf(null)] = item;
  return true;
}

export function withdrawItem(sim, player, { i, tab }, places) {
  const place = { c: 'st', t: tab, i };
  const item = places.isReal(place) && places.get(place);
  if (!item) return;
  const isStone = item.slot === 'stone';
  const result = isStone ? sim.addToInv(player, item) : putInFreeCell([player.inv], item);
  if (!result) {
    deny(sim, player, 'Inventory full');
    return;
  }
  if (result === true) places.set(place, null); // or some of the stones stay
  player.dirty = true;
  sim.stashChanged(player);
}

export function buyStashTab(sim, player) {
  const { tabs } = sim.stashOf(player);
  const cost = STASH_TAB_COST[tabs.length];
  if (tabs.length >= STASH_TABS) {
    deny(sim, player, 'Your stash has every tab');
    return;
  }
  if (player.gold < cost) {
    deny(sim, player, `A new stash tab costs ${cost} gold`);
    return;
  }
  player.gold -= cost;
  tabs.push(new Array(STASH_SIZE).fill(null));
  player.dirty = true;
  sim.stashChanged(player);
  sim.events.push({ e: 'stashtab', id: player.id, n: tabs.length, cost });
}
