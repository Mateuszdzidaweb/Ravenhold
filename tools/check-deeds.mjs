// npm run check:deeds — the side quests that only count (shared/deeds.js) and the record behind the statistics
// (shared/records.js): what counts and what doesn't, alone and in a party, being paid, saving, and damaged or old
// saves.
import { Sim, TICK } from '../shared/sim.js';
import { DEEDS } from '../shared/deeds.js';
import { QUESTS, questState } from '../shared/quests.js';
import { newRecord, restoreRecord } from '../shared/records.js';
import { announceDeed, isWorthLogging } from '../src/game/deed-notes.js';

let failedCount = 0;

function check(passed, what, details = '') {
  console.log(`${passed ? 'ok  ' : 'FAIL'} ${what}${details !== '' && !passed ? `  (${details})` : ''}`);
  if (!passed) failedCount++;
}

const countOf = (player, id) => player.qstate[id]?.n;

const finishQuests = (player, ids) =>
  ids.forEach(id => {
    player.quests[id] = true;
  });

// A world with one player of that level, who has done the quests that let the first deeds start.
function newWorld({ level = 16, cls = 'archer' } = {}) {
  const sim = new Sim();
  const player = addPlayer(sim, 'p1', { level, cls });
  return { sim, player };
}

function addPlayer(sim, id, { level, cls }) {
  const player = sim.addPlayer(id, `Hero ${id}`, 0, cls, null);
  sim.attachStash(player, `g:${id}`, null);
  player.level = level;
  sim.recalc(player);
  finishQuests(player, ['landfall', 'firstskill', 'provisions', 'stones', 'deep']);
  player.qstate = {};
  sim.autoQuests(player);
  return player;
}

function spawn(sim, kind, player) {
  return sim.spawnEnemy({ kind, x: player.x + 2, z: player.z, lvl: [1, 1] }, 'town');
}

function kill(sim, creature, player) {
  creature.armor = 0;
  sim.damage(creature, 1e9, player, false, 'atk');
}

function openSomeChest(sim, player) {
  if (![...sim.chests.values()].some(chest => !chest.open)) sim.placeWildChest();
  const chest = [...sim.chests.values()].find(candidate => !candidate.open);
  for (const creature of sim.ents.values()) {
    if (creature.kind !== 'player' && Math.hypot(creature.x - chest.x, creature.z - chest.z) < 20) {
      sim.ents.delete(creature.id);
    }
  }
  sim.openChest(player, chest);
}

function clearDungeon(sim, player, key) {
  sim.enterDungeon(player, key);
  const dungeon = sim.dungeons.get(player.dg);
  sim.wakeBoss(dungeon, false);
  kill(sim, dungeon.boss, player);
  return dungeon;
}

function checkStarting() {
  const { sim, player } = newWorld({ level: 4 });
  check(questState(player, 'cull1') === 'active', 'the first deed starts by itself');
  check(questState(player, 'hoard1') === 'locked', 'a deed waits for its level');

  player.level = 5;
  sim.autoQuests(player);
  check(questState(player, 'hoard1') === 'active', 'it starts once that level is reached');

  player.level = 20;
  sim.autoQuests(player);
  check(questState(player, 'cull2') === 'locked', 'the next step waits for the one before it');

  for (const [id, deed] of Object.entries(DEEDS)) {
    const { xp, gold, items } = deed.reward;
    check(
      QUESTS[id] === deed && QUESTS[deed.after] && xp > 0 && gold > 0 && items.length > 0,
      `${id}: part of Act 1, after a real quest, pays experience, gold and an item`,
    );
  }
}

function checkKills() {
  const { sim, player } = newWorld();
  kill(sim, spawn(sim, 'wolf', player), player);
  kill(sim, spawn(sim, 'zombie', player), player);
  check(countOf(player, 'cull1') === 2 && player.kills === 2, 'any kind of monster counts', countOf(player, 'cull1'));

  kill(sim, spawn(sim, 'captain', player), player);
  check(player.record.elites === 1 && player.record.bosses === 0, 'an elite is counted as one');

  kill(sim, spawn(sim, 'crystal_pillar', player), player);
  check(countOf(player, 'cull1') === 3 && player.kills === 3, 'a crystal pillar is not a monster');

  kill(sim, spawn(sim, 'rift_stone', player), player);
  check(countOf(player, 'cull1') === 3 && player.kills === 3, 'nor is a Rift Stone');
  check(countOf(player, 'rift1') === 1 && player.record.stones === 1, 'a Rift Stone counts as a stone');
}

function checkParty() {
  const { sim, player } = newWorld();
  const friend = addPlayer(sim, 'p2', { level: 16, cls: 'warrior' });
  Object.assign(friend, { x: player.x, z: player.z });
  sim.partyOf = () => ['p1', 'p2'];

  kill(sim, spawn(sim, 'wolf', player), player);
  check(countOf(friend, 'cull1') === 1, "a party member's kill counts for your deed");
  check(friend.kills === 0 && player.kills === 1, "but only the killer's record counts it");

  const dungeon = clearDungeon(sim, player, 'cave');
  check(friend.record.dungeons === 0 && player.record.dungeons === 1, 'a dungeon counts only for those inside it');
  sim.joinCopy(friend, dungeon);
  check(!countOf(friend, 'delver') && friend.record.dungeons === 0, 'walking into a cleared one does not count');
}

function checkChests() {
  const { sim, player } = newWorld();
  openSomeChest(sim, player);
  check(countOf(player, 'hoard1') === 1 && player.record.chests === 1, 'an opened chest counts');

  sim.enterDungeon(player, 'cave');
  const chest = [...sim.chests.values()].find(candidate => candidate.dg === player.dg);
  for (const creature of sim.ents.values()) {
    if (creature.dg === player.dg && creature !== player) sim.ents.delete(creature.id);
  }
  sim.openChest(player, chest);
  check(countOf(player, 'hoard1') === 2 && player.record.chests === 2, 'one in a dungeon too');
}

