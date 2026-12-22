// Going from one zone to another: showing the new place and hiding the others. A dungeon that isn't built yet is built
// behind the loading picture.
import { ZONES } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { camera } from '../picture/camera.js';
import { sun } from '../picture/sun.js';
import { isDungeonLoading, loadInside } from './dungeon-scenes.js';
import { getDungeon } from './where.js';

const PLACES = ['town', 'tavern', 'home', 'farm', 'market']; // zones that are always built, by their name in `world`

let game; // src/main.js's shared state
let arrivedAt = 0;

export function initZoneChange(sharedState) {
  game = sharedState;
}

// When you came to the zone you are in, in ms.
export function getArrivalTime() {
  return arrivedAt;
}

// Once game.myZone has changed.
export function showZone(now) {
  const zone = game.myZone;
  arrivedAt = now;
  if (getDungeon(zone) && !game.world.dg[zone] && !isDungeonLoading()) loadDungeon(zone);
  else showInsides(zone);
  for (const place of PLACES) {
    game.world[place].visible = zone === place;
  }
  updateHearths(zone);
  writeZoneName(zone);
}

async function loadDungeon(zone) {
  let inside;
  try {
    inside = await loadInside(zone);
  } catch (error) {
    console.error('dungeon failed to load', error);
    game.loadScreen.hide();
    return;
  }
  if (game.myZone !== zone) return;
  inside.visible = true;
  prepareShaders(true);
  game.loadScreen.hide();
}

function showInsides(zone) {
  const insides = Object.entries(game.world.dg);
  for (const [key, inside] of insides) {
    inside.visible = key === zone;
  }
  const isDungeon = Boolean(getDungeon(zone));
  if (isDungeon || insides.length) prepareShaders(isDungeon);
  game.loadScreen.hide();
}

// The dungeons are drawn without the sun's shadows, and the switch rebuilds shaders: better now than in the first
// frame.
function prepareShaders(isDungeon) {
  sun.castShadow = !isDungeon;
  game.renderer.compile(game.scene, camera);
}

// The fires' shadows move only while you can see them.
function updateHearths(zone) {
  const { fireplaceLight, homeHearth } = game.world;
  if (fireplaceLight) fireplaceLight.shadow.autoUpdate = zone === 'tavern';
  if (homeHearth) homeHearth.shadow.autoUpdate = zone === 'home';
}

function writeZoneName(zone) {
  const element = document.getElementById('zone');
  element.textContent = THEME.zones?.[zone] || ZONES[zone].name;
  element.classList.toggle('in-town', THEME.id === 'dark' && zone === 'town');
}
