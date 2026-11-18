// Plain-language wording for quests, shared by the quest page (quest-page.mjs) and quest.md (quest-md.mjs).
import { QUESTS, QUEST_NPCS, stepGoal } from '../shared/quests.js';
import { ENEMY } from '../shared/sim.js';
import { RARITY, POTIONS } from '../shared/items.js';

export const npc = id => QUEST_NPCS[id]?.name || '';
export const names = kinds => [...new Set(kinds.map(k => ENEMY[k]?.name || k))].join(', ');
export const TUTORIAL = ['equip', 'learn', 'bind', 'cast', 'passive', 'potion'];
const TYPE = { kill: 'Hunt', loot: 'Loot', collect: 'Search', escort: 'Escort', talk: 'Story', reach: 'Explore', dungeon: 'Dungeon' };
export const typesOf = Q => [...new Set([...(Q.story ? ['Story'] : []), ...Q.steps.map(s => TUTORIAL.includes(s.type) ? 'Tutorial' : TYPE[s.type])])];
const SLOT = { helmet: 'Helmet', body: 'Body armour', gloves: 'Gloves', boots: 'Boots', amulet: 'Necklace' };

export function objective(s) {
  switch (s.type) {
    case 'kill': return `Kill ${s.goal} × ${names(s.kinds)}`;
    case 'loot': return `Collect ${s.goal} × ${s.item} from ${names(s.kinds)} (${Math.round(s.chance * 100)}% chance each)`;
    case 'collect': return stepGoal(s) === 1 ? `Find the ${s.item}` : `Find ${stepGoal(s)} × ${s.item} lying around the map`;
    case 'reach': return s.place ? `${s.text} (${s.place})` : s.text;
    case 'talk': return `Talk to ${npc(s.npc)}`;
    case 'escort': return `Escort ${npc(s.npc)} safely (${s.hp} life; they must not die)`;
    case 'cast': return `${s.text} (${s.goal} times)`;
    case 'dungeon': return s.goal > 1 ? `${s.text}: ${s.goal}` : s.text;
    default: return s.text;
  }
}
// a reward item in parts, so each format can style the rarity its own way
export function rewardParts(r) {
  if (r.potion) return { text: `${POTIONS[r.potion].name} × ${r.qty}` };
  return { rarity: r.rarity, rarityName: RARITY[r.rarity]?.name || 'Normal', what: r.weapon ? 'weapon for your class' : SLOT[r.slot] || r.slot, lvl: r.lvl };
}
export const whoText = Q => `${Q.auto ? 'Starts by itself' : `From ${npc(Q.from)}`} · ${Q.to ? `hand in to ${npc(Q.to)}` : 'completes by itself'}`;
export const afterIds = Q => [].concat(Q.after || []);
export const blurbOf = Q => Q.offer?.[0] || Q.steps.find(s => s.say)?.say[0] || Q.steps[0].hint || '';
export { QUESTS };
