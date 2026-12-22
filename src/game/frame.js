// The main loop: everything that happens for one picture on the screen, in order.
import * as THREE from 'three';
import { BOW_T } from '../render/bow-look.js';
import { updateBrazierPrompt } from '../ui/brazier-prompt.js';
import { updateDayClock } from '../ui/day-clock.js';
import { updateFloatText } from '../ui/float-text.js';
import { countFrame } from '../ui/fps-counter.js';
import { updateStatusDisplay } from '../ui/status-display.js';
import { tickCombatFeel } from './combat-feel.js';
import { updateCreatureMissiles } from './creature-missiles.js';
import { drawEntities } from './entities/draw-entities.js';
import { updateLeaps } from './entities/leaps.js';
import { showWorldWhenReady } from './entry/first-view.js';
import { updateFootsteps } from './footsteps.js';
import { updateGathering } from './gathering.js';
import { bendGrass } from './grass.js';
import { updateCursor } from './input.js';
import { getWantedZoom, updateCameraTurn } from './input/camera-control.js';
import { showSelection } from './input/selection.js';
import { talkOnArrival } from './input/talk-on-arrival.js';
import { updateChests, updateLoot } from './loot-motion.js';
import {
  camera,
  cameraTarget,
  HAS_PERSPECTIVE,
  pixelsPerMetre,
  toScreen,
  updateCamera,
} from './picture/camera.js';
import { updateDaylight } from './picture/day-cycle.js';
import { drawPicture } from './picture/draw.js';
import { needsNewShadows, pace, startFrame } from './picture/frame-pace.js';
import { applyLighting } from './picture/lighting.js';
import { getLevel, measureFrame } from './picture/quality.js';
import { updateSeeThroughWalls } from './picture/see-through-walls.js';
import { updateSun } from './picture/sun.js';
import { tickPings } from './pings.js';
import { isDungeonLoading } from './places/dungeon-scenes.js';
import { getArrivalTime, showZone } from './places/zone-change.js';
import { updateQuestPillar } from './quest-goals.js';
import { updateSocialBars } from './server/social.js';
import { updateAmbience } from './sound.js';
import { tickTownPortals } from './town-portals.js';
import { closeWindowsLeftBehind, updateTownspeople } from './townspeople/townspeople.js';
import { moveMotes } from './world-effects.js';
import { updateMovingParts } from './world-motion.js';

const LONGEST_STEP = 0.05; // seconds: after a pause the game goes on from where it was
const MAP_INTERVAL = 0.08; // seconds between two drawings of the maps
// The first moments after loading or arriving somewhere say nothing about how fast the device is.
const SETTLE_TIME = 3000; // ms
const SETTLE_FRAMES = 30;

const clock = new THREE.Clock();
let time = 0; // seconds of play
let untilMaps = 0; // seconds

let game; // src/main.js's shared state
let shaderTime; // the uniform every moving material shares

export function startFrames(sharedState, timeUniform) {
  game = sharedState;
  shaderTime = timeUniform;
  requestAnimationFrame(onRefresh);
}

export function getTime() {
  return time;
}

function onRefresh(now) {
  if (startFrame(now, getLevel())) runFrame(now);
  requestAnimationFrame(onRefresh);
}

function runFrame(now) {
  const startedAt = performance.now();
  game.renderer.shadowMap.needsUpdate = needsNewShadows();
  const dt = advanceTime();
  const hero = game.ents.get(game.myId);
  bendGrass(dt, hero);
  followIntoZone(hero, now);
  updateView(dt, hero);
  updateWorld(dt, hero);
  updateEffects(dt, hero, now);
  updateDisplay(dt);
  updateGlacier(dt);
  updateCreatureMissiles(dt);
  drawPicture(time);
  finishLoading(hero);
  measureFrame(now, performance.now() - startedAt, isMeasurable(now));
  countFrame(dt);
}

// Returns the seconds since the last frame.
function advanceTime() {
  const dt = Math.min(LONGEST_STEP, clock.getDelta());
  time += dt;
  shaderTime.value = time;
  BOW_T.value = performance.now() / 1000;
  return dt;
}

function followIntoZone(hero, now) {
  if (!hero || hero.zone === game.myZone) return;
  game.myZone = hero.zone;
  showZone(now);
}

function updateView(dt, hero) {
  updateCameraTurn(dt);
  updateCamera(dt, hero, getWantedZoom());
  updateSun();
  updateDayClock(dt);
  updateDaylight(dt);
  applyLighting();
  moveMotes();
}

function updateWorld(dt, hero) {
  updateDungeon(dt, hero);
  tickTownPortals(dt);
  updateAmbience(dt);
  updateFootsteps(hero);
  drawEntities(dt);
  updateTownspeople(dt, time);
  updateGathering(time);
  talkOnArrival();
  closeWindowsLeftBehind();
  updateMovingParts(dt, time);
}

// The cave's lights follow the hero; the glacier keeps their footprints.
function updateDungeon(dt, hero) {
  const inside = game.world.dg[game.myZone];
  if (inside?.visible) inside.userData.tick?.(dt, cameraTarget, hero);
}

function updateEffects(dt, hero, now) {
  const { fx, myZone, renderer } = game;
  updateCursor(dt);
  showSelection();
  updateSeeThroughWalls(dt, hero);
  fx.setScale(pixelsPerMetre(renderer.getPixelRatio()), HAS_PERSPECTIVE);
  fx.update(dt, myZone, time);
  tickCombatFeel(dt);
  updateFloatText(dt, toScreen);
  updateChests(dt);
  updateLoot(dt, now);
  updateLeaps();
}

function updateDisplay(dt) {
  if (game.me) {
    updateStatusDisplay();
    updateSocialBars();
    tickPings(game.myZone);
  }
  untilMaps -= dt;
  if (untilMaps <= 0) {
    untilMaps = MAP_INTERVAL;
    drawMaps();
  }
  updateQuestPillar(time);
}

function drawMaps() {
  game.drawMinimap();
  if (game.worldMap.isOpen()) game.worldMap.draw();
  updateBrazierPrompt();
}

function updateGlacier(dt) {
  if (game.myZone === 'glacier') game.world.glacierObj?.tick(dt, time, camera);
}

// With this frame drawn, the loading pictures can go once there is something to see.
function finishLoading(hero) {
  const isLoading = isDungeonLoading();
  if (hero && !isLoading) game.loadScreen.rendered?.();
  showWorldWhenReady(hero, isLoading);
}

function isMeasurable(now) {
  const isSettled = now - getArrivalTime() > SETTLE_TIME && pace.frameNumber > SETTLE_FRAMES;
  return isSettled && !game.loadScreen.on && !pace.isAway && !document.hidden;
}
