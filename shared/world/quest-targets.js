// Where a player's quests and contracts send them next: for the world map, the minimap and the pillar of light.
import { armsToHand } from '../armoury.js';
import { DUNGEONS } from '../dungeon.js';
import { ACT1, QUEST_NPCS, QUESTS, nextMain, questState, stepOf } from '../quests.js';
import { litWays, wayById } from '../waystones.js';
import { VENDORS } from './people.js';
import { regionsOf } from './regions.js';
import { REGIONS } from './town-map.js';
import { PORTALS } from './zones.js';

const DUNGEON_DOORS = { cave: 'The Hollow Deep', glacier: 'The ice cave on Frostfang Ridge' };

// Each { q: the quest's id, title, x, z, r: radius, label, kind }: `kind` is 'reach', 'talk', 'turnin', 'collect',
// 'escort' or 'hunt'. `main` marks the main story's, `offer` a quest to be taken.
export function questTargets(player) {
  const targets = ACT1.flatMap(id => getQuestTargets(player, id));
  if (!targets.some(target => target.main)) targets.push(...getNextMission(player));
  for (const contract of player.bounty?.taken || []) {
    const quest = { q: 'b:' + contract.id, title: contract.title };
    targets.push(...getContractPlaces(contract, player).map(place => createTarget(quest, place)));
  }
  return targets;
}

const createTarget = ({ q, title }, { x, z, label, kind, r = 2 }) => ({ q, title, x, z, r, label, kind });

const atPerson = ({ x, z }, label, kind = 'talk') => ({ x, z, label, kind });

function getQuestTargets(player, id) {
  const { title, main } = QUESTS[id];
  return getQuestPlaces(player, id).map(place => {
    const target = createTarget({ q: id, title }, place);
    if (main) target.main = 1;
    return target;
  });
}

function getQuestPlaces(player, id) {
  const quest = QUESTS[id];
  const state = questState(player, id);
  if (state === 'ready') {
    const person = QUEST_NPCS[quest.to];
    return person ? [atPerson(person, `Return to ${person.name}`, 'turnin')] : [];
  }
  const step = state === 'active' && stepOf(player, id);
  if (!step) return [];
  const places = STEP_PLACES[step.type]?.(step, { player, id, quest });
  return places ?? getHuntingGrounds(step.kinds ?? [], quest.level, step.text);
}

const getHuntingGrounds = (kinds, level, label) =>
  regionsOf(kinds, level).map(({ x, z, r }) => ({ x, z, r, label, kind: 'hunt' }));

// By a step's type: the places it points at, or null for where its creatures live, if it has any.
const STEP_PLACES = {
  reach: ({ x, z, r, place, text }) => [{ x, z, r: r || 2, label: place || text, kind: 'reach' }],
  talk: ({ npc }) => [atPerson(QUEST_NPCS[npc], `Talk to ${QUEST_NPCS[npc].name}`)],
  arms: (step, { player, quest }) => {
    const person = QUEST_NPCS[quest.to];
    return armsToHand(player).length ? [atPerson(person, `Hand arms over to ${person.name}`)] : [];
  },
  collect: getItemPlaces,
  escort: ({ path, text }) => {
    const [x, z] = path.at(-1);
    return [{ x, z, r: 3, label: text, kind: 'escort' }];
  },
  dungeon: getDungeonDoor,
  home: atHome,
  stash: (step, { player }) => (player.zone === 'town' ? atHome() : null),
  buy: () => atVendor('herbalist'),
  sell: () => atVendor('herbalist'),
  salvage: () => atVendor('smith'),
  forge: () => atVendor('smith'),
  way: ({ id }) => {
    const stone = wayById(id);
    return stone ? [{ x: stone.x, z: stone.z, label: `The waystone at ${stone.name}`, kind: 'reach' }] : [];
  },
  travel: (step, { player }) => {
    const { x, z } = litWays(player).findLast(stone => stone.id !== 'town') || wayById('town');
    return [{ x, z, label: 'A lit waystone', kind: 'reach' }];
  },
  chest: ({ region: regionId, text }) => {
    if (!regionId) return null;
    const region = REGIONS.find(({ id }) => id === regionId);
    return region ? [{ x: region.x, z: region.z, r: region.r, label: text, kind: 'hunt' }] : [];
  },
};

// Those still lying out; the ones in your house are reached by its door.
function getItemPlaces({ zone, spots, item }, { player, id }) {
  if (zone) return zone === 'home' && player.zone === 'town' ? atHome() : null;
  const found = player.qstate[id]?.got ?? [];
  const isLeft = (spot, index) => !found.includes(index);
  return spots.filter(isLeft).map(([x, z]) => ({ x, z, r: 1.5, label: item, kind: 'collect' }));
}

// A step that doesn't say which dungeon means the glacier.
function getDungeonDoor({ ev, dk: key = 'glacier' }) {
  if (ev !== 'enter') return null;
  const mouth = DUNGEONS[key]?.mouth;
  return mouth ? [{ x: mouth.x, z: mouth.z, r: 3, label: DUNGEON_DOORS[key], kind: 'reach' }] : [];
}

function atHome() {
  const { x, z } = PORTALS.find(({ id }) => id === 'home-in');
  return [{ x, z, label: 'Your house', kind: 'reach' }];
}

function atVendor(vendorId) {
  const vendor = VENDORS.find(({ id }) => id === vendorId);
  return [atPerson(vendor, vendor.name)];
}

// Between two missions of the main story: whoever gives the next one, so that the story always shows where to go.
function getNextMission(player) {
  const id = nextMain(player);
  const person = id && QUEST_NPCS[QUESTS[id].from];
  if (!person || questState(player, id) !== 'offer') return [];
  const target = createTarget({ q: id, title: QUESTS[id].title }, atPerson(person, `Talk to ${person.name}`));
  return [{ ...target, main: 1, offer: 1 }];
}

// A bounty board contract (shared/bounty.js).
function getContractPlaces(contract, player) {
  if (contract.done) {
    const board = VENDORS.find(({ kind }) => kind === 'board');
    return [atPerson(board, 'Claim at the Bounty Board', 'turnin')];
  }
  if (contract.t === 'hunt') {
    // where the hunted one was last seen, or where it lives
    const [x, z] = player.hunt || [contract.sx, contract.sz];
    return [{ x, z, r: 3, label: contract.name, kind: 'hunt' }];
  }
  return getHuntingGrounds([contract.k], contract.lvl, `${contract.got || 0} / ${contract.n}`);
}
