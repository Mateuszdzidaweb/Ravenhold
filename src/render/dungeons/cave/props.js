// The game's own props, where they fit in the cave.
import { FULL_TURN } from '../../angles.js';
import { propInstance } from '../../models.js';
import { randomBetween } from '../../random.js';

// Returns whether the prop's model is loaded. Turned any way round unless `turn` says.
export function addProp(group, type, { x, z, turn = randomBetween(0, FULL_TURN), scale = 1 }) {
  const prop = propInstance(type, x, z, turn, scale);
  if (!prop) return false;
  prop.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = false;
    part.receiveShadow = true;
  });
  group.add(prop);
  return true;
}

// `around`: [{ type, angle }]. `share`: how far from the middle, of the chamber's radius.
export function addPropsAround(group, room, share, around) {
  for (const { type, angle } of around) {
    const x = room.x + Math.cos(angle) * room.r * share;
    const z = room.z + Math.sin(angle) * room.r * share;
    addProp(group, type, { x, z });
  }
}
