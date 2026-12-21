// npm run check:armoury — the quest "An Empty Armoury" (shared/armoury.js, shared/sim/armoury.js): what counts, what is
// never taken, the limits per type, what armed creatures carry, the bonus for good, and what a save keeps.
import {
  ARMS,
  ARMS_GOAL,
  WANTED_PER_TYPE,
  armsHanded,
  armsToHand,
  armsTypeOf,
  carriedArms,
  groupHanded,
} from '../shared/armoury.js';
import { BASES, genItem, genPotion } from '../shared/items.js';
import { QUESTS, QUEST_NPCS, lastingStats, npcQuests, questState, stepGoal } from '../shared/quests.js';
import { Sim } from '../shared/sim.js';
import { questTargets } from '../shared/world.js';
import { lastingRewards, objective } from './quest-text.mjs';

const WALKING_PACE = 2.85;
let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

// A world with one player beside Captain Hale, who has taken the quest and carries nothing.
function newWorld(cls = 'archer', save = null) {
  const sim = new Sim();
  const player = sim.addPlayer('p1', 'Hero', 0, cls, save);
  if (!save) {
    player.level = 6;
    player.quests = { provisions: true };
    player.qstate = {};
    player.inv = player.inv.map(() => null);
  }
  standByHale(player);
  if (!save) sim.handle('p1', { t: 'questaccept', id: 'armoury' });
  return { sim, player };
}

function standByHale(player) {
  player.zone = 'town';
  player.x = QUEST_NPCS.hale.x + 1;
  player.z = QUEST_NPCS.hale.z;
}

function carry(player, items) {
  player.inv = player.inv.map((_, index) => items[index] || null);
}

function pieces(type, count, options = {}) {
  return Array.from({ length: count }, () => genItem(6, { rarity: 0, base: type, ...options }));
}

const carried = player => player.inv.filter(Boolean);
const giveAll = (sim, player) => sim.handle('p1', { t: 'arms', uids: carried(player).map(item => item.uid) });
const countOf = player => player.qstate.armoury?.n;

function fillArmoury(sim, player) {
  for (const { type } of ARMS) {
    carry(player, pieces(type, WANTED_PER_TYPE));
    giveAll(sim, player);
  }
}

{
  const weapons = ARMS.filter(arms => arms.group === 'weapons');
  const step = QUESTS.armoury.steps[0];
  check(weapons.length * WANTED_PER_TYPE === 50 && ARMS_GOAL === 100, 'fifty weapons and fifty pieces of armour');
  check(stepGoal(step) === ARMS_GOAL && objective(step).includes('bows'), 'the quest asks for them and names them');
  check(
    ARMS.every(arms => BASES[arms.type]),
    'every type is one that exists',
  );
  check(lastingRewards(QUESTS.armoury.reward)[0] === '+5% Movement Speed, for good', 'the reward is named in words');
}

{
  const unforged = genItem(6, { rarity: 1, base: 'bow' });
  check(armsTypeOf(unforged) === 'bow', 'a Rare counts');
  check(armsTypeOf(genItem(6, { rarity: 0, base: 'a_helmet' })) === 'helmet', 'a hood counts as a helmet');
  check(armsTypeOf({ ...unforged, up: 1 }) === null, 'a forged piece is not taken');
  check(armsTypeOf({ ...unforged, set: 'any' }) === null, 'a set piece is not taken');
  const fineBows = [2, 3].map(rarity => genItem(6, { rarity, base: 'bow' }));
  check(armsTypeOf(fineBows[0]) === 'bow', 'a Unique is eligible');
  check(armsTypeOf(fineBows[1]) === null, 'a Legendary stays protected');
  const others = ['ring', 'amulet', 'belt'].map(base => genItem(6, { rarity: 0, base }));
  check(
    [...others, genPotion('hp_potion', 1, 1), null].every(item => armsTypeOf(item) === null),
    'nor anything else',
  );
}

{
  const { sim, player } = newWorld();
  check(questState(player, 'armoury') === 'active', 'Captain Hale gives the quest');
  check(
    npcQuests(player, 'hale').some(quest => quest.kind === 'arms'),
    'and takes the pieces',
  );
  check(!questTargets(player).some(target => target.q === 'armoury'), 'no marker while you carry nothing');

  const worn = player.equip.weapon;
  carry(player, [...pieces('bow', 3), genItem(6, { rarity: 3, base: 'bow' }), ...pieces('ring', 1)]);
  check(
    questTargets(player).some(target => target.q === 'armoury'),
    'a marker on her once you do',
  );
  sim.handle('p1', { t: 'arms', uids: [player.inv[0].uid] });
  check(countOf(player) === 1 && carried(player).length === 4, 'only the chosen piece is taken');
  giveAll(sim, player);
  check(countOf(player) === 3 && carried(player).length === 2, 'the Legendary and the ring stay in the bag');
  sim.handle('p1', { t: 'arms', uids: [worn.uid] });
  check(player.equip.weapon === worn && countOf(player) === 3, 'worn gear is never taken');

  carry(player, pieces('bow', 12));
  giveAll(sim, player);
  check(armsHanded(player).bow === WANTED_PER_TYPE && carried(player).length === 5, 'never more than ten of a type');
}

