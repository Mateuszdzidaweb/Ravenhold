// npm run check:trade — trading between players (shared/sim/trade.js): what you accepted is what you get, and nobody
// can be pestered with requests.
import { genItem, genStone } from '../shared/items.js';
import { Sim } from '../shared/sim.js';

const TICK = 0.05;
const LOOK_IT_OVER = 2.2; // seconds: a little more than the wait after a change
const PRICE = 500;
const STONES = 5; // the cell of the bag they are in
const GEAR = 6;

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

function start() {
  const sim = new Sim();
  const [seller, buyer] = ['seller', 'buyer'].map(id => sim.addPlayer(id, id, 0, 'archer'));
  buyer.gold = PRICE;
  seller.gold = 0;
  Object.assign(buyer, { x: seller.x + 1, z: seller.z });
  const tell = (player, op, details = {}) => sim.handle(player.id, { t: 'trade', op, ...details });
  const wait = seconds => {
    for (let time = 0; time < seconds; time += TICK) sim.tick(TICK);
  };
  return { sim, seller, buyer, tell, wait };
}

// The seller offers what is in a cell, the buyer the price, and the buyer accepts.
function offerAndAccept({ seller, buyer, tell, wait }, cell) {
  tell(seller, 'ask', { id: buyer.id });
  tell(buyer, 'accept');
  tell(seller, 'put', { i: cell });
  tell(buyer, 'gold', { n: PRICE });
  wait(LOOK_IT_OVER);
  tell(buyer, 'ok');
}

function useStones(sim, seller, count) {
  for (let used = 0; used < count; used++) {
    const places = { a: { c: 'inv', i: STONES }, b: { c: 'inv', i: GEAR } };
    sim.handle(seller.id, { t: 'inv', op: 'stone', ...places });
  }
}

function checkHonestTrade() {
  const game = start();
  const { seller, buyer, tell } = game;
  const item = genItem(5, { rarity: 1 });
  seller.inv[GEAR] = item;
  offerAndAccept(game, GEAR);
  tell(seller, 'ok');
  check(buyer.inv.includes(item) && !seller.inv.includes(item), 'when both accept, the item changes hands');
  check(seller.gold === PRICE && buyer.gold === 0, 'and the gold', `${seller.gold} and ${buyer.gold}`);
}

function checkFewerStones() {
  const game = start();
  const { sim, seller, buyer, tell, wait } = game;
  seller.inv[STONES] = genStone('wyrd', 10);
  seller.inv[GEAR] = genItem(20, { rarity: 1 });
  offerAndAccept(game, STONES);
  useStones(sim, seller, 9);
  tell(seller, 'ok');
  check(buyer.gold === PRICE, 'stones used after the other accepted: no trade', buyer.gold);
  wait(LOOK_IT_OVER);
  tell(seller, 'ok');
  check(buyer.gold === PRICE, 'nor later, until they accept what is left', buyer.gold);
  tell(buyer, 'ok');
  check(buyer.gold === 0, 'and once they do, it goes through', buyer.gold);
}

function checkWorseItem() {
  const game = start();
  const { sim, seller, buyer, tell } = game;
  seller.inv[STONES] = genStone('hollow', 5);
  seller.inv[GEAR] = genItem(20, { rarity: 1 });
  offerAndAccept(game, GEAR);
  useStones(sim, seller, 1);
  tell(seller, 'ok');
  check(buyer.gold === PRICE, 'an item made worse after the other accepted: no trade', buyer.gold);
}

function checkPestering() {
  const { seller, buyer, tell, wait } = start();
  const ask = () => {
    const before = buyer.tAsk;
    tell(seller, 'ask', { id: buyer.id });
    return buyer.tAsk !== before;
  };
  check(ask(), 'a player can be asked to trade');
  check(!ask(), 'but not again while they are answering');
  tell(buyer, 'decline');
  check(!ask(), 'nor just after they declined');
  wait(31);
  Object.assign(buyer, { x: seller.x + 1, z: seller.z });
  check(ask(), 'only after a while');
}

checkHonestTrade();
checkFewerStones();
checkWorseItem();
checkPestering();
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
