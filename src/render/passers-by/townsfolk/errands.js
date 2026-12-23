// What the townsfolk go out for: the market, a shop's door, the sea, a chat with a neighbour, the gate, home, or just a
// walk.
import { randomBetween } from '../../random.js';
import { pickGateSpot, pickMarketSpot, pickQuaySpot, pickShop, pickStreetSpot } from './places.js';

const CHAT_DISTANCE = 1.3; // metres

// `upTo`: one draw from 0 to 1 falls to the first errand it is under; if that can't be done, to the next.
const ERRANDS = [
  { upTo: 0.32, choose: browseMarket },
  { upTo: 0.52, choose: visitShop },
  { upTo: 0.64, choose: lookAtSea },
  { upTo: 0.76, choose: chatWithNeighbour },
  { upTo: 0.84, choose: lookOutOfGate },
  { upTo: 0.92, choose: goHome },
  { upTo: 1, choose: strollAbout },
];

// Returns where to go ({ x, z, face }) and what to do there (`then`), or null if nothing came up.
export function chooseErrand(person, crowd) {
  const chance = Math.random();
  for (const { upTo, choose } of ERRANDS) {
    const errand = chance < upTo && choose(person, crowd);
    if (errand) return errand;
  }
  return null;
}

function browseMarket(person, { isFree }) {
  const spot = pickMarketSpot(isFree);
  return spot && { ...spot, face: randomBetween(0, 6.28), then: 'browse' };
}

function visitShop() {
  return { ...pickShop(), then: Math.random() < 0.5 ? 'enter' : 'wait' };
}

function lookAtSea(person, { isFree }) {
  const spot = pickQuaySpot(isFree);
  return spot && { ...spot, face: -Math.PI / 2, then: 'look' };
}

function lookOutOfGate(person, { isFree }) {
  const spot = pickGateSpot(isFree);
  return spot && { ...spot, face: Math.PI / 2, then: 'look' };
}

function chatWithNeighbour(person, { people }) {
  const isFreeToTalk = other => other !== person && !other.isInside && other.state === 'browse' && !other.partner;
  const partner = people.find(isFreeToTalk);
  if (!partner) return null;
  const angle = randomBetween(0, 6.28);
  const x = partner.x + Math.sin(angle) * CHAT_DISTANCE;
  const z = partner.z + Math.cos(angle) * CHAT_DISTANCE;
  return { x, z, partner, then: 'talk' };
}

function goHome({ home }) {
  return { ...home, then: 'enter' };
}

function strollAbout(person, { isFree }) {
  const spot = pickStreetSpot(isFree);
  return spot && { ...spot, then: 'look' };
}
