// How far a player is with the quests. The server decides by it, and the client shows it.
import { ACT1, MAIN, QUESTS } from './all.js';

// 'done', 'ready' (to be handed in), 'active', 'offer' (can be taken) or 'locked'.
export function questState(player, id) {
  if (player.quests?.[id]) return 'done';
  const { steps, after = [], level } = QUESTS[id];
  const progress = player.qstate?.[id];
  if (progress) return progress.s >= steps.length ? 'ready' : 'active';
  if ((player.level || 1) < level) return 'locked';
  const isDone = earlier => !!player.quests?.[earlier];
  return (Array.isArray(after) ? after.every(isDone) : isDone(after)) ? 'offer' : 'locked';
}

export const stepOf = (player, id) => QUESTS[id].steps[player.qstate?.[id]?.s ?? 0];

export const stepGoal = step => (step.type === 'collect' ? step.spots.length : step.goal || 1);

// The first mission of the main story not done yet, or null once the act is over.
export const nextMain = player => MAIN.find(id => !player.quests?.[id]) || null;

// Ysolde gives them the key as "A Roof Over Your Head" begins. The flag is for characters older than that quest.
export const hasHome = player => !!(player.flags?.home || player.quests?.roof || player.qstate?.roof);

const MOST_IMPORTANT_FIRST = ['turnin', 'talk', 'offer', 'arms', 'active'];

// What someone has for this player: [{ id, kind }].
export function npcQuests(player, npc) {
  const talks = [];
  for (const id of ACT1) {
    const { from, to, steps } = QUESTS[id];
    const isTheirs = from === npc || to === npc || steps.some(step => step.npc === npc);
    const kind = isTheirs && kindOfTalk(player, id, npc);
    if (kind) talks.push({ id, kind });
  }
  return talks.sort((a, b) => MOST_IMPORTANT_FIRST.indexOf(a.kind) - MOST_IMPORTANT_FIRST.indexOf(b.kind));
}

function kindOfTalk(player, id, npc) {
  const { auto, from, to } = QUESTS[id];
  const state = questState(player, id);
  if (state === 'ready') return to === npc ? 'turnin' : null;
  if (state === 'offer') return from === npc && !auto ? 'offer' : null;
  if (state !== 'active') return null;
  const step = stepOf(player, id);
  if (step.type === 'talk' && step.npc === npc) return 'talk';
  if (step.type === 'arms' && to === npc) return 'arms';
  return from === npc ? 'active' : null;
}
