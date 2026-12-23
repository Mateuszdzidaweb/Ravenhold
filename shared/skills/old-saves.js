// What a save from before a change needs (shared/sim/players/restore/skills.js).

// Skills that were replaced: ranks, bar slots, sockets and gems carry over.
export const SKILL_RENAMES = { bloom: 'swarm' };

// The scale a save's ranks are on. Before 2 they went to 5.
export const SKILL_SAVE = 2;

// As strong as it was.
export const oldRank = rank => Math.min(10, 2 * rank + 1);
