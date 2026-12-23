// How heavy the town map is to draw: the counts, and an estimate for the busiest view.
// PERFORMANCE.md has the budgets.
//
// The costs are in draw calls. They were fitted to the game's own, measured at 18 spots in the town and the wilds
// (about 28 calls out on average). What counts lies within 24 m to the sides of the hero and 20 m up and down,
// further than the screen shows, because of the shadows.
import { ZONES } from '../../../shared/world.js';
import { describeDungeonLoad } from '../dungeon/load-estimate.js';
import { isInTown } from '../town/lists.js';

const COSTS = { buildings: 43, props: 6, decor: 2.5, chestSpots: 3, enemySpawns: 1.7 };
const BASE_COST = 70;
const DRAWN = { x: 24, z: 20 }; // metres from the hero
const ON_SCREEN = { x: 17, z: 13 };
const STEP = 4; // metres between the spots that are tried

const MOST_CALLS = 600;
const MOST_CREATURES = 75;
const CREATURE_MS = 0.02; // of each frame
const NEARLY_FULL = 0.9;
const CLEARLY_MORE = 1.1;

const LIGHTS_HELP =
  'Lamps that cast a real light (PointLight). Each one makes every lit surface in the town dearer to draw and ' +
  'recompiles the shaders; the saved map has';
const CREATURES_HELP =
  'PERFORMANCE.md: ~70 on screen is about the limit (4.35 + 0.39 ms of the 5 ms budget); put more in new areas, not ' +
  'denser ones.';

export function createLoadEstimate(editor) {
  let saved = null; // the estimate for the saved map

  return {
    forgetSaved() {
      saved = null;
    },
    show() {
      const element = document.querySelector('#perf');
      if (editor.mode === 'dungeon') {
        element.innerHTML = describeDungeonLoad(editor.dungeons.current);
        return;
      }
      const now = estimate(editor.map);
      saved ??= now;
      element.innerHTML = describe(editor.map, now, saved);
    },
  };
}

function estimate(map) {
  return { ...findBusiest(map), lights: map.props.filter(prop => prop.light).length };
}

// The spots with the most draw calls and with the most creatures on screen: { x, z, count } each.
function findBusiest(map) {
  const { minX, maxX, minZ, maxZ } = ZONES.town.bounds;
  const items = [
    ...map.buildings.map(({ cx, cz }) => ({ x: cx, z: cz, cost: COSTS.buildings })),
    ...map.props.filter(isInTown).map(({ x, z }) => ({ x, z, cost: COSTS.props })),
    ...map.decor.map(({ x, z }) => ({ x, z, cost: COSTS.decor })),
    ...map.chestSpots.map(({ x, z }) => ({ x, z, cost: COSTS.chestSpots })),
    ...map.enemySpawns.map(({ x, z }) => ({ x, z, cost: COSTS.enemySpawns, isCreature: true })),
  ];
  let calls = { count: 0 };
  let onScreen = { count: 0 };
  for (let x = minX; x < maxX; x += STEP) {
    for (let z = minZ; z < maxZ; z += STEP) {
      const here = countAround(items, x, z);
      if (here.calls > calls.count) calls = { x, z, count: here.calls };
      if (here.creatures > onScreen.count) onScreen = { x, z, count: here.creatures };
    }
  }
  return { calls, onScreen };
}

function countAround(items, x, z) {
  let calls = BASE_COST;
  let creatures = 0;
  for (const item of items) {
    const dx = Math.abs(item.x - x);
    const dz = Math.abs(item.z - z);
    if (dx < DRAWN.x && dz < DRAWN.z) calls += item.cost;
    if (item.isCreature && dx < ON_SCREEN.x && dz < ON_SCREEN.z) creatures++;
  }
  return { calls: Math.round(calls), creatures };
}

function describe(map, now, saved) {
  const { calls, onScreen, lights } = now;
  const milliseconds = (onScreen.count * CREATURE_MS).toFixed(2);
  const callsChange = describeChange(calls.count, saved.calls.count);
  const callsHelp =
    `Estimated draw calls in the busiest camera view (around ${describeSpot(calls)}); the saved map: ` +
    `${saved.calls.count}. Budget ${MOST_CALLS} (PERFORMANCE.md).`;
  const creaturesHelp =
    `Most creatures in one camera view (around ${describeSpot(onScreen)}): about ${milliseconds} ms of frame on top ` +
    `of the town's. ${CREATURES_HELP}`;
  return [
    `<span>Props <b>${map.props.filter(isInTown).length}</b></span>`,
    `<span>Decor <b>${map.decor.length}</b></span>`,
    `<span>Creatures <b>${map.enemySpawns.length}</b></span>`,
    `<span>Chests <b>${map.chestSpots.length}</b></span>`,
    createCounter({
      text: `Lights <b>${lights}</b>${describeChange(lights, saved.lights)}`,
      help: `${LIGHTS_HELP} ${saved.lights}. PERFORMANCE.md: no new lights.`,
      state: lights > saved.lights ? 'bad' : '',
    }),
    createCounter({
      text: `Draw calls ≈ <b>${calls.count}</b>${callsChange} / ${MOST_CALLS} calls`,
      help: callsHelp,
      state: judge(calls.count, saved.calls.count, MOST_CALLS),
    }),
    createCounter({
      text: `On screen <b>${onScreen.count}</b>${describeChange(onScreen.count, saved.onScreen.count)}`,
      help: creaturesHelp,
      state: judge(onScreen.count, saved.onScreen.count, MOST_CREATURES),
    }),
  ].join('');
}

const createCounter = ({ text, help, state }) => `<span class="${state}" title="${help}">${text}</span>`;

const describeSpot = ({ x, z }) => `${x?.toFixed(0)}, ${z?.toFixed(0)}`;

function describeChange(now, before) {
  if (now === before) return '';
  return ` <small>(${now > before ? '+' : ''}${now - before})</small>`;
}

// Warns about what this edit adds, or a map that is nearly or quite over its budget.
function judge(now, before, budget) {
  if (now > budget) return 'bad';
  return now > before * CLEARLY_MORE || now > budget * NEARLY_FULL ? 'warn' : '';
}
