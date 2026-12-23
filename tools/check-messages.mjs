// npm run check:messages — whatever a player's messages say, they change nothing but that player's own game: hostile
// names ('__proto__'), places that don't exist and values of the wrong kind, thousands of them.
import { isLocked } from '../shared/item-lock.js';
import { genItem } from '../shared/items.js';
import { QUESTS } from '../shared/quests.js';
import { Sim } from '../shared/sim.js';
import { INV_SIZE } from '../shared/sim/character.js';
import { VENDORS } from '../shared/world.js';

const MESSAGES = 60000;
const NEW_WORLD_EVERY = 3000; // messages
const MOVE_EVERY = 40;

const TYPES = [
  ...['questaccept', 'quest', 'talk', 'arms', 'tut', 'gather', 'pvp', 'bind', 'look', 'bounty', 'trade', 'book', 'gem'],
  ...['learn', 'passive', 'unpassive', 'respec', 'path', 'potion', 'roll', 'move', 'attack', 'portal', 'townportal'],
  ...['way', 'pickup', 'chest', 'cast', 'interact', 'brazier', 'inv', 'inv', 'inv', 'inv', 'inv', 'inv'],
];
const OPS = {
  inv: [
    ...['move', 'stone', 'deposit', 'withdraw', 'stashTab', 'equip', 'unequip', 'lock', 'drop', 'sell', 'forge'],
    ...['salvage', 'salvageAll', 'salvageList', 'reroll', 'buy'],
  ],
  gem: ['trade', 'socket', 'set', 'unset'],
  trade: ['ask', 'accept', 'put', 'take', 'gold', 'ok', 'cancel'],
  bounty: ['take', 'drop', 'claim'],
};
const FIELDS = ['a', 'b', 'i', 'k', 's', 'id', 'to', 'from', 'x', 'z', 'slot', 'uid', 'key', 'el', 'lvl', 'npc', 'q'];
const MORE_FIELDS = ['uids', 'list', 'tab', 'on', 'attr', 'route', 'n', 'kind'];
const NAMES = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'length', 'push', 'at'];
const PLACES = [
  { c: 'inv', i: 0 },
  { c: 'inv', i: 0.5 },
  { c: 'inv', i: 39 },
  { c: 'inv', i: 40 },
  { c: 'inv', i: 'length' },
  { c: 'eq', i: 'weapon' },
  { c: 'eq', i: '__proto__' },
  { c: 'st', t: 0, i: 0 },
  { c: 'st', t: '__proto__', i: 0 },
];
const VALUES = [...NAMES, ...PLACES, -1, 0, 1, 5, 0.5, 1e9, '0', '', null, true, {}, [], [0, 1, 2]];

let failedCount = 0;
let seed = 9; // the same messages every time

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

function random() {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
}

const pick = list => list[Math.floor(random() * list.length)];

function createWorld() {
  const sim = new Sim();
  for (const id of ['hostile', 'other']) {
    const player = sim.addPlayer(id, id, 0, 'archer');
    Object.assign(player, { gold: 1e6, level: 40, skillPts: 20, passivePts: 30, mats: { scrap: 999, gstone: 999 } });
    for (let index = 4; index < 20; index++) {
      player.inv[index] = genItem(5, {});
    }
    sim.attachStash(player, `a:${id}`, null);
  }
  return sim;
}

function createMessage() {
  const type = pick(TYPES);
  const message = { t: type, v: pick(VENDORS).id };
  if (OPS[type]) message.op = pick(OPS[type]);
  for (const field of [...FIELDS, ...MORE_FIELDS]) {
    if (random() < 0.4) message[field] = pick(VALUES);
  }
  return message;
}

function moveSomewhere(player) {
  const { x, z } = pick(VENDORS);
  const place = random() < 0.3 ? { zone: 'home~1', x: 0, z: 0 } : { zone: 'town', x, z };
  Object.assign(player, place, { hp: player.maxHp, roll: null, leap: null, dg: null });
}

// What is wrong with the world after a message, or null.
function findDamage(sim, otherBefore) {
  const { inv, equip, skills, gold } = sim.ents.get('hostile');
  if (Object.keys(Object.prototype).length || Object.keys(Array.prototype).length) return 'every object has changed';
  if (inv.some(item => item === Object.prototype)) return 'a shared object in the bag';
  const junk = inv.find(item => item !== null && !item?.uid);
  if (junk !== undefined) return `something that is no item in the bag: ${String(junk).slice(0, 20)}`;
  if (Object.keys(inv).length !== INV_SIZE) return 'an item outside the bag';
  for (const own of [equip, skills]) {
    if (Object.getPrototypeOf(own) !== Object.prototype) return 'gear or skills made of something else';
  }
  if (!(gold >= 0 && gold < Infinity)) return `gold is ${gold}`;
  return describeOther(sim) === otherBefore ? null : 'another player has changed';
}

