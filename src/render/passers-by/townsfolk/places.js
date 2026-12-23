// Where the townsfolk live and go: the doors of the houses and shops, the streets, the market, the quay and the gate.
import { roadSpot } from '../../../../shared/roads.js';
import { BUILDINGS, STREETS } from '../../../../shared/world.js';
import { pickRandom, randomBetween } from '../../random.js';
import { getDoorstep } from '../crowd.js';

const HOUSE = /^house/;
const SHOP = /tavern|merchant|smithy|warehouse|hall/;
const STROLLING_WIDTH = 3; // metres: not the tavern lane

const listDoorsteps = kind =>
  BUILDINGS.filter(({ id, portal }) => kind.test(id) && portal !== 'home').map(building => getDoorstep(building));

export const HOMES = listDoorsteps(HOUSE);
const SHOPS = listDoorsteps(SHOP);

const MARKET = STREETS.find(street => street.id === 'market') || STREETS[0];
const WIDE_STREETS = STREETS.filter(street => street.w >= STROLLING_WIDTH);
const QUAYSIDE = { minX: -34.5, maxX: -34.5, minZ: -25, maxZ: 25 };
const BY_THE_GATE = { minX: 27, maxX: 30, minZ: -1.5, maxZ: 1.5 };

const spotIn = ({ minX, maxX, minZ, maxZ }) => ({ x: randomBetween(minX, maxX), z: randomBetween(minZ, maxZ) });

export const pickShop = () => pickRandom(SHOPS);

// Each of these gives a place to stand, or null if none was found.

export function pickStreetSpot(isFree) {
  const street = pickRandom(WIDE_STREETS);
  return findFree(() => roadSpot(street), isFree);
}

export const pickMarketSpot = isFree => findFree(() => roadSpot(MARKET), isFree);
export const pickQuaySpot = isFree => findFree(() => spotIn(QUAYSIDE), isFree);
export const pickGateSpot = isFree => findFree(() => spotIn(BY_THE_GATE), isFree);

function findFree(pickSpot, isFree) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const spot = pickSpot();
    if (isFree(spot.x, spot.z)) return spot;
  }
  return null;
}
