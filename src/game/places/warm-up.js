// Work for the graphics card done early, so the game doesn't stop for a moment the first time something is on screen:
// building the shaders of places you haven't seen, and sending it the townspeople's textures.
import { createHazeWarmUp } from '../../render/chests/haze.js';
import { MODEL_BASES, preloadArmour, preloadItemModels } from '../../render/item-models.js';
import { camera } from '../picture/camera.js';

const HOUSES = ['home', 'farm', 'market'];
const FIRST_WAIT = 4000; // ms after loading
const WAIT = 3000; // ms between two houses
const MODELS_WAIT = 1500; // ms
const FIRST_TIERS = [0, 1, 2]; // of items; higher ones load when first worn or dropped
const TEXTURE_KINDS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];

let game; // src/main.js's shared state

// Before you can press Play: the town, the tavern and the chests. The houses follow while you play.
export function warmUpPlaces(sharedState) {
  game = sharedState;
  const { renderer, scene, world } = game;
  const chests = createHazeWarmUp();
  scene.add(chests);
  world.tavern.visible = true;
  renderer.compile(scene, camera);
  world.tavern.visible = false;
  scene.remove(chests);
  chests.userData.dispose();
  warmUpHouses();
}

// `figures`: three.js objects.
export function sendTextures(figures) {
  const textures = new Set();
  for (const figure of figures) {
    figure.traverse(part => {
      if (part.isMesh) addTextures(part.material, textures);
    });
  }
  for (const texture of textures) {
    game.renderer.initTexture(texture);
  }
}

// About 1.6 MB, in the background: weapons and drops then show their models straight away.
export async function fetchItemModels() {
  await wait(MODELS_WAIT);
  preloadItemModels(MODEL_BASES.flatMap(base => FIRST_TIERS.map(variant => [base, variant])));
  preloadArmour(FIRST_TIERS);
}

// At load they would add 40 shaders to the wait, and on the way in a 1.6 s freeze the first time. The browser finishes
// what compile starts by itself. (three.js's compileAsync fails if a material is thrown away meanwhile.)
async function warmUpHouses() {
  await wait(FIRST_WAIT);
  for (const house of HOUSES) {
    while (!game.me || game.myZone !== 'town') {
      await wait(WAIT);
    }
    buildShadersOf(house);
    await wait(WAIT);
  }
}

// Shaders depend on the lights around, so the town has to be hidden meanwhile. Nothing is drawn in between.
function buildShadersOf(house) {
  const { renderer, scene, world } = game;
  world.town.visible = false;
  world[house].visible = true;
  try {
    renderer.compile(scene, camera);
  } finally {
    world[house].visible = false;
    world.town.visible = true;
  }
}

function addTextures(material, textures) {
  for (const kind of TEXTURE_KINDS) {
    if (material[kind]) textures.add(material[kind]);
  }
}

function wait(time) {
  return new Promise(resolve => {
    setTimeout(resolve, time);
  });
}
