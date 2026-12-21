// Plain-language wording for quests, shared by the quest page (quest-page.mjs) and quest.md (quest-md.mjs).
import { QUESTS, QUEST_NPCS, stepGoal } from '../shared/quests.js';
import { ENEMY } from '../shared/sim.js';
import { RARITY, POTIONS, STONES } from '../shared/items.js';
import { STAT_LABEL } from '../shared/skills.js';
import { ARMS, WANTED_PER_TYPE } from '../shared/armoury.js';
import { REGIONS } from '../shared/world.js';
import { wayById } from '../shared/waystones.js';

const REGION_NAME = Object.fromEntries(REGIONS.map(region => [region.id, region.name]));

export const npc = id => QUEST_NPCS[id]?.name || '';
export const names = kinds => [...new Set(kinds.map(kind => ENEMY[kind]?.name || kind))].join(', ');
export const killTargets = step => (step.kinds ? names(step.kinds) : 'monsters');

export const TUTORIAL = [
  'way',
  'travel',
  'equip',
  'learn',
  'bind',
  'cast',
  'passive',
  'potion',
  'tut',
  'buy',
  'sell',
  'salvage',
  'forge',
  'craft',
  'home',
  'stash',
];

const TYPE = {
  kill: 'Hunt',
  loot: 'Loot',
  collect: 'Search',
  escort: 'Escort',
  talk: 'Story',
  reach: 'Explore',
  dungeon: 'Dungeon',
  chest: 'Treasure',
  stone: 'Rift',
  arms: 'Supply',
};

export const typesOf = Q => [
  ...new Set([
    Q.main ? 'Main story' : `Side mission${Q.at ? ' (' + Q.at + ')' : ''}`,
    ...(Q.story ? ['Story'] : []),
    ...Q.steps.map(step => (TUTORIAL.includes(step.type) ? 'Tutorial' : TYPE[step.type])),
  ]),
];

const SLOT = {
  helmet: 'Helmet',
  body: 'Body armour',
  gloves: 'Gloves',
  boots: 'Boots',
  legs: 'Trousers',
  amulet: 'Necklace',
  ring: 'Ring',
};

const armsNames = group =>
  ARMS.filter(arms => arms.group === group)
    .map(arms => arms.name.toLowerCase())
    .join(', ');

export const armsList = () => `${WANTED_PER_TYPE} each of ${armsNames('weapons')}; ${armsNames('armour')}`;
// what a quest's reward gives for good, in words: ['+5% Movement Speed, for good']
export const lastingRewards = reward =>
  Object.entries(reward.stats || {}).map(([stat, amount]) => `${STAT_LABEL[stat](amount)}, for good`);

export function objective(s) {
  switch (s.type) {
    case 'kill':
      return s.kinds ? `Kill ${s.goal} × ${names(s.kinds)}` : `Kill ${s.goal} monsters`;
    case 'loot':
      return `Collect ${s.goal} × ${s.item} from ${names(s.kinds)} (${Math.round(s.chance * 100)}% chance each)`;
    case 'collect':
      return stepGoal(s) === 1 ? `Find the ${s.item}` : `Find ${stepGoal(s)} × ${s.item} lying around the map`;
    case 'arms':
      return `Hand over ${s.goal} weapons and pieces of armour: ${armsList()}`;
    case 'reach':
      return s.place ? `${s.text} (${s.place})` : s.text;
    case 'talk':
      return `Talk to ${npc(s.npc)}`;
    case 'way':
      return `Light the waystone at ${wayById(s.id)?.name || s.id}`;
    case 'travel':
      return 'Travel by waystone';
    case 'escort':
      return `Escort ${npc(s.npc)} safely (${s.hp} life; they must not die)`;
    case 'cast':
      return `${s.text} (${s.goal} times)`;
    case 'dungeon':
      if (s.dk === 'any') return `Clear ${s.goal} dungeons`;
      return s.goal > 1 ? `${s.text}: ${s.goal}` : s.text;
    case 'chest':
      return `Open ${s.goal || 1} ${s.kind === 'iron' ? 'iron-bound ' : ''}chest${(s.goal || 1) > 1 ? 's' : ''}${
        s.region ? ` in ${REGION_NAME[s.region] || s.region}` : s.kind === 'iron' ? " in the raiders' camps" : ''
      }`;
    case 'stone':
      return `Break ${(s.goal || 1) > 1 ? s.goal + ' Rift Stones' : 'a Rift Stone'}${
        s.dk === 'cave' ? ' in the Hollow Deep' : s.dk ? ' in the dungeon' : ''
      }`;
    case 'salvage':
    case 'forge':
    case 'buy':
    case 'sell':
    case 'stash':
      return (s.goal || 1) > 1 ? `${s.text}: ${s.goal}` : s.text;
    default:
      return s.text;
  }
}

// a reward item in parts, so each format can style the rarity its own way
export function rewardParts(item) {
  if (item.potion) return { text: `${POTIONS[item.potion].name} × ${item.qty}` };
  if (item.stone) {
    return { text: `${STONES[item.stone]?.name || item.stone} × ${item.qty || 1} (crafting stone)` };
  }
  return {
    rarity: item.rarity,
    rarityName: RARITY[item.rarity]?.name || 'Normal',
    what: item.weapon ? 'weapon for your class' : SLOT[item.slot] || item.slot,
    lvl: item.lvl,
  };
}

// the levels Act 1 spans, and its story in short (the quest page and quest.md)
export const levelSpan = () => {
  const L = Object.values(QUESTS).map(quest => quest.level);
  return `${Math.min(...L)}–${Math.max(...L)}`;
};

export const ACT_STORY =
  "You come ashore on the last ship into Ravenhold, a harbour town at the edge of a war. Wolves hold the road past the gate, raiders under Warlord Brannoc tax the carts in blood, black Rift Stones split the earth and spill creatures, and a sickness spreads through the wild. The town gives you a dead merchant's house and a reason to stay. As you push east you learn that someone in the harbour sells the caravans to Brannoc, that the Rift Stones run in a line to the ice under Frostfang Ridge, and that the Pale King, whose crown was broken there a hundred years ago, is not dead. The act ends in the glacier, and with the raven back over the harbour.";

export const whoText = Q =>
  `${Q.auto ? 'Starts by itself' : `From ${npc(Q.from)}`} · ${
    Q.to ? `hand in to ${npc(Q.to)}` : 'completes by itself'
  }`;

export const afterIds = Q => [].concat(Q.after || []);
export const blurbOf = Q => Q.offer?.[0] || Q.steps.find(step => step.say)?.say[0] || Q.steps[0].hint || '';
export { QUESTS };
