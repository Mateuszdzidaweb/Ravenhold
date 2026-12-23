// What a run through the glacier is about: braziers to light, and the walls of ice they and the runes open. Their state
// comes from the server.
import { addBrazierPick, createBrazierMaker } from './braziers.js';
import { createWallMaker } from './ice-wall.js';

export function addObjectives(site) {
  const { dungeon, group } = site;
  const addBrazier = createBrazierMaker(site);
  const addWall = createWallMaker(site);
  const braziers = (dungeon.braziers ?? []).map((spot, index) => {
    const brazier = addBrazier(spot);
    return Object.assign(brazier, { pick: addBrazierPick(group, spot, index) });
  });
  // these always burn: the Colossus's armour melts beside them
  const hallBraziers = (dungeon.hallBraziers ?? []).map(addBrazier);
  for (const brazier of hallBraziers) {
    brazier.setLit(true);
  }
  const walls = (dungeon.gates ?? []).map(addWall);

  // `run`: { br: which braziers are lit, ru: how many runes you hold, open: the ids of the open gates }.
  // `isAtOnce`: show it as it is, without effects: you just came in.
  function set(run, isAtOnce) {
    braziers.forEach((brazier, index) => {
      const isLit = Boolean(run?.br?.[index]);
      if (isLit !== brazier.lit) brazier.setLit(isLit);
    });
    for (const wall of walls) {
      wall.showRunes(run?.ru ?? 0);
      wall.setOpen(Boolean(run?.open?.includes(wall.gate.id)), isAtOnce);
    }
  }

  function tick(dt, time, camera) {
    for (const wall of walls) {
      wall.tick(dt);
    }
    for (const brazier of braziers) {
      brazier.tick(time, camera);
    }
    for (const brazier of hallBraziers) {
      brazier.tick(time, camera);
    }
  }

  return { braziers, walls, set, tick };
}
