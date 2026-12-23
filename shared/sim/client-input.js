// What a client asks for, message by message (`t` says which). The client only asks: everything is checked here or in
// the part of the Sim it is passed on to. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the
// Sim).
import { CHEST_RULES } from '../chests.js';
import { DUNGEONS, baseZone } from '../dungeon.js';
import { QUESTS, QUEST_NPCS, hasHome, questState, stepOf } from '../quests.js';
import { PORTALS } from '../world.js';
import { BAR_KEYS } from './character.js';
import { dist } from './maths.js';
import { runCommand } from './test-commands.js';

// The longest message, and how many a player may send in so many seconds.
const CHAT = { length: 160, count: 5, seconds: 8 };
// Distances in metres.
const NPC_REACH = 5;
const GATHER_REACH = 2.5;
const BRAZIER_REACH = 2.2;
const NO_WAY_AFTER = 2; // a walk at least this long that finds no path
// What only the client sees of the controls tutorial.
const TUTORIAL_STEPS = ['hold', 'zoom', 'turn', 'map', 'journal'];

// Even while dead.
const ANY_TIME = {
  chat: say,
  questaccept: acceptQuest,
  quest: handInQuest,
  talk: talkTo,
  arms: handOverArms,
  tut: passTutorialStep,
  gather: gatherQuestItem,
  pvp: setPvp,
  bind: bindSkill,
  dev: runTestCommand,
  look: (sim, player, message) => sim.transferLook(player, message),
  bounty: (sim, player, message) => sim.bountyOp(player, message),
  inv: (sim, player, message) => sim.invOp(player, message),
  trade: (sim, player, message) => sim.tradeOp(player, message),
  book: (sim, player, message) => sim.readBook(player, message.s),
  gem: (sim, player, message) => sim.gemOp(player, message),
  learn: (sim, player, message) => sim.learn(player, message.s),
  passive: (sim, player, message) => sim.allocPassive(player, message),
  unpassive: (sim, player, message) => sim.refundPassive(player, message),
  respec: (sim, player) => sim.resetSkills(player),
  path: (sim, player, message) => sim.pickPath(player, message.lvl, message.el),
};

const WHILE_ALIVE = {
  potion: (sim, player, message) => sim.drink(player, message.kind === 'mp' ? 'mp_potion' : 'hp_potion'),
  roll,
};

// Not in the middle of a roll or a leap: those are seen through.
const WHILE_ON_FOOT = {
  move: walkTo,
  attack,
  portal: goToPortal,
  townportal: (sim, player) => sim.startTownPortal(player),
  way: travelByWaystone,
  pickup: goToLoot,
  chest: goToChest,
  cast,
  interact: lightNearbyBrazier,
  brazier: goToBrazier,
};

export class ClientInputPart {
  handle(id, message) {
    const player = this.ents.get(id);
    if (!player || player.kind !== 'player') return;
    const { t: type } = message;
    if (type !== 'chat' && hasSharedName(message)) return;
    let handler = own(ANY_TIME, type);
    if (!handler && player.hp > 0) handler = own(WHILE_ALIVE, type);
    if (!handler && player.hp > 0 && !player.roll && !player.leap) handler = own(WHILE_ON_FOOT, type);
    handler?.(this, player, message);
  }
}

// Names every object has ('__proto__', 'constructor'). Taken for a slot's or a skill's, one would lead to what all
// objects share, and a change there would be a change for every player.
const SHARED_NAMES = new Set(Object.getOwnPropertyNames(Object.prototype));

function hasSharedName(value) {
  if (typeof value === 'string') return SHARED_NAMES.has(value);
  return !!value && typeof value === 'object' && Object.values(value).some(hasSharedName);
}

// What a message names is looked up only among an object's own keys: '__proto__' or 'constructor' must find nothing.
function own(table, key) {
  return typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : undefined;
}

const deny = (sim, player, msg) => sim.events.push({ e: 'deny', id: player.id, msg });

// ---------------------------------------------------------------- talking

// Everyone reads it in the log, and those nearby over the player's head.
function say(sim, player, message) {
  const text = cleanText(message.text);
  if (!text) return;
  const sentAt = (player.chatT ||= []);
  while (sentAt.length && sentAt[0] < sim.time - CHAT.seconds) {
    sentAt.shift();
  }
  if (sentAt.length >= CHAT.count) {
    deny(sim, player, 'You are sending messages too fast');
    return;
  }
  sentAt.push(sim.time);
  sim.events.push({ e: 'chat', id: player.id, text });
}

// Without control characters, or those that turn or hide text.
function cleanText(text) {
  return String(text || '')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, CHAT.length);
}

// ---------------------------------------------------------------- quests

function isNearNpc(player, npcId) {
  const npc = own(QUEST_NPCS, npcId);
  return !!npc && player.zone === 'town' && dist(player, npc) < NPC_REACH;
}

function acceptQuest(sim, player, { id }) {
  const quest = own(QUESTS, id);
  if (!quest || quest.auto || questState(player, id) !== 'offer') return;
  if (isNearNpc(player, quest.from)) sim.startQuest(player, id);
}

function handInQuest(sim, player, { id }) {
  const quest = own(QUESTS, id);
  if (!quest?.to || questState(player, id) !== 'ready') return;
  if (isNearNpc(player, quest.to)) sim.completeQuest(player, id);
}

function talkTo(sim, player, { npc }) {
  if (isNearNpc(player, npc)) sim.qEvent(player, 'talk', { npc });
}

function handOverArms(sim, player, { uids }) {
  if (isNearNpc(player, QUESTS.armoury.to)) sim.handOverArms(player, uids);
}

