// The quest journal, opened from the dashboard.
import { CLASS_ICONS, ICONS } from './icons.js';
import { getCurrent, peekSummary } from './roster.js';
import { escapeHtml } from './text.js';

export function drawJournal(landing) {
  const character = getCurrent(landing);
  const state = peekSummary(landing, character) || { level: character?.level || 1, quests: {}, qstate: {} };
  const quests = landing.questRows(state, true);
  return `<dialog class="ld-journal" aria-labelledby="journal-title" data-close>
    <div class="journal-frame">
      <header>
        <button type="button" data-close aria-label="Close journal">×</button>
        <h2 id="journal-title">${ICONS.scroll}Quest journal</h2>
        ${character ? drawWho(character, state.level) : ''}
      </header>
      <section tabindex="0" aria-label="Quest objectives">
        ${quests.length ? quests.map(drawQuest).join('') : drawNoQuests(character)}
      </section>
    </div>
  </dialog>`;
}

const drawWho = ({ cls, name }, level) =>
  `<div>${CLASS_ICONS[cls] || ''}${escapeHtml(name)} · Level ${level}</div>`;

function drawNoQuests(character) {
  const advice = character
    ? 'Speak with the people of Ravenhold to find your next quest.'
    : 'Create a character to begin your first quest.';
  return `<article class="journal-entry"><h3>The road is open</h3><p>${advice}</p></article>`;
}

// A row without a title goes on with the quest above it.
function drawQuest(quest) {
  return `<article class="journal-entry ${quest.done ? 'complete' : ''}">
    ${quest.title ? drawTitle(quest) : ''}
    <p>${escapeHtml(quest.task)}</p>
    ${drawProgress(quest)}
    ${quest.hint ? `<aside>${ICONS.pin}<span>${escapeHtml(quest.hint)}</span></aside>` : ''}
  </article>`;
}

function drawTitle(quest) {
  const status = getStatus(quest);
  return `<div class="journal-type">${getKind(quest)}${status ? `<strong>${status}</strong>` : ''}</div>
    <h3>${escapeHtml(quest.title)}</h3>`;
}

function getKind({ main: isMain }) {
  if (isMain) return 'Main story';
  return isMain === false ? 'Side quest' : 'Objective';
}

function getStatus({ done, pin: isTracked }) {
  if (done) return '✓ Complete';
  return isTracked ? 'Tracked' : '';
}

// `count` is text, such as '3/8'.
function drawProgress({ count, task }) {
  const [, done, needed] = count?.match(/^(\d+)\/(\d+)$/) || [];
  if (!(Number(needed) > 0)) return '';
  return `<div class="journal-progress">
    <progress aria-label="${escapeHtml(task)}" value="${done}" max="${needed}"></progress>
    <b>${done} / ${needed}</b>
  </div>`;
}