{
  const { sim, player } = newWorld();
  const [bow] = pieces('bow', 1);
  carry(player, [bow]);
  const badLists = [undefined, null, 'x', 7, {}, [null], [{}], [['x']], ['__proto__'], Array(5000).fill('x')];
  for (const uids of badLists) {
    sim.handle('p1', { t: 'arms', uids });
  }
  check(countOf(player) === 0 && player.inv[0] === bow, 'a message that makes no sense changes nothing');
  sim.handle('p1', { t: 'arms', uids: [bow.uid, bow.uid, bow.uid] });
  check(countOf(player) === 1, 'naming a piece three times hands it over once');

  carry(player, pieces('bow', 1));
  player.x += 30;
  giveAll(sim, player);
  check(countOf(player) === 1, 'nothing is taken from far away');
}

{
  const { sim, player } = newWorld();
  delete player.qstate.armoury;
  carry(player, pieces('bow', 2));
  giveAll(sim, player);
  check(carried(player).length === 2 && armsToHand(player).length === 0, 'nothing is taken without the quest');
  check(carriedArms(player, { kind: 'bandit', level: 5 }) === null, 'and nothing more drops');
}

for (const cls of ['archer', 'warrior']) {
  const { sim, player } = newWorld(cls);
  const found = Array.from({ length: 2000 }, () => carriedArms(player, { kind: 'bandit', level: 5 })).filter(Boolean);
  const types = new Set(found.map(armsTypeOf));
  check(types.size === ARMS.length && !types.has(null), `raiders carry every type for the ${cls}`);
  check(found.length > 300 && found.length < 500, 'about one raider in five carries a piece', found.length);
  check(carriedArms(player, { kind: 'wolf', level: 5 }) === null, 'a wolf carries none');

  player.qstate.armoury.arms = Object.fromEntries(ARMS.map(({ type }) => [type, WANTED_PER_TYPE]));
  player.qstate.armoury.arms.hammer = WANTED_PER_TYPE - 2;
  const missing = Array.from({ length: 200 }, () => carriedArms(player, { kind: 'bandit', level: 5 })).filter(Boolean);
  check(missing.length > 0 && missing.every(item => item.base === 'hammer'), 'only what is still missing drops');
  carry(player, pieces('hammer', 2));
  const more = Array.from({ length: 200 }, () => carriedArms(player, { kind: 'bandit', level: 5 })).filter(Boolean);
  check(more.length === 0, 'what is in the bag counts as found');
  check(sim.armouryLoot(player, { kind: 'bandit', level: 5, def: { noLoot: true } }).length === 0, 'no loot, no arms');
}

{
  const { sim, player } = newWorld();
  let dropped = 0;
  for (let index = 0; index < 60; index++) {
    const raider = sim.spawnEnemy({ kind: 'bandit', x: player.x + 2, z: player.z, lvl: [1, 1] }, 'town');
    raider.armor = 0;
    sim.damage(raider, 1e9, player, false, 'atk');
    dropped += [...sim.loot.values()].filter(drop => drop.own === 'p1' && armsTypeOf(drop.item)).length;
    sim.loot.clear();
  }
  check(dropped > 5, 'killing raiders leaves pieces on the ground, for you alone', dropped);
}

{
  const { sim, player } = newWorld();
  sim.recalc(player);
  const paceBefore = player.S.ms;
  const { level, gold } = player;
  fillArmoury(sim, player);
  check(questState(player, 'armoury') === 'ready', 'a hundred pieces finish the work');
  check(npcQuests(player, 'hale')[0].kind === 'turnin', 'Captain Hale has the reward');
  check(player.S.ms === paceBefore, 'no bonus before the reward is claimed');

  sim.handle('p1', { t: 'quest', id: 'armoury' });
  const fasterPace = +(WALKING_PACE * 1.05).toFixed(2);
  check(paceBefore === WALKING_PACE && player.S.ms === fasterPace, 'then you are 5% faster', player.S.ms);
  check((player.level > level || player.xp > 0) && player.gold === gold, 'and have the experience');
  sim.handle('p1', { t: 'quest', id: 'armoury' });
  sim.recalc(player);
  check(
    lastingStats(player).msPct === 5 && player.S.ms === fasterPace,
    'claiming it twice changes nothing',
    player.S.ms,
  );

  const again = newWorld('archer', JSON.parse(JSON.stringify(sim.serialize(player)))).player;
  check(again.S.ms === fasterPace, 'the bonus is still there after logging in again', again.S.ms);
}

{
  const { sim, player } = newWorld();
  carry(player, [...pieces('bow', 4), ...pieces('shield', 3)]);
  giveAll(sim, player);
  const saved = JSON.parse(JSON.stringify(sim.serialize(player)));
  const again = newWorld('archer', saved).player;
  check(countOf(again) === 7 && groupHanded(again, 'weapons') === 4, 'what was handed over is kept in the save');

  saved.qstate.armoury = { s: 0, n: 99, arms: { bow: 500, shield: 'x', helmet: -3, nonsense: 10 } };
  const repaired = newWorld('archer', saved).player;
  check(
    countOf(repaired) === WANTED_PER_TYPE && Object.keys(armsHanded(repaired)).join() === 'bow',
    'a damaged save is put right',
    JSON.stringify(repaired.qstate.armoury),
  );

  const old = newWorld('archer', { ...saved, level: 15, qv: 1 }).player;
  check(!old.quests.armoury && old.quests.barn, 'an old character has the quest still to do, not its bonus for free');
}

console.log(failedCount === 0 ? 'the armoury is fine' : `${failedCount} failed`);
process.exit(failedCount === 0 ? 0 : 1);
