// The town's people and the things they look after: puts them in the world, and keeps them going every frame.
import { NPCS, VENDORS } from '../../../shared/world.js';
import { closeDialog, dialogNpc } from '../../ui/npc-dialog.js';
import { addFigure, getModelFigures, initFigures, updateFigures } from './figures.js';
import { addPassersBy, getPassersBy, updatePassersBy } from './passers-by.js';
import { addQuestGiver, initQuestGivers, updateQuestGivers } from './quest-givers.js';
import { addBountyBoard, addShopkeeper, addStash, initServices, updateServiceLabels } from './services.js';
import { addWaystones } from './waystones.js';

const SHOP_DISTANCE = 1.5; // metres between someone and the shop that is theirs
const TALK_RANGE = 4; // metres: farther away, the window closes
const SHOP_RANGE = 6;
const MARKET_RANGE = 5.5;

let game; // src/main.js's shared state

// `clock`: the shaders' shared time, { value: seconds }.
export function addTownspeople(sharedState, clock) {
  game = sharedState;
  initServices(game);
  initFigures(game);
  initQuestGivers(game, clock);
  addStash();
  addBountyBoard();
  addWaystones(game.world);
  for (const npc of NPCS) {
    addPerson(npc);
  }
  addPassersBy(game);
}

export function updateTownspeople(dt, time) {
  updateFigures(dt);
  updatePassersBy(dt);
  updateQuestGivers(time);
  updateServiceLabels();
}

export function closeWindowsLeftBehind() {
  const { me, ui } = game;
  if (!me) return;
  if (dialogNpc && distanceTo(dialogNpc) > TALK_RANGE) closeDialog();
  if (ui.state.vendor && distanceTo(ui.state.vendor) > SHOP_RANGE) ui.closeAll();
  if (ui.state.mk && !isAtMarket()) ui.closeMarket();
}

// Those with models, as three.js objects.
export function getTownspeopleModels() {
  return [...getModelFigures(), ...getPassersBy()].map(figure => figure.root);
}

function addPerson(npc) {
  const shop = VENDORS.find(vendor => isShopOf(vendor, npc));
  const figure = addFigure(npc, shop);
  if (shop) addShopkeeper(shop, figure);
  if (npc.id) addQuestGiver(npc, figure);
}

function isShopOf(vendor, npc) {
  return vendor.npc === npc.look && Math.hypot(vendor.x - npc.x, vendor.z - npc.z) < SHOP_DISTANCE;
}

function isAtMarket() {
  const broker = VENDORS.find(({ kind }) => kind === 'market');
  return game.myZone === broker.zone && distanceTo(broker) <= MARKET_RANGE;
}

function distanceTo({ x, z }) {
  return Math.hypot(game.me.x - x, game.me.z - z);
}
