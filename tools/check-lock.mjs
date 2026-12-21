// npm run check:lock — locked items (shared/item-lock.js): the padlock goes on and off, is saved, and a locked item
// can't be sold, salvaged, dropped or given up at the glamourer; it can still be worn, moved and stashed.
import { genItem, genPotion } from '../shared/items.js';
import { isLocked } from '../shared/item-lock.js';
import { Sim } from '../shared/sim.js';
import { STASH, VENDORS } from '../shared/world.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

function newWorld() {
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'Hero', 0, 'archer');
  player.inv = player.inv.map(() => null);
  player.gold = 100000;
  player.level = 30;
  return { sim, player };
}

function standAt(player, vendorId) {
  const vendor = VENDORS.find(v => v.id === vendorId);
  player.zone = 'town';
  player.x = vendor.x + 1;
  player.z = vendor.z;
}

function send(sim, message) {
  sim.events.length = 0;
  sim.handle('p1', message);
  return sim.events.find(event => event.e === 'deny')?.msg;
}

const lock = (sim, player, i, on = true) =>
  send(sim, { t: 'inv', op: 'lock', a: { c: 'inv', i }, uid: player.inv[i]?.uid, on });

// putting the padlock on and taking it off
{
  const { sim, player } = newWorld();
  player.inv[0] = genItem(10, { base: 'a_body', rarity: 2 });
  lock(sim, player, 0);
  check(isLocked(player.inv[0]), 'an item can be locked');
  const saved = JSON.parse(JSON.stringify(sim.serialize(player)));
  const back = sim.addPlayer('p2', 'Hero', 0, 'archer', saved);
  check(isLocked(back.inv.find(item => item?.uid === player.inv[0].uid)), 'the lock is saved with the item');
  lock(sim, player, 0, false);
  check(!isLocked(player.inv[0]), 'and unlocked again');
  send(sim, { t: 'inv', op: 'lock', a: { c: 'inv', i: 0 }, uid: 'someone-else', on: true });
  check(!isLocked(player.inv[0]), 'a stale uid locks nothing');
  player.inv[1] = genPotion('hp_potion', 1);
  lock(sim, player, 1);
  check(!isLocked(player.inv[1]), 'stacks such as potions can\'t be locked');
}

// what a lock stops
{
  const { sim, player } = newWorld();
  const item = genItem(10, { base: 'a_body', rarity: 1 });
  player.inv[0] = item;
  lock(sim, player, 0);
  const gold = player.gold;

  standAt(player, 'smith');
  const sellMessage = send(sim, { t: 'inv', op: 'sell', v: 'smith', i: 0 });
  check(player.inv[0] === item && player.gold === gold, 'a locked item can\'t be sold', sellMessage);
  check(/locked/i.test(sellMessage || ''), 'and the player is told why', sellMessage);

  standAt(player, 'smith');
  player.inv[3] = genItem(4, { base: 'a_gloves', rarity: 0 });
  const staleMessage = send(sim, { t: 'inv', op: 'sell', v: 'smith', i: 3, uid: 'an-item-sold-since' });
  check(player.inv[3] && player.gold === gold, 'a sale confirmed for an item no longer there sells nothing', staleMessage);
  const soldGloves = player.inv[3];
  send(sim, { t: 'inv', op: 'sell', v: 'smith', i: 3, uid: soldGloves.uid });
  check(player.inv[3] === null && player.gold > gold, 'the confirmed item sells');
  player.gold = gold;

  const salvageMessage = send(sim, { t: 'inv', op: 'salvage', i: 0 });
  check(player.inv[0] === item && /locked/i.test(salvageMessage || ''), 'nor salvaged', salvageMessage);
  send(sim, { t: 'inv', op: 'salvageAll' });
  check(player.inv[0] === item, 'nor taken by "salvage all Normal and Rare"');
  send(sim, { t: 'inv', op: 'salvageList', list: [[0, item.uid]] });
  check(player.inv[0] === item, 'nor by the Salvage tab\'s list');

  const dropMessage = send(sim, { t: 'inv', op: 'drop', a: { c: 'inv', i: 0 } });
  check(player.inv[0] === item && /locked/i.test(dropMessage || ''), 'nor dropped on the ground', dropMessage);

  standAt(player, 'glamourer');
  player.inv[1] = genItem(19, { base: 'a_body', rarity: 2 });
  const lookMessage = send(sim, {
    t: 'look', from: 0, fromUid: item.uid, to: { c: 'inv', i: 1 }, toUid: player.inv[1].uid,
  });
  check(player.inv[0] === item && /locked/i.test(lookMessage || ''), 'nor destroyed at the glamourer', lookMessage);

  // the other way round is fine: a locked item can take a look, since it is kept
  lock(sim, player, 1);
  player.inv[0] = genItem(3, { base: 'a_body', rarity: 0 });
  const lockedTarget = player.inv[1];
  send(sim, { t: 'look', from: 0, fromUid: player.inv[0].uid, to: { c: 'inv', i: 1 }, toUid: lockedTarget.uid });
  check(player.inv[0] === null && lockedTarget.look && isLocked(lockedTarget), 'a locked item can still take a look');
}

