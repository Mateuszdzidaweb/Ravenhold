// Which graphics level is in use: the player's choice in Settings (src/ui/game-ui/hud-settings.js), or Auto, which
// moves along the levels by how well the device keeps up (src/render/auto-quality.js). Both are kept in this browser.
import { makeAutoQuality } from '../../render/auto-quality.js';
import { setSharp } from '../../render/sharp-textures.js';
import { describeDevice } from './device.js';
import { pace } from './frame-pace.js';
import { AUTO_LADDER, CHOICES, FIRST_AUTO_LEVEL, LEVELS } from './levels.js';
import { adaptToSpeed, canDrawSmaller, getGpuScale, initResolution, setResolutionLevel } from './resolution.js';
import { setShadowSize } from './sun.js';

const CHOICE_KEY = 'rh-gfx'; // also the event Settings sends
const AUTO_LEVEL_KEY = 'rh-gfx-auto';
const MOVED_TO_AUTO_KEY = 'rh-gfx-v2';
const REPORT_VERSION = 1;

let game; // src/main.js's shared state
let mode = 'auto'; // or one of CHOICES
let levelName = FIRST_AUTO_LEVEL;
let autoQuality;
let device; // until it has been reported

export function initQuality(sharedState) {
  game = sharedState;
  mode = readChoice();
  levelName = mode === 'auto' ? readAutoLevel() : mode;
  initResolution(game, getLevel());
  device = describeDevice(game.renderer);
  autoQuality = makeAutoQuality({
    ladder: AUTO_LADDER,
    fps: AUTO_LADDER.map(name => LEVELS[name].fps),
    start: AUTO_LADDER.indexOf(levelName),
    onChange: onAutoChange,
    report: sendReport,
  });
  addEventListener(CHOICE_KEY, event => choose(event.detail));
}

export function getLevel() {
  return LEVELS[levelName];
}

export function getLevelName() {
  return levelName;
}

export function getMode() {
  return mode;
}

export function getAutoQuality() {
  return autoQuality;
}

// Once the world is built: its textures have to be there to be swapped.
export function applyTextureDetail() {
  setSharp(Boolean(getLevel().sharp));
}

// After each frame. `workTime`: ms the game's own code took; `counts`: false while loading or just arrived. Auto
// decides only when it is chosen, but the reports need the measurements in any mode.
export function measureFrame(now, workTime, counts) {
  const gpuTime = getGpuScale().ms;
  autoQuality.frame(pace.gap, pace.aimedRate, workTime, counts);
  autoQuality.gpu(gpuTime);
  autoQuality.tick(now, gpuTime, canDrawSmaller(), mode === 'auto');
  adaptToSpeed(now);
}

function choose(choice) {
  if (choice !== 'auto' && !LEVELS[choice]) return;
  mode = choice;
  store(CHOICE_KEY, choice);
  levelName = choice === 'auto' ? readAutoLevel() : choice;
  if (choice === 'auto') autoQuality.reset(AUTO_LADDER.indexOf(levelName));
  applyLevel();
}

function onAutoChange(to, from, reason) {
  if (mode !== 'auto') return;
  levelName = to;
  store(AUTO_LEVEL_KEY, to);
  applyLevel();
  console.info(`graphics: ${from} -> ${to} (${reason})`);
}

function applyLevel() {
  const level = getLevel();
  setResolutionLevel(level);
  game.post.setQuality(level);
  setShadowSize(level.shadow);
  applyTextureDetail();
  dispatchEvent(new CustomEvent('rh-gfx-level', { detail: { mode, level: levelName, label: level.label } }));
}

// The first report of a visit also says what kind of machine it is.
function sendReport(measured) {
  if (!game.net) return;
  const report = { t: 'perf', v: REPORT_VERSION, mode, ...measured };
  if (device) report.dev = device;
  report.zone = game.myZone;
  game.net.send(report);
  device = null;
}

function readChoice() {
  moveToAutoOnce();
  const choice = read(CHOICE_KEY);
  return CHOICES.includes(choice) ? choice : 'auto';
}

// Balanced was the default before Auto was: browsers left on it get the new default.
function moveToAutoOnce() {
  if (read(MOVED_TO_AUTO_KEY)) return;
  store(MOVED_TO_AUTO_KEY, '1');
  if (read(CHOICE_KEY) === 'balanced') store(CHOICE_KEY, 'auto');
}

function readAutoLevel() {
  const name = read(AUTO_LEVEL_KEY);
  return AUTO_LADDER.includes(name) ? name : FIRST_AUTO_LEVEL;
}

// Storage is blocked in some private windows: the choice then lasts until the page is closed.
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function store(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // As above.
  }
}
