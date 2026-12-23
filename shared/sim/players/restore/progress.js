// A saved character's level, playing time, quests and deeds.
import { DUNGEONS } from '../../../dungeon.js';
import { ACT1, QUESTS, QUEST_VERSION } from '../../../quests.js';
import { restoreRecord } from '../../../records.js';
import { wayById } from '../../../waystones.js';
import { entriesOf, isObject, toNumber, toWholeNumbers } from './read.js';

const MAX_LEVEL = 100;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function restoreProgress(sim, player, save) {
  player.level = toNumber(save.level, 1, 1, MAX_LEVEL);
  player.xp = toNumber(save.xp, 0);
  player.gold = toNumber(save.gold, 0);
  player.kills = toNumber(save.kills, 0);
  player.dry = toNumber(save.dry, 0, 0, 1000);
  if (isObject(save.play)) player.play = readPlayingTime(save.play);
  if (isObject(save.quests)) player.quests = { ...save.quests };
  if (isObject(save.clears)) player.clears = readClears(save.clears);
  player.record = restoreRecord(save.record, player.clears);
  restoreQuestsUnderWay(player, save.qstate);
  if (player.qstate.armoury) sim.restoreArmoury(player, save.qstate.armoury);
  if (isObject(save.flags)) player.flags = readFlags(save.flags);
  if (save.qv !== QUEST_VERSION) catchUpWithStory(player);
  player.qv = QUEST_VERSION;
  lightQuestWaystones(player);
}

// The session that just ended becomes the last one.
function readPlayingTime({ total, days, session, last }) {
  const goodDays = Object.entries(days || {}).filter(([day, seconds]) => DAY.test(day) && Number.isFinite(seconds));
  return {
    total: toNumber(total, 0),
    days: Object.fromEntries(goodDays.map(([day, seconds]) => [day, Math.max(0, seconds)])),
    session: 0,
    last: toNumber(session, 0) || toNumber(last, 0),
  };
}

// How often each dungeon was cleared: the first time pays more.
function readClears(clears) {
  const good = Object.entries(clears).filter(([key, times]) => DUNGEONS[key] && Number.isFinite(times));
  return Object.fromEntries(good.map(([key, times]) => [key, toNumber(times, 0)]));
}

function restoreQuestsUnderWay(player, saved) {
  for (const [id, state] of entriesOf(saved)) {
    if (!QUESTS[id] || player.quests[id] || !isObject(state)) continue;
    player.qstate[id] = {
      s: toNumber(state.s, 0, 0, QUESTS[id].steps.length),
      n: toNumber(state.n, 0),
      got: toWholeNumbers(state.got),
      ...(isObject(state.gave) && { gave: readGiven(state.gave) }),
    };
  }
}

// What its steps have handed over already (Sim.giveStep).
function readGiven({ scrap, gstone, at }) {
  return { scrap: toNumber(scrap, 0), gstone: toNumber(gstone, 0), at: toWholeNumbers(at) };
}

function readFlags({ home, ways }) {
  return {
    home: !!home,
    ways: Array.isArray(ways) ? ways.filter(id => wayById(id) && id !== 'town') : [],
  };
}

// A character from an older questline keeps their house, and every mission below their level counts as done, so they
// pick the story up at their own level. Quests under way start afresh. A lasting bonus is never given away.
function catchUpWithStory(player) {
  player.flags.home = true;
  player.quests = {};
  player.qstate = {};
  for (const id of ACT1) {
    if (QUESTS[id].level < player.level && !QUESTS[id].reward.stats) player.quests[id] = true;
  }
}

// Those who were caught up past a "light the waystone" step never walked up to it.
function lightQuestWaystones(player) {
  for (const id of ACT1) {
    if (!player.quests[id]) continue;
    for (const step of QUESTS[id].steps) {
      if (step.type !== 'way') continue;
      player.flags.ways ||= [];
      if (!player.flags.ways.includes(step.id)) player.flags.ways.push(step.id);
    }
  }
}
