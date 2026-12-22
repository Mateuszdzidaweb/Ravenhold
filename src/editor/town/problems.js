// What is wrong with the edited town map: things in each other's way, places nobody can reach, what can't be saved.
// Each problem is { text, isBad }, with the `list` and `item` it is about, if there is one.
import { onRoad } from '../../../shared/roads.js';
import { NPCS, PORTALS, VENDORS } from '../../../shared/world.js';
import { clamp } from '../values.js';
import { isInRegion } from './items.js';
import { isInTown } from './lists.js';

const TOUCHING = 0.05; // metres two shapes may share without a warning

export function findTownProblems(editor) {
  const { map, walkable, creatures } = editor;
  const getName = ({ kind }) => creatures[kind]?.name || kind;
  return [
    ...editor.saving.findTownErrors().map(error => ({ text: `Can't save: ${error}`, isBad: true })),
    ...findPropProblems(map),
    ...map.enemySpawns.flatMap(item => findSpotProblem('enemySpawns', item, getName(item), walkable)),
    ...map.chestSpots.flatMap(item => findSpotProblem('chestSpots', item, 'Chest spot', walkable)),
    ...findCutOffPeople(walkable),
    ...map.regions
      .filter(region => !map.enemySpawns.some(spawn => isInRegion(region, spawn)))
      .map(item => ({ text: `${item.name} has no creatures in it`, isBad: false, list: 'regions', item })),
  ];
}

function findPropProblems({ props, buildings, streets, dirtPaths }) {
  const problems = [];
  const townProps = props.filter(isInTown);
  const roads = [...streets, ...dirtPaths];
  townProps.forEach((prop, index) => {
    const add = (text, isBad) => problems.push({ text: `${prop.type} ${text}`, isBad, list: 'props', item: prop });
    for (const other of townProps.slice(index + 1)) {
      if (isOverlapping(prop, other)) add(`overlaps a ${other.type}`, false);
    }
    for (const { id, cx, cz, w, d } of buildings) {
      if (isOverlapping(prop, { shape: 'r', x: cx, z: cz, w, d })) add(`stands inside ${id}`, true);
    }
    const reach = prop.shape === 'c' ? prop.r : Math.max(prop.w, prop.d) / 2;
    if (roads.some(road => onRoad(road, prop.x, prop.z, reach))) add('is on a road or path', false);
  });
  return problems;
}

const SPOT_PROBLEMS = {
  'off the map': 'is off the map',
  blocked: 'stands on a blocked spot',
  'cut off': "can't be reached from the town",
};

function findSpotProblem(list, item, name, walkable) {
  const problem = SPOT_PROBLEMS[walkable.getState(item.x, item.z)];
  return problem ? [{ text: `${name} ${problem}`, isBad: true, list, item }] : [];
}

function findCutOffPeople(walkable) {
  const problems = [];
  const isTown = ({ zone }) => zone === 'town';
  for (const person of [...NPCS.filter(isTown), ...VENDORS]) {
    if (walkable.getState(person.x, person.z) !== 'cut off') continue;
    problems.push({ text: `${person.name || person.look || person.id} can't be reached`, isBad: true });
  }
  for (const portal of PORTALS.filter(isTown)) {
    if (!['blocked', 'cut off'].includes(walkable.getState(portal.x, portal.z))) continue;
    problems.push({ text: `The way to ${portal.to} is cut off`, isBad: true });
  }
  return problems;
}

// Shapes are circles ('c', with `r`) or boxes ('r', with `w` and `d`).
function isOverlapping(first, second) {
  const [dx, dz] = [Math.abs(first.x - second.x), Math.abs(first.z - second.z)];
  const areCircles = first.shape === 'c' && second.shape === 'c';
  if (areCircles) return Math.hypot(dx, dz) < first.r + second.r - TOUCHING;
  if (first.shape !== 'c' && second.shape !== 'c') {
    return dx < (first.w + second.w) / 2 - TOUCHING && dz < (first.d + second.d) / 2 - TOUCHING;
  }
  const [circle, box] = first.shape === 'c' ? [first, second] : [second, first];
  const nearestX = clamp(circle.x, box.x - box.w / 2, box.x + box.w / 2);
  const nearestZ = clamp(circle.z, box.z - box.d / 2, box.z + box.d / 2);
  return Math.hypot(circle.x - nearestX, circle.z - nearestZ) < circle.r - TOUCHING;
}
