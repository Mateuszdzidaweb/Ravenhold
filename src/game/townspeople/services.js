// Everything you click to open a window: the shopkeepers, the stash in your house, the bounty board and the waystones.
import * as THREE from 'three';
import { STASH, VENDORS } from '../../../shared/world.js';
import { createChest } from '../../render/chests.js';
import { createNameLabel, updateNameLabel } from '../../ui/name-label.js';
import { addClickTarget, createClickTarget } from './click-target.js';
import { removeFigure } from './figures.js';

const SHOPKEEPER_LABEL_HEIGHT = 2.15; // metres
const STASH_LABEL_HEIGHT = 1.35;
const STASH_SCALE = 1.3; // against the chests in the wilds
const BOARD_LABEL_HEIGHT = 2.95;

// { vendor, target, label, labelSpot, figure }: `vendor` says which window opens (src/ui/game-ui/), `figure` is the
// shopkeeper's.
export const services = [];

let game; // src/main.js's shared state

export function initServices(sharedState) {
  game = sharedState;
}

export function addService({ vendor, target, labelHeight, figure = null }) {
  const label = createNameLabel(vendor.name);
  const labelSpot = new THREE.Vector3(vendor.x, labelHeight, vendor.z);
  services.push({ vendor, target, label, labelSpot, figure });
}

export function addShopkeeper(vendor, figure) {
  const target = addClickTarget(figure, { vendor });
  addService({ vendor, target, figure, labelHeight: SHOPKEEPER_LABEL_HEIGHT });
}

// It looks like the iron chests in the wilds, without their light. It never opens.
export function addStash() {
  const { x, z, r } = STASH;
  const chest = createChest({ id: 'stash', zn: 'town', x, z, k: 'iron', r, o: false });
  chest.g.scale.setScalar(STASH_SCALE);
  chest.glint.visible = false;
  chest.glow.visible = false;
  Object.assign(chest.hit.userData, { chest: null, vendor: STASH });
  game.world.home.add(chest.g);
  addService({ vendor: STASH, target: chest.hit, labelHeight: STASH_LABEL_HEIGHT });
}

// The board itself is part of the town (src/render/world.js).
export function addBountyBoard() {
  const vendor = VENDORS.find(({ kind }) => kind === 'board');
  if (!vendor) return;
  const target = createClickTarget(new THREE.BoxGeometry(1.2, 2.9, 2.6), { vendor });
  target.position.set(vendor.x, 1.45, vendor.z);
  game.world.town.add(target);
  addService({ vendor, target, labelHeight: BOARD_LABEL_HEIGHT });
}

export function zoneOf(vendor) {
  return vendor.zone || 'town';
}

export function updateServiceLabels() {
  for (const { vendor, label, labelSpot } of services) {
    updateNameLabel(label, labelSpot, zoneOf(vendor) === game.myZone);
  }
}

// Shopkeepers that exist only on test servers.
export function removeTestShops() {
  for (let index = services.length - 1; index >= 0; index--) {
    const { vendor, label, figure } = services[index];
    if (!vendor.dev) continue;
    if (figure) removeFigure(figure);
    label.remove();
    services.splice(index, 1);
  }
}