function checkDungeons() {
  const { sim, player } = newWorld({ level: 18 });
  clearDungeon(sim, player, 'cave');
  check(
    countOf(player, 'delver') === 1 && player.record.dungeons === 1 && player.record.bosses === 1,
    'a cleared dungeon counts',
  );

  sim.dungeonProgress(player);
  sim.onStep(player, 'delver');
  check(countOf(player, 'delver') === 1, 'and only once');

  sim.leaveDungeon(player);
  clearDungeon(sim, player, 'glacier');
  check(countOf(player, 'delver') === 2, 'the other dungeon counts as well', countOf(player, 'delver'));

  sim.leaveDungeon(player);
  clearDungeon(sim, player, 'cave');
  check(player.quests.delver === true, 'the third clear completes the deed');
}

function checkReward() {
  const { sim, player } = newWorld({ level: 9 });
  player.qstate.cull1.n = QUESTS.cull1.steps[0].goal - 1;
  const goldBefore = player.gold;
  kill(sim, spawn(sim, 'wolf', player), player);

  const { reward } = QUESTS.cull1;
  const gloves = player.inv.find(item => item?.slot === 'gloves');
  check(player.quests.cull1 === true && !player.qstate.cull1, 'reaching the number completes the deed at once');
  check(player.gold === goldBefore + reward.gold, 'it pays its gold', player.gold - goldBefore);
  check(gloves?.rarity === 1, 'and its item, with nobody to visit');
  check(questState(player, 'cull2') === 'active' && countOf(player, 'cull2') === 0, 'the next one starts from 0');
}

function checkFullBag() {
  const { sim, player } = newWorld({ level: 9 });
  player.qstate.cull1.n = QUESTS.cull1.steps[0].goal - 1;
  player.inv = player.inv.map(() => ({ uid: 'x', slot: 'body', base: 'a_body', name: 'Filler', rarity: 0, lvl: 1 }));
  kill(sim, spawn(sim, 'wolf', player), player);
  const isOnGround = [...sim.loot.values()].some(drop => drop.own === 'p1' && drop.item?.slot === 'gloves');
  check(isOnGround, 'with a full bag the item lands at your feet');
}

function checkSaving() {
  const { sim, player } = newWorld();
  kill(sim, spawn(sim, 'wolf', player), player);
  openSomeChest(sim, player);
  sim.damage(player, 1e9, spawn(sim, 'wolf', player), false, 'atk');
  check(player.record.deaths === 1, 'a death is counted');

  const save = JSON.parse(JSON.stringify(sim.serialize(player)));
  const back = new Sim().addPlayer('p1', '', 0, '', save);
  check(
    JSON.stringify(back.record) === JSON.stringify(player.record) && back.kills === 1,
    'the record comes back with the save',
  );
  check(countOf(back, 'cull1') === 1 && countOf(back, 'hoard1') === 1, 'and so do the deeds under way');

  delete save.record;
  const old = new Sim().addPlayer('p1', '', 0, '', { ...save, clears: { glacier: 2 } });
  check(
    old.kills === 1 && old.record.dungeons === 2 && old.record.chests === 0,
    'a save from before the record keeps its kills and the dungeon clears it knew of',
  );
}

function checkDamagedRecords() {
  const empty = JSON.stringify(newRecord());
  for (const damaged of [undefined, null, 7, 'x', [], {}, { chests: 'many', stones: NaN, deaths: null }]) {
    check(JSON.stringify(restoreRecord(damaged)) === empty, `a record of ${JSON.stringify(damaged)} starts at 0`);
  }
  const record = restoreRecord({ chests: -5, stones: 2.9, bosses: 1e300, extra: 4 });
  check(
    record.chests === 0 && record.stones === 2 && record.bosses === 1e9 && !('extra' in record),
    'numbers out of range are brought back into it',
    JSON.stringify(record),
  );
}

function checkMessages() {
  const linesFor = goal =>
    Array.from({ length: goal }, (_, i) => i + 1).filter(count => isWorthLogging(count, goal)).length;
  check(linesFor(5) === 4, 'a goal of 5 gets a line for each step before the last', linesFor(5));
  check(linesFor(300) <= 10 && linesFor(300) >= 5, 'a goal of 300 gets about ten lines', linesFor(300));
}

// Several deeds starting together share one message, after the one for the quest that let them start.
async function checkAnnouncement() {
  const shown = [];
  const toast = text => shown.push(text);
  announceDeed(toast, 'cull1');
  announceDeed(toast, 'hoard1');
  check(shown.length === 0, 'the message waits for the one before it');
  await new Promise(resolve => setTimeout(resolve, 2800));
  check(
    shown.length === 1 && shown[0].includes('Fewer Teeth') && shown[0].includes('Finders, Keepers'),
    'two deeds share one message',
    shown.join(' | '),
  );
}

// A world goes on ticking with every deed under way.
function checkTicking() {
  const { sim, player } = newWorld();
  for (let index = 0; index < 20; index++) {
    sim.tick(TICK);
  }
  const me = sim.privateFor(player.id);
  check(me.record.chests === 0 && me.kills === 0 && Number.isFinite(me.played), 'the player is sent their record');
}

checkStarting();
checkKills();
checkParty();
checkChests();
checkDungeons();
checkReward();
checkFullBag();
checkSaving();
checkDamagedRecords();
checkMessages();
checkTicking();
await checkAnnouncement();

console.log(failedCount === 0 ? 'deeds and records are fine' : `${failedCount} failed`);
if (failedCount > 0) process.exitCode = 1;
