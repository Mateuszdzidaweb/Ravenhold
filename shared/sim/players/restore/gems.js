// A saved character's skill sockets and the gems in them.
import { gemFam, gemFits, gemId, isGem, MAX_SOCKETS, migrateGem } from '../../../gems.js';
import { ACTIVE } from '../../../skills.js';
import { entriesOf, toNumber } from './read.js';
import { isOwnSkill } from './skills.js';

const MAX_GRADE = 3;

export function restoreGems(player, save) {
  player.sockets = {};
  player.gems = {};
  for (const [skill, saved] of entriesOf(save.sockets)) {
    const count = toNumber(saved, 0, 0, MAX_SOCKETS);
    if (count && isOwnSkill(player, skill)) player.sockets[skill] = count;
  }
  const leftOver = [];
  for (const [skill, saved] of entriesOf(save.gems)) {
    if (Array.isArray(saved)) placeGems(player, skill, saved, leftOver);
  }
  putInBag(player, leftOver);
}

function placeGems(player, skill, saved, leftOver) {
  const placed = new Array(MAX_SOCKETS).fill(null);
  for (const [index, old] of saved.slice(0, MAX_SOCKETS).entries()) {
    const item = migrateGem(old);
    if (!isGem(item)) continue;
    const gem = { ...item, g: toNumber(item.g, 1, 1, MAX_GRADE), qty: 1 };
    if (canPlace(player, skill, index, gem, placed)) placed[index] = gem;
    else leftOver.push(gem);
  }
  if (placed.some(Boolean)) player.gems[skill] = placed;
}

// In an open socket of a skill they know, one of a kind, and only one that changes the skill's shape or element.
function canPlace(player, skill, index, gem, placed) {
  if (!isOwnSkill(player, skill) || !player.skills[skill]) return false;
  if (index >= (player.sockets[skill] | 0)) return false;
  const { kind, el: element } = ACTIVE[skill];
  if (!gemFits(gemId(gem), kind, element, skill)) return false;
  const family = gemFam(gem);
  const isAlone = family && family !== 'strike';
  return !placed.some(other => other && (other.base === gem.base || (isAlone && gemFam(other) === family)));
}

function putInBag(player, gems) {
  for (const gem of gems) {
    const free = player.inv.indexOf(null);
    if (free >= 0) player.inv[free] = gem;
  }
}
