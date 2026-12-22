// The ground the wild trees, bushes and scattered rocks keep off: the buildings outside the walls, the farm's props and
// fields, the camps, the ruins and the water.
import { BUILDINGS, PROPS, inWater } from '../../../shared/world.js';

// Props that are placed outside the town, east of this line. The walls end before it.
const TOWN_EDGE_X = 36;

const BUILDING_MARGIN = 1.5; // metres
const PROP_MARGIN = 1.2;
const SHORE_MARGIN = 2.6;
const RUIN_MARGIN = 2.5;
const RUIN_GROUP_DISTANCE = 12; // ruins this near each other share one yard

export const WILD_PROPS = new Set([
  'model',
  'field',
  'fence',
  'scarecrow',
  'logpile',
  'trough',
  'hay',
  'sawhorse',
  'ph',
  'water',
  'jetty',
  'boat',
  'ruin',
  'ford',
  'bridge',
  'sign',
  'milestone',
  'wayshrine',
  'gibbet',
  'bigtree',
  'patch',
  'mist',
]);

// Returns isKeptClear(x, z). Made for each build, as the map editor changes the lists between builds.
export function createKeptClear() {
  const outside = PROPS.filter(prop => prop.zone === 'town');
  const waters = outside.filter(prop => prop.type === 'water');
  const eastYards = [
    ...BUILDINGS.filter(building => building.cx > TOWN_EDGE_X).map(buildingYard),
    ...outside.filter(prop => WILD_PROPS.has(prop.type)).map(propYard),
  ];
  const otherYards = [
    ...BUILDINGS.filter(isNorthOrSouthOfTown).map(buildingYard),
    ...ruinYards(outside.filter(prop => prop.type === 'ruin')),
    ...outside.filter(prop => prop.type === 'jetty' && prop.x <= TOWN_EDGE_X).map(propYard),
  ];
  return (x, z) =>
    (x > TOWN_EDGE_X && isInAny(eastYards, x, z)) ||
    waters.some(water => inWater(water, x, z, SHORE_MARGIN)) ||
    isInAny(otherYards, x, z);
}

const isNorthOrSouthOfTown = building => building.cx <= TOWN_EDGE_X && Math.abs(building.cz) > 36;

const isInAny = (yards, x, z) => yards.some(yard => x > yard.x0 && x < yard.x1 && z > yard.z0 && z < yard.z1);

const yardAround = (x, z, halfWidth, halfDepth) => ({
  x0: x - halfWidth,
  x1: x + halfWidth,
  z0: z - halfDepth,
  z1: z + halfDepth,
});

const buildingYard = ({ cx, cz, w, d }) => yardAround(cx, cz, w / 2 + BUILDING_MARGIN, d / 2 + BUILDING_MARGIN);

function propYard(prop) {
  const isRound = prop.shape === 'c';
  const halfWidth = isRound ? prop.r : prop.w / 2;
  const halfDepth = isRound ? prop.r : prop.d / 2;
  return yardAround(prop.x, prop.z, halfWidth + PROP_MARGIN, halfDepth + PROP_MARGIN);
}

// Each group of ruins gets a yard of its own. One yard round every ruin on the map would clear most of the forest.
function ruinYards(ruins) {
  return groupByDistance(ruins, RUIN_GROUP_DISTANCE).map(group => {
    const xs = group.map(ruin => ruin.x);
    const zs = group.map(ruin => ruin.z);
    return {
      x0: Math.min(...xs) - RUIN_MARGIN,
      x1: Math.max(...xs) + RUIN_MARGIN,
      z0: Math.min(...zs) - RUIN_MARGIN,
      z1: Math.max(...zs) + RUIN_MARGIN,
    };
  });
}

// Groups in which each thing is near at least one other of its group.
function groupByDistance(things, distance) {
  const groups = [];
  const left = new Set(things);
  for (const first of things) {
    if (!left.delete(first)) continue;
    const group = [first];
    // the group grows while it is walked, until nothing left is near any of it
    for (const member of group) {
      for (const other of left) {
        if (Math.hypot(member.x - other.x, member.z - other.z) >= distance) continue;
        left.delete(other);
        group.push(other);
      }
    }
    groups.push(group);
  }
  return groups;
}
