// The light and colours of the world: by the time of day outdoors, and fixed in a house, a cave and the glacier.
import * as THREE from 'three';
import { KIT_WET } from '../../render/models.js';
import { THEME } from '../../theme.js';
import { lerp } from '../easing.js';
import { daylight } from './day-cycle.js';
import { sun } from './sun.js';
import { getDungeon } from '../places/where.js';

const IS_DARK = THEME.id === 'dark';
const DAY = readPalette(THEME.day);
const DUSK = readPalette(THEME.dusk || THEME.day);
const NIGHT = readPalette(THEME.night);
const BLACK = new THREE.Color(0x000000);
const NIGHT_LAMP_SHARE = THEME.night.lampMul || 1;
const WINDOW_GLOW = 2.6;
const LANTERN_GLOW = 5;
const LANTERN_DAY_GLOW = IS_DARK ? 0.06 : 0.4; // smoky glass
const [FOG_NEAR, FOG_FAR] = THEME.fogRange;

// Places with their own light. The dungeons go by their theme (shared/maps/dungeons.json). The cave's torches and
// crystals are lights of their own (src/render/dungeons/cave/cave-lights.js): this is the cold light from above. The
// glacier has a low warm sun, deep blue shadows on bright snow, and a haze that deepens down the chasms.
const HOUSE = {
  sunIntensity: 0,
  sky: 0xffd0a0,
  ground: 0x2a1a10,
  skyIntensity: 0.5,
  reflections: 0.06,
  exposure: 1.4,
};
const CAVE = {
  sunIntensity: 0,
  sky: 0x8c96a8,
  ground: 0x2a2018,
  skyIntensity: 2.6,
  reflections: 0.15,
  exposure: 1.55,
};
const GLACIER = {
  sunIntensity: 2.5,
  sunColor: 0xffe2c2,
  sky: 0x7090c0,
  ground: 0x182230,
  skyIntensity: 0.5,
  reflections: 0.2,
  exposure: 0.92,
  haze: { color: 0x4a6078, near: 32, far: 88 },
};

const skyLight = new THREE.HemisphereLight(THEME.day.hemiS, THEME.day.hemiG, THEME.day.hemiI);
const fog = new THREE.Fog(THEME.day.fog, FOG_NEAR, FOG_FAR);

let game; // src/main.js's shared state

export function initLighting(sharedState) {
  game = sharedState;
  game.scene.add(skyLight);
  game.scene.fog = fog;
}

// Every frame, once daylight is up to date.
export function applyLighting() {
  const place = currentPlace();
  if (place) lightPlace(place);
  else lightOutdoors();
  // No sun reaches a cave, so its shadows aren't drawn. The switch rebuilds shaders, behind the loading screen.
  sun.castShadow = place !== CAVE;
  document.body.classList.toggle('zone-bright', place === GLACIER); // chat gets a dark backing on the snow
  lightLamps();
  gradePicture(place);
}

function readPalette(colors) {
  return {
    ...colors,
    sun: new THREE.Color(colors.sun),
    hemiS: new THREE.Color(colors.hemiS),
    hemiG: new THREE.Color(colors.hemiG),
    fog: new THREE.Color(colors.fog),
  };
}

function currentPlace() {
  const dungeon = getDungeon(game.myZone);
  if (dungeon) return dungeon.theme === 'ice' ? GLACIER : CAVE;
  return game.myZone === 'town' ? null : HOUSE;
}

function lightOutdoors() {
  const { scene, renderer } = game;
  mixColor(sun.color, 'sun');
  mixColor(skyLight.color, 'hemiS');
  mixColor(skyLight.groundColor, 'hemiG');
  mixColor(fog.color, 'fog');
  sun.intensity = mixNumber('sunI');
  skyLight.intensity = mixNumber('hemiI');
  fog.near = FOG_NEAR;
  fog.far = FOG_FAR;
  scene.environmentIntensity = mixNumber('env');
  scene.background = fog.color;
  renderer.toneMappingExposure = mixNumber('exp');
}

function lightPlace(place) {
  const { scene, renderer } = game;
  const { haze } = place;
  if (place.sunColor) sun.color.set(place.sunColor);
  sun.intensity = place.sunIntensity;
  skyLight.color.set(place.sky);
  skyLight.groundColor.set(place.ground);
  skyLight.intensity = place.skyIntensity;
  fog.color.set(haze ? haze.color : BLACK);
  fog.near = haze ? haze.near : FOG_NEAR;
  fog.far = haze ? haze.far : FOG_FAR;
  scene.environmentIntensity = place.reflections;
  scene.background = haze ? fog.color : BLACK;
  renderer.toneMappingExposure = place.exposure;
}

function lightLamps() {
  const { world } = game;
  const { night, dusk } = daylight;
  for (const lamp of world.lamps) {
    lamp.light.intensity = lerp(lamp.day, lamp.night * NIGHT_LAMP_SHARE, night);
  }
  for (const material of world.windowMats) {
    material.emissiveIntensity = WINDOW_GLOW * night;
  }
  for (const material of world.lanternMats) {
    material.emissiveIntensity = lerp(LANTERN_DAY_GLOW, LANTERN_GLOW, night);
  }
  // dew on the buildings from dusk to dawn
  KIT_WET.value = IS_DARK ? Math.min(1, night + dusk * 0.5) : 0;
}

function gradePicture(place) {
  const { uNight, uInterior } = game.post.grade.uniforms;
  uNight.value = place ? 0.2 : daylight.night;
  uInterior.value = place ? 1 : 0;
}

function mixNumber(name) {
  return lerp(lerp(DAY[name], DUSK[name], daylight.dusk), NIGHT[name], daylight.night);
}

function mixColor(color, name) {
  color.copy(DAY[name]).lerp(DUSK[name], daylight.dusk).lerp(NIGHT[name], daylight.night);
}
