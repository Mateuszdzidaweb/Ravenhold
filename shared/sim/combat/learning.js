// The skill tree: choosing its paths, spending skill points, and taking it all back. Past the ranks points can buy,
// skills grow with books (readBook, items/books.js). Part of the Sim (shared/sim.js copies these methods onto it, so
// `this` is the Sim).
import {
  ACTIVE,
  PATHS,
  POINT_RANKS,
  canPickPath,
  hasTreePicks,
  masteries,
  rankRefund,
  rankReq,
  respecCost,
} from '../../skills.js';
import { BAR_KEYS } from '../character.js';
import { isSafeSpot } from '../zones.js';

export class LearningPart {
  learn(player, id) {
    if (!canLearn(player, id)) return;
    const rank = (player.skills[id] || 0) + 1;
    player.skills[id] = rank;
    player.skillPts--;
    player.dirty = true;
    if (rank === POINT_RANKS) this.masterSkill(player, id);
    if (rank === 1) putOnBar(player, id);
    this.qEvent(player, 'learn');
  }

  // After a reset of the tree, a skill goes straight back to the mastery it had reached.
  masterSkill(player, id) {
    if (player.mem?.[id] > POINT_RANKS) player.skills[id] = player.mem[id];
    this.events.push({ e: 'skillup', id: player.id, s: id, r: player.skills[id] });
  }

  // One of the tree's ways at a level, and with it the first rank of its skill.
  pickPath(player, level, element) {
    if (!canPickPath(player, level, element)) return;
    const id = PATHS[+level][element];
    player.paths[+level] = element;
    player.skills[id] = 1;
    player.mastery = masteries(player);
    this.recalc(player);
    player.dirty = true;
    putOnBar(player, id);
    this.qEvent(player, 'learn');
    this.events.push({ e: 'pathpick', id: player.id, lvl: +level, el: element, s: id });
  }

  // In town, for gold: every rank above the free first one comes back as points, and the gems go back to the bag.
  resetSkills(player) {
    const deny = msg => this.events.push({ e: 'deny', id: player.id, msg });
    if (!hasTreePicks(player)) {
      deny('Nothing to reset');
      return;
    }
    if (!isSafeSpot(player.zone, player.x)) {
      deny('The skill tree can only be reset in town');
      return;
    }
    const cost = respecCost(player);
    if (player.gold < cost) {
      deny(`Resetting costs ${cost} gold`);
      return;
    }
    this.forgetTreeSkills(player);
    for (const key of BAR_KEYS) {
      if (!player.skills[player.bar[key]]) player.bar[key] = null;
    }
    player.paths = {};
    player.mastery = [];
    player.buffs = player.buffs.filter(buff => !ACTIVE[buff.s]?.path);
    player.gold -= cost;
    this.recalc(player);
    this.events.push({ e: 'respec', id: player.id, cost });
  }

  forgetTreeSkills(player) {
    const pointsBefore = player.skillPts;
    for (const id in player.skills) {
      if (!ACTIVE[id]?.path) continue;
      this.unsocketAll(player, id);
      // What books raised it to is remembered, for when it is mastered again.
      if (player.skills[id] > POINT_RANKS) (player.mem ||= {})[id] = player.skills[id];
      player.skillPts += rankRefund(player.skills[id]);
      delete player.skills[id];
    }
    // Never more than their levels gave: an old save's ranks may be worth more than the points spent on them.
    player.skillPts = Math.min(player.skillPts, Math.max(pointsBefore, player.level - 1));
  }
}

function canLearn(player, id) {
  const skill = ACTIVE[id];
  if (!skill || skill.cls !== player.cls || player.skillPts <= 0) return false;
  // The first rank of a path's skill comes with the path.
  if (skill.path && !player.skills[id]) return false;
  const rank = (player.skills[id] || 0) + 1;
  return rank <= POINT_RANKS && player.level >= rankReq(id, rank);
}

function putOnBar(player, id) {
  const freeKey = BAR_KEYS.find(key => !player.bar[key]);
  if (freeKey) player.bar[freeKey] = id;
}
