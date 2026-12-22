// The way a pavement takes from a door to the nearest street, round the buildings: the cheapest over a grid a metre
// apart, where a turn costs as much as three steps, so the paths run straight.
import { QUAY_X } from '../../../../shared/world.js';
import { isInBuilding, sampleMask } from './ground-area.js';

const REACH = 40; // metres from the door, each way
const SIZE = 2 * REACH + 1; // the grid's nodes each way
const INSIDE_WALLS = 33.5;
const TURN_COST = 3;
const LONGEST = 60;

const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const nodeAt = (column, row) => row * SIZE + column;
const columnOf = node => node % SIZE;
const rowOf = node => Math.floor(node / SIZE);

// The search goes through "states": a node and the direction it was reached in.
const stateAt = (node, direction) => node * 4 + direction;
const nodeOf = state => state >> 2;
const directionOf = state => state & 3;

// door: { x, z, stepX, stepZ }, the step leading out of the house.
// Returns the points [x, z] from the door to the street, a metre apart, or null.
export function findRoute(door, cobbles) {
  const { isFree, isStreet } = surveyGround(door, cobbles);
  const direction = DIRECTIONS.findIndex(([x, z]) => x === door.stepX && z === door.stepZ);
  const firstNode = nodeAt(REACH + door.stepX, REACH + door.stepZ);
  if (!isFree[firstNode]) return null;

  const costs = new Float32Array(SIZE * SIZE * 4).fill(Infinity);
  const cameFrom = new Int32Array(SIZE * SIZE * 4).fill(-1);
  const firstState = stateAt(firstNode, direction);
  costs[firstState] = 1;
  const open = [firstState];
  while (open.length) {
    const state = takeCheapest(open, costs);
    if (isStreet[nodeOf(state)]) return traceRoute(door, cameFrom, state);
    for (const [next, cost] of stepsFrom(state, isFree)) {
      const total = costs[state] + cost;
      if (total >= costs[next] || total >= LONGEST) continue;
      if (costs[next] === Infinity) open.push(next);
      costs[next] = total;
      cameFrom[next] = state;
    }
  }
  return null;
}

function surveyGround(door, cobbles) {
  const isFree = new Uint8Array(SIZE * SIZE);
  const isStreet = new Uint8Array(SIZE * SIZE);
  for (let node = 0; node < SIZE * SIZE; node++) {
    const [x, z] = pointAt(door, node);
    const isOutside = Math.abs(x) > INSIDE_WALLS || Math.abs(z) > INSIDE_WALLS || x < QUAY_X + 1;
    if (isOutside || isInBuilding(x, z, 0.9)) continue;
    isFree[node] = 1;
    if (sampleMask(cobbles, x, z) > 0.6) isStreet[node] = 1;
  }
  return { isFree, isStreet };
}

const pointAt = (door, node) => [door.x + columnOf(node) - REACH, door.z + rowOf(node) - REACH];

// A plain look through the list: it is done once, at load, over a few thousand states.
function takeCheapest(open, costs) {
  let best = 0;
  for (let index = 1; index < open.length; index++) {
    if (costs[open[index]] < costs[open[best]]) best = index;
  }
  const state = open[best];
  open[best] = open[open.length - 1];
  open.pop();
  return state;
}

// The states one step away, each with what the step costs.
function stepsFrom(state, isFree) {
  const node = nodeOf(state);
  const direction = directionOf(state);
  const steps = [];
  DIRECTIONS.forEach(([stepX, stepZ], newDirection) => {
    const isTurningBack = (newDirection + 2) % 4 === direction;
    const column = columnOf(node) + stepX;
    const row = rowOf(node) + stepZ;
    const isOnGrid = column >= 0 && row >= 0 && column < SIZE && row < SIZE;
    if (isTurningBack || !isOnGrid || !isFree[nodeAt(column, row)]) return;
    const cost = newDirection === direction ? 1 : 1 + TURN_COST;
    steps.push([stateAt(nodeAt(column, row), newDirection), cost]);
  });
  return steps;
}

function traceRoute(door, cameFrom, end) {
  const points = [];
  for (let state = end; state >= 0; state = cameFrom[state]) {
    points.push(pointAt(door, nodeOf(state)));
  }
  points.push([door.x, door.z]);
  return points.reverse();
}
