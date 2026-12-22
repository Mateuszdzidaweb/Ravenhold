// Who is inside a copy of a dungeon. `members` also holds those who are out of it for now, with a town portal open.
export function getMembersInside(sim, copy) {
  return [...copy.members].map(id => sim.ents.get(id)).filter(member => member?.dg === copy.id);
}

export function tellMembers(sim, copy, event) {
  for (const { id } of getMembersInside(sim, copy)) {
    sim.events.push({ ...event, id });
  }
}
