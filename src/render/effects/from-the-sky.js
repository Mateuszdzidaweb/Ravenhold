// What comes down from above: a Rain gem's arrows, Toxic Rain with its cloud, and a falling meteor.
import * as THREE from 'three';
import { WAVE_LEAD } from '../../../shared/skills.js';
import { THEME } from '../../theme.js';
import { poisonStyle, venomSplash } from '../poison-path.js';
import { randomBetween } from '../random.js';
import { shootArrow } from './arrows.js';
import { setFlash } from './flash.js';

const IS_DARK = THEME.id === 'dark';
const FULL_TURN = 6.28; // radians
const ARROWS = 14; // in one wave
const RAIN_HEIGHT = 9; // metres
const RAIN_GAP = 350; // milliseconds between waves
const RAIN_SPREAD = 250; // milliseconds over which one wave falls
const WAVE_SPREAD = 0.09; // seconds over which one wave of Toxic Rain is loosed
const METEOR_START = new THREE.Vector3(-4, 14, 3); // from where it lands
const METEOR_COLOR = 0xff8a3a;

export function rainArrows(fx, place, { radius, waves = 3, color, element }) {
  for (let wave = 0; wave < waves; wave++) {
    setTimeout(() => {
      for (let count = 0; count < ARROWS; count++) {
        const { from, to } = randomFall(place, radius);
        const arrow = { from, to, isHeavy: false, color, element };
        setTimeout(() => shootArrow(fx, arrow), Math.random() * RAIN_SPREAD);
      }
    }, wave * RAIN_GAP);
  }
}

// One wave of Toxic Rain. All its arrows land together, as the server deals the damage.
export function rainWave(fx, place, { radius, color, element, rank = 1 }) {
  const style = IS_DARK && element === 'poison' ? poisonStyle(rank) : null;
  for (let index = 0; index < ARROWS; index++) {
    const { from, to } = randomFall(place, radius);
    const delay = Math.random() * WAVE_SPREAD;
    const look = { speed: from.distanceTo(to) / (WAVE_LEAD - delay) };
    setTimeout(() => shootArrow(fx, { from, to, isHeavy: false, color, element, look }), delay * 1000);
    const splashes = style && index < 3 + style.tier;
    if (splashes) setTimeout(() => venomSplash(fx, to, style, false), WAVE_LEAD * 1000);
  }
  const center = place.clone();
  setTimeout(() => {
    if (style) fx.earth.vfx.poisonBurst(center, radius, 'rain');
    else splashPlainWave(fx, center, radius);
  }, WAVE_LEAD * 1000);
}

// Toxic Rain's cloud, gathering while the arrow climbs and hanging there through the waves.
export function gatherToxicCloud(fx, place) {
  if (IS_DARK) {
    fx.earth.vfx.cloud({ place, radius: 2.6, duration: 2.4, height: 7, hasDrips: true });
    return;
  }
  for (let count = 0; count < 18; count++) addCloudPuff(fx, place);
  for (let count = 0; count < 10; count++) addCloudGlint(fx, place);
}

// `delay`: seconds until it lands
export function dropMeteor(fx, place, delay) {
  const from = place.clone().add(METEOR_START);
  const rock = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.45, 0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(METEOR_COLOR).multiplyScalar(2) }),
  );
  rock.position.copy(from);
  fx.scene.add(rock);
  fx.transients.push({
    obj: rock,
    t: 0,
    dur: delay,
    onUpdate: progress => {
      rock.position.lerpVectors(from, place, progress * progress);
      rock.rotation.x += 0.2;
      for (let count = 0; count < 4; count++) addMeteorFlame(fx, rock.position);
      addMeteorSmoke(fx, rock.position);
      setFlash(fx, rock.position, METEOR_COLOR, 18);
    },
  });
}

function randomSpot({ x, z }, radius) {
  const angle = Math.random() * FULL_TURN;
  const distance = Math.sqrt(Math.random()) * radius;
  return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
}

function randomFall(place, radius) {
  const { x, z } = randomSpot(place, radius);
  const to = new THREE.Vector3(x, 0.05, z);
  const slant = new THREE.Vector3(randomBetween(-1, 1), RAIN_HEIGHT, randomBetween(-1, 1));
  return { from: to.clone().add(slant), to };
}

// A ring of poison over the ground, mist rolling up and drips.
function splashPlainWave(fx, center, radius) {
  fx.shock(center, radius, 0x8ab040);
  for (let count = 0; count < 16; count++) addWaveMist(fx, randomSpot(center, radius));
  for (let count = 0; count < 12; count++) addWaveDrip(fx, randomSpot(center, radius));
}

function addWaveMist(fx, { x, z }) {
  fx.norm.spawn(
    x,
    0.15,
    z,
    randomBetween(-0.2, 0.2),
    randomBetween(0.4, 0.9),
    randomBetween(-0.2, 0.2),
    randomBetween(1, 1.6),
    randomBetween(0.5, 0.8),
    randomBetween(1.2, 1.8),
    [0.5, 0.58, 0.2, 0.4],
    [0.4, 0.46, 0.16, 0],
    0,
    1.5,
  );
}

function addWaveDrip(fx, { x, z }) {
  fx.add.spawn(
    x,
    randomBetween(0.6, 1.6),
    z,
    0,
    randomBetween(-1.5, -0.6),
    0,
    randomBetween(0.4, 0.7),
    randomBetween(0.05, 0.09),
    0.02,
    [0.7, 0.95, 0.3, 0.9],
    [0.4, 0.7, 0.15, 0],
    5,
  );
}

function addCloudPuff(fx, { x, z }) {
  const angle = Math.random() * FULL_TURN;
  const distance = randomBetween(0, 2.5);
  fx.norm.spawn(
    x + Math.cos(angle) * distance,
    randomBetween(6.5, 8.5),
    z + Math.sin(angle) * distance,
    Math.cos(angle) * 0.6,
    randomBetween(-0.1, 0.1),
    Math.sin(angle) * 0.6,
    randomBetween(2.2, 3.2),
    randomBetween(1.4, 2.2),
    randomBetween(2.6, 3.6),
    [0.26, 0.32, 0.12, 0.55],
    [0.3, 0.36, 0.14, 0],
    0,
    0.8,
  );
}

function addCloudGlint(fx, { x, z }) {
  fx.add.spawn(
    x + randomBetween(-2, 2),
    randomBetween(6, 8),
    z + randomBetween(-2, 2),
    0,
    randomBetween(-0.3, 0.2),
    0,
    randomBetween(0.8, 1.4),
    randomBetween(0.08, 0.14),
    0.03,
    [0.6, 0.9, 0.25, 0.7],
    [0.4, 0.7, 0.15, 0],
  );
}

function addMeteorFlame(fx, { x, y, z }) {
  fx.add.spawn(
    x + randomBetween(-0.2, 0.2),
    y + randomBetween(-0.2, 0.2),
    z + randomBetween(-0.2, 0.2),
    randomBetween(-0.4, 0.4),
    randomBetween(0, 0.8),
    randomBetween(-0.4, 0.4),
    randomBetween(0.3, 0.6),
    randomBetween(0.4, 0.7),
    0.1,
    [1, 0.6, 0.2, 1],
    [0.6, 0.1, 0, 0],
  );
}

function addMeteorSmoke(fx, { x, y, z }) {
  const lifetime = randomBetween(1, 1.6);
  fx.norm.spawn(x, y, z, 0, 0.3, 0, lifetime, 0.4, 1.2, [0.15, 0.13, 0.12, 0.5], [0.3, 0.3, 0.3, 0]);
}
