// Your own footsteps: one sound per stride, by what you walk on.
import { getDungeon, isInTown } from './places/where.js';

const JUMP_DISTANCE = 3; // metres in one frame: a teleport or a change of zone, not a step
const WALK_STRIDE = 1.15; // metres between two steps
const RUN_STRIDE = 1.5;
const RUN_SPEED = 4.2; // metres a second
const FRAME_SECONDS = 0.016;
const STEP_GAIN = 0.8;

const BOARDED_ZONES = ['tavern', 'home', 'farm', 'market'];
const BOARDS_RATE = 0.85; // lower on wooden boards
const ROCK_RATE = 0.9; // and a little lower on a dungeon's rock

let game; // src/main.js's shared state
let hasLastPosition = false;
let lastX = 0;
let lastZ = 0;
let distanceToNextStep = 0;

export function initFootsteps(sharedState) {
  game = sharedState;
}

export function updateFootsteps(hero) {
  if (!hero || hero.d.hp <= 0) {
    hasLastPosition = false;
    return;
  }
  if (!hasLastPosition) {
    rememberPosition(hero);
    return;
  }
  const distance = Math.hypot(hero.x - lastX, hero.z - lastZ);
  rememberPosition(hero);
  if (distance > JUMP_DISTANCE || hero.d.st === 'roll') {
    distanceToNextStep = 0;
    return;
  }
  distanceToNextStep -= distance;
  if (distanceToNextStep > 0) return;
  distanceToNextStep = distance / FRAME_SECONDS > RUN_SPEED ? RUN_STRIDE : WALK_STRIDE;
  playStep(hero);
}

function rememberPosition(hero) {
  hasLastPosition = true;
  lastX = hero.x;
  lastZ = hero.z;
}

function playStep(hero) {
  const isOnGrass = game.myZone === 'town' && !isInTown();
  const sound = isOnGrass ? 'step_grass' : 'step_stone';
  game.snd.play(sound, { x: hero.x, z: hero.z }, { gain: STEP_GAIN, rate: stepRate() });
}

function stepRate() {
  if (BOARDED_ZONES.includes(game.myZone)) return BOARDS_RATE;
  return getDungeon(game.myZone) ? ROCK_RATE : 1;
}
