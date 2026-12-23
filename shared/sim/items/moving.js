// Moving things between the bag, the gear a player wears and the stash; locking and dropping them.
import { BOOK_STACK, bookSkill } from '../../books.js';
import { SOCKET_STACK } from '../../gems.js';
import { canLock, isLocked, lockedMessage, setLocked } from '../../item-lock.js';
import { canEquip, canStash, isStack, isTwoHanded, SLOTS, STONE_STACK } from '../../items.js';
import { rnd } from '../maths.js';
import { deny } from './deny.js';
import { useStone } from './stones.js';

const STACK_SIZES = { stone: STONE_STACK, socket: SOCKET_STACK, book: BOOK_STACK };
const DROP_SPREAD = 0.6; // metres round their feet

const isInStash = place => place.c === 'st';

export function moveItem(sim, player, { a: from, b: to, key }, places) {
  if (!places.isReal(from) || !places.isReal(to)) return;
  const item = places.get(from);
  const other = places.get(to);
  if (!item) return;
  if (STACK_SIZES[item.slot] && other?.slot === item.slot && other.base === item.base) {
    mergeStacks(sim, player, { from, to, item, other }, places);
    return;
  }
  if (item.slot === 'stone' && other && other.slot !== 'stone') {
    useStone(sim, player, { from, to, key }, places);
    tellStash(sim, player, from, to);
    return;
  }
  const reason = whyNotThere(player, { from, to, item, other });
  if (reason) {
    deny(sim, player, reason);
    return;
  }
  if (!makeRoomInHands(sim, player, { from, to, item, other })) return;
  // the shield or weapon that made room may already be in its cell
  if (other || places.get(from) === item) places.set(from, other);
  places.set(to, item);
  sim.recalc(player);
  tellStash(sim, player, from, to);
  if (to.c === 'eq' || from.c === 'eq') sim.qEvent(player, 'equip');
  if (isInStash(to) && !isInStash(from)) sim.qEvent(player, 'stash');
}

function mergeStacks(sim, player, { from, to, item, other }, places) {
  const count = Math.min(item.qty, STACK_SIZES[item.slot] - other.qty);
  if (count <= 0) return;
  other.qty += count;
  item.qty -= count;
  if (item.qty <= 0) places.set(from, null);
  player.dirty = true;
  tellStash(sim, player, from, to);
}

function tellStash(sim, player, ...changed) {
  if (changed.some(isInStash)) sim.stashChanged(player);
}

function fits(player, item, place) {
  if (!item || place.c === 'inv') return true;
  if (isInStash(place)) return canStash(item);
  return item.slot === place.i && canEquip(item, player.cls, player.level);
}

function whyNotThere(player, { from, to, item, other }) {
  const bothFit = fits(player, item, to) && fits(player, other, from);
  if (!bothFit && (isInStash(from) || isInStash(to))) {
    const isPotion = item.slot === 'potion' || other?.slot === 'potion';
    return isPotion ? 'Potions stay on your belt' : 'That cannot go in the stash';
  }
  if (item.slot === 'stone' && to.c === 'eq') return `Drop the ${item.name} on an item`;
  if (bothFit) return null;
  if (canEquip(item, player.cls, player.level)) return 'Cannot place there';
  return item.lvl > player.level ? `Requires level ${item.lvl}` : 'Your class cannot use this';
}

// A two-handed weapon and a shield can't be worn together: the one worn goes to the bag as the other is put on. It
// takes the cell the new one leaves, or else a free one. False when there is none.
function makeRoomInHands(sim, player, { from, to, item, other }) {
  const isPuttingOn = to.c === 'eq';
  if (!isPuttingOn && from.c !== 'eq') return true;
  const putOn = isPuttingOn ? item : other;
  const slot = isPuttingOn ? to.i : from.i;
  const inTheWay = putOn && findInTheWay(player, slot, putOn);
  if (!inTheWay) return true;
  const leavesCell = isPuttingOn && from.c === 'inv' && !other;
  if (leavesCell) player.inv[from.i] = null;
  if (!sim.addToInv(player, player.equip[inTheWay])) {
    const what = inTheWay === 'offhand' ? 'shield' : 'two-handed weapon';
    deny(sim, player, `No room in the bag for your ${what}`);
    return false;
  }
  player.equip[inTheWay] = null;
  return true;
}

// The slot whose item can't stay when `item` goes into `slot`, or null.
function findInTheWay({ equip }, slot, item) {
  if (slot === 'weapon' && isTwoHanded(item) && equip.offhand) return 'offhand';
  if (slot === 'offhand' && isTwoHanded(equip.weapon)) return 'weapon';
  return null;
}

// A right-click in the bag: worn, drunk or read.
export function equipFromBag(sim, player, { i }, places) {
  const item = player.inv[i];
  if (!item) return;
  if (item.slot === 'potion') sim.drink(player, item.base);
  else if (item.slot === 'book') sim.readBook(player, bookSkill(item));
  else if (item.slot === 'stone') deny(sim, player, `Drag the ${item.name} onto an item`);
  else moveItem(sim, player, { a: { c: 'inv', i }, b: { c: 'eq', i: item.slot } }, places);
}

export function takeOff(sim, player, { slot }) {
  const item = SLOTS.includes(slot) && player.equip[slot];
  const free = player.inv.indexOf(null);
  if (!item || free < 0) return;
  player.inv[free] = item;
  player.equip[slot] = null;
  sim.recalc(player);
}

// A Sealstone, once the player has chosen the affix to keep (`key`).
export function useChosenStone(sim, player, { a: from, b: to, key }, places) {
  if (!places.isReal(from) || !places.isReal(to)) return;
  if (places.get(from)?.slot !== 'stone' || !places.get(to)) return;
  useStone(sim, player, { from, to, key }, places);
  tellStash(sim, player, from, to);
}

// The padlock (shared/item-lock.js). `uid` makes sure it is the item the player saw.
export function lockItem(sim, player, { a: place, uid, on }, places) {
  if (!places.isReal(place)) return;
  const item = places.get(place);
  if (!canLock(item, isStack) || item.uid !== uid) return;
  setLocked(item, !!on);
  tellStash(sim, player, place);
  player.dirty = true;
}

// Only they can pick it up again: to give something away they trade.
export function dropItem(sim, player, { a: place }, places) {
  if (!places.isReal(place)) return;
  const item = places.get(place);
  if (!item) return;
  if (isLocked(item)) {
    deny(sim, player, lockedMessage('drop'));
    return;
  }
  places.set(place, null);
  sim.recalc(player);
  dropAtFeet(sim, player, item);
}

export function dropAtFeet(sim, player, item) {
  const x = player.x + rnd(-DROP_SPREAD, DROP_SPREAD);
  const z = player.z + rnd(-DROP_SPREAD, DROP_SPREAD);
  sim.dropLoot(player.zone, x, z, { item, own: player.id });
}
