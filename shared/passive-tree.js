// The passive tree: a web of nodes around a class medallion, with six regions and Fortune's nodes between them. This is
// only the door: the parts are in passive-tree/. What the regions' nodes give is in passive-tree/regions/, and the
// design in docs/design/combat.md.
export { ATTR_PICK, isPassive, nodeStats, PASSIVES } from './passive-tree/nodes.js';
export { MEDALLION, TREE_H, TREE_W } from './passive-tree/places.js';
export { ALL_REGIONS, REGIONS } from './passive-tree/regions.js';
export { canAllocate, canRefund, refundCost, routeTo } from './passive-tree/routes.js';