function passTutorialStep(sim, player, { k }) {
  if (TUTORIAL_STEPS.includes(k)) sim.qEvent(player, 'tut', { k });
}

// A quest item lying in the world: in town or, for a step with a zone of its own, there.
function gatherQuestItem(sim, player, { q: questId, i: index }) {
  const state = own(player.qstate, questId);
  const step = state && stepOf(player, questId);
  const spot = step?.type === 'collect' && step.spots[index];
  if (!spot || state.got.includes(index)) return;
  if (baseZone(player.zone) !== (step.zone || 'town')) return;
  if (Math.hypot(player.x - spot[0], player.z - spot[1]) > GATHER_REACH) return;
  state.got.push(index);
  sim.events.push({ e: 'gather', id: player.id, q: questId, i: index, s: state.s, item: step.item });
  sim.qAdvance(player, questId, 1);
}

// ---------------------------------------------------------------- settings

function setPvp(sim, player, { on }) {
  player.pvp = !!on;
  player.dirty = true;
  sim.events.push({ e: 'pvp', id: player.id, on: player.pvp });
}

// A skill is on one key at a time. No skill clears the key.
function bindSkill(sim, player, { key, s: skill }) {
  if (!BAR_KEYS.includes(key) || (skill !== null && !own(player.skills, skill))) return;
  for (const barKey of BAR_KEYS) {
    if (skill && player.bar[barKey] === skill) player.bar[barKey] = null;
  }
  player.bar[key] = skill;
  player.dirty = true;
  if (skill) sim.qEvent(player, 'bind');
}

// Only on a server started with RAVENHOLD_DEV=1. A mistyped command must not take the server down.
function runTestCommand(sim, player, message) {
  if (!sim.dev) return;
  try {
    runCommand(sim, player, message);
  } catch (error) {
    deny(sim, player, `Test command failed: ${error.message}`);
  }
}

// ---------------------------------------------------------------- moving and fighting

function roll(sim, player, { x, z }) {
  if (player.tpCast > 0) sim.cancelTownPortal(player);
  sim.startRoll(player, +x, +z);
  if (player.roll) sim.qEvent(player, 'tut', { k: 'roll' });
}

// They drop what they were on their way to do.
function dropErrands(sim, player) {
  Object.assign(player, {
    target: null,
    skill: null,
    skillPos: null,
    portal: null,
    pickup: null,
    chest: null,
    brz: null,
  });
  if (player.tpCast > 0) sim.cancelTownPortal(player);
}

function walkTo(sim, player, message) {
  const spot = { x: +message.x, z: +message.z };
  dropErrands(sim, player);
  sim.pathTo(player, spot.x, spot.z);
  // No way there: if a gate is shut, they are told what opens it.
  if (!player.path.length && dist(spot, player) > NO_WAY_AFTER) sim.gateHint(player, true);
}

function attack(sim, player, { id }) {
  const target = sim.ents.get(id);
  if (!sim.canHurt(player, target)) return;
  dropErrands(sim, player);
  player.target = target.id;
  player.repathT = 0;
}

function cast(sim, player, message) {
  if (player.tpCast > 0) sim.cancelTownPortal(player);
  sim.cast(player, message);
}

function travelByWaystone(sim, player, { to }) {
  dropErrands(sim, player);
  sim.wayTravel(player, to);
}

// ---------------------------------------------------------------- errands: the tick sees them through (errands.js)

function goToPortal(sim, player, { id }) {
  const portal = findPortal(sim, player, id);
  if (!portal) return;
  if (portal.to === 'home' && !hasHome(player)) {
    deny(sim, player, 'Locked. Ysolde Marr, the town clerk, holds the key');
    return;
  }
  dropErrands(sim, player);
  player.portal = id;
  sim.pathTo(player, portal.x, portal.z);
}

// Either end of their town portal, the way out of a dungeon after its boss, or a door on the map.
function findPortal(sim, player, id) {
  const { tp: townPortal, zone } = player;
  if (id === 'tp-back') return zone === 'town' ? townPortal?.home : null;
  if (id === 'tp-home') return zone === townPortal?.from.zone ? townPortal.from : null;
  if (id === 'dg-home') {
    const dungeon = player.dg && sim.dungeons.get(player.dg);
    return dungeon && zone === dungeon.zone ? dungeon.home : null;
  }
  return PORTALS.find(portal => portal.id === id && portal.zone === baseZone(zone));
}

function goToLoot(sim, player, { id }) {
  const loot = sim.loot.get(id);
  if (loot?.zone !== player.zone) return;
  dropErrands(sim, player);
  player.pickup = loot.id;
  sim.pathTo(player, loot.x, loot.z);
}

function goToChest(sim, player, { id }) {
  const chest = sim.chests.get(id);
  if (!chest || chest.open || chest.zone !== player.zone) return;
  dropErrands(sim, player);
  player.chest = chest.id;
  if (dist(player, chest) > CHEST_RULES.reach) sim.pathTo(player, chest.x, chest.z);
}

function goToBrazier(sim, player, { i: index }) {
  const dungeon = player.dg && sim.dungeons.get(player.dg);
  const brazier = dungeon?.ob && DUNGEONS[dungeon.key].braziers[index];
  if (!brazier || dungeon.ob.br[index]) return;
  dropErrands(sim, player);
  player.brz = index;
  if (dist(player, brazier) > BRAZIER_REACH) sim.pathTo(player, brazier.x, brazier.z);
}

function lightNearbyBrazier(sim, player) {
  const index = sim.brazierNear(player);
  if (index >= 0) sim.lightBrazier(sim.dungeons.get(player.dg), index);
}
