// Act 1's quests: everything about them that the server, the page and the tools share. This is only the door: the parts
// are in quests/, and quests/all.js says what a quest is made of. The server keeps track of them in sim/quests.js; the
// design is in docs/design/quests.md.
export { ACT1, MAIN, QUEST_VERSION, QUESTS, SIDE } from './quests/all.js';
export { CHAPTERS, WORLD_LORE } from './quests/lore.js';
export { QUEST_NPCS } from './quests/people.js';
export { hasHome, nextMain, npcQuests, questState, stepGoal, stepOf } from './quests/progress.js';
export { lastingStats, questMats, questPassivePts, questRewardItem, stepGift } from './quests/rewards.js';
