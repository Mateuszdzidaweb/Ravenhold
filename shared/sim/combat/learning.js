// Spending a skill point. Past the ranks points can buy, skills grow with books (readBook, items.js). Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { ACTIVE, POINT_RANKS, rankReq } from '../../skills.js';
import { BAR_KEYS } from '../character.js';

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
