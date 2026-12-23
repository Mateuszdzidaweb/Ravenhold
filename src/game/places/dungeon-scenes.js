// The dungeons in the world: their doors on the main map, and their insides, built the first time you go in and taken
// down when they have stood empty for a while. An inside is `world.dg[key]`; the key is also the name of its zone.
import { DUNGEONS } from '../../../shared/dungeon.js';
import { buildCaveMouth } from '../../render/dungeons/cave-mouth.js';
import { buildGlacierMouth } from '../../render/dungeons/glacier-mouth.js';
import { freeUnshared } from '../../render/free-object.js';
import { skipSoftShadows } from '../../render/scene.js';
import { dungeonRun } from './dungeon-run.js';

const FETCH_DISTANCE = 30; // metres from a door
const FETCH_CHECK_INTERVAL = 2000; // ms
const EMPTY_TIME = 120000; // ms an inside is kept
const EMPTY_CHECK_INTERVAL = 10000; // ms
const PAINT_TIME = 30; // ms
const TORCH_DUST_RATE = 9; // motes a second

// The insides' code isn't in the first download.
const IMPORTS = {
  ice: () => import('../../render/dungeons/glacier-interior.js').then(module => module.buildGlacier),
  cave: () => import('../../render/dungeons/cave-interior.js').then(module => module.buildCave),
};

const builders = {}; // by theme: a promise of the function that builds an inside
const emptySince = {}; // by key: performance.now, in ms
let isLoading = false;

let game; // src/main.js's shared state
let shared; // { textures, time, motesPosition }: what the insides share with the rest of the world

export function initDungeonScenes(sharedState, sharedParts) {
  game = sharedState;
  shared = sharedParts;
  game.world.dg = {};
  for (const dungeon of Object.values(DUNGEONS)) {
    addDoor(dungeon);
  }
  setInterval(takeDownEmpty, EMPTY_CHECK_INTERVAL);
  setInterval(fetchNearby, FETCH_CHECK_INTERVAL);
}

export function isDungeonLoading() {
  return isLoading;
}

// Builds an inside, about a second's work, behind the loading picture. Returns it.
export async function loadInside(key) {
  isLoading = true;
  try {
    await loadingPicturePainted();
    const dungeon = DUNGEONS[key];
    const build = await getBuilder(dungeon.theme);
    return addInside(key, dungeon, build);
  } finally {
    isLoading = false;
  }
}

export function takeDown(key) {
  const { scene, world } = game;
  const inside = world.dg[key];
  if (!inside) return;
  scene.remove(inside);
  delete world.dg[key];
  delete emptySince[key];
  if (DUNGEONS[key].theme === 'ice') world.glacierObj = null;
  forgetParts(inside);
  removeWhere(game.emitters, emitter => emitter.zone === key);
  freeUnshared(inside, scene);
}

// Building keeps the browser too busy to show anything new.
function loadingPicturePainted() {
  return new Promise(resolve => {
    requestAnimationFrame(() => setTimeout(resolve, PAINT_TIME));
  });
}

function addDoor(dungeon) {
  const { emitters, scene, world } = game;
  const buildDoor = dungeon.theme === 'ice' ? buildGlacierMouth : buildCaveMouth;
  const parts = { emitters, pickables: world.pickables, tex: shared.textures };
  world.town.add(buildDoor(parts, dungeon));
  skipSoftShadows(scene, parts.noAO);
}

function addInside(key, dungeon, build) {
  const { emitters, scene, world } = game;
  const { textures, time, motesPosition } = shared;
  // The builder adds to these, and leaves noAO and, for the glacier, glacierObj: its braziers, walls and runes.
  const parts = { emitters, pickables: world.pickables, uTime: time, motesPos: motesPosition, tex: textures };
  const inside = build(parts, dungeon);
  world.dg[key] = inside;
  scene.add(inside);
  skipSoftShadows(scene, parts.noAO);
  if (dungeon.theme !== 'ice') {
    emitters.push({ type: 'motes', zone: key, pos: motesPosition, rate: TORCH_DUST_RATE });
  }
  if (parts.glacierObj) {
    world.glacierObj = parts.glacierObj;
    showRunAsItIs(parts.glacierObj);
  }
  return inside;
}

// The server may have told how the run stands before there was anything to show it on.
function showRunAsItIs(glacier) {
  const run = game.ui.state.me?.dg;
  if (run?.dk !== 'glacier') return;
  glacier.set(run, true);
  dungeonRun.isNew = false;
}

function forgetParts(inside) {
  const { scene, world } = game;
  const parts = new Set();
  inside.traverse(part => parts.add(part));
  removeWhere(world.pickables, ({ mesh }) => parts.has(mesh));
  removeWhere(scene.userData.noAO, part => parts.has(part));
}

// Changes the list itself: others hold on to it.
function removeWhere(list, isUnwanted) {
  const kept = list.filter(item => !isUnwanted(item));
  list.length = 0;
  for (const item of kept) {
    list.push(item);
  }
}

function getBuilder(theme) {
  const kind = theme === 'ice' ? 'ice' : 'cave';
  builders[kind] ||= IMPORTS[kind]();
  return builders[kind];
}

// Walking up to a door fetches the code for what is behind it.
function fetchNearby() {
  const { me, myZone } = game;
  if (!me || myZone !== 'town' || (builders.ice && builders.cave)) return;
  for (const { mouth, theme } of Object.values(DUNGEONS)) {
    if (Math.hypot(me.x - mouth.x, me.z - mouth.z) < FETCH_DISTANCE) getBuilder(theme);
  }
}

// An inside nobody is in takes memory and makes laptops run hot.
function takeDownEmpty() {
  const now = performance.now();
  for (const key of Object.keys(game.world.dg)) {
    if (key === game.myZone || isLoading) delete emptySince[key];
    else if (!emptySince[key]) emptySince[key] = now;
    else if (now - emptySince[key] > EMPTY_TIME) takeDown(key);
  }
}
