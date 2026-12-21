// npm run check:looks — Sabine the Glamourer (shared/looks.js, shared/sim/looks.js): which items can swap a look, the
// price, what is destroyed and kept, worn items, saving, and the picture and codes that draw the new look.
import { itemPictureUrl } from '../shared/item-icons.js';
import { armourCode, genItem, genPotion, itemName } from '../shared/items.js';
import { lookOf, lookTransferCost, takeLook } from '../shared/looks.js';
import { Sim } from '../shared/sim.js';
import { VENDORS } from '../shared/world.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

// One archer standing at the glamourer with an empty bag and plenty of gold.
function newWorld() {
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'Hero', 0, 'archer');
  player.inv = player.inv.map(() => null);
  player.gold = 100000;
  standAtGlamourer(player);
  return { sim, player };
}

function standAtGlamourer(player) {
  const glamourer = VENDORS.find(vendor => vendor.id === 'glamourer');
  player.zone = 'town';
  player.x = glamourer.x + 1;
  player.z = glamourer.z;
}

function transfer(sim, player, fromIndex, to) {
  sim.events.length = 0;
  const target = to.c === 'inv' ? player.inv[to.i] : player.equip[to.i];
  sim.handle('p1', { t: 'look', from: fromIndex, fromUid: player.inv[fromIndex]?.uid, to, toUid: target?.uid });
  return sim.events.find(event => event.id === player.id && (event.e === 'lookdone' || event.e === 'deny'));
}

// a plain low-level body armour whose look is kept, and a strong Unique one that takes it
{
  const { sim, player } = newWorld();
  const liked = genItem(3, { base: 'a_body', rarity: 0 });
  const strong = genItem(19, { base: 'a_body', rarity: 2 });
  const strongStats = JSON.stringify(strong.stats);
  const strongName = itemName(strong);
  player.inv[0] = liked;
  player.inv[1] = strong;
  const gold = player.gold;
  const cost = lookTransferCost(strong);
  const result = transfer(sim, player, 0, { c: 'inv', i: 1 });
  check(result?.e === 'lookdone', 'a look moves from one body armour to another', result?.msg);
  check(player.inv[0] === null, 'the item whose look was kept is destroyed');
  check(player.gold === gold - cost, `it costs ${cost} gold`, gold - player.gold);
  check(JSON.stringify(strong.stats) === strongStats && strong.rarity === 2 && strong.lvl === 19,
    'the changed item keeps its stats, rarity and level');
  check(itemName(strong) === strongName, 'and its name');
  check(itemPictureUrl(strong, 'archer') === itemPictureUrl(liked, 'archer'), 'its picture is the kept look\'s');
  check(armourCode(strong) === armourCode(liked), 'the character draws it with the kept look', armourCode(strong));
  check(strong.look.name === itemName(liked), 'its tooltip can say whose look it wears');

  const saved = JSON.parse(JSON.stringify(sim.serialize(player)));
  const back = sim.addPlayer('p2', 'Hero', 0, 'archer', saved);
  const reloaded = back.inv.find(item => item?.uid === strong.uid);
  check(reloaded && armourCode(reloaded) === armourCode(liked), 'the look is saved with the item');
}

// every rarity in both directions: a Unique's look onto a Normal item
{
  const { sim, player } = newWorld();
  const unique = genItem(18, { base: 'bow', rarity: 2 });
  const normal = genItem(5, { base: 'bow', rarity: 0 });
  player.inv[3] = unique;
  player.inv[4] = normal;
  check(transfer(sim, player, 3, { c: 'inv', i: 4 })?.e === 'lookdone', 'a Unique look goes onto a Normal item');
  check(normal.rarity === 0 && lookOf(normal).rarity === 2, 'which stays Normal and only looks Unique');
}

// a worn item can take a look, and other players see it
{
  const { sim, player } = newWorld();
  const worn = genItem(8, { base: 'a_helmet', rarity: 1 });
  const liked = genItem(17, { base: 'a_helmet', rarity: 2 });
  player.equip.helmet = worn;
  sim.recalc(player);
  player.inv[0] = liked;
  check(transfer(sim, player, 0, { c: 'eq', i: 'helmet' })?.e === 'lookdone', 'a worn helmet takes a look');
  const seen = sim.snapshot().ents.find(entity => entity.id === player.id);
  check(seen?.ar?.[0] === armourCode(liked), 'other players see the worn piece with it', seen?.ar);
}

// a look already given passes on as it is shown
{
  const first = genItem(2, { base: 'a_boots', rarity: 0 });
  const middle = genItem(10, { base: 'a_boots', rarity: 1 });
  middle.look = takeLook(first);
  const passedOn = takeLook(middle);
  check(passedOn.lvl === first.lvl && passedOn.rarity === 0 && passedOn.name === first.name,
    'a look that was given passes on unchanged');
}

// what is refused, and nothing is lost then
{
  const cases = [
    ['two different kinds', () => [genItem(5, { base: 'a_body' }), genItem(5, { base: 'a_helmet' })], {}],
    ['a potion', () => [genPotion('hp_potion', 1, 1), genItem(5, { base: 'a_body' })], {}],
    ['two items that already look the same', () => {
      const item = genItem(5, { base: 'a_gloves', rarity: 1 });
      return [{ ...item, uid: 'copy-' + item.uid }, item];
    }, {}],
    ['too little gold', () => [genItem(5, { base: 'a_body' }), genItem(15, { base: 'a_body', rarity: 2 })],
      { gold: 1 }],
    ['away from the glamourer', () => [genItem(5, { base: 'a_body' }), genItem(15, { base: 'a_body', rarity: 2 })],
      { away: true }],
  ];
  for (const [what, make, { gold, away }] of cases) {
    const { sim, player } = newWorld();
    const [source, target] = make();
    player.inv[0] = source;
    player.inv[1] = target;
    if (gold != null) player.gold = gold;
    if (away) player.x += 30;
    const goldBefore = player.gold;
    const result = transfer(sim, player, 0, { c: 'inv', i: 1 });
    check(result?.e === 'deny' && player.inv[0] === source && !target.look && player.gold === goldBefore,
      `refused, nothing lost: ${what}`, result?.msg);
  }
}

// a stale message: the bag changed since the window was drawn
{
  const { sim, player } = newWorld();
  player.inv[0] = genItem(5, { base: 'a_body' });
  player.inv[1] = genItem(15, { base: 'a_body', rarity: 2 });
  sim.events.length = 0;
  sim.handle('p1', { t: 'look', from: 0, fromUid: 'someone-else', to: { c: 'inv', i: 1 }, toUid: player.inv[1].uid });
  check(player.inv[0] && !player.inv[1].look, 'an item that moved is never destroyed by mistake');
  sim.handle('p1', { t: 'look', from: 0, fromUid: player.inv[0].uid, to: { c: 'eq', i: '__proto__' } });
  check(player.inv[0], 'a made-up place is ignored');
}

// the price grows with the level and rarity of the item that changes
{
  const low = lookTransferCost(genItem(2, { base: 'a_body', rarity: 0 }));
  const high = lookTransferCost(genItem(20, { base: 'a_body', rarity: 3 }));
  check(low > 0 && high > low * 3, `prices from ${low} to ${high} gold`);
}

console.log(failedCount ? `${failedCount} look check(s) FAILED` : 'all look checks pass');
process.exit(failedCount ? 1 : 0);
