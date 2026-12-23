// Who is only there to be looked at: the townsfolk walking about, the farm's workers, and the animals in the wilds.
import { createModelFigure } from '../../render/models/figures/figure.js';
import { createFarmfolk } from '../../render/passers-by/farmfolk.js';
import { createTownsfolk } from '../../render/passers-by/townsfolk.js';
import { createWildlife } from '../../render/passers-by/wildlife.js';
import { skipSoftShadows } from '../../render/scene.js';
import { isInView } from '../picture/camera.js';
import { daylight } from '../picture/day-cycle.js';
import { HAS_MODELS } from './figures.js';

const TOWNSFOLK_COUNT = 9;

let game; // src/main.js's shared state
let crowds; // { townsfolk, farmers, wildlife }, or null without models: figures drawn by code are too heavy for this

export function addPassersBy(sharedState) {
  game = sharedState;
  crowds = HAS_MODELS ? createCrowds() : null;
  if (crowds) skipSoftShadows(game.scene, crowds.wildlife.noAO);
}

export function updatePassersBy(dt) {
  if (!crowds || game.myZone !== 'town') return;
  crowds.townsfolk.update(dt, daylight.hour, isInView);
  crowds.farmers.update(dt, daylight.hour, isInView);
  crowds.wildlife.update(dt, daylight.hour, isInView, game.me);
}

export function getPassersBy() {
  if (!crowds) return [];
  return [...crowds.townsfolk.getFigures(), ...crowds.farmers.getFigures()];
}

function createCrowds() {
  const parent = game.world.town;
  const make = model => createModelFigure(model, { fitsStride: true });
  return {
    townsfolk: createTownsfolk({ parent, make, count: TOWNSFOLK_COUNT }),
    farmers: createFarmfolk({ parent, make }),
    wildlife: createWildlife({ parent, make }),
  };
}
