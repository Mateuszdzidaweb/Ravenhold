// Quests: accepted, progress, steps, things gathered, people escorted, and the ending.
import { MAIN, QUESTS, stepGoal } from '../../../shared/quests.js';
import { lastingRewards } from '../../../tools/quest-text.mjs';
import { announceDeed, isWorthLogging } from '../deed-notes.js';
import { game, withSubtitle } from './shared.js';

const LORE_DELAY = 700; // milliseconds, so that you see yourself pick the thing up first

export const questEvents = {
  questaccept: acceptQuest,
  qprog: progressQuest,
  qstep: startStep,
  qready: readyToReturn,
  qitem: receiveQuestItem,
  gather: gatherItem,
  escorted: finishEscort,
  questfail: failQuest,
  questdone: completeQuest,
};

function acceptQuest(event, entity, isMine) {
  if (!isMine) return;
  const quest = QUESTS[event.q];
  game.snd.ui('page');
  game.log(`Quest accepted: <b>${quest.title}</b>`, 'quest');
  if (quest.deed) announceDeed(game.toast, event.q);
  else if (quest.auto) game.toast(withSubtitle(quest.title, quest.steps[0].text));
}

function progressQuest(event, entity, isMine) {
  if (!isMine) return;
  const quest = QUESTS[event.q];
  const step = quest.steps[event.s];
  const goal = stepGoal(step);
  if (goal > 1 && isWorthLogging(event.n, goal)) game.log(`${step.text}: ${event.n}/${goal}`, 'quest');
  if (step.type === 'reach' && step.lore && event.n >= goal) game.showLore(step.place || quest.title, step.lore);
}

function startStep(event, entity, isMine) {
  if (isMine) game.toast(withSubtitle('New objective', QUESTS[event.q].steps[event.s].text));
}

function readyToReturn(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('quest', { gain: 0.7 });
  game.toast(withSubtitle('Objective complete', `Return to ${game.npcName(QUESTS[event.q].to)}`));
}

function receiveQuestItem(event, entity, isMine) {
  if (!isMine || !entity) return;
  game.floatText(game.headPos(entity, 2.4), '+ ' + event.item, 'gold');
  game.fx.sparkle(game.headPos(entity, 0), 0xffd27a);
}

function gatherItem(event, entity, isMine) {
  if (!isMine) return;
  const lore = QUESTS[event.q].steps[event.s]?.lore?.[event.i];
  if (lore) setTimeout(() => game.showLore(event.item, lore), LORE_DELAY);
  if (!entity) return;
  entity.c.play('pickup', 0.75);
  game.floatText(game.headPos(entity, 2.4), '+ ' + event.item, 'gold');
  removeGathered(event.q + ':' + event.i);
}

function removeGathered(key) {
  const gatherView = game.gatherViews.get(key);
  if (!gatherView) return;
  game.fx.sparkle(gatherView.g.position, 0xffd27a);
  game.world.town.remove(gatherView.g);
  game.gatherViews.delete(key);
}

function finishEscort(event, entity, isMine) {
  if (!isMine) return;
  const escortStep = QUESTS[event.q].steps.find(step => step.type === 'escort');
  game.log(`${game.npcName(escortStep.npc)} made it safely.`, 'quest');
}

function failQuest(event, entity, isMine) {
  if (!isMine) return;
  const name = game.npcName(event.npc);
  game.toast(withSubtitle('Quest failed', `${name} has fallen. Speak to them to try again.`));
  game.log(`<b>${QUESTS[event.q].title}</b> failed: ${name} has fallen.`, 'sys');
}

function completeQuest(event, entity, isMine) {
  if (!isMine) return;
  const quest = QUESTS[event.q];
  const bonuses = lastingRewards(quest.reward);
  const isLastOfAct = event.q === MAIN.at(-1);
  game.snd.ui('quest', { gain: 1 });
  if (isLastOfAct) game.toast(withSubtitle('Act 1 complete', quest.title));
  else game.toast(withSubtitle('Quest complete', [quest.title, ...bonuses].join('<br>')));
  for (const bonus of bonuses) {
    game.log(`Yours now: <b class="gold">${bonus}</b>`, 'quest');
  }
  game.log(`Quest complete: <b>${quest.title}</b>`, 'quest');
  if (quest.main && quest.next) game.log(`Next in the story: ${game.esc(quest.next)}`, 'quest');
}
