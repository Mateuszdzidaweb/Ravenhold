// When to draw: 60 frames a second at most, fewer when nobody would notice. The cooler the laptop, the better.
//   30 a second: levels that ask for it, and "calm" moments on those with calm30 (levels.js)
//   20, then 10: the window isn't in focus
import { isInTown } from '../places/where.js';

const AWAY_RATE = 20; // frames a second
const LONG_AWAY_RATE = 10;
const LONG_AWAY = 3000; // ms
// The shortest gaps between frames, in ms. A little under a 60th and a 30th of a second, so a 60 Hz screen never skips
// one and a 120 Hz screen draws every other refresh, or every fourth.
const FULL_RATE_GAP = 1000 / 70;
const HALF_RATE_GAP = 1000 / 35;
// Gaps between two refreshes of the screen that can be real, in ms.
const SHORTEST_REFRESH = 4.5;
const FASTEST_REFRESH = 6.9;
const CALM_CHECK_INTERVAL = 250; // ms
const SETTLES_AFTER = 1500; // ms without moving or touching anything
const FIGHT_DISTANCE = 20; // metres
const MOVED = 0.05; // metres
const INPUTS = ['pointerdown', 'pointermove', 'keydown', 'wheel'];

// The frame being drawn. gap: ms since the last; aimedRate: frames a second it should have come at.
export const pace = { frameNumber: 0, gap: 0, aimedRate: 60, isAway: false, isFullRate: true };

let game; // src/main.js's shared state
let lastFrameAt = 0;
let lastRefreshAt = 0;
let refreshGap = 1000 / 60; // the screen's own, in ms: the shortest seen
let awaySince = 0; // 0 while the window is in focus
let isCalm = false;
let isCalmInTown = false;
let calmCheckedAt = 0;
let heroX = NaN;
let heroZ = NaN;
let heroMovedAt = 0;
let inputAt = 0;

export function initFramePace(sharedState) {
  game = sharedState;
  for (const input of INPUTS) {
    addEventListener(input, onInput, { passive: true, capture: true });
  }
}

// At every refresh of the screen: is it time for a frame? If so, `pace` tells about it. `level`: from levels.js.
export function startFrame(now, level) {
  if (level.calm30 && now - calmCheckedAt > CALM_CHECK_INTERVAL) checkCalm(now);
  updateAway(now);
  measureRefresh(now);
  pace.isFullRate = level.fps >= 60 && !(level.calm30 && isCalm);
  const gap = now - lastFrameAt;
  if (gap < shortestGap(now)) return false;
  pace.gap = gap;
  pace.aimedRate = Math.min(pace.isFullRate ? 60 : 30, 1000 / refreshGap);
  pace.frameNumber++;
  lastFrameAt = now;
  return true;
}

// The sun's shadows are redrawn 30 times a second: every other frame, or every one at the lower rates.
export function needsNewShadows() {
  return !pace.isFullRate || pace.isAway || pace.frameNumber % 2 === 0 || pace.frameNumber < 3;
}

function updateAway(now) {
  pace.isAway = !document.hasFocus();
  if (!pace.isAway) awaySince = 0;
  else if (!awaySince) awaySince = now;
}

function measureRefresh(now) {
  const gap = now - lastRefreshAt;
  if (gap >= SHORTEST_REFRESH && gap < refreshGap) refreshGap = Math.max(FASTEST_REFRESH, gap);
  lastRefreshAt = now;
}

function shortestGap(now) {
  if (pace.isAway) return 1000 / (now - awaySince > LONG_AWAY ? LONG_AWAY_RATE : AWAY_RATE);
  return pace.isFullRate ? FULL_RATE_GAP : HALF_RATE_GAP;
}

// Touching anything brings the full rate back at once, except in town, where every move of the mouse would.
function onInput() {
  inputAt = performance.now();
  if (!isCalm || isCalmInTown) return;
  isCalm = false;
  calmCheckedAt = inputAt;
}

// Calm: with no fight near, in town or standing still; or with a window open. Town is where you shop, talk and walk.
function checkCalm(now) {
  calmCheckedAt = now;
  const hero = game.ents.get(game.myId);
  if (!hero) {
    isCalm = false;
    return;
  }
  noteMovement(hero, now);
  const isFighting = isFightNear(hero);
  isCalmInTown = !isFighting && isInTown();
  const isIdle = now - heroMovedAt > SETTLES_AFTER && now - inputAt > SETTLES_AFTER;
  isCalm = isCalmInTown || isWindowOpen() || (!isFighting && isIdle);
}

function noteMovement(hero, now) {
  const hasStayed = Math.hypot(hero.x - heroX, hero.z - heroZ) <= MOVED; // false the first time: NaN
  if (hasStayed) return;
  heroX = hero.x;
  heroZ = hero.z;
  heroMovedAt = now;
}

function isWindowOpen() {
  return game.ui.isOpen() || game.worldMap.isOpen() || game.journal.isOpen();
}

// Only creatures after someone count (fg): the others leave you alone until attacked.
function isFightNear(hero) {
  for (const view of game.ents.values()) {
    if (view === hero || view.d.k === 'player' || !(view.d.hp > 0) || !view.d.fg || view.zone !== hero.zone) continue;
    if (Math.hypot(view.x - hero.x, view.z - hero.z) < FIGHT_DISTANCE) return true;
  }
  return false;
}