// what a lock leaves alone
{
  const { sim, player } = newWorld();
  const item = genItem(5, { base: 'a_body', rarity: 0, cls: 'archer' });
  item.cls = 'archer';
  player.inv[0] = item;
  lock(sim, player, 0);
  send(sim, { t: 'inv', op: 'move', a: { c: 'inv', i: 0 }, b: { c: 'inv', i: 5 } });
  check(player.inv[5] === item, 'a locked item can be moved in the bag');
  send(sim, { t: 'inv', op: 'equip', i: 5 });
  check(player.equip.body === item && isLocked(item), 'and worn, keeping its lock');
  send(sim, { t: 'inv', op: 'unequip', slot: 'body' });
  check(player.inv.includes(item) && isLocked(item), 'and taken off again, still locked');
  send(sim, { t: 'inv', op: 'equip', i: player.inv.indexOf(item) });
  send(sim, { t: 'inv', op: 'lock', a: { c: 'eq', i: 'body' }, uid: item.uid, on: false });
  check(player.equip.body === item && !isLocked(item), 'a worn item can be unlocked without taking it off');
  send(sim, { t: 'inv', op: 'lock', a: { c: 'eq', i: 'body' }, uid: item.uid, on: true });
  check(isLocked(item), 'and locked again');
}

// the stash: an item there can be locked and unlocked where it lies, at the chest only
{
  const { sim, player } = newWorld();
  sim.attachStash(player, 'g:lock-check', null);
  const stash = sim.stashOf(player);
  const item = genItem(8, { base: 'a_body', rarity: 2 });
  stash.tabs[0][4] = item;
  const where = { c: 'st', t: 0, i: 4 };
  standAt(player, 'smith');
  send(sim, { t: 'inv', op: 'lock', a: where, uid: item.uid, on: true });
  check(!isLocked(item), 'a stash item can\'t be locked away from the stash');
  player.zone = STASH.zone;
  send(sim, { t: 'inv', op: 'lock', a: where, uid: item.uid, on: true });
  check(isLocked(item), 'a stash item can be locked at the stash');
  send(sim, { t: 'inv', op: 'withdraw', tab: 0, i: 4 });
  check(player.inv.includes(item) && isLocked(item), 'it stays locked when taken to the bag');
  send(sim, { t: 'inv', op: 'deposit', i: player.inv.indexOf(item), tab: 0 });
  const back = stash.tabs[0].indexOf(item);
  send(sim, { t: 'inv', op: 'lock', a: { c: 'st', t: 0, i: back }, uid: item.uid, on: false });
  check(back >= 0 && !isLocked(item), 'and can be unlocked in the stash again');
}

console.log(failedCount ? `\n${failedCount} check(s) failed` : '\nall lock checks passed');
process.exit(failedCount ? 1 : 0);
