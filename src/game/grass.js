// The grass bends round your character and the two nearest others walking by (Dark fantasy;
// src/render/nature/grass-push.js).
import { pushGrass } from '../render/nature/grass-push.js';
import { THEME } from '../theme.js';

const REACH_SQUARED = 12 ** 2; // metres
const STANDING = 0.02; // metres left to walk

const HAS_BENDING_GRASS = THEME.id === 'dark';

let game; // src/main.js's shared state
const walkers = [null, null]; // the nearest first; reused every frame

export function initGrass(sharedState) {
  game = sharedState;
}

export function bendGrass(dt, hero) {
  if (!HAS_BENDING_GRASS) return;
  const heroOnGrass = hero && game.myZone === 'town' ? hero : null;
  findNearestWalkers(heroOnGrass);
  pushGrass(dt, heroOnGrass, walkers);
}

function findNearestWalkers(hero) {
  walkers[0] = null;
  walkers[1] = null;
  if (!hero) return;
  let nearest = REACH_SQUARED;
  let secondNearest = REACH_SQUARED;
  for (const view of game.ents.values()) {
    if (view === hero || view.zone !== 'town' || isStanding(view)) continue;
    const distance = (view.x - hero.x) ** 2 + (view.z - hero.z) ** 2;
    if (distance < nearest) {
      walkers[1] = walkers[0];
      secondNearest = nearest;
      walkers[0] = view;
      nearest = distance;
    } else if (distance < secondNearest) {
      walkers[1] = view;
      secondNearest = distance;
    }
  }
}

function isStanding({ x, z, tx, tz }) {
  return Math.abs(tx - x) + Math.abs(tz - z) < STANDING;
}
