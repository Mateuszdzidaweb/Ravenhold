// The game's sound (src/audio/sound.js): switched on, told where sounds come from, and told where you are, for the
// music and the ambience.
import * as THREE from 'three';
import { makeSound } from '../audio/sound.js';
import { THEME } from '../theme.js';
import { camera, cameraTarget } from './picture/camera.js';
import { daylight } from './picture/day-cycle.js';
import { dungeonRun } from './places/dungeon-run.js';
import { getDungeon, isInTown } from './places/where.js';

const EAR_HEIGHT = 1; // metres

let game; // src/main.js's shared state
let sound;
const spot = new THREE.Vector3(); // reused

export function createSound(sharedState) {
  game = sharedState;
  sound = makeSound({ main: THEME.id === 'dark' });
  // Browsers allow no sound before the first click or key.
  for (const input of ['pointerdown', 'keydown']) {
    addEventListener(input, () => sound.unlock(), { capture: true });
  }
  sound.setLocator(locate);
  return sound;
}

// Every frame; silent until you are in the world.
export function updateAmbience(dt) {
  if (!game.myId) return;
  const dungeon = getDungeon(game.myZone);
  sound.setScene({
    zone: soundPlace(dungeon),
    inTown: isInTown(),
    night: daylight.night,
    boss: Boolean(dungeon) && dungeonRun.phase === 'boss',
  });
  sound.tick(dt);
}

// How far left or right of the picture's middle (-1 to 1 at its edges), and how many metres away.
function locate(x, z) {
  spot.set(x, EAR_HEIGHT, z).project(camera);
  return [spot.x, Math.hypot(x - cameraTarget.x, z - cameraTarget.z)];
}

// Every dungeon of a kind sounds the same.
function soundPlace(dungeon) {
  if (!dungeon) return game.myZone;
  return dungeon.theme === 'ice' ? 'glacier' : 'cave';
}
