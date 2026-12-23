// A saved character's passive tree.
import { isPassive } from '../../../passive-tree.js';
import { questPassivePts } from '../../../quests.js';
import { PASSIVES } from '../../../skills.js';
import { ATTRIBUTES } from '../passives.js';
import { entriesOf, toNumber } from './read.js';

// The tree's shape: a character saved with an older one gets the points back.
export const TREE_VERSION = 4;

const MAX_POINTS = 200;

export function restorePassives(player, save) {
  const isCurrent = save.tree === TREE_VERSION;
  player.passivePts = toNumber(save.passivePts, 0, 0, MAX_POINTS);
  player.attrPick = {};
  if (Array.isArray(save.passives)) {
    player.passives = new Set(['root']);
    if (isCurrent) takeNodes(player, save.passives);
    else giveAllPointsBack(player, save);
  }
  if (isCurrent) restoreAttributePicks(player, save.attrPick);
}

// A node that no longer exists, or is there twice, gives its point back.
function takeNodes(player, nodes) {
  for (const node of nodes) {
    if (node === 'root') continue;
    if (isPassive(node) && !player.passives.has(node)) player.passives.add(node);
    else player.passivePts++;
  }
}

// A point for each level and for each boss quest done. The client says so when they next open the game (`treeReset`).
function giveAllPointsBack(player, save) {
  player.passivePts = Math.max(0, player.level - 1) + questPassivePts(player.quests);
  if (save.tree) player.treeReset = true;
}

function restoreAttributePicks(player, saved) {
  for (const [node, attribute] of entriesOf(saved)) {
    const isAttributeNode = player.passives.has(node) && PASSIVES[node]?.kind === 'attr';
    if (isAttributeNode && ATTRIBUTES.includes(attribute)) player.attrPick[node] = attribute;
  }
}
