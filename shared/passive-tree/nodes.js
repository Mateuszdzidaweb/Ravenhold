// Every node of the passive tree, by id (web.js says what one is), and what it gives. The ids are in saved characters.
import { addBorder } from './borders.js';
import { addRegion } from './region-web.js';
import { REGIONS } from './regions.js';
import { Web } from './web.js';

export const ATTR_PICK = 3; // what an attribute node adds to the attribute the player picks

export const PASSIVES = buildTree();

function buildTree() {
  const web = new Web();
  REGIONS.forEach((region, index) => addRegion(web, region, index));
  REGIONS.forEach((region, index) => addBorder(web, region, REGIONS[(index + 1) % REGIONS.length], index));
  return web.nodes;
}

// `id` may come from a player's message, or an old save: a list of one id would read as that id, but count as a node
// of its own each time it is taken.
export const isPassive = id => typeof id === 'string' && Object.hasOwn(PASSIVES, id);

// `pick`: the attribute the player chose for an attribute node, if any.
export function nodeStats(id, pick) {
  const passive = PASSIVES[id];
  if (!passive) return {};
  return passive.kind === 'attr' ? { [pick || passive.attr]: ATTR_PICK } : passive.stats;
}
