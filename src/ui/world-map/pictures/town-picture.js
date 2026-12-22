// The picture of the town and its wilds, painted from the same lists the 3D world is built from and from what the
// build put where (map-marks.js), so every tree, rock and ruin on it is really there.
import { agePaper, createPainter } from './painter.js';
import { paintBuildings, paintPier, paintTowers, paintWalls } from './town/buildings.js';
import { paintDungeonDoors } from './town/dungeon-doors.js';
import { paintFields, paintRoads } from './town/fields-and-roads.js';
import { paintHarbour, paintMeadow } from './town/ground.js';
import { paintSquare, paintStreets, paintTownGrass, paintTownTrees } from './town/streets.js';
import { paintWaters } from './town/waters.js';
import { paintWilds } from './town/wilds.js';

// All of it draws from one sequence of chance, so the order matters.
export function paintTown(canvas, bounds, brushes = null) {
  const painter = createPainter(canvas, bounds, { seed: 20231, brushes });
  paintMeadow(painter);
  paintHarbour(painter);
  paintFields(painter);
  paintRoads(painter);
  paintWaters(painter);
  paintWilds(painter);
  paintTownGrass(painter);
  paintStreets(painter);
  paintSquare(painter);
  paintTownTrees(painter);
  paintBuildings(painter);
  paintWalls(painter);
  paintTowers(painter);
  paintPier(painter);
  paintDungeonDoors(painter);
  agePaper(painter, { lightGrain: 'rgba(255,240,200,0.035)', rim: 'rgba(10,6,0,0.5)' });
}
