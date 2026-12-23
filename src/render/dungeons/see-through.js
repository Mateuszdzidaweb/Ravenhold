// Finds what is see-through in a dungeon: light on the floor, water, rings, the exit's disc. The soft shadows would
// treat it as solid floor and darken everything round it.
export function findSeeThrough(group) {
  const found = [];
  group.traverse(part => {
    if (part.isMesh && part.material?.transparent) found.push(part);
  });
  return found;
}
