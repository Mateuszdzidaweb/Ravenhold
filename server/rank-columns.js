// What the leaderboard (server/leaderboard.js) sorts by and shows, kept in columns of its own beside each save in the
// database, so that ranking every character never has to open their saves.
import { mainPaths } from '../shared/skills.js';

export function rankColumns(save) {
  const xp = Number.isFinite(save?.xp) ? Math.max(0, Math.floor(save.xp)) : 0;
  return { xp, path: save ? mainPaths(save).join(',') : '' };
}
