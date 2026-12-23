// npm run check:hands — a two-handed weapon and a shield are never worn together: putting one on sends the other to
// the bag (shared/sim/items/moving.js, makeRoomInHands).
import { genItem, isTwoHanded } from '../shared/items.js';
import { Sim } from '../shared/sim.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

const newItem = base => genItem(5, { base, rarity: 0 });

// a warrior wearing the given things, with the given things first in the bag and the rest of it empty or full
function newWarrior({ weapon, shield, bag, isBagFull = false }) {
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'Hero', 0, 'warrior');
  player.level = 30;
  player.equip.weapon = weapon ? newItem(weapon) : null;
  player.equip.offhand = shield ? newItem('shield') : null;
  player.inv = player.inv.map((_, index) => {
    if (bag[index]) return newItem(bag[index]);
    return isBagFull ? newItem('helmet') : null;
  });
  return { sim, player };
}

function move({ sim }, a, b) {
  sim.events.length = 0;
  sim.handle('p1', { t: 'inv', op: 'move', a, b });
  return sim.events.find(event => event.e === 'deny')?.msg;
}

const inBag = i => ({ c: 'inv', i });
const worn = i => ({ c: 'eq', i });
const countItems = ({ inv, equip }) => [...inv, equip.weapon, equip.offhand].filter(Boolean).length;
const bagHas = (player, base) => player.inv.some(item => item?.base === base);

for (const base of ['sword2', 'hammer']) {
  check(isTwoHanded(newItem(base)), `${base} takes both hands`);

  const swap = newWarrior({ weapon: base, bag: ['shield'] });
  const before = countItems(swap.player);
  move(swap, inBag(0), worn('offhand'));
  check(swap.player.equip.offhand?.base === 'shield', `a shield can be put on over a ${base}`);
  check(!swap.player.equip.weapon && bagHas(swap.player, base), `and the ${base} goes to the bag`);
  check(countItems(swap.player) === before, 'nothing is lost or doubled', countItems(swap.player));
}

{
  const full = newWarrior({ weapon: 'hammer', bag: ['shield'], isBagFull: true });
  const before = countItems(full.player);
  const message = move(full, inBag(0), worn('offhand'));
  check(!message && full.player.inv[0]?.base === 'hammer', 'with a full bag it takes the place of the shield', message);
  check(countItems(full.player) === before, 'and nothing is lost', countItems(full.player));
}

{
  const hero = newWarrior({ weapon: 'sword1', shield: true, bag: ['hammer'] });
  const before = countItems(hero.player);
  move(hero, inBag(0), worn('weapon'));
  check(hero.player.equip.weapon?.base === 'hammer' && !hero.player.equip.offhand, 'a two-hander takes the shield off');
  check(bagHas(hero.player, 'sword1') && bagHas(hero.player, 'shield'), 'and the sword and the shield go to the bag');
  check(countItems(hero.player) === before, 'nothing is lost or doubled', countItems(hero.player));
}

{
  const full = newWarrior({ weapon: 'sword1', shield: true, bag: ['hammer'], isBagFull: true });
  const message = move(full, inBag(0), worn('weapon'));
  check(/No room/.test(message), 'a full bag with no place for the shield refuses, and says why', message);
  check(full.player.equip.weapon.base === 'sword1' && full.player.equip.offhand, 'and leaves everything worn');
  check(full.player.inv[0]?.base === 'hammer', 'and the two-hander in the bag');
}

{
  const hero = newWarrior({ weapon: 'sword1', shield: true, bag: ['hammer'] });
  move(hero, worn('weapon'), inBag(0));
  const { weapon, offhand } = hero.player.equip;
  check(weapon?.base === 'hammer' && !offhand, 'dragging the worn sword onto a two-hander takes the shield off too');
}

{
  const hero = newWarrior({ weapon: 'sword1', bag: ['shield'] });
  move(hero, inBag(0), worn('offhand'));
  check(hero.player.equip.weapon && hero.player.equip.offhand, 'a one-handed sword stays on beside a shield');
}

console.log(failedCount ? `${failedCount} failed` : 'all passed');
process.exit(failedCount ? 1 : 0);
