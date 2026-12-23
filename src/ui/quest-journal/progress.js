// How far you are with each quest, as both journals show it.
import { ACT1, QUESTS, questState, stepGoal } from '../../../shared/quests.js';

export const CHAPTER_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export const isUnderWay = state => state === 'active' || state === 'ready';

// Which step a quest is at: -1 before it is taken, and one past the last when all of them are done.
export function getStepIndex(player, id) {
  const state = questState(player, id);
  if (state === 'active') return player.qstate[id].s ?? 0;
  return state === 'offer' || state === 'locked' ? -1 : QUESTS[id].steps.length;
}

// Of the step the quest is at.
export const getCount = (player, id, step) => Math.min(player.qstate?.[id]?.n || 0, stepGoal(step));

// The quests by their state, in the story's order; one that is ready to hand in counts as active.
export function groupByState(player, ids = ACT1) {
  const groups = { active: [], offer: [], done: [], locked: [] };
  for (const id of ids) {
    const state = questState(player, id);
    groups[state === 'ready' ? 'active' : state].push(id);
  }
  return groups;
}

// The one to show: `selected` while it can be seen, or else the first of the best list that has any.
export function pickQuest(player, selected, lists, done) {
  if (ACT1.includes(selected) && questState(player, selected) !== 'locked') return selected;
  return lists.flat()[0] || done.at(-1) || null;
}
