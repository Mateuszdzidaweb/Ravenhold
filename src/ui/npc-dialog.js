// The talk box: what a quest NPC says to you, with the buttons that take, hand in or go on with a quest, and story text
// found in the world.
import { QUESTS, QUEST_NPCS, npcQuests, stepGoal, stepOf } from '../../shared/quests.js';
import { createArmsDesk } from './armoury.js';
import { icon } from './game-ui.js';
import { objectivesHtml, rewardHtml } from './quest-journal/rewards.js';

const LORE_PORTRAIT = '✦';

export let dialogNpc = null; // who you are talking to

let game; // src/main.js's shared state
let armsDesk; // handing gear over for "An Empty Armoury"

const byId = id => document.getElementById(id);

export function initNpcDialog(sharedState) {
  game = sharedState;
  armsDesk = createArmsDesk({
    getPlayer: () => game.meQ(),
    send: message => game.net.send(message),
    tip: {
      show: (item, event) => game.ui.showItemTip(item, event, 'reward'),
      move: event => game.ui.placeTip(event),
      hide: () => game.ui.hideTip(),
    },
    onComplete: () => openDialog(dialogNpc),
  });
  byId('dlgX').onclick = closeDialog;
}

export function closeDialog() {
  byId('dialog').classList.remove('open');
  dialogNpc = null;
  game.voice?.stop();
}

export const refreshArmsDesk = () => armsDesk.refresh();

// Whether an NPC has something for you beyond a quest you are already doing.
export function hasNews(quests) {
  return quests.some(({ kind }) => (kind === 'arms' ? armsDesk.carriesPieces() : kind !== 'active'));
}

// What someone says depends on what they have for you: a reward to hand over, something to tell you, work to offer, or
// small talk.
export function openDialog(npc) {
  const player = game.meQ();
  const { name, idle } = QUEST_NPCS[npc.id];
  const quests = npcQuests(player, npc.id);
  dialogNpc = npc;
  byId('dlgName').textContent = name;
  byId('dlgPortrait').textContent = name.split(' ').pop()[0];
  if (!quests.length) {
    showPage({ text: idle, buttons: [['Farewell', closeDialog]] });
    return;
  }
  const { id, kind } = quests[0];
  const armsQuest = quests.find(quest => quest.kind === 'arms');
  if (kind === 'arms') showArmsDesk(armsQuest.id);
  else if (kind === 'turnin') showTurnIn(player, id);
  else if (kind === 'talk') showTalk(player, id);
  else if (kind === 'offer') showOffer(player, id, armsQuest?.id);
  else showReminder(player, id);
}

// `buttons`: [label, what it does]. `spoken` is what the voice says, when it isn't the text shown.
function showPage({ text, buttons, extraHtml = '', spoken = text }) {
  game.voice?.say(dialogNpc.id, spoken);
  byId('dlgText').textContent = text;
  byId('dlgExtra').innerHTML = extraHtml;
  byId('dlgActions').replaceChildren(...buttons.map(createButton));
  byId('dialog').classList.add('open');
}

function createButton([label, onClick]) {
  const button = document.createElement('button');
  button.textContent = label;
  button.onclick = onClick;
  return button;
}

// Several pages with Continue between them; the last one has its own buttons.
function showPages(pages, lastButtons, lastExtraHtml) {
  let index = 0;
  const showNext = () => {
    const text = pages[index];
    index++;
    if (index < pages.length) showPage({ text, buttons: [['Continue', showNext]] });
    else showPage({ text, buttons: lastButtons, extraHtml: lastExtraHtml });
  };
  showNext();
}

function sendAndClose(message) {
  game.net.send(message);
  closeDialog();
}

function showArmsDesk(questId) {
  showPage({ text: QUESTS[questId].active, buttons: [['Farewell', closeDialog]] });
  byId('dlgExtra').append(armsDesk.open());
}

// A story mission's turn-in ends with where the story goes next.
function showTurnIn(player, questId) {
  const quest = QUESTS[questId];
  const nextHtml =
    quest.main && quest.next ? `<p class="dlg-next"><b>Next in the story:</b> ${game.esc(quest.next)}</p>` : '';
  const claimButton = ['Claim reward', () => sendAndClose({ t: 'quest', id: questId })];
  showPages(quest.turnIn, [claimButton], rewardHtml(questId, player, icon) + nextHtml);
}

function showTalk(player, questId) {
  const npcId = dialogNpc.id;
  showPages(stepOf(player, questId).say, [['Continue', () => sendAndClose({ t: 'talk', npc: npcId })]]);
}

// Before you accept: what the quest asks of you, and what it pays.
function showOffer(player, questId, armsQuestId) {
  const quest = QUESTS[questId];
  const buttons = [['Accept', () => sendAndClose({ t: 'questaccept', id: questId })]];
  if (armsQuestId) buttons.push(['Hand over arms', () => showArmsDesk(armsQuestId)]);
  buttons.push(['Not now', closeDialog]);
  const titleHtml = `<div class="dlg-qt">${quest.title} <small>level ${quest.level}</small></div>`;
  const detailsHtml = objectivesHtml(questId) + rewardHtml(questId, player, icon);
  showPages(quest.offer, buttons, `<div class="dlg-q">${titleHtml}${detailsHtml}</div>`);
}

// A quest you are already doing: how far you are. The count isn't spoken.
function showReminder(player, questId) {
  const { active } = QUESTS[questId];
  const goal = stepGoal(stepOf(player, questId));
  const count = goal > 1 ? ` (${Math.min(player.qstate[questId].n, goal)}/${goal})` : '';
  showPage({ text: active + count, buttons: [['Farewell', closeDialog]], spoken: active });
}

// Story text found in the world (an inscription, a journal page, a letter), read like a page.
export function showLore(title, pages) {
  if (!pages?.length) return;
  byId('dlgName').textContent = title;
  byId('dlgPortrait').textContent = LORE_PORTRAIT;
  byId('dialog').classList.add('open', 'lore');
  byId('dlgExtra').innerHTML = '';
  const close = () => byId('dialog').classList.remove('open', 'lore');
  const showPageAt = index => {
    const isLast = index === pages.length - 1;
    byId('dlgText').textContent = pages[index];
    const button = isLast ? ['Close', close] : ['Read on', () => showPageAt(index + 1)];
    byId('dlgActions').replaceChildren(createButton(button));
  };
  showPageAt(0);
}
