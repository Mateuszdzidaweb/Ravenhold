// The controls tutorial: tells the server when you do what a quest step is waiting for ('hold' to walk, 'zoom' or
// 'turn' the camera, open the 'map' or the 'journal').
import { stepOf } from '../../shared/quests.js';

const REPEAT_DELAY = 1500; // milliseconds before the same thing is sent again

const sentAt = {}; // control -> when it was last sent

let game; // src/main.js's shared state

export function initTutorial(sharedState) {
  game = sharedState;
}

export function reportControlUsed(control) {
  const now = performance.now();
  if (!game.net || (sentAt[control] && now - sentAt[control] < REPEAT_DELAY)) return;
  const player = game.meQ();
  const isWaitingForIt = Object.keys(player.qstate || {}).some(questId => {
    const step = stepOf(player, questId);
    return step?.type === 'tut' && step.k === control;
  });
  if (!isWaitingForIt) return;
  sentAt[control] = now;
  game.net.send({ t: 'tut', k: control });
}
