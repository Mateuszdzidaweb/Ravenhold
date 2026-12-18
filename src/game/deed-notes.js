// Telling the player about deeds (shared/deeds.js) without getting in the way. Deeds often start in the same moment
// another quest is completed, and several can start at once, so they wait for that message and share one of their own.
import { QUESTS } from '../../shared/quests.js';
import { objective } from '../../tools/quest-text.mjs';

const TOAST_DELAY = 2600; // milliseconds: just longer than the toast before it stays up
const ALWAYS_LOGGED = 20; // a goal up to this size gets a log line for every step
const LOG_LINES = 10; // a larger one gets about this many in all

const started = [];

export function announceDeed(toast, questId) {
  started.push(QUESTS[questId]);
  if (started.length === 1) setTimeout(() => showStarted(toast), TOAST_DELAY);
}

// Whether reaching `count` of `goal` earns a line in the log: a deed of 300 kills must not fill it with 300 lines.
export function isWorthLogging(count, goal) {
  if (count >= goal) return false;
  return goal <= ALWAYS_LOGGED || count % Math.ceil(goal / LOG_LINES) === 0;
}

function showStarted(toast) {
  const deeds = started.splice(0);
  const heading = deeds.length === 1 ? 'New side quest' : 'New side quests';
  const details = deeds.length === 1
    ? `${deeds[0].title} · ${objective(deeds[0].steps[0])}`
    : deeds.map(deed => deed.title).join(' · ');
  toast(`${heading}<br><small style="font-size:18px">${details}</small>`);
}
