// Skills, their tree and ranks, the passive tree and a character's stats: everything the server and the page share
// about them. This is only the door: skills are in skills/ (all.js says what one is made of), the passive tree in
// passive-tree.js and the stats in stats/. The design is in docs/design/combat.md.
export {
  REGIONS,
  FORTUNE,
  ALL_REGIONS,
  PASSIVES,
  TREE_NODES,
  TREE_W,
  TREE_H,
  MEDALLION,
  ATTR_PICK,
  canAllocate,
  routeTo,
  canRefund,
  refundCost,
  nodeStats,
  regionOf,
} from './passive-tree.js';
export { ACTIVE, aimOf } from './skills/all.js';
export { WAVE_LEAD } from './skills/archer/poison.js';
export { MASTERY, MASTERY_PICKS } from './skills/mastery.js';
export { oldRank, SKILL_RENAMES, SKILL_SAVE } from './skills/old-saves.js';
export { ELEMENTS, PATH_LEVELS, pathCol, pathEls, pathName, WAY_ORDER, WAYS } from './skills/paths.js';
export {
  M_RANK,
  MAX_RANK,
  maxRank,
  P_RANK,
  POINT_RANKS,
  rankName,
  rankPower,
  rankRefund,
  rankReq,
  rankTier,
  skillMult,
  skillRadius,
} from './skills/ranks.js';
export { ROOT_SKILL } from './skills/roots.js';
export { TALENT } from './skills/statuses.js';
export {
  CAPSTONE_PICKS,
  canPickPath,
  hasTreePicks,
  mainPaths,
  masteries,
  PATHS,
  pathsWaiting,
  respecCost,
} from './skills/tree.js';
export { QUAKE_ECHO } from './skills/warrior/earthbreaker.js';
export { ATTR, CLASSES } from './stats/classes.js';
export { armourDR, computeStats, STAMINA } from './stats/compute.js';
export { STAT_LABEL } from './stats/text.js';
