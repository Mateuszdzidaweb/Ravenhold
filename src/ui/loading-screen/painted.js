// Dark fantasy's loading screen: a painting of where the player is going, and a line that says so. It is the screen
// that also shows while entering the game (../journey.js).
import { CAVE } from '../../../shared/dungeon.js';
import { finishJourney, journeyVisible, startJourney } from '../journey.js';
import { LEAST_TIME } from './least-time.js';

const HARBOUR = ['town', 'harbour'];
const WILDS = ['wilds'];
const FROSTFANG = ['frostfang'];
const PAINTINGS = ['town', 'wilds', 'cave', 'glacier', 'frostfang'];
const FETCH_AFTER = 4000; // ms: once the game itself has loaded
const FRAMES_TO_SEE = 2; // the new place must have been drawn before the painting goes

// The line, and the paintings to pick from, for each kind of journey. `place`: see getPlace.
const JOURNEYS = {
  enter: ({ name, inside }) => ({ message: `Entering ${name}…`, backgrounds: inside }),
  leave: ({ name, outside }) => ({ message: `Leaving ${name}…`, backgrounds: outside }),
  cleared: ({ name, outside }) => ({
    message: `${name} cleared · Returning to the Woodlands…`,
    backgrounds: outside,
  }),
  death: ({ name, outside }, { cp: isAtCheckpoint }) =>
    isAtCheckpoint
      ? { message: 'Awakening at the Ice Gate…', backgrounds: ['glacier'] }
      : { message: `Awakening outside ${name}…`, backgrounds: outside },
  channel: ({ destination }, { title }) => ({ message: `Joining ${title}…`, backgrounds: destination }),
  way: ({ destination }, { title }) => ({ message: `Travelling to ${title}…`, backgrounds: destination }),
  tptown: () => ({ message: 'Returning to Ravenhold…', backgrounds: HARBOUR }),
  tpback: ({ inside, destination }, { title, dg: dungeon }) => ({
    message: `Returning to ${title}…`,
    backgrounds: dungeon ? inside : destination,
  }),
};

export function createPaintedScreen() {
  setTimeout(fetchPaintings, FETCH_AFTER);
  let framesLeft = 0; // until it may go; 0 while nobody has asked it to
  let leastTime;
  return {
    get on() {
      return journeyVisible();
    },
    show(kind, options = {}) {
      framesLeft = 0;
      leastTime = LEAST_TIME[kind];
      startJourney('travel', JOURNEYS[kind](getPlace(options), options));
    },
    hide() {
      framesLeft = FRAMES_TO_SEE;
    },
    // The game has drawn a frame.
    rendered() {
      if (!framesLeft) return;
      framesLeft--;
      if (!framesLeft) finishJourney('travel', leastTime);
    },
  };
}

function fetchPaintings() {
  for (const name of PAINTINGS) {
    const image = new Image();
    image.decoding = 'async';
    image.src = `/img/loading/${name}.webp`;
  }
}

// The dungeon's name, and the paintings of it, of the land outside it, and of the place that is not a dungeon.
function getPlace({ dg: dungeon, title, town: isInTown }) {
  const isIce = dungeon?.theme === 'ice';
  return {
    name: dungeon?.name ?? CAVE.name,
    inside: isIce ? ['glacier', 'frostfang'] : ['cave'],
    outside: isIce ? FROSTFANG : WILDS,
    destination: title === 'Ravenhold' || isInTown ? HARBOUR : WILDS,
  };
}
