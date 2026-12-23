// The quest journal of Classic and High fantasy: the quests on the left, the chosen one on the right.
import { ACT1, CHAPTERS, QUESTS, questState, stepGoal, stepOf } from '../../../shared/quests.js';
import { npc as getNpcName, objective, typesOf } from '../../../tools/quest-text.mjs';
import { esc } from '../game-ui/dom.js';
import { CHAPTER_NUMERALS, getCount, getStepIndex, groupByState, pickQuest } from './progress.js';
import { rewardHtml } from './rewards.js';

const FRAME_HTML = `<div class="jr-frame">
  <div class="jr-head"><b>Quest Journal</b><span class="jr-count"></span>
    <button class="jr-x" title="Close (J or Esc)">✕</button></div>
  <div class="jr-body"><div class="jr-list"></div><div class="jr-detail"></div></div></div>`;

export function createClassicJournal({ element, player: getPlayer, drawIcon, onShowMap }) {
  element.innerHTML = FRAME_HTML;
  let selected = null;
  let showsDone = false;

  function render() {
    const player = getPlayer();
    const { active, offer, done } = groupByState(player);
    selected = pickQuest(player, selected, [active, offer], done);
    element.querySelector('.jr-count').textContent = `${done.length} of ${ACT1.length} done`;
    element.querySelector('.jr-list').innerHTML = listHtml(player, { active, offer, done, selected, showsDone });
    element.querySelector('.jr-detail').innerHTML = selected
      ? detailHtml(player, selected, drawIcon)
      : '<p class="jr-none">No quests yet.</p>';
  }

  return {
    render,
    select(id) {
      selected = id;
    },
    click(target, close) {
      if (target.closest('[data-tog]')) {
        showsDone = !showsDone;
        render();
      } else if (target.closest('.jr-map')) {
        close();
        onShowMap(selected);
      }
    },
  };
}

function listHtml(player, { active, offer, done, selected, showsDone }) {
  const rows = (ids, getNote) => {
    return ids.map(id => rowHtml(id, questState(player, id), id === selected, getNote(player, id))).join('');
  };
  const noneActive = '<p class="jr-none">Nothing under way. Look for a gold beam over someone in town.</p>';
  return `
    <h4>In progress <i>${active.length}</i></h4>${rows(active, progressNote) || noneActive}
    <h4>Available <i>${offer.length}</i></h4>
    ${rows(offer, offerNote) || '<p class="jr-none">No new work right now.</p>'}
    <h4 class="jr-tog" data-tog="1">Completed <i>${done.length}</i><span>${showsDone ? '▾' : '▸'}</span></h4>
    ${showsDone ? rows(done, () => 'Done') : ''}`;
}

function rowHtml(id, state, isSelected, note) {
  return `<button class="jr-q ${isSelected ? 'on' : ''} ${state}" data-q="${id}">
    <span class="jr-t">${esc(QUESTS[id].title)}</span><span class="jr-s">${note}</span></button>`;
}

function progressNote(player, id) {
  if (questState(player, id) === 'ready') {
    return `<em class="ok">Return to ${esc(getNpcName(QUESTS[id].to))}</em>`;
  }
  const step = stepOf(player, id);
  const goal = stepGoal(step);
  return esc(step.text) + (goal > 1 ? ` ${getCount(player, id, step)}/${goal}` : '');
}

function offerNote(player, id) {
  const { auto, from, level } = QUESTS[id];
  return auto ? 'Starts by itself' : `${esc(getNpcName(from))} · level ${level}`;
}

// ---------------------------------------------------------------- the chosen quest
function detailHtml(player, id, drawIcon) {
  const quest = QUESTS[id];
  const state = questState(player, id);
  const story = getStory(quest, state);
  const steps = quest.steps.map((step, index) => stepHtml(player, id, step, index)).join('');
  const giver = quest.auto ? 'Starts by itself' : `Given by ${esc(getNpcName(quest.from))}`;
  const receiver = quest.to ? `hand in to ${esc(getNpcName(quest.to))}` : 'completes by itself';
  const chapter = `Chapter ${CHAPTER_NUMERALS[quest.chapter - 1]} · ${esc(CHAPTERS[quest.chapter])}`;
  return `<div class="jr-title"><h2>${esc(quest.title)}</h2><span class="jr-lv">Level ${quest.level}</span></div>
    <p class="jr-meta">${chapter} · ${typesOf(quest).join(', ')}</p>
    <p class="jr-status ${state}">${esc(getStatus(quest, state))}</p>
    ${story ? `<p class="jr-story">${esc(story)}</p>` : ''}
    <h4>Objectives</h4><ol class="jr-steps">${steps}</ol>
    ${rewardHtml(id, player, drawIcon)}
    <p class="jr-who">${giver} · ${receiver}</p>
    ${state === 'done' ? '' : '<button class="jr-map">Show on map</button>'}`;
}

function getStatus({ auto, from, to }, state) {
  if (state === 'active') return 'In progress';
  if (state === 'ready') return `Complete — return to ${getNpcName(to)}`;
  if (state === 'done') return 'Completed';
  return auto ? 'Starts by itself' : `Offered by ${getNpcName(from)}`;
}

function getStory({ offer, active, turnIn }, state) {
  if (state === 'offer') return offer?.join(' ');
  if (state === 'done') return turnIn?.join(' ');
  return active || offer?.[0];
}

function stepHtml(player, id, step, index) {
  const text = `<span>${esc(objective(step))}</span>`;
  const current = getStepIndex(player, id);
  if (index < current) return `<li class="done">${text}<b>✓</b></li>`;
  if (index > current) return `<li class="">${text}</li>`;
  const goal = stepGoal(step);
  const count = goal > 1 ? `<b>${getCount(player, id, step)}/${goal}</b>` : '';
  return `<li class="now">${text}${count}${step.hint ? `<small>${esc(step.hint)}</small>` : ''}</li>`;
}
