// The quest tracker under the minimap: the quests in hand, their current step and count. The dashboard's quest card
// (landing.js) shows the same rows. The server tracks progress and pays rewards (shared/quests.js).
import { contractText } from '../../shared/bounty.js';
import {
  ACT1,
  MAIN,
  QUESTS,
  QUEST_NPCS,
  SIDE,
  nextMain,
  questState,
  stepGoal,
  stepOf,
} from '../../shared/quests.js';
import { THEME } from '../theme.js';
import { armsProgressText } from './armoury.js';
import { dungeonRows } from './dungeon-objectives.js';

const TRACKED_KEY = 'rh-qtrack';
const MOST_ROWS = 4;
const MOST_DEEDS = 2;
const HAS_PROGRESS_BARS = THEME.id === 'dark';

let game; // src/main.js's shared state
let trackedQuest = loadTracked();
let lastMarkup;

export function initQuestTracker(sharedState) {
  game = sharedState;
}

export function npcName(id) {
  return QUEST_NPCS[id]?.name || id;
}

// The quest you chose to track in the journal: it comes first, with a pin. Kept in this browser.
export function getTracked() {
  return trackedQuest;
}

export function setTracked(questId) {
  trackedQuest = questId || null;
  try {
    if (trackedQuest) localStorage.setItem(TRACKED_KEY, trackedQuest);
    else localStorage.removeItem(TRACKED_KEY);
  } catch {
    // storage is blocked: the choice lasts until the page closes
  }
  renderQuestTracker();
}

function loadTracked() {
  try {
    return localStorage.getItem(TRACKED_KEY) || null;
  } catch {
    return null;
  }
}

export function renderQuestTracker() {
  const markup = questRows(game.meQ()).map(rowMarkup).join('<div class="qsep"></div>');
  if (markup === lastMarkup) return;
  lastMarkup = markup;
  document.getElementById('quest').innerHTML = markup;
}

// The quests in hand as rows { title, task, count, hint, done, pin, main }: a dungeon's own objectives, the story, the
// side quests, contracts, then deeds. `isFullList` gives every row (the dashboard); the tracker has room for a few.
export function questRows(player, isFullList = false) {
  const questsInHand = trackerOrder().filter(id => ['active', 'ready'].includes(questState(player, id)));
  const rows = [
    ...dungeonRows(player.dg),
    ...questsInHand.map(id => questRow(player, id)),
    ...(player.bounty?.taken || []).map(contractRow),
  ];
  if (!questsInHand.some(id => QUESTS[id].main)) rows.unshift(...nextStoryRows(player));
  const deeds = SIDE.filter(id => {
    return QUESTS[id].deed && id !== trackedQuest && questState(player, id) === 'active';
  });
  const deedRows = ids => ids.map(id => deedRow(player, id, false));
  if (isFullList) return [...rows, ...deedRows(deeds)];
  return [...rows, ...deedRows(deedsToShow(player, deeds))].slice(0, MOST_ROWS);
}

// The tracked quest first, then the main story, then the side quests.
function trackerOrder() {
  const order = [...MAIN, ...SIDE.filter(id => !QUESTS[id].deed)];
  if (!ACT1.includes(trackedQuest)) return order;
  return [trackedQuest, ...order.filter(id => id !== trackedQuest)];
}

function questRow(player, id) {
  const quest = QUESTS[id];
  if (quest.deed) return deedRow(player, id, true);
  const isTracked = id === trackedQuest;
  if (questState(player, id) === 'ready') {
    return {
      title: quest.title,
      task: `Return to ${npcName(quest.to)}`,
      count: '✓',
      done: true,
      pin: isTracked,
      main: !!quest.main,
    };
  }
  const step = stepOf(player, id);
  const goal = stepGoal(step);
  const isCounted = goal > 1 || step.type === 'kill' || step.type === 'loot';
  return {
    title: quest.title,
    task: taskText(step),
    count: isCounted ? `${Math.min(player.qstate[id].n, goal)}/${goal}` : '',
    hint: step.type === 'arms' ? armsProgressText(player) : step.hint || '',
    pin: isTracked,
    main: !!quest.main,
  };
}

// Kill and collect steps are written as results in the quest data ("Cave Bear slain", "Wolf Pelts gathered"), so turn
// them into the task; other steps already are one.
function taskText(step) {
  if (step.type === 'kill' && !step.kinds) return 'Kill monsters';
  if (step.type === 'kill') return 'Kill ' + step.text.replace(/\s+slain\b/i, '');
  if (step.type === 'loot') return 'Collect ' + step.text.replace(/\s+(gathered|taken|collected)\b/i, '');
  return step.text;
}

// Between two story missions: where the story goes next. No row when there is nothing left, or it starts by itself.
function nextStoryRows(player) {
  const id = nextMain(player);
  const quest = QUESTS[id];
  if (!quest || quest.auto) return [];
  const previousId = MAIN[MAIN.indexOf(id) - 1];
  const canStart = questState(player, id) === 'offer';
  return [
    {
      title: quest.title,
      task: canStart ? `Speak with ${npcName(quest.from)}` : `Reach level ${quest.level} to go on with the story`,
      hint: (previousId && player.quests?.[previousId] && QUESTS[previousId].next) || '',
      main: true,
    },
  ];
}

// a contract from the bounty board
function contractRow(contract) {
  const title = 'Contract: ' + contract.title;
  if (contract.done) return { title, task: 'Fulfilled: claim it at the Bounty Board', count: '✓', done: true };
  const count = contract.t === 'hunt' ? '' : `${contract.got || 0}/${contract.n}`;
  return { title, task: contractText(contract), count, done: false };
}

// The tracker has room for two deeds, the ones nearest to done, and for none beside a dungeon's own objectives.
function deedsToShow(player, deeds) {
  if (player.dg) return [];
  const shareDone = id => player.qstate[id].n / stepGoal(stepOf(player, id));
  return [...deeds].sort((a, b) => shareDone(b) - shareDone(a)).slice(0, MOST_DEEDS);
}

// a deed's row (shared/deeds.js): its number, without the hint, as several can be under way at once
function deedRow(player, id, isTracked) {
  const step = stepOf(player, id);
  const goal = stepGoal(step);
  const count = `${Math.min(player.qstate[id].n, goal)}/${goal}`;
  return { title: QUESTS[id].title, task: taskText(step), count, pin: isTracked, main: false };
}

function rowMarkup(row) {
  const hint = row.hint ? `<div class="qh">${row.hint}</div>` : '';
  return titleMarkup(row) + taskMarkup(row) + hint;
}

function titleMarkup(row) {
  if (!row.title) return '';
  const classes = ['qt'];
  if (row.pin) classes.push('pin');
  if (row.main === false) classes.push('side');
  return `<div class="${classes.join(' ')}">${row.title}</div>`;
}

function taskMarkup(row) {
  const task = `<span>${row.task}</span>`;
  const count = row.count ? `<b class="qn">${row.count}</b>` : '';
  const amounts = HAS_PROGRESS_BARS && row.count?.match(/^(\d+)\/(\d+)$/);
  if (amounts && Number(amounts[2]) > 0) {
    const bar = `<progress aria-label="Quest progress" value="${amounts[1]}" max="${amounts[2]}"></progress>`;
    return `<div class="qo">${task}</div><div class="quest-progress">${bar}${count}</div>`;
  }
  return `<div class="${row.done ? 'qo done' : 'qo'}">${task}${count}</div>`;
}
