// Townsfolk: people who live in Ravenhold and go about their day, to make the town feel lived in. Each has a home and
// runs errands (townsfolk/errands.js). They go indoors now and then, and at night most go home and stay in.
//
// Only those with a model walk: figures drawn in code are about 35 parts each, against one to three, and nine of them
// took the town over its budget of draws.
import { randomBetween } from '../random.js';
import { createCrowd, goInside } from './crowd.js';
import { HOMES, pickStreetSpot } from './townsfolk/places.js';
import { chooseErrand } from './townsfolk/errands.js';

const MODELS = ['townswoman', 'labourer', 'townsman'];
const INDOORS_AT_START = 0.2; // share of them
const STAYS_IN_AT_NIGHT = 0.85;

// How long they stay, in seconds: [least, most].
const STAY = { browse: [5, 12], wait: [3, 8], look: [4, 10], talk: [4, 10] };
const CHAT = [6, 14];
const INDOORS = [10, 45];
const INDOORS_AT_NIGHT = [60, 200];

const isNight = hour => hour >= 21 || hour < 6;
const isMorningOrDay = hour => hour >= 6.5 && hour < 20;
const angleTowards = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// `make(model)` gives a figure, or null if there is no such model.
export function createTownsfolk({ parent, make, count }) {
  const crowd = createCrowd({ name: 'townsfolk', parent, planNext, arrive, standAbout: lookAbout, stayInside });
  for (let index = 0; index < count; index++) {
    const figure = make(MODELS[index % MODELS.length]);
    if (figure) crowd.add(createPerson(figure, HOMES[index % HOMES.length]));
  }

  function createPerson(figure, home) {
    const person = {
      figure,
      home,
      speed: randomBetween(1.05, 1.35), // metres a second: an amble, slower than the hero
      timeLeft: randomBetween(0, 6), // seconds until they do something else
      partner: null, // in a chat
    };
    const { x, z } = pickStreetSpot(crowd.isFree) || home;
    Object.assign(person, { x, z, rotation: randomBetween(0, Math.PI * 2) });
    if (Math.random() < INDOORS_AT_START) {
      goInside(person, randomBetween(5, 30));
      person.x = home.x;
      person.z = home.z;
    }
    return person;
  }

  function planNext(person, hour) {
    endChat(person);
    if (isNight(hour) && Math.random() < STAYS_IN_AT_NIGHT) {
      crowd.setOff(person, { ...person.home, then: 'enter' });
      return;
    }
    const errand = chooseErrand(person, crowd);
    if (errand) crowd.setOff(person, errand);
    else person.timeLeft = randomBetween(2, 5);
  }

  return crowd;
}

function arrive(person, hour) {
  const { then, partner } = person.goal;
  if (then === 'enter') {
    goInside(person, randomBetween(...(isNight(hour) ? INDOORS_AT_NIGHT : INDOORS)));
  } else if (then === 'talk' && !partner.isInside) {
    startChat(person, partner);
  } else {
    person.state = then === 'browse' ? 'browse' : 'idle';
    person.timeLeft = randomBetween(...STAY[then]);
  }
}

// The other one turns to them too, unless they have walked off meanwhile.
function startChat(person, partner) {
  person.state = 'talk';
  person.partner = partner;
  person.timeLeft = randomBetween(...CHAT);
  person.face = angleTowards(person, partner);
  if (partner.state === 'walk') return;
  partner.partner = person;
  partner.state = 'talk';
  partner.timeLeft = person.timeLeft + randomBetween(0, 2);
  partner.face = angleTowards(partner, person);
}

function endChat(person) {
  if (!person.partner) return;
  person.partner.partner = null;
  person.partner = null;
}

// Along the stalls.
function lookAbout(person, dt) {
  if (person.state === 'browse' && Math.random() < dt * 0.25) person.face = randomBetween(0, 6.28);
}

// In the morning they are out soon, not hours after dawn.
function stayInside(person, dt, hour) {
  if (person.timeLeft > 30 && isMorningOrDay(hour)) person.timeLeft = randomBetween(2, 30);
  person.timeLeft -= dt;
  return person.timeLeft <= 0;
}
