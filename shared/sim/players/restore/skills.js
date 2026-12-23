// A saved character's skills, skill bar and paths.
import {
  ACTIVE,
  canPickPath,
  MAX_RANK,
  oldRank,
  PATH_LEVELS,
  PATHS,
  POINT_RANKS,
  rankRefund,
  ROOT_SKILL,
  SKILL_RENAMES,
  SKILL_SAVE,
} from '../../../skills.js';
import { BAR_KEYS } from '../../character.js';
import { entriesOf, isObject, toNumber } from './read.js';

const OLD_MAX_RANK = 5; // from before SKILL_SAVE
const MAX_POINTS = 200;

export const isOwnSkill = (player, skill) => ACTIVE[skill]?.cls === player.cls;

// A skill that was replaced (Toxic Bloom became Plague Swarm) hands its ranks, bar slots, sockets and gems on.
export function renameSkills(save) {
  const rename = skill => SKILL_RENAMES[skill] || skill;
  const renameKeys = saved =>
    isObject(saved) ? Object.fromEntries(Object.entries(saved).map(([key, value]) => [rename(key), value])) : saved;
  const renameValues = saved =>
    isObject(saved)
      ? Object.fromEntries(
          Object.entries(saved).map(([key, value]) => [key, typeof value === 'string' ? rename(value) : value]),
        )
      : saved;
  return {
    ...save,
    skills: renameKeys(save.skills),
    sockets: renameKeys(save.sockets),
    gems: renameKeys(save.gems),
    bar: renameValues(save.bar),
  };
}

export function restoreSkills(player, save) {
  if (isObject(save.skills)) {
    player.skills = {};
    for (const [skill, rank] of Object.entries(save.skills)) {
      if (isOwnSkill(player, skill)) player.skills[skill] = toNumber(rank, 1, 1, MAX_RANK);
    }
  }
  if (isObject(save.bar)) {
    for (const key of BAR_KEYS) {
      player.bar[key] = player.skills[save.bar[key]] ? save.bar[key] : null;
    }
  }
  player.skillPts = toNumber(save.skillPts, 0, 0, MAX_POINTS);
}

// The skill tree. The picks are made again in order, by the same rule as in the game, so a bad save can't skip one.
export function restorePaths(player, save) {
  player.paths = {};
  if (!ROOT_SKILL[player.cls]) return;
  if (save.tree && isObject(save.paths)) {
    pickPathsAgain(player, save.paths);
    refundRemovedSkills(player, save.skills);
  } else {
    refundAllButFirst(player); // from before the tree: they choose again
  }
  keepPickedSkills(player);
  if (save.skv !== SKILL_SAVE) convertOldRanks(player);
  player.mem = readBookRanks(player, save.mem);
  for (const key of BAR_KEYS) {
    if (!player.skills[player.bar[key]]) player.bar[key] = null;
  }
}

function pickPathsAgain(player, saved) {
  for (const level of PATH_LEVELS) {
    if (canPickPath(player, level, saved[level])) player.paths[level] = saved[level];
  }
}

// Skills that are no longer in the game. Rank 1 came free with the pick.
function refundRemovedSkills(player, saved) {
  for (const [skill, rank] of Object.entries(saved || {})) {
    if (!ACTIVE[skill]) player.skillPts += Math.max(0, (rank | 0) - 1);
  }
}

function refundAllButFirst(player) {
  for (const skill of Object.keys(player.skills)) {
    if (skill === ROOT_SKILL[player.cls]) continue;
    player.skillPts += player.skills[skill];
    delete player.skills[skill];
  }
}

function keepPickedSkills(player) {
  const picked = new Set(PATH_LEVELS.map(level => PATHS[level][player.paths[level]]).filter(Boolean));
  for (const skill of Object.keys(player.skills)) {
    if (!ACTIVE[skill].path || picked.has(skill)) continue;
    player.skillPts += rankRefund(player.skills[skill]);
    delete player.skills[skill];
  }
  for (const skill of picked) {
    player.skills[skill] ||= 1;
  }
}

// From when skills went to rank 5: carried over as strong as they were, with anything above 5 refunded.
function convertOldRanks(player) {
  for (const [skill, rank] of Object.entries(player.skills)) {
    if (rank > OLD_MAX_RANK) player.skillPts += rank - OLD_MAX_RANK;
    const isLearned = rank > 1 || ACTIVE[skill].path || player.level > 1;
    if (isLearned) player.skills[skill] = oldRank(Math.min(OLD_MAX_RANK, rank));
  }
}

// What books had raised each skill to, remembered for after the tree is reset.
function readBookRanks(player, saved) {
  const good = entriesOf(saved).filter(([skill]) => isOwnSkill(player, skill));
  return Object.fromEntries(good.map(([skill, rank]) => [skill, toNumber(rank, POINT_RANKS, POINT_RANKS, MAX_RANK)]));
}
