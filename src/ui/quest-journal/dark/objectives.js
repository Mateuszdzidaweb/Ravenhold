// A quest's objectives in the Dark fantasy journal: those done, the one to do now and those still to come.
import { QUESTS, questState, stepGoal } from '../../../../shared/quests.js';
import { armsList, killTargets, names, npc as getNpcName, objective } from '../../../../tools/quest-text.mjs';
import { armsProgressText } from '../../armoury.js';
import { esc } from '../../game-ui/dom.js';
import { getCount, getStepIndex } from '../progress.js';
import { CHECK, PIN } from './icons.js';

const ICONS = { done: CHECK, now: PIN, later: '' };

export const isCounted = step => stepGoal(step) > 1 || step.type === 'kill' || step.type === 'loot';

// A title and a smaller line under it.
export function describeStep(step) {
  const { type, text, place, item, kinds, chance, goal, npc, hp } = step;
  if (type === 'kill') return { title: `Kill ${killTargets(step)}` };
  if (type === 'reach') return { title: text, note: place };
  if (type === 'arms') return { title: `Bring ${goal} weapons and pieces of armour`, note: armsList() };
  if (type === 'escort') return { title: `Escort ${getNpcName(npc)}`, note: `${hp} life; they must not die` };
  if (type === 'loot') {
    const plural = stepGoal(step) > 1 && !item.endsWith('s') ? 's' : '';
    const note = `Dropped by ${names(kinds)} · ${Math.round(chance * 100)}% chance`;
    return { title: `Collect ${item}${plural}`, note };
  }
  return { title: objective(step) };
}

export function objectivesListHtml(player, id) {
  const { steps, to } = QUESTS[id];
  const objectives = steps.map((step, index) => stepHtml(player, id, step, index));
  if (to && questState(player, id) === 'ready') {
    objectives.push(objectiveHtml('now', { title: `Return to ${getNpcName(to)}`, count: 'Next step' }));
  }
  return objectives.join('');
}

function stepHtml(player, id, step, index) {
  const current = getStepIndex(player, id);
  const goal = stepGoal(step);
  const { title, note } = describeStep(step);
  if (index > current) return objectiveHtml('later', { title, note });
  if (index < current) return objectiveHtml('done', { title, note, count: isCounted(step) ? `${goal} / ${goal}` : '' });
  const count = isCounted(step) ? `${getCount(player, id, step)} / ${goal}` : 'Next step';
  return objectiveHtml('now', { title, note: joinNotes(note, getHint(player, step)), count });
}

const getHint = (player, step) =>
  step.type === 'arms' ? joinNotes(armsProgressText(player), step.hint) : step.hint;

const joinNotes = (...notes) => notes.filter(Boolean).join(' · ');

function objectiveHtml(state, { title, note = '', count = '' }) {
  return `<div class="jr2-obj ${state}"><i class="jr2-box">${ICONS[state]}</i>
    <span><b>${esc(title)}</b>${note ? `<small>${esc(note)}</small>` : ''}</span><em>${count}</em></div>`;
}
