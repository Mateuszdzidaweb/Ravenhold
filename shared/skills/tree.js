// The skill tree: at each level of PATH_LEVELS a character picks one path's skill, which comes at rank 1 for free.
import { ACTIVE } from './all.js';
import { MASTERY_PICKS } from './mastery.js';
import { PATH_LEVELS, pathEls } from './paths.js';

export const CAPSTONE_PICKS = 3; // of a path, before its level-20 skill
const CAPSTONE_LEVEL = 20;
const RESPEC_GOLD = 20; // a level

// The skill of each path at each level: { 2: { fire: 'incend' } }.
export const PATHS = Object.fromEntries(PATH_LEVELS.map(level => [level, skillsAt(level)]));

function skillsAt(level) {
  const skills = Object.entries(ACTIVE).filter(([, skill]) => skill.path === level);
  return Object.fromEntries(skills.map(([id, skill]) => [skill.el, id]));
}

// `picks`: a character's `paths`, { 2: 'fire' }, which an old save may lack.
const timesPicked = (picks, path) => PATH_LEVELS.filter(level => picks?.[level] === path).length;

export const masteries = ({ cls, paths: picks }) =>
  pathEls(cls).filter(path => timesPicked(picks, path) >= MASTERY_PICKS);

// The paths a character is known for, the one picked most first: every mastered one, or before any is mastered, the
// first pick.
export function mainPaths({ paths: picks }) {
  const inOrder = PATH_LEVELS.map(level => picks?.[level]).filter(path => typeof path === 'string');
  const paths = [...new Set(inOrder)];
  const mastered = paths.filter(path => timesPicked(picks, path) >= MASTERY_PICKS);
  if (!mastered.length) return paths.slice(0, 1);
  return mastered.sort((a, b) => timesPicked(picks, b) - timesPicked(picks, a));
}

// Levels are picked in order. The arguments come from a player's message.
export function canPickPath({ cls, level, paths: picks }, atLevel, path) {
  const treeLevel = +atLevel;
  const isAPath = typeof path === 'string' && Object.hasOwn(PATHS[treeLevel] || {}, path);
  if (!isAPath || ACTIVE[PATHS[treeLevel][path]].cls !== cls) return false;
  if (level < treeLevel || picks?.[treeLevel]) return false;
  const earlier = PATH_LEVELS.filter(other => other < treeLevel);
  if (!earlier.every(other => picks?.[other])) return false;
  return treeLevel !== CAPSTONE_LEVEL || timesPicked(picks, path) >= CAPSTONE_PICKS;
}

// How many picks are waiting to be made.
export const pathsWaiting = player =>
  PATH_LEVELS.filter(level => pathEls(player.cls).some(path => canPickPath(player, level, path))).length;

export const respecCost = player => RESPEC_GOLD * player.level;
export const hasTreePicks = player => Object.keys(player.paths || {}).length > 0;