function describeOther(sim) {
  const { inv, equip, gold, skills } = sim.ents.get('other');
  return JSON.stringify([inv, equip, gold, skills]);
}

function checkManyMessages() {
  const problems = new Set();
  let sim;
  let other;
  for (let count = 0; count < MESSAGES; count++) {
    if (count % NEW_WORLD_EVERY === 0) {
      sim = createWorld();
      other = describeOther(sim);
    }
    if (count % MOVE_EVERY === 0) moveSomewhere(sim.ents.get('hostile'));
    const message = createMessage();
    let problem;
    try {
      sim.handle('hostile', message);
      problem = findDamage(sim, other);
    } catch (error) {
      problem = `throws: ${error.message}`;
    }
    if (!problem) continue;
    problems.add(`${message.t} ${message.op || ''}: ${problem}`);
    sim = createWorld();
    other = describeOther(sim);
  }
  check(problems.size === 0, `${MESSAGES} hostile messages do no harm`, [...problems].slice(0, 10).join('; '));
}

function checkLockingEveryone() {
  const sim = createWorld();
  const { inv } = sim.ents.get('hostile');
  sim.handle('hostile', { t: 'inv', op: 'unequip', slot: '__proto__' });
  for (let i = 0; i < inv.length; i++) {
    sim.handle('hostile', { t: 'inv', op: 'lock', a: { c: 'inv', i }, on: true });
  }
  const isHarmed = isLocked(sim.ents.get('other').equip.weapon);
  delete Object.prototype.locked;
  check(!isHarmed, "one player can't lock another's items");
}

function checkOrdinaryMessages() {
  const sim = createWorld();
  const player = sim.ents.get('hostile');
  const bow = player.equip.weapon;
  sim.handle('hostile', { t: 'inv', op: 'unequip', slot: 'weapon' });
  check(player.inv.includes(bow) && !player.equip.weapon, 'a weapon can still be taken off');
  sim.events.length = 0;
  sim.handle('hostile', { t: 'chat', text: 'constructor' });
  check(sim.events.some(event => event.e === 'chat'), 'any word can still be said in the chat');
}

function checkSameThingTwice() {
  const sim = createWorld();
  const player = sim.ents.get('hostile');
  const step = QUESTS.cargo.steps.findIndex(({ type }) => type === 'collect');
  player.quests.cargo = 'active';
  player.qstate.cargo = { s: step, n: 0, got: [] };
  [player.x, player.z] = QUESTS.cargo.steps[step].spots[0];
  for (const i of [0, 0, '0', [0], [0], ['0']]) {
    sim.handle('hostile', { t: 'gather', q: 'cargo', i });
  }
  const { n: count } = player.qstate.cargo;
  check(count === 1, 'one crate counts once, however it is asked for', count);
}

function checkBadRoll() {
  const sim = createWorld();
  const player = sim.ents.get('hostile');
  sim.handle('hostile', { t: 'roll', x: 'nowhere', z: null });
  check(Number.isFinite(player.rot) && !player.roll, 'a roll to nowhere is no roll', player.rot);
}

function checkOddNames() {
  const name = new Sim().addPlayer('odd', '\u202eevil\u200b\n\u2067x', 0, 'archer').name;
  check(name === 'evilx', 'a name holds nothing hidden', JSON.stringify(name));
}

function checkOddSockets() {
  const sim = createWorld();
  for (const k of ['length', 'push', 'at', -1, 0.5, [0]]) {
    sim.handle('hostile', { t: 'gem', op: 'unset', s: 'power', k });
  }
  const junk = sim.ents.get('hostile').inv.filter(item => item && !item.uid);
  check(!junk.length, 'nothing but a gem comes out of a socket', junk.map(String).join());
}

checkOddSockets();
checkSameThingTwice();
checkBadRoll();
checkOddNames();
checkLockingEveryone();
checkOrdinaryMessages();
checkManyMessages();
console.log(failedCount ? `${failedCount} failed` : 'all good');
process.exit(failedCount ? 1 : 0);
