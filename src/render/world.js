// Builds the visible world, outdoors and in, from shared/world.js. The parts are in src/render/world/.
//
// Most parts draw from one sequence of chance (world-random.js), so the order they are built in is part of how the
// world looks: moving a line here moves the trees.
import * as THREE from 'three';
import { ZONES } from '../../shared/world.js';
import { THEME } from '../theme.js';
import { Batch } from './builder.js';
import { restartPlantSequence } from './nature/sequence.js';
import { buildRidges } from './ridges.js';
import { addBountyBoard } from './world/clutter/bounty-board.js';
import { addFantasyDecoration } from './world/clutter/fantasy-decoration.js';
import { addCampClutter, addDecorModels, addMarketClutter } from './world/clutter/scanned-clutter.js';
import { addStreetClutter } from './world/clutter/street-clutter.js';
import { addWeaponRacks } from './world/clutter/weapon-racks.js';
import { addWildRocks } from './world/clutter/wild-rocks.js';
import { addGrass } from './world/ground/grass.js';
import { createGroundMasks } from './world/ground/ground-masks.js';
import { addGround } from './world/ground/ground.js';
import { addPavements } from './world/ground/pavements.js';
import { addRoadStones } from './world/ground/road-stones.js';
import { addHarbour } from './world/harbour/harbour.js';
import { addHouses } from './world/houses/houses.js';
import { createKeptClear } from './world/kept-clear.js';
import { clearMapMarks } from './world/map-marks.js';
import { createMaterials } from './world/materials.js';
import { addExtraWoods } from './world/plants/extra-woods.js';
import { addLeafLitter } from './world/plants/leaf-litter.js';
import { createPlants } from './world/plants/plants.js';
import { addUndergrowth } from './world/plants/undergrowth.js';
import { addWoods } from './world/plants/woods.js';
import { addProps } from './world/props/props.js';
import { buildExchange, buildFarmhouse } from './world/rooms/farmhouse-and-exchange.js';
import { buildPlayerHouse } from './world/rooms/player-house.js';
import { buildTavern } from './world/rooms/tavern.js';
import { addTownWalls } from './world/town-walls.js';
import { addWilds } from './world/wilds/wilds.js';
import { restartSequence } from './world/world-random.js';

const isDark = THEME.id === 'dark';

// `shared` holds the uniforms every part of the game uses.
export function buildWorld(textures, { uTime: time }) {
  clearMapMarks();
  restartSequence();
  restartPlantSequence();
  const world = createEmptyWorld();
  const materials = createMaterials(textures);
  world.lanternMats = [materials.lanternGlass];
  const site = { textures, materials, world, time };
  buildOutdoors(site);
  buildTavern(site);
  buildPlayerHouse(site);
  buildFarmhouse(site);
  buildExchange(site);
  measureFadeables(world);
  return world;
}

// The groups are one for each zone; the lists are what the game moves, lights, fades and picks each frame.
function createEmptyWorld() {
  return {
    town: new THREE.Group(),
    tavern: new THREE.Group(),
    home: new THREE.Group(),
    farm: new THREE.Group(),
    market: new THREE.Group(),
    spin: [],
    pulse: [],
    lamps: [],
    windowMats: [],
    emitters: [],
    fadeables: [],
    pickables: [],
    swing: [],
    fireLights: [],
    dayOnly: [],
    noAO: [],
  };
}

function buildOutdoors(site) {
  const { textures, world } = site;
  const isKeptClear = createKeptClear();
  const masks = createGroundMasks();
  addGround(site, masks);
  const isPaved = addPavements(site, masks);
  addGrass(site, masks, isPaved);
  addRoadStones(site);
  addHarbour(site);
  addHouses(site);
  addTownWalls(site);

  const batch = new Batch();
  batch.group = world.town; // for the props with a model of their own
  const townSite = { ...site, batch, plants: createPlants(site, isKeptClear) };
  addProps(townSite);
  addWilds(townSite);
  if (isDark) addDarkClutter(townSite);
  addWoods(townSite);
  if (isDark) world.town.add(buildRidges({ T: textures, bounds: ZONES.town.bounds }));
  if (THEME.world.style === 'fantasy') addFantasyDecoration(townSite);
  if (THEME.world.clutter) addStreetClutter(townSite);
  addBountyBoard(townSite);
  if (isDark) addExtraWoods(townSite, isKeptClear);
  world.town.add(batch.build());
  addUndergrowth(townSite);
  addLeafLitter(townSite, masks);
  addWildRocks(site, masks, isKeptClear);
}

function addDarkClutter(townSite) {
  addMarketClutter(townSite);
  addDecorModels(townSite);
  const crateSides = addCampClutter(townSite);
  addWeaponRacks(townSite, crateSides);
}

// Where each thing that can hide the hero stands, once everything is in its place.
function measureFadeables(world) {
  world.town.updateMatrixWorld(true);
  for (const fadeable of world.fadeables) {
    fadeable.box ??= fadeable.local.clone().applyMatrix4(fadeable.group.matrixWorld);
  }
}
