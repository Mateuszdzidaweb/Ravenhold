// What is left of older places: the shrine in the Northern Hills, the graveyard, the burned hamlet, the mill and the
// battlefield. Each piece draws from a sequence of its own, so moving one leaves the others as they are.
import { createRandom } from '../../../random.js';
import { addBanner, addCairn, addSpears } from './battlefield.js';
import { addBurnedCottage } from './burned-cottage.js';
import { addBrokenWell } from './broken-well.js';
import { addGrave, addTomb, addWatchtower } from './graveyard.js';
import { addMillstone, addMillWheel } from './mill.js';
import { addAltar, addBrokenWall, addFallenColumn, addPillar } from './shrine.js';

const BUILDERS = {
  wall: addBrokenWall,
  pillar: addPillar,
  fallen: addFallenColumn,
  altar: addAltar,
  grave: addGrave,
  tower: addWatchtower,
  tomb: addTomb,
  well: addBrokenWell,
  charred: addBurnedCottage,
  wheel: addMillWheel,
  millstone: addMillstone,
  cairn: addCairn,
  spears: addSpears,
  banner: addBanner,
};

export function addRuin(tools, ruin) {
  const own = createRandom(977 + (ruin.seed || 1) * 7919);
  BUILDERS[ruin.kind]?.({ ...tools, ...own }, ruin);
}
