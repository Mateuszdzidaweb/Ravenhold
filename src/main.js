import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { THEME, THEMES, setTheme } from './theme.js';
import { makeTextures } from './render/textures.js';
import { buildWorld } from './render/world.js';
import { makeCharacter } from './render/characters.js';
import { makeFantasyCharacter, F_LOOKS } from './render/fantasy-characters.js';
import { loadModels, modelCharacter, MODELS } from './render/models.js';
import { Effects } from './render/effects.js';
import { buildCaveMouth } from './render/cave.js';
import { CAVE, DUNGEONS, GLACIER } from '../shared/dungeon.js';
import { buildGlacierMouth, pillarView } from './render/glacier.js';
import { riftView, RIFT_COLOUR } from './render/rift.js';
import { createTownsfolk } from './render/townsfolk.js';
import { createFarmfolk } from './render/farmfolk.js';
import { createWildlife } from './render/wildlife.js';
import { makeLoadingScreen } from './ui/loading-screen.js';
import { makeTownPortals } from './render/town-portal.js';
import { makeChest, chestBurst, setChestFx, chestWarmup } from './render/chests.js';
import { makeSound } from './audio/sound.js';
import { makeGpuScale } from './render/gpu-scale.js';
import { makeAutoQuality } from './render/auto-quality.js';
import { setSharp, sharpState } from './render/sharp-textures.js';
import { makePost } from './render/post.js';
import { connect } from './net.js';
import {
  ZONES,
  NPCS,
  BUILDINGS,
  WALLS,
  STREETS,
  DIRT_PATHS,
  PROPS,
  PORTALS,
  QUAY_X,
  PIER,
  questTargets,
} from '../shared/world.js';
import { SKILLS, ENEMY } from '../shared/sim.js';
import { VENDORS, STASH, REGIONS, DAY as DAYC, dayLight } from '../shared/world.js';
import { contractText } from '../shared/bounty.js';
import { roadPath } from '../shared/roads.js';
import { ACTIVE, CLASSES, ELEMENTS, aimOf } from '../shared/skills.js';
import {
  QUESTS,
  ACT1,
  MAIN,
  SIDE,
  QUEST_NPCS,
  questState,
  stepOf,
  stepGoal,
  npcQuests,
  questRewardItem,
  nextMain,
} from '../shared/quests.js';
import { WAYSTONES, litWays, wayById } from '../shared/waystones.js';
import { RARITY, MATS, STONES, AFFIXES, TIER_COL } from '../shared/items.js';
import { createGameUI, icon } from './ui/game-ui.js';
import { createPartyUI, createPlayerBar } from './ui/social.js';
import { createWorldMap, zoneArt, zoneArtReady } from './ui/world-map.js';
import { createQuestJournal, rewardHtml, objectivesHtml } from './ui/quest-journal.js';
import { armsProgressText, createArmsDesk } from './ui/armoury.js';
import { createLanding, touchChar } from './ui/landing.js';
import { enteringWorld, startJourney, finishJourney, failEntry } from './ui/journey.js';
import { createEscMenu } from './ui/esc-menu.js';
import { onKeysChange, skillKeysSummary, slotForKey, slotKeyLabel } from './ui/key-bindings.js';
import { createKeySettings } from './ui/key-settings.js';
import { uiHeight, uiWidth } from './ui/ui-scale.js';
import { log, chatUI } from './ui/chat.js';
import {
  equipmentReady,
  groundModel,
  variantOf,
  tierOf,
  preloadItemModels,
  preloadArmour,
  armourGroundModel,
  ARMOUR_SLOTS,
  MODEL_BASES,
  cachedItemModels,
} from './render/item-models.js';
import { initEvents, ELEMENT_COLORS, handleEvent } from './game/events.js';
import { createFrozenBlock, BLOCK_RADIUS } from './render/frozen-block.js';
import { initSkillFx, playSkill } from './game/skill-fx.js';
import { initMasteryFx } from './game/mastery-fx.js';
import { BOW_T } from './render/bow-look.js';
import { initCombatFeel, tickCombatFeel } from './game/combat-feel.js';
import { initLoot, lootViews, lootMin, lootShown, chestViews, syncChests, syncLoot, clearChests } from './game/loot.js';
import { createMinimap } from './ui/minimap.js';
import { initPings, addPing, tickPings, pings } from './game/pings.js';
import { createLighting } from './game/lighting.js';
import { grassPush } from './render/nature.js';
import { createVoices } from './audio/voice.js';

const GRASS_OTHERS = [null, null]; // reused every frame

// The game's shared state, for the parts of the client in their own files (split out of this file): they read and
// change these through `game.<name>`. Getters, so they always see the current value.
const game = {
  get party() {
    return myParty;
  }, // (the minimap: party members in green)
  get pings() {
    return pings;
  },
  get BODY() {
    return BODY;
  },
  get $() {
    return $;
  },
  get CAM() {
    return CAM;
  },
  get DARK() {
    return DARK;
  },
  get DARKHUD() {
    return DARKHUD;
  },
  get DGN() {
    return DGN;
  },
  get ELEMENT_COLORS() {
    return ELEMENT_COLORS;
  },
  get FAN() {
    return FAN;
  },
  get GOLEM() {
    return GOLEM;
  },
  get ICICLE() {
    return ICICLE;
  },
  get SHOT() {
    return SHOT;
  },
  get SUN_DAY() {
    return SUN_DAY;
  },
  get SUN_NIGHT() {
    return SUN_NIGHT;
  },
  get chestViews() {
    return chestViews;
  },
  get damp() {
    return damp;
  },
  get dayAt() {
    return dayAt;
  },
  get dayHour() {
    return dayHour;
  },
  set dayHour(v) {
    dayHour = v;
  },
  get dayP() {
    return dayP;
  },
  get dgPhase() {
    return dgPhase;
  },
  get dname() {
    return dname;
  },
  get dropIcicle() {
    return dropIcicle;
  },
  get dusk() {
    return dusk;
  },
  set dusk(v) {
    dusk = v;
  },
  get ents() {
    return ents;
  },
  get esc() {
    return esc;
  },
  get floatText() {
    return floatText;
  },
  get fog() {
    return fog;
  },
  get fx() {
    return fx;
  },
  get gatherViews() {
    return gatherViews;
  },
  get glacierFresh() {
    return glacierFresh;
  },
  set glacierFresh(v) {
    glacierFresh = v;
  },
  get handPos() {
    return handPos;
  },
  get headPos() {
    return headPos;
  },
  get hemi() {
    return hemi;
  },
  get labels() {
    return labels;
  },
  get lastTpFar() {
    return lastTpFar;
  },
  get lastTps() {
    return lastTps;
  },
  get lerp() {
    return lerp;
  },
  get loadScreen() {
    return loadScreen;
  },
  get log() {
    return log;
  },
  get lootMin() {
    return lootMin;
  },
  get lootViews() {
    return lootViews;
  },
  get me() {
    return me;
  },
  get meQ() {
    return meQ;
  },
  get myId() {
    return myId;
  },
  get myZone() {
    return myZone;
  },
  get net() {
    return net;
  },
  get night() {
    return night;
  },
  set night(v) {
    night = v;
  },
  get nightT() {
    return nightT;
  },
  get notice() {
    return notice;
  },
  get npcName() {
    return npcName;
  },
  get placeName() {
    return placeName;
  },
  get playSkill() {
    return playSkill;
  },
  get post() {
    return post;
  },
  get questGoals() {
    return questGoals;
  },
  set questGoals(v) {
    questGoals = v;
  },
  get questNpcs() {
    return questNpcs;
  },
  get renderer() {
    return renderer;
  },
  get riftHint() {
    return riftHint;
  },
  set riftHint(v) {
    riftHint = v;
  },
  get scene() {
    return scene;
  },
  get shake() {
    return shake;
  },
  set shake(v) {
    shake = v;
  },
  get kick() {
    return kick;
  },
  set kick(v) {
    kick = v;
  }, // a heavy blow's camera punch (0..1; Earthbreaker)
  get shieldHintAt() {
    return shieldHintAt;
  },
  set shieldHintAt(v) {
    shieldHintAt = v;
  },
  get showLore() {
    return showLore;
  },
  get skillSound() {
    return skillSound;
  },
  get snd() {
    return snd;
  },
  get sun() {
    return sun;
  },
  get sunOff() {
    return sunOff;
  },
  get time() {
    return time;
  },
  get toast() {
    return toast;
  },
  get tpCasting() {
    return tpCasting;
  },
  set tpCasting(v) {
    tpCasting = v;
  },
  get ui() {
    return ui;
  },
  get whiteout() {
    return whiteout;
  },
  get world() {
    return world;
  },
};

initEvents(game);
initSkillFx(game);
initMasteryFx(game);
initLoot(game);

const $ = id => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

const angLerp = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const FAN = THEME.world.style === 'fantasy';
const DARKHUD = THEME.id !== 'classic';
const DARK = THEME.id === 'dark'; // Dark fantasy-only visuals (the Meshy archer, frost ice)
const DARK_UI = THEME.id === 'dark'; // the Dark fantasy HUD: bottom bar, framed minimap, tabbed windows
const mkChar = look => (FAN ? makeFantasyCharacter(look) : makeCharacter(look));
// (hn: a bounty's hunted creature keeps its own name)
const dname = d => (d.k === 'player' || d.hn ? d.n : THEME.names?.[d.k] || d.n);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ start screen (src/ui/landing.js builds the pages;
// this keeps the in-game help text)
let LOOK_COLORS;

if (FAN) {
  LOOK_COLORS = ['#8a1a1a', '#2a2a7a', '#2f4a2a', '#d8c890'];
} else if (THEME.id === 'dark') {
  LOOK_COLORS = ['#4a1a16', '#23303e', '#2e3428', '#2a2228'];
} else {
  LOOK_COLORS = ['#7a1f1f', '#1f3a6a', '#2f4a2a', '#3a2a3e'];
}

if (FAN) {
  document.querySelector('.help').innerHTML =
    'LMB move / attack · hold to walk · <b>1</b> arcane bolt · <b>2</b> elixir · RMB bolt · <b>N</b> night · <b>Enter</b> chat · wheel zoom';
  const element = $('slot-pistol');
  element.title = 'Arcane Bolt — 25 mana, 11 m, 6 s cooldown';
  element.querySelector('svg').outerHTML =
    '<svg viewBox="0 0 48 48"><defs><radialGradient id="ab"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#b9a2ff"/><stop offset="1" stop-color="#3a1a8a" stop-opacity="0"/></radialGradient></defs><circle cx="28" cy="20" r="14" fill="url(#ab)"/><path d="M6 42 L24 24" stroke="#b9a2ff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M10 44 L22 30" stroke="#8a6aff" stroke-width="2" opacity=".6"/></svg>';
  $('slot-potion').title = 'Healing Elixir — +45 life, 14 s cooldown';
}

if (DARK_UI) {
  document.querySelector('.help').innerHTML =
    '<b>LMB</b> move / attack · hold to walk · <b>RMB</b> and <b data-keys="skills"></b> skills · <b data-keys="q"></b> / <b data-keys="e"></b> potions · <b>Space</b> roll · <b>T</b> town portal · <b>I</b> character · <b>K</b> skills · <b>P</b> passives · <b>L</b> leaderboard · <b>O</b> PvP · <b>H</b> help · <b>Enter</b> chat · wheel zoom · hold the <b>wheel</b> and drag to turn and tilt the camera outdoors (double-click it to reset) · <b>Shift+F</b> effects';
}

function showKeysInHelp() {
  for (const element of document.querySelectorAll('.help [data-keys]')) {
    const { keys } = element.dataset;
    element.textContent = keys === 'skills' ? skillKeysSummary() : slotKeyLabel(keys);
  }
}

showKeysInHelp();
onKeysChange(showKeysInHelp);
// ---- accounts, characters and the dashboard live in src/ui/landing.js; it calls back with what to play
let landing = null;
let loadMsg = 'Loading…';
let gameReady = false;

landing = createLanding({
  root: $('start'),
  lookColors: LOOK_COLORS,
  lookNames: FAN ? LOOK_COLORS.map((_, index) => F_LOOKS['hero' + index]?.name) : null,
  lookId: (cls, look) => (FAN ? 'hero' : cls) + look,
  themes: Object.values(THEMES),
  themeId: THEME.id,
  setTheme,
  onPlay: enterGame,
  questRows,
  status: () => ({ msg: loadMsg, ready: gameReady }),
});

// ------------------------------------------------------------------ renderer / scene
const canvas = $('game');

// when the browser won't give us 3D graphics, say so plainly instead of leaving a dead start screen
function graphicsProblem(title, html, reload) {
  let element = document.getElementById('gfx-error');
  if (!element) {
    element = document.createElement('div');
    element.id = 'gfx-error';
    document.body.appendChild(element);
  }
  element.innerHTML = `<div class="gfx-box"><h2>${title}</h2>${html}${
    reload ? '<button onclick="location.reload()">Reload</button>' : ''
  }</div>`;
  element.hidden = false;
}

let renderer;

try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
} catch (err) {
  graphicsProblem(
    '3D graphics are turned off',
    `<p>Ravenhold needs WebGL, and this browser won't provide it right now. Chrome switches it off after the graphics card has crashed a few times.</p>
    <ol><li>Quit the browser completely (<b>⌘Q</b> on a Mac) and open it again.</li><li>If it still fails, check that <i>Settings → System → Use graphics acceleration when available</i> is on.</li></ol>`,
    true,
  );
  throw err;
}

// the browser can drop the 3D context mid-game (usually the GPU running out of memory); offer a reload instead of a
// frozen screen
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  graphicsProblem(
    'The 3D view was reset',
    "<p>The browser reset the game's graphics. Reload to carry on; your character is saved.</p>",
    true,
  );
});

canvas.addEventListener('webglcontextrestored', () => {
  const element = document.getElementById('gfx-error');
  if (element) element.hidden = true;
});

// render resolution: at most 1.5x, and never more than ~4.2 million pixels (about 2720 x 1530). AO and bloom on a huge
// Retina window (13M+ pixels) run the GPU out of memory and Chrome drops the WebGL context; the browser upscales
// instead. Graphics: three presets, chosen in the Help menu and kept in this browser. High is how the game was: 60
// frames a second, up to 3.2 million pixels (1.5x), ambient occlusion every frame, edge smoothing; on a Retina screen
// (2x and over) up to 2.3 million pixels (`rpx`, laptops ran hot; 2160x1350 to 1918x1198 at a 1440x900
// window, 4.48 to 3.71 ms a frame, and at that pixel density it looks the same). Balanced (the default) draws up to 2.2
// million pixels (1.25x) and works out the ambient occlusion every other frame, and draws 30 frames a second while
// things are calm (see `calm` below). Battery saver: 30 frames a second, up to 1.4 million pixels (1x), no ambient
// occlusion or edge smoothing. Measured in PERFORMANCE.md.
// dyn: automatic resolution (src/render/gpu-scale.js); sharp: the 2048 px ground and building textures
// (src/render/sharp-textures.js); shadow: the sun's shadow map. high1k, low and minimum are levels Auto can use
// (below).
const GFX = {
  high: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, sharp: true, shadow: 2048, label: 'High' },
  high1k: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, shadow: 2048, label: 'High, lighter textures' },
  balanced: {
    fps: 60,
    px: 2.2e6,
    pr: 1.25,
    ao: 0.5,
    aoLite: true,
    aa: 'fx',
    calm30: true,
    dyn: { gpu: 7, min: 0.7 },
    shadow: 2048,
    label: 'Balanced',
  },
  low: {
    fps: 60,
    px: 1.6e6,
    pr: 1.0,
    ao: 0,
    aa: 'fx',
    calm30: true,
    dyn: { gpu: 7, min: 0.7 },
    shadow: 1024,
    label: 'Low',
  },
  battery: {
    fps: 30,
    px: 1.4e6,
    pr: 1.0,
    ao: 0,
    aa: false,
    dyn: { gpu: 6, min: 0.6 },
    shadow: 1024,
    label: 'Battery saver',
  },
  minimum: { fps: 30, px: 0.9e6, pr: 1.0, ao: 0, aa: false, dyn: { gpu: 6, min: 0.6 }, shadow: 512, label: 'Minimum' },
};

// Auto (the default; src/render/auto-quality.js): the game moves itself along this ladder by how well the device keeps
// up, and remembers where it got to in this browser (rh-gfx-auto). The player can still pick High, Balanced or Battery
// saver by hand (rh-gfx). Browsers left on the old default, Balanced, move to Auto once (rh-gfx-v2).
const AUTO_LADDER = ['high', 'high1k', 'balanced', 'low', 'battery', 'minimum'];
let gfxMode = 'auto';

try {
  const item = localStorage.getItem('rh-gfx');
  if (!localStorage.getItem('rh-gfx-v2')) {
    localStorage.setItem('rh-gfx-v2', '1');
    if (item === 'balanced') localStorage.setItem('rh-gfx', 'auto');
  }
  const k2 = localStorage.getItem('rh-gfx');
  if (k2 === 'high' || k2 === 'balanced' || k2 === 'battery') gfxMode = k2;
} catch {}

let gfxKey = gfxMode;

if (gfxMode === 'auto') {
  gfxKey = 'balanced';
  try {
    const item = localStorage.getItem('rh-gfx-auto');
    if (AUTO_LADDER.includes(item)) gfxKey = item;
  } catch {}
}

let gfx = GFX[gfxKey];
const gpuScale = makeGpuScale(renderer);

const pixelRatio = () =>
  Math.min(
    devicePixelRatio,
    gfx.pr,
    Math.sqrt(((devicePixelRatio > 1.5 && gfx.rpx) || gfx.px) / (innerWidth * innerHeight)),
    // the preset's cap (High: at most ~3.2 million pixels, 2.3 on Retina (rpx), was 4.2: Retina screens otherwise keep
    // the GPU flat out)
  ) * (gfx.dyn ? gpuScale.k : 1);

renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = THEME.day.exp;
const scene = new THREE.Scene();
// Positions are worked out once a frame, just before drawing (see frame), not again by every pass that draws the scene
// (the scene, the AO normal pass): with ~8,600 objects, ~4,500 of them skeleton bones, each update cost about 0.4 ms.
scene.matrixWorldAutoUpdate = false;

// ...and the parts of the world that are hidden (the tavern and the dungeons while you're outside, the town while
// you're in one) are skipped
scene.updateMatrixWorld = function (force) {
  if (this.matrixWorldNeedsUpdate || force) {
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
  }
  for (const child of this.children) {
    if (child.visible) child.updateMatrixWorld(force);
  }
};

// Every creature and player model lives in `actors`, which skips the ones that are hidden (off screen, in another
// zone) when positions are updated: their bones don't move, and the wilds hold ~200 models of which ~60 are on screen
// (for performance). A model that comes back into view is updated in that same frame, before it's drawn.
const actors = new THREE.Group();
actors.name = 'actors';
scene.add(actors);

actors.updateMatrixWorld = function (force) {
  if (this.matrixWorldNeedsUpdate || force) {
    this.matrixWorld.copy(this.matrix);
    this.matrixWorldNeedsUpdate = false;
  }
  for (const child of this.children) {
    if (child.visible) child.updateMatrixWorld(force);
  }
};

const CAM = THEME.camera;
const PERSP = CAM.type === 'persp';
let zoom = 1;
let zoomT = 1;
const aspect = () => innerWidth / innerHeight;
const camera = PERSP
  ? new THREE.PerspectiveCamera(CAM.fov, aspect(), 1, 300)
  : new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);

const CAM_DIR = new THREE.Vector3(
  Math.sin(CAM.yaw) * Math.cos(CAM.pitch),
  Math.sin(CAM.pitch),
  Math.cos(CAM.yaw) * Math.cos(CAM.pitch),
).normalize();

// turning the camera (Dark fantasy): hold the middle mouse button (the wheel) and drag: sideways turns it all the way
// round, up and down tilts it between 41° and 74° (the usual view is 53°; lower showed so much more of the town that a
// frame cost 3 ms more at 34°, against +0.2 ms at 41°); a double-click of it goes back to the usual view. While you
// drag, the cursor is a turning arrow (body.c-turn). Only outdoors (town and wilds): the house, tavern and dungeons are
// built for the usual view (their near walls are cut away), so there it uses that one and your angle comes back when
// you step out. CAM.yaw is what the minimap turns by, so it follows.
const CAM_TURN = {
  on: THEME.id === 'dark',
  yaw0: CAM.yaw,
  pitch0: CAM.pitch,
  outdoor: CAM.yaw,
  tilt: CAM.pitch,
  pMin: 0.72,
  pMax: 1.3,
  drag: null,
  lastDown: 0,
  zone: null,
};

const camOut = zone => CAM_TURN.on && zone === 'town';

function setCamView(y, p) {
  if (y === CAM.yaw && p === CAM.pitch) return;
  CAM.yaw = y;
  CAM.pitch = p;
  CAM_DIR.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).normalize();
}

const camDist = () => (PERSP ? CAM.dist / zoom : 90);
const camTarget = new THREE.Vector3(2, 0, 4);

// sky env for reflections (water, steel, glass)
{
  const pm = new THREE.PMREMGenerator(renderer);
  const sky = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader:
      'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:
      'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.42), vec3(1.0,0.86,0.66), smoothstep(-0.2,0.05,h)); c = mix(c, vec3(0.45,0.62,0.9), smoothstep(0.05,0.6,h)); gl_FragColor = vec4(c*1.2,1.); }',
  });
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat));
  scene.environment = pm.fromScene(sky, 0.02).texture;
  // Dark fantasy: the light and reflections from a photographed overcast sky over pines (Poly Haven's misty_pines, CC0;
  // tools/sky_env.py, levelled to the drawn sky's light from above). Loaded with the models and swapped in before the
  // first frame: built while the game was already drawing, a PMREM left the sun's shadows missing
  var skyEnv =
    THEME.id === 'dark'
      ? new RGBELoader()
          .loadAsync('/img/sky/env.hdr')
          .then(texture => {
            // (on the sky sphere, through the same fromScene as the drawn sky)
            texture.mapping = THREE.EquirectangularReflectionMapping;
            const ps = new THREE.Scene();
            ps.background = texture;
            const old = scene.environment;
            scene.environment = pm.fromScene(ps, 0.02).texture;
            old?.dispose();
            texture.dispose();
          })
          .catch(err => console.warn('sky env failed', err))
      : null;
}

loadMsg = 'Loading models…';
landing.refresh();

await loadModels(id => {
  loadMsg = 'Loaded ' + id + '…';
  landing.refresh();
});

await skyEnv; // (the photographed sky, above)
loadMsg = 'Painting the town…';
landing.refresh();
await new Promise(r => setTimeout(r, 0));
const shared = { uTime: { value: 0 } };
const T = makeTextures(THEME.tex);
const world = buildWorld(T, shared);
(scene.userData.noAO ||= []).push(...(world.noAO || []));
scene.add(world.town, world.tavern, world.home, world.farm, world.market);
// (map pings: src/game/pings.js)
const fx = new Effects(scene, T);
fx.camera = camera;
fx.posOf = id => ents.get(id);
initPings(scene);

// a big burst within 12 m punches the camera (Ball Lightning, Blizzard: zones, no owner known) // fire.js turns its
// flames to face it; posOf: a zone that follows someone (a Mantle gem's Blizzard)
fx.kickNear = (x, z, k) => {
  const entity = ents.get(myId);
  if (entity && (entity.x - x) ** 2 + (entity.z - z) ** 2 < 144) kick = Math.max(kick, k);
};

initCombatFeel(game); // stuck arrows and blood on the ground (src/game/combat-feel.js)
setChestFx(fx); // chests' motes
const emitters = [...world.emitters];

const motes = {
  type: THEME.world.wisps ? 'wisps' : 'motes',
  zone: 'town',
  pos: new THREE.Vector3(),
  rate: THEME.world.dust ? 14 : THEME.world.wisps ? 10 : 0,
};

emitters.push(motes);
fx.setEmitters(emitters);

// every dungeon's door on the main map now (shared/maps/dungeons.json): the Hollow Deep's cave mouth, Frostfang
// Glacier's ice cave in the side of Frostfang Ridge, and any made in /editor, by theme ('cave' or 'ice'); the dungeon
// itself is built the first time someone goes in
for (const dungeon of Object.values(DUNGEONS)) {
  const o = { emitters, pickables: world.pickables, tex: T };
  world.town.add(dungeon.theme === 'ice' ? buildGlacierMouth(o, dungeon) : buildCaveMouth(o, dungeon));
  (scene.userData.noAO ||= []).push(...(o.noAO || []));
}

// the loading screen while going into or out of the cave, or waking outside it after dying (src/ui/loading-screen.js)
const loadScreen = makeLoadingScreen();
// the cave's objective phase ('clear' | 'boss' | 'done'), so leaving a cleared cave says so
let dgPhase = null;
let caveWait = false;
// the dungeons' own scenes, built the first time someone goes into each (world.dg[key]; the Hollow Deep's is also
// world.cave)
world.dg = {};

// Their code (src/render/dungeons/) isn't in the first download: it's fetched the first time it's needed, while the
// loading screen shows, or a little earlier when you walk up to a dungeon's mouth (dungeonCode below)
const DG_CODE = {
  ice: () => import('./render/dungeons/glacier-interior.js').then(m => m.buildGlacier),
  cave: () => import('./render/dungeons/cave-interior.js').then(m => m.buildCave),
};

const dgCode = {};
const dungeonCode = theme => (dgCode[theme] ||= DG_CODE[theme === 'ice' ? 'ice' : 'cave']());

async function ensureDungeon(key) {
  if (world.dg[key]) return world.dg[key];
  const dungeon = DUNGEONS[key];
  const build = await dungeonCode(dungeon.theme);
  if (world.dg[key]) return world.dg[key];
  // tex: the wilds' photo scans, which the cave shares
  const o = { emitters, pickables: world.pickables, uTime: shared.uTime, motesPos: motes.pos, tex: T };
  const g = build(o, dungeon);
  world.dg[key] = g;
  if (key === 'cave') world.cave = g;
  if (o.glacierObj) world.glacierObj = o.glacierObj;
  scene.add(g);
  (scene.userData.noAO ||= []).push(...(o.noAO || []));
  // dust drifting in the torchlight round the hero
  if (dungeon.theme !== 'ice') {
    emitters.push({ type: 'motes', zone: key, pos: motes.pos, rate: 9 });
  }
  // the run's state as it is now (rebuilt after an unload, or built after the state came)
  if (o.glacierObj && ui.state.me?.dg?.dk === 'glacier') {
    o.glacierObj.set(ui.state.me.dg, true);
    glacierFresh = false;
  }
  return g;
}

// a dungeon left alone for 2 minutes is taken down (the fans and the browser's memory): its scene, its emitters, pick
// targets and AO exclusions, and the GPU copies of the geometry, materials, textures and lights only it used (whatever
// the town or anything else still shows is kept). Going back in builds it again behind the loading screen (about a
// second). Measured in PERFORMANCE.md.
const dgLeftAt = {};

function unloadDungeon(key) {
  const object = world.dg[key];
  if (!object) return;
  const mine = new Set();
  object.traverse(part => mine.add(part));
  scene.remove(object);
  delete world.dg[key];
  delete dgLeftAt[key];
  if (world.cave === object) world.cave = null;
  if (DUNGEONS[key].theme === 'ice') world.glacierObj = null;
  const keep = a => a.filter(o => !mine.has(o));
  if (scene.userData.noAO) scene.userData.noAO = keep(scene.userData.noAO);
  {
    const left = keep(world.pickables);
    world.pickables.length = 0;
    world.pickables.push(...left);
  }
  for (let index = emitters.length - 1; index >= 0; index--) {
    if (emitters[index].zone === key) emitters.splice(index, 1);
  }
  const used = new Set();
  const texOf = m => Object.values(m).filter(v => v?.isTexture);
  scene.traverse(part => {
    if (part.geometry) used.add(part.geometry);
    for (const m of [].concat(part.material || [])) {
      used.add(m);
      texOf(m).forEach(t => used.add(t));
    }
  });
  const gone = new Set();
  for (const o of mine) {
    if (o.isLight) o.dispose?.();
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !used.has(o.geometry)) gone.add(o.geometry);
    for (const m of [].concat(o.material || [])) {
      if (!used.has(m)) {
        gone.add(m);
        texOf(m).forEach(t => {
          if (!used.has(t)) gone.add(t);
        });
      }
    }
  }
  for (const x of gone) {
    x.dispose();
  }
}

setInterval(() => {
  const now = performance.now();
  for (const key of Object.keys(world.dg)) {
    if (key === myZone || caveWait) {
      delete dgLeftAt[key];
      continue;
    }
    if (!dgLeftAt[key]) {
      dgLeftAt[key] = now;
    } else if (now - dgLeftAt[key] > 120000) unloadDungeon(key);
  }
}, 10000);

// walking up to a dungeon's mouth fetches its code (checked every 2 s; nothing once both are here)
setInterval(() => {
  if (!me || myZone !== 'town' || (dgCode.ice && dgCode.cave)) return;
  for (const dungeon of Object.values(DUNGEONS)) {
    if (Math.hypot(me.x - dungeon.mouth.x, me.z - dungeon.mouth.z) < 30) dungeonCode(dungeon.theme);
  }
}, 2000);

const DGN = z => DUNGEONS[z] || null;
// Frostfang Glacier's creatures made of ice or crystal: they chip and shatter // the dungeon a (client) zone is, if
// any
const GOLEM = /golem|frost_colossus|crystal|bridge_warden/;
// sound (src/audio/sound.js): made in code, switched on by the first click or key (browsers allow nothing before)
const snd = makeSound({ main: THEME.id === 'dark' });
for (const event of ['pointerdown', 'keydown']) {
  addEventListener(event, () => snd.unlock(), { capture: true });
}

{
  const v = new THREE.Vector3();
  snd.setLocator((x, z) => {
    v.set(x, 1, z).project(camera);
    return [v.x, Math.hypot(x - camTarget.x, z - camTarget.z)];
  });
}

// footsteps: your own, one per stride, by what you walk on
let stepX = null;
let stepZ = 0;
let stepLeft = 0;

function footsteps(mv) {
  if (!mv || mv.d.hp <= 0) {
    stepX = null;
    return;
  }
  if (stepX == null) {
    stepX = mv.x;
    stepZ = mv.z;
    return;
  }
  const distance = Math.hypot(mv.x - stepX, mv.z - stepZ);
  stepX = mv.x;
  stepZ = mv.z;
  // a jump (teleport, zone change) or a roll: no steps
  if (distance > 3 || mv.d.st === 'roll') {
    stepLeft = 0;
    return;
  }
  // stride: longer when running
  if ((stepLeft -= distance) > 0) return;
  stepLeft = distance / 0.016 > 4.2 ? 1.5 : 1.15;
  // cobbles in town, earth and grass outside, boards in the tavern, rock in the cave
  const grass = myZone === 'town' && !inTownWalls();
  snd.play(
    grass ? 'step_grass' : 'step_stone',
    { x: mv.x, z: mv.z },
    {
      gain: 0.8,
      rate:
        myZone === 'tavern' || myZone === 'home' || myZone === 'farm' || myZone === 'market'
          ? 0.85
          : DGN(myZone)
          ? 0.9
          : 1,
    },
  );
}

// the sound of each skill, by its element, or what it does for the warrior's
const SKILL_SND = {
  heavy: ['swing', 0.8],
  cleave: ['swing', 0.9],
  slam: ['rubble', 0.8, 0.38],
  leap: ['roll', 0.8],
  warcry: ['warcry', 1],
  whirl: ['swing', 1.1],
  bash: ['thunk', 0.9],
  wall: ['warcry', 0.8],
  riposte: ['warcry', 0.9],
  charge: ['roll', 0.9],
  unbreakable: ['warcry', 0.7],
  execute: ['swing', 0.7],
  berserk: ['warcry', 1.1], // (the warrior's tree)
  fault: ['rubble', 1.1, 0.35],
  tremor: ['thump', 0.9, 0.45],
  roar: ['warcry', 0.75],
  rift: ['rubble', 0.8, 0.45],
  spires: ['crack', 0.8, 0.4],
  titan: ['swing', 0.6],
}; // (Earthbreaker; the eruptions and the maul's crash sound with their 'quake' events)

function skillSound(e, v) {
  const skill = ACTIVE[e.s];
  if (!skill || !v) return;
  const k = SKILL_SND[e.s];
  const p = { x: v.x, z: v.z };
  if (k) {
    snd.play(k[0], p, { rate: k[1], at: k[2] || 0 });
    if (e.s === 'slam') snd.play('thump', p, { at: 0.38 });
    if (e.s === 'fault') snd.play('crack', p, { gain: 0.6, rate: 1.2, at: 0.38 });
    if (e.s === 'tremor' || e.s === 'spires') snd.play('rubble', p, { gain: 0.6, at: 0.45 });
    if (e.s === 'whirl') {
      snd.play('swing', p, { rate: 1.2, at: 0.25 });
      snd.play('swing', p, { rate: 1.3, at: 0.5 });
    }
    return;
  }
  const el = e.el || skill.el;
  // a cold rush, with a faint chime
  if (el === 'frost') {
    snd.play('icecast', p);
    snd.play('frost', p, { gain: 0.35 });
  } else if (el === 'fire' || el === 'poison') {
    snd.play(el, p);
  } else if (el === 'lightning' && game.DARK) {
    // power gathering, deeper for the bigger casts; the arrows loosed with the bow. The thunder comes with the strike
    // (skill-fx.js)
    const deep = { rod: 1.05, orb: 0.85, storm: 0.7 }[e.s];
    snd.play('charge', p, { rate: deep || 1.6, gain: deep ? 0.55 : 0.32 });
    if (!deep) {
      snd.play('bow', p, { at: 0.2 });
      snd.play('zap', p, { at: 0.22, gain: 0.35, rate: 1.4 });
    }
  } else if (el === 'lightning') {
    snd.play('lightning', p, { gain: 0.7 });
    snd.play('magic', p, { rate: 1.3, gain: 0.6 });
  } else if (skill.kind === 'multishot' || skill.kind === 'barrage' || skill.kind === 'pierce') {
    snd.play('bow', p);
    snd.play('arrow', p, { at: 0.08, rate: 1.1 });
  } else {
    snd.play('magic', p);
  }
}

// town portals (shared/sim.js "Town portal"): drawn from the snapshot's list; T or the bar button opens one or takes
// you back
const townPortals = makeTownPortals(scene, shared.uTime);
// your open portal ([owner, name, zone, x, z, home] of its town end, and its far end); seconds of cast left
let myTp = null;
let tpCasting = 0;
let lastTpFar = null;
let lastTps = [];
const inTownWalls = () =>
  myZone === 'tavern' || myZone === 'home' || (myZone === 'town' && me && me.x < 34.5 && Math.abs(me.z) < 34.5);

// a spot on the main map by name: its region, the town, or the wilds
const placeName = (x, z) => {
  if (x == null) return 'The Wilds';
  if (x < 34.5 && Math.abs(z) < 34.5) return 'Ravenhold';
  let best = null;
  let nearestDistance = 1.5;
  for (const region of REGIONS) {
    const d = Math.hypot(x - region.x, z - region.z) / region.r;
    if (d < nearestDistance) {
      nearestDistance = d;
      best = region;
    }
  }
  return best ? best.name : 'The Wilds';
};

function townPortalKey() {
  if (!net || !me || me.hp <= 0) return;
  // back through it
  if (myTp && myZone === 'town' && inTownWalls()) {
    net.send({ t: 'portal', id: 'tp-back' });
    fx.clickAt(myTp.home[3], myTp.home[4], 0x6ab0ff);
    return;
  }
  if (inTownWalls()) {
    notice('You are already in town');
    return;
  }
  net.send({ t: 'townportal' });
}

const post = makePost(renderer, scene, camera);
post.setQuality(gfx);
let fxOn = true;

// a preset picked in the Help menu (src/ui/game-ui/hud-settings.js): the resolution, the effects and the frame rate change at once
// (and 'auto': back to the level Auto last reached)
function applyGfx() {
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
  post.setQuality(gfx);
  if (sun.shadow.mapSize.x !== gfx.shadow) {
    sun.shadow.mapSize.set(gfx.shadow, gfx.shadow);
    sun.shadow.map?.dispose();
    sun.shadow.map = null;
    renderer.shadowMap.needsUpdate = true;
  }
  setSharp(!!gfx.sharp);
  // the Settings line shows it (src/ui/game-ui/hud-settings.js)
  dispatchEvent(new CustomEvent('rh-gfx-level', { detail: { mode: gfxMode, level: gfxKey, label: gfx.label } }));
}

addEventListener('rh-gfx', event => {
  const detail = event.detail;
  if (detail !== 'auto' && !GFX[detail]) return;
  gfxMode = detail;
  try {
    localStorage.setItem('rh-gfx', detail);
  } catch {}
  if (detail === 'auto') {
    let a = 'balanced';
    try {
      const item = localStorage.getItem('rh-gfx-auto');
      if (AUTO_LADDER.includes(item)) a = item;
    } catch {}
    gfxKey = a;
    autoQ.reset(AUTO_LADDER.indexOf(a));
  } else {
    gfxKey = detail;
  }
  gfx = GFX[gfxKey];
  gpuScale.reset();
  applyGfx();
});

const autoQ = makeAutoQuality({
  ladder: AUTO_LADDER,
  fps: AUTO_LADDER.map(k => GFX[k].fps),
  start: Math.max(0, AUTO_LADDER.indexOf(gfxKey)),
  onChange(to, from, why) {
    if (gfxMode !== 'auto') return;
    gfxKey = to;
    gfx = GFX[to];
    gpuScale.reset();
    try {
      localStorage.setItem('rh-gfx-auto', to);
    } catch {}
    applyGfx();
    console.info(`graphics: ${from} -> ${to} (${why})`);
  },
  report: r => {
    if (!net) return;
    net.send({ t: 'perf', v: 1, mode: gfxMode, ...r, ...(perfDevice && { dev: perfDevice }), zone: myZone });
    perfDevice = null;
  },
});

// what kind of machine (sent with the first report of each visit): the graphics chip's name where the browser tells it
let perfDevice = (() => {
  const gl = renderer.getContext();
  const x = gl.getExtension('WEBGL_debug_renderer_info');
  const userAgent = navigator.userAgent;
  return {
    gpu: String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '').slice(0, 120),
    cores: navigator.hardwareConcurrency || null,
    mem: navigator.deviceMemory || null,
    dpr: +devicePixelRatio.toFixed(2),
    screen: [screen.width, screen.height],
    win: [innerWidth, innerHeight],
    timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    browser:
      (userAgent.match(/(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/) || [])[0]?.replace('Version', 'Safari') || 'other',
    os: /Mac OS X/.test(userAgent)
      ? 'mac'
      : /Windows/.test(userAgent)
      ? 'windows'
      : /Android/.test(userAgent)
      ? 'android'
      : /iPhone|iPad/.test(userAgent)
      ? 'ios'
      : /Linux/.test(userAgent)
      ? 'linux'
      : 'other',
  };
})();

// lights
const sun = new THREE.DirectionalLight(THEME.day.sun, THEME.day.sunI);
sun.castShadow = true;
sun.shadow.mapSize.set(gfx.shadow, gfx.shadow);
setSharp(!!gfx.sharp);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });

// The sun's shadow covers only what the camera shows (fitSunShadow, every frame), not a fixed 68 m square: about a
// fifth of the area, so far fewer objects are drawn into it, and a 2048 map is as sharp as the old 4096 one
// (PERFORMANCE.md). Shadows fall along the light, so in the light's own x/y every caster sits on the spot it shades:
// the box only has to cover the visible ground (and what stands on it) as seen from the sun.
const SH = {
  margin: 3,
  step: 2,
  max: 40,
  size: 2048,
  corners: [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ],
  heights: [0, 5],
  m: new THREE.Matrix4(),
  r: new THREE.Vector3(),
  u: new THREE.Vector3(),
  f: new THREE.Vector3(),
  a: new THREE.Vector3(),
  b: new THREE.Vector3(),
  up: new THREE.Vector3(0, 1, 0),
  zero: new THREE.Vector3(),
  box: [0, 0, 0, 0],
};

function fitSunShadow(focus, off) {
  SH.m.lookAt(off, SH.zero, SH.up).extractBasis(SH.r, SH.u, SH.f); // the shadow camera's own axes
  camera.updateMatrixWorld();
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [cx, cy] of SH.corners) {
    SH.a.set(cx, cy, -1).unproject(camera);
    SH.b.set(cx, cy, 1).unproject(camera);
    for (const height of SH.heights) {
      // where the corner's ray meets height h
      const dy = SH.a.y - SH.b.y;
      const t = dy > 1e-4 ? Math.min(1, Math.max(0, (SH.a.y - height) / dy)) : 1;
      const px = SH.a.x + (SH.b.x - SH.a.x) * t - focus.x;
      const py = SH.a.y + (SH.b.y - SH.a.y) * t;
      const pz = SH.a.z + (SH.b.z - SH.a.z) * t - focus.z;
      const lx = px * SH.r.x + py * SH.r.y + pz * SH.r.z;
      const ly = px * SH.u.x + py * SH.u.y + pz * SH.u.z;
      x0 = Math.min(x0, lx);
      x1 = Math.max(x1, lx);
      y0 = Math.min(y0, ly);
      y1 = Math.max(y1, ly);
    }
  }
  // whole steps, so the box only changes while zooming (a changing box would make shadow edges crawl)
  const q = (v, dir) =>
    Math.max(-SH.max, Math.min(SH.max, (dir < 0 ? Math.floor : Math.ceil)((v + dir * SH.margin) / SH.step) * SH.step));
  const L = q(x0, -1);
  const R = q(x1, 1);
  const B = q(y0, -1);
  const T = q(y1, 1);
  const c = sun.shadow.camera;
  if (L !== SH.box[0] || R !== SH.box[1] || B !== SH.box[2] || T !== SH.box[3]) {
    SH.box = [L, R, B, T];
    c.left = L;
    c.right = R;
    c.bottom = B;
    c.top = T;
    c.updateProjectionMatrix();
  }
  // move in whole shadow texels across the light's view, so edges stay still while the hero walks
  const tx = (R - L) / SH.size;
  const ty = (T - B) / SH.size;
  const lx = focus.x * SH.r.x + focus.z * SH.r.z;
  const ly = focus.x * SH.u.x + focus.z * SH.u.z;
  sun.target.position
    .set(focus.x, 0, focus.z)
    .addScaledVector(SH.r, Math.round(lx / tx) * tx - lx)
    .addScaledVector(SH.u, Math.round(ly / ty) * ty - ly);
  sun.position.copy(sun.target.position).add(off);
}

// the glacier's sun: low and on the far side, so shadows stretch towards the camera where you can see them (the day's
// sun stands behind the camera there, and its shadows hid behind what cast them)
const ICE_SUN = new THREE.Vector3(-36, 23, -5);
const SUN_DAY = new THREE.Vector3(...THEME.sunDir);
const SUN_NIGHT = new THREE.Vector3(...(DARKHUD ? [24, 40, 14] : [26, 50, -18]));
const sunOff = new THREE.Vector3();
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.04;
sun.shadow.radius = THEME.shadowRadius;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(THEME.day.hemiS, THEME.day.hemiG, THEME.day.hemiI);
scene.add(hemi);
const fog = new THREE.Fog(THEME.day.fog, ...THEME.fogRange);
scene.fog = fog;

// ------------------------------------------------------------------ NPCs (decorative + quest giver)
const npcs = [];
const questNpcs = [];
const vendorNpcs = [];

const NPC_LOOK = {
  barkeep: 'barkeep',
  sailor: 'sailor',
  sailor2: 'sailor2',
  merchant: 'merchant',
  noble: 'noble',
  woman: 'woman',
  smith: 'smith',
  guard: 'guard',
  harbour: 'harbour',
  lapidary: 'merchant',
  scribe: 'noble',
  glamourer: 'woman',
}; // (scribe: the test book seller)   // (lapidary: the gem trader's code-built fallback)

// the Meshy figures of the quest people and the vendors; everyone else keeps the code-built figure
const NPC_MODEL = {
  sentinel: 'sentinel',
  wend: 'harbourmaster',
  hale: 'captain_hale',
  aldous: 'aldous',
  hesk: 'tanner',
  fenn: 'fenn',
  tamsin: 'tamsin',
  corin: 'corin',
  smith: 'smith',
  herbalist: 'herbalist',
  ysolde: 'ysolde',
  bram: 'bram',
  orla: 'orla',
  jory: 'jory',
  lapidary: 'lapidary',
  haldane: 'labourer',
  marta: 'townswoman',
  gerrit: 'townsman',
  nan: 'townswoman',
  glamourer: 'townswoman',
};

// (the outposts' and huts' people) // (lapidary: Idony the gem trader) // (the last four: the rebuilt questline's
// people)
// the stash chest in your house (STASH.zone): an iron-bound chest, a bit larger than the ones in the wilds; clicked
// like a vendor, it opens your stash (src/ui/game-ui/stash.js). Built once, never opens or animates: it costs nothing per
// frame
{
  const chest = makeChest({ id: 'stash', zn: 'town', x: STASH.x, z: STASH.z, k: 'iron', r: STASH.r, o: false });
  chest.g.scale.setScalar(1.3);
  chest.glint.visible = false;
  chest.glow.visible = false;
  chest.hit.userData.chest = null;
  chest.hit.userData.vendor = STASH;
  world.home.add(chest.g);
  const element = document.createElement('div');
  element.className = 'lbl npc';
  element.innerHTML = `<div class="nm">${esc(STASH.name)}</div>`;
  $('labels').appendChild(element);
  vendorNpcs.push({ V: { ...STASH, labelY: 1.35 }, c: null, hit: chest.hit, el: element });
}

// the bounty board by the east gate (shared/bounty.js): the board itself is in the town's batch (src/render/world.js);
// this is what you click, and its label
{
  const vendor = VENDORS.find(vendor => vendor.kind === 'board');
  if (vendor) {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.9, 2.6), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(vendor.x, 1.45, vendor.z);
    hit.userData.vendor = vendor;
    world.town.add(hit);
    const element = document.createElement('div');
    element.className = 'lbl npc';
    element.innerHTML = `<div class="nm">${esc(vendor.name)}</div>`;
    $('labels').appendChild(element);
    vendorNpcs.push({ V: { ...vendor, labelY: 2.95 }, c: null, hit, el: element });
  }
}

// the waystones (shared/waystones.js): a tapered standing stone and a rune that glows once you have lit it. Shared
// geometry and two materials for all four; no lights. Clicked like a vendor: it opens the travel window
// (src/ui/game-ui/boards.js)
const wayViews = [];

{
  const geometry = new THREE.CylinderGeometry(0.32, 0.55, 2.3, 5);
  const gR = new THREE.PlaneGeometry(0.42, 0.9);
  const gB = new THREE.CylinderGeometry(0.9, 1.05, 0.22, 7);
  const material = new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.95 });
  const mOn = new THREE.MeshBasicMaterial({ color: 0x4f8fd8, transparent: true, opacity: 0.8 });
  const mOff = new THREE.MeshBasicMaterial({ color: 0x2c2b29 });
  for (const waystone of WAYSTONES) {
    const group = new THREE.Group();
    group.position.set(waystone.x, 0, waystone.z);
    group.rotation.y = waystone.rot;
    const base = new THREE.Mesh(gB, material);
    base.position.y = 0.11;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 1.37;
    mesh.castShadow = true;
    const rune = new THREE.Mesh(gR, mOff);
    rune.position.set(0, 1.5, 0.47);
    rune.rotation.x = -0.1;
    group.add(base, mesh, rune);
    world.town.add(group);
    const V = {
      id: 'way:' + waystone.id,
      kind: 'way',
      name: waystone.name,
      x: waystone.x,
      z: waystone.z,
      w: waystone.id,
      labelY: 2.85,
    };
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 2.6, 6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1.3;
    group.add(hit);
    hit.userData.vendor = V;
    const element = document.createElement('div');
    element.className = 'lbl npc';
    element.innerHTML = `<div class="nm">${esc(waystone.name)}</div>`;
    $('labels').appendChild(element);
    vendorNpcs.push({ V, c: null, hit, el: element });
    wayViews.push({ W: waystone, rune, on: null });
  }
  // a lit stone's rune: checked when your snapshot changes (cheap: four stones)
  var syncWays = me => {
    const lit = litWays(me);
    for (const wayView of wayViews) {
      const on = lit.includes(wayView.W);
      if (on !== wayView.on) {
        wayView.on = on;
        wayView.rune.material = on ? mOn : mOff;
      }
    }
  };
}

// { c, n, V, rot }: those with a Meshy figure (they talk while you speak to them; Oswin hammers at his anvil)
const npcModels = [];

for (const npc of NPCS) {
  const vendor = VENDORS.find(
    vendor => vendor.npc === npc.look && Math.hypot(vendor.x - npc.x, vendor.z - npc.z) < 1.5,
  );
  const mid = npc.zone === 'town' ? NPC_MODEL[npc.id || vendor?.id] : null;
  const mc =
    mid && THEME.id === 'dark' && THEME.useModels !== false
      ? modelCharacter(mid, mid === 'smith' ? { hold: 'hammer' } : {})
      : null;
  const c = mc || mkChar(NPC_LOOK[npc.look]);
  c.root.position.set(npc.x, 0, npc.z);
  if (mc) npcModels.push({ c, n: npc, V: vendor, rot: npc.rot });
  c.root.rotation.y = npc.rot;
  c.setSit(npc.pose === 'sit');
  c.state.phase = Math.random() * 10;
  (world[npc.zone] || world.tavern).add(c.root);
  npcs.push(c);
  const V = VENDORS.find(vendor => vendor.npc === npc.look && Math.hypot(vendor.x - npc.x, vendor.z - npc.z) < 1.5);
  if (V) {
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 2.1, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1;
    c.root.add(hit);
    hit.userData.vendor = V;
    const element = document.createElement('div');
    element.className = 'lbl npc';
    element.innerHTML = `<div class="nm">${esc(V.name)}</div>`;
    $('labels').appendChild(element);
    vendorNpcs.push({ V, c, hit, el: element });
  }
  if (npc.id) {
    // a quest NPC: talkable, with a beam whenever they have something for you
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(0.6, 0.6, 2.1, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.y = 1;
    c.root.add(hit);
    const element = document.createElement('div');
    element.className = 'lbl npc';
    element.innerHTML = `<div class="nm">${esc(npc.name)}</div>`;
    $('labels').appendChild(element);
    // quest light beam
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.75, 26, 24, 1, true),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        uniforms: { uTime: shared.uTime },
        vertexShader:
          'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
        fragmentShader:
          'uniform float uTime; varying vec2 vUv; varying vec3 vN, vV; void main(){ float edge = pow(1.0 - abs(dot(vN, vV)), 1.5); float core = 1.0 - edge; float h = vUv.y; float a = (core * 0.22 + 0.12) * pow(1.0 - h, 1.4) * smoothstep(0.0, 0.12, h) * smoothstep(0.0, 0.03, h); a *= 0.8 + 0.2 * sin(uTime * 2.0 + h * 20.0); gl_FragColor = vec4(vec3(1.0, 0.75, 0.3) * a * 1.2, a); }',
      }),
    );
    beam.position.set(npc.x, 13, npc.z);
    world.town.add(beam);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.9, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0xffc860,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    ring.position.set(npc.x, 0.05, npc.z);
    world.town.add(ring);
    hit.userData.npc = npc;
    questNpcs.push({ n: npc, c, hit, el: element, beam, ring });
  }
}

// townsfolk walking about the town, going about their day (src/render/townsfolk.js): only the Meshy townsfolk that
// exist (the code-built figures are too heavy to have walking about: see townsfolk.js)
const folk =
  THEME.id === 'dark' && THEME.useModels !== false
    ? createTownsfolk({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }), count: 9 })
    : null;

// the farm's workers (src/render/farmfolk.js): five people at work on Haldane Farm and at the woodcutter's camp
const farmFolk =
  THEME.id === 'dark' && THEME.useModels !== false
    ? createFarmfolk({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }) })
    : null;

// deer, crows and fireflies in the wilds (src/render/wildlife.js), decoration only
const wildlife =
  THEME.id === 'dark' && THEME.useModels !== false
    ? createWildlife({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }) })
    : null;

if (wildlife) (scene.userData.noAO ||= []).push(...wildlife.noAO);

// ------------------------------------------------------------------ entity views
const ents = new Map();
let myId = null;
let me = null;
let myZone = 'town';
let myKey = null;
const labels = $('labels');
// nameplate height, click radius and click height per enemy type (animals are low and long)
const LEAP_P = new THREE.Vector3(); // scratch: where a vaulting archer is in the air

const BODY = {
  candle_wraith: [3.1, 0.75, 2.8],
  rift_stone: [3.0, 1.3, 2.2],
  crystal_matron: [3.6, 1.0, 3.4],
  bridge_warden: [3.9, 1.1, 3.6],
  pale_herald: [2.4, 0.6, 2.3],
  crystal_pillar: [3.0, 0.75, 2.6],
  ice_golem: [3.0, 0.8, 2.8],
  shard_golem: [2.0, 0.55, 1.6],
  frost_colossus: [5.2, 1.7, 4.6],
  cave_wolf: [1.3, 0.6, 1.05],
  cultist: [2.05, 0.55, 2],
  brute: [2.8, 0.75, 2.7],
  hollow_king: [4.4, 1.6, 3.6],
  default: [2.05, 0.55, 2],
  captain: [2.3, 0.6, 2.2],
  wolf: [1.2, 0.6, 1.0],
  wolf_black: [1.25, 0.6, 1.05],
  dire_wolf: [1.6, 0.75, 1.3],
  pack_leader: [1.8, 0.8, 1.45],
  bear: [1.85, 0.9, 1.5],
  bear_black: [1.85, 0.9, 1.5],
  cave_bear: [2.35, 1.1, 1.9],
  blight_wolf: [1.35, 0.65, 1.1],
  frost_wolf: [1.4, 0.68, 1.15],
  ash_bear: [2.0, 0.95, 1.6],
  storm_bear: [2.6, 1.2, 2.1],
  warlord: [2.6, 0.7, 2.5],
};

function makeView(d) {
  let look;
  if (d.k === 'player') {
    look = (FAN ? 'hero' : d.cls || 'warrior') + (d.lk || 0);
  } else if (d.k === 'escort') {
    look = d.lk;
  } else {
    look = d.k;
  }
  const c =
    (d.k === 'crystal_pillar'
      ? pillarView()
      : d.k === 'rift_stone'
      ? riftView(d.zn, fx)
      : THEME.useModels === false || d.k === 'player' || d.k === 'escort'
      ? null
      : modelCharacter(d.k)) || mkChar(look);
  actors.add(c.root);
  const [, hr, hh] = BODY[d.k] || BODY.default;
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(hr, hr, hh, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.y = hh / 2;
  c.root.add(hit);
  const element = document.createElement('div');
  element.className =
    'lbl ' +
    (d.k === 'player' ? (d.id === myId ? 'me friend' : 'friend') : d.k === 'escort' ? 'friend escort' : 'enemy');
  element.innerHTML = `<div class="nm"></div><div class="hp"><i></i></div>`;
  labels.appendChild(element);
  const v = {
    d,
    c,
    hit,
    el: element,
    nm: element.querySelector('.nm'),
    hpb: element.querySelector('.hp i'),
    hpw: element.querySelector('.hp'),
    x: d.x,
    z: d.z,
    rot: d.r,
    tx: d.x,
    tz: d.z,
    trot: d.r,
    bubble: null,
    zone: d.zn,
    stepT: 0,
  };
  if (c.rift) {
    element.classList.add('rift');
    element.style.setProperty('--rift', '#' + (RIFT_COLOUR[d.zn] || RIFT_COLOUR.town).toString(16).padStart(6, '0'));
  }
  hit.userData.view = v;
  c.root.position.set(d.x, 0, d.z);
  return v;
}

const SHIELD = {
  geo: new THREE.IcosahedronGeometry(1.75, 1),
  mat: new THREE.MeshBasicMaterial({
    color: 0xb890ff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    wireframe: false,
  }),
};

const ARMOUR = {
  geo: new THREE.IcosahedronGeometry(1.7, 0),
  mat: new THREE.MeshStandardMaterial({
    color: 0xbfe8ff,
    emissive: 0x2a6a9a,
    emissiveIntensity: 0.8,
    roughness: 0.05,
    metalness: 0.2,
    transparent: true,
    opacity: 0.35,
    flatShading: true,
    depthWrite: false,
  }),
};

// the Colossus's icicles: a few cones drop from above onto the red circles just before the ice lands (shared shape and
// material)
const ICICLE = {
  geo: new THREE.ConeGeometry(0.4, 2.4, 6).rotateX(Math.PI).translate(0, 1.2, 0),
  mat: new THREE.MeshStandardMaterial({
    color: 0xd8f2ff,
    emissive: 0x2a6a9a,
    emissiveIntensity: 0.6,
    roughness: 0.1,
    flatShading: true,
  }),
  live: [],
};

// the Rime Casters' ice shards in flight (the server moves them; this draws them on the same line, at the same speed)
const SHOT = {
  geo: new THREE.OctahedronGeometry(0.22, 0).scale(0.6, 0.6, 2.2),
  live: new Map(),
  // a Bone Archer's arrow: a thin shaft along z, its point forward; one shared shape and material
  arrowGeo: mergeGeometries([
    new THREE.CylinderGeometry(0.018, 0.018, 0.85, 4).rotateX(Math.PI / 2),
    new THREE.ConeGeometry(0.045, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.49),
  ]),
  arrowMat: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.8 }),
};

function tickShots(dt) {
  for (const [sid, q] of SHOT.live) {
    q.t -= dt;
    q.m.position.x += q.vx * dt;
    q.m.position.z += q.vz * dt;
    if (q.t <= 0) {
      scene.remove(q.m);
      SHOT.live.delete(sid);
    }
  }
}

function dropIcicle(x, z, land) {
  const mesh = new THREE.Mesh(ICICLE.geo, ICICLE.mat);
  mesh.position.set(x, 14, z);
  mesh.visible = false;
  scene.add(mesh);
  ICICLE.live.push({ m: mesh, t: -land, x, z });
}

function tickIcicles(dt) {
  for (let index = ICICLE.live.length - 1; index >= 0; index--) {
    const I = ICICLE.live[index];
    I.t += dt;
    if (I.t < -0.3) continue;
    I.m.visible = true;
    I.m.position.y = Math.max(0, 14 * (-I.t / 0.3));
    if (I.t >= 0) {
      scene.remove(I.m);
      ICICLE.live.splice(index, 1);
      fx.shatter(new THREE.Vector3(I.x, 0, I.z), 0.55);
    }
  }
}

const d2label = k => (BODY[k] || BODY.default)[0];

// free what the view made (dungeon copies bring new creatures every run)
function removeView(v) {
  v.c.root.removeFromParent();
  v.ice?.userData.dispose?.();
  v.el.remove();
  v.bubble?.el.remove();
  v.hit.geometry.dispose();
  v.hit.material.dispose();
  if (v.d.k !== 'player') v.c.dispose?.();
}

// ------------------------------------------------------------------ game UI, loot, skills
const ui = createGameUI({
  send: m => net?.send(m),
  getSocial: () => ({ myCh, chList, chCap, party: myParty, myId, nearby: nearbyPlayers(), friends: myFriends }),
  getMe: () => {
    const d = ents.get(myId)?.d;
    return d ? { name: d.n, look: (FAN ? 'hero' : d.cls || 'warrior') + (d.lk || 0) } : null;
  },
});

const noticeEl = Object.assign(document.createElement('div'), { className: 'notice' });
document.body.appendChild(noticeEl);

function notice(msg) {
  noticeEl.textContent = msg;
  noticeEl.style.opacity = 1;
  clearTimeout(notice.h);
  notice.h = setTimeout(() => (noticeEl.style.opacity = 0), 1400);
}

const handPos = v => {
  const p = new THREE.Vector3();
  v.c.muzzle.getWorldPosition(p);
  if (p.y < 0.5 || !isFinite(p.y)) {
    p.set(v.x + Math.sin(v.rot) * 0.5, 1.4, v.z + Math.cos(v.rot) * 0.5);
  }
  return p;
};

// Alt held
// salvage materials on the ground

const floats = [];
// floating numbers. Your hits (combat feel; m = { key: the target, amt, crit }): they arc away to one side, a crit pops
// out big and gold, and quick hits on one target add into one number that pops again (POP) as it grows
const POP = [{ transform: 'translate(-50%, -50%) scale(1.35)' }, { transform: 'translate(-50%, -50%) scale(1)' }];
const POP_BIG = [{ transform: 'translate(-50%, -50%) scale(1.9)' }, { transform: 'translate(-50%, -50%) scale(1)' }];

function floatText(pos, text, cls, m) {
  if (m) {
    const float = floats.find(float => float.key === m.key && float.t < 0.45);
    if (float) {
      float.sum += m.amt;
      if (m.crit && !float.crit) {
        float.crit = true;
        float.el.className = 'float crit';
      }
      float.el.textContent = float.sum + (float.crit ? '!' : '');
      float.t = Math.min(float.t, 0.12);
      float.el.animate?.(m.crit ? POP_BIG : POP, 170);
      return;
    }
  }
  const element = document.createElement('div');
  element.className = 'float ' + cls;
  element.textContent = text;
  labels.appendChild(element);
  floats.push({
    el: element,
    pos: pos.clone(),
    t: 0,
    dx: m ? (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 22) : (Math.random() - 0.5) * 30,
    key: m?.key,
    sum: m?.amt || 0,
    crit: !!m?.crit,
    arc: !!m,
  });
  if (/\bcrit\b/.test(cls)) element.animate?.(POP_BIG, 230);
}

function toast(text, ms = 2400) {
  const element = $('toast');
  element.innerHTML = text;
  element.style.opacity = 1;
  clearTimeout(toast.h);
  toast.h = setTimeout(() => (element.style.opacity = 0), ms);
}

// ------------------------------------------------------------------ quests (shared/quests.js; the server tracks
// progress and pays rewards)
const meQ = () => ui.state.me || { level: 1, quests: {}, qstate: {} };
// the quest you track from the journal (Track quest): first in the tracker with a pin; kept in this browser (var and a
// function: the front page's dashboard builds its quest card with questRows before these lines run)
var trackedQ;

function getTracked() {
  if (trackedQ === undefined) {
    try {
      trackedQ = localStorage.getItem('rh-qtrack') || null;
    } catch {
      trackedQ = null;
    }
  }
  return trackedQ;
}

function setTracked(id) {
  trackedQ = id || null;
  try {
    if (trackedQ) localStorage.setItem('rh-qtrack', trackedQ);
    else localStorage.removeItem('rh-qtrack');
  } catch {}
  renderQuest();
}

function npcName(id) {
  return QUEST_NPCS[id]?.name || id;
}
// the controls tutorial: when a quest step is waiting for one of these, tell the server you've done it ('hold' to walk,
// 'zoom', 'turn' the camera, open the 'map' or 'journal'); at most once a second and a half each
const tutSent = {};

function tut(k) {
  // a declaration: the landing page may render quests before this line runs
  const now = performance.now();
  if (!net || (tutSent[k] && now - tutSent[k] < 1500)) return;
  const m = meQ();
  for (const id in m.qstate || {}) {
    const s = stepOf(m, id);
    if (s?.type === 'tut' && s.k === k) {
      tutSent[k] = now;
      net.send({ t: 'tut', k });
      return;
    }
  }
}

// what the tracker asks you to do: kill and collect steps are written as results in the quest data
// ("Cave Bear slain", "Wolf Pelts gathered"), so turn them into the task; other steps already are one
function trackerTask(step) {
  if (step.type === 'kill' && !step.kinds) return 'Kill monsters';
  if (step.type === 'kill') return 'Kill ' + step.text.replace(/\s+slain\b/i, '');
  if (step.type === 'loot') {
    return 'Collect ' + step.text.replace(/\s+(gathered|taken|collected)\b/i, '');
  }
  return step.text;
}

// the tracker: every quest under way, its current step and count, and the tutorial hint
// the quests in hand as rows { title, task, count, hint, done } (the tracker and the dashboard's quest card)
function questRows(m, all = false) {
  // in the Hollow Deep: its objective comes first
  const rows = [];
  const D = m.dg;
  if (D && D.dk === 'glacier') {
    // Frostfang Glacier: objectives, one at a time (milestone 1: the braziers, then the Colossus)
    const lit = (D.br || []).filter(Boolean).length;
    const of = (D.br || []).length || 3;
    const open = D.open || [];
    const ru = D.ru || 0;
    const left = GLACIER.minis.filter(M => !D.mini?.[M.id]);
    if (D.ph === 'done') {
      rows.push({
        title: GLACIER.name,
        task: 'The glacier is quiet',
        count: '✓',
        hint: 'Take the treasure, then step into the golden portal where he fell (or leave by the Ice Gate).',
        done: true,
      });
    } else {
      if (!open.includes('icewall')) {
        rows.push({
          title: GLACIER.name,
          task: 'Light the braziers',
          count: `${lit}/${of}`,
          hint: 'Press F beside one, or hit it with a fire skill. Together they melt the Ice Wall.',
        });
      }
      if (!open.includes('colossus')) {
        rows.push({
          title: open.includes('icewall') ? GLACIER.name : '',
          task: 'Frost Runes',
          count: `${ru}/${GLACIER.minis.length}`,
          hint: left.length
            ? 'Guardians: ' +
              left.map(M => `${ENEMY[M.kind].name.replace(/^The /, 'the ')} (${M.where})`).join(', ') +
              '.'
            : 'Pick up the Frost Runes the guardians dropped.',
        });
      } else {
        rows.push({
          title: GLACIER.name,
          task: 'Defeat the Glacial Colossus',
          count: '',
          hint: !D.bp
            ? 'The Colossus Seal is broken. He waits in his hall, north-east.'
            : D.bp === 1
            ? 'Step out of the red circles: icicles fall.'
            : D.bp === 2
            ? D.ba
              ? 'Ice armour: lead him past one of the burning braziers in his hall.'
              : 'His armour is broken: hit him hard before it forms again.'
            : 'Whiteout: keep moving, and kill the golems that come.',
        });
      }
    }
  } else if (D) {
    const dungeon = DUNGEONS[D.dk] || CAVE;
    const cave = dungeon.theme !== 'ice';
    const boss = ENEMY[dungeon.boss?.kind]?.name || 'the boss';
    rows.push({
      title: dungeon.name,
      task:
        D.ph === 'clear'
          ? cave
            ? 'Kill all the monsters in the cave'
            : 'Kill every creature here'
          : D.ph === 'boss'
          ? `Defeat ${boss}`
          : `${dungeon.key === 'cave' ? 'The cave' : dungeon.name} is cleared`,
      count: D.ph === 'clear' ? `${D.k}/${D.n}` : D.ph === 'boss' ? '' : '✓',
      hint:
        D.ph === 'boss'
          ? 'He waits in the deepest chamber.'
          : D.ph === 'clear'
          ? ''
          : `Take the treasure, then step into the golden portal where he fell (or leave by the ${
              cave ? 'cave mouth' : 'way you came in'
            }).`,
      done: D.ph === 'done',
    });
  }
  const tracked = getTracked();
  // the tracked quest first, then the main story's mission, then the side missions; between story missions, where the
  // story goes next
  const order = [...MAIN, ...SIDE.filter(id => !QUESTS[id].deed)];
  let mainRow = false;
  for (const id of tracked && ACT1.includes(tracked) ? [tracked, ...order.filter(x => x !== tracked)] : order) {
    const quest = QUESTS[id];
    const st = questState(m, id);
    if (st !== 'active' && st !== 'ready') continue;
    if (quest.main) mainRow = true;
    if (quest.deed) {
      rows.push(deedRow(m, id, true));
      continue;
    }
    if (st === 'ready') {
      rows.push({
        title: quest.title,
        task: `Return to ${npcName(quest.to)}`,
        count: '✓',
        done: true,
        pin: id === tracked,
        main: !!quest.main,
      });
      continue;
    }
    const step = stepOf(m, id);
    const n = m.qstate[id].n;
    const goal = stepGoal(step);
    const counted = goal > 1 || step.type === 'kill' || step.type === 'loot';
    const hint = step.type === 'arms' ? armsProgressText(m) : step.hint || '';
    rows.push({
      title: quest.title,
      task: trackerTask(step),
      count: counted ? `${Math.min(n, goal)}/${goal}` : '',
      hint,
      pin: id === tracked,
      main: !!quest.main,
    });
  }
  {
    const nm = !mainRow && nextMain(m);
    const Q = nm && QUESTS[nm];
    if (Q && !Q.auto) {
      const st = questState(m, nm);
      const prev = MAIN[MAIN.indexOf(nm) - 1];
      rows.unshift({
        title: Q.title,
        task: st === 'offer' ? `Speak with ${npcName(Q.from)}` : `Reach level ${Q.level} to go on with the story`,
        hint: (prev && m.quests?.[prev] && QUESTS[prev].next) || '',
        main: true,
      });
    }
  }
  // the bounty board's contracts
  for (const c of m.bounty?.taken || []) {
    rows.push({
      title: 'Contract: ' + c.title,
      task: c.done ? 'Fulfilled: claim it at the Bounty Board' : contractText(c),
      count: c.done ? '✓' : c.t === 'hunt' ? '' : `${c.got || 0}/${c.n}`,
      done: !!c.done,
    });
  }
  const deeds = SIDE.filter(id => QUESTS[id].deed && id !== tracked && questState(m, id) === 'active');
  if (all) return [...rows, ...deeds.map(id => deedRow(m, id, false))];
  return [...rows, ...deedsToShow(m, deeds).map(id => deedRow(m, id, false))].slice(0, 4);
}

// The tracker has room for two deeds, the ones nearest to done, and for none beside a dungeon's own objectives.
function deedsToShow(m, deeds) {
  if (m.dg) return [];
  const shareDone = id => m.qstate[id].n / stepGoal(stepOf(m, id));
  return [...deeds].sort((a, b) => shareDone(b) - shareDone(a)).slice(0, 2);
}

// a deed's row (shared/deeds.js): its number, without the hint, as several can be under way at once
function deedRow(m, id, isTracked) {
  const step = stepOf(m, id);
  const goal = stepGoal(step);
  const count = Math.min(m.qstate[id].n, goal);
  return { title: QUESTS[id].title, task: trackerTask(step), count: `${count}/${goal}`, pin: isTracked, main: false };
}

function trackerRow(quest) {
  const classes = ['qt'];
  if (quest.pin) classes.push('pin');
  if (quest.main === false) classes.push('side');
  const title = quest.title ? `<div class="${classes.join(' ')}">${quest.title}</div>` : '';
  const hint = quest.hint ? `<div class="qh">${quest.hint}</div>` : '';
  const count = quest.count ? `<b class="qn">${quest.count}</b>` : '';
  const amounts = DARK_UI && quest.count?.match(/^(\d+)\/(\d+)$/);
  const task = `<span>${quest.task}</span>`;
  if (amounts && Number(amounts[2]) > 0) {
    const bar = `<progress aria-label="Quest progress" value="${amounts[1]}" max="${amounts[2]}"></progress>`;
    return title + `<div class="qo">${task}</div><div class="quest-progress">${bar}${count}</div>` + hint;
  }
  const status = quest.done ? 'qo done' : 'qo';
  return title + `<div class="${status}">${task}${count}</div>` + hint;
}

let lastTrackerMarkup;

function renderQuest() {
  const tracker = $('quest');
  const markup = questRows(meQ()).map(trackerRow).join('<div class="qsep"></div>');
  if (markup === lastTrackerMarkup) return;
  lastTrackerMarkup = markup;
  tracker.innerHTML = markup;
}

renderQuest();

// hovering a quest reward (dialogue or journal) shows that exact item's stats, as in the inventory
document.addEventListener('pointerover', event => {
  const card = event.target.closest?.('.qr-item[data-rq]');
  if (!card || card.contains(event.relatedTarget)) return;
  ui.showItemTip(questRewardItem(meQ(), card.dataset.rq, +card.dataset.ri), event, 'reward');
});

document.addEventListener('pointermove', event => {
  if (event.target.closest?.('.qr-item[data-rq]')) ui.placeTip(event);
});

document.addEventListener('pointerout', event => {
  const card = event.target.closest?.('.qr-item[data-rq]');
  if (card && !card.contains(event.relatedTarget)) ui.hideTip();
});

// the quest journal (J); its button and tracker click are set up with the world map below
ui.state.onTownPortal = () => townPortalKey();
// spoken NPC dialogue (Dark fantasy; src/audio/voice.js)
const voice = DARK_UI ? createVoices({ snd }) : null;
// creature names: Settings → Names (src/ui/game-ui/hud-settings.js); 'all' shows every creature near you
const SHOW_NAMES = { all: false };
try {
  SHOW_NAMES.all = localStorage.getItem('rh-names') === 'all';
} catch {}
addEventListener('rh-names', event => {
  SHOW_NAMES.all = event.detail === 'all';
});

// sound-effects and music volume, each on its own, in the Help line (H); remembered in this browser
{
  const help = ui.settingsEl || document.querySelector('.help'); // Dark fantasy: in the Esc menu's Settings
  if (help && !help.querySelector('.snd-ctl')) {
    help.insertAdjacentHTML(
      'beforeend',
      `<span class="snd-ctl"><em>· Effects</em><input type="range" min="0" max="100" data-k="fx" value="${Math.round(
        snd.vol.fx * 100,
      )}"><em>Music</em><input type="range" min="0" max="100" data-k="music" value="${Math.round(
        snd.vol.music * 100,
      )}">${
        voice
          ? `<em><label class="vo-on"><input type="checkbox" data-voices ${
              voice.on ? 'checked' : ''
            }> Voices</label></em><input type="range" min="0" max="100" data-k="voice" value="${Math.round(
              snd.vol.voice * 100,
            )}">`
          : ''
      }</span>`,
    );
    help.querySelectorAll('.snd-ctl input[type=range]').forEach(element =>
      element.addEventListener('input', () => {
        snd.unlock();
        if (element.dataset.k === 'voice') voice?.setVolume(element.value / 100);
        else snd.setVolume(element.dataset.k, element.value / 100);
      }),
    );
    help
      .querySelector('.snd-ctl input[data-voices]')
      ?.addEventListener('change', event => voice?.setOn(event.target.checked));
  }
}

ui.settingsEl?.append(createKeySettings());

// the Esc menu (Dark fantasy): Resume, Settings, Back to dashboard, Log out (src/ui/esc-menu.js)
const escMenu = DARK_UI
  ? createEscMenu({
      settingsEl: ui.settingsEl,
      onLeaderboard: () => ui.toggle('standings'),
      onLeave: to => landing.leaveGame(to),
    })
  : null;

const journal0 = createQuestJournal({
  player: () => meQ(),
  potionIcon: icon,
  onShowMap: () => worldMap.open(),
  tracked: getTracked,
  onTrack: setTracked,
});

// opening it counts for the tutorial
const journal = {
  ...journal0,
  open: id => {
    journal0.open(id);
    tut('journal');
  },
  toggle: () => {
    journal0.toggle();
    if (journal0.isOpen()) tut('journal');
  },
};

let dialogNpc = null;

// handing gear over for "An Empty Armoury": a part of the dialogue box (src/ui/armoury.js)
const armsDesk = createArmsDesk({
  getPlayer: meQ,
  send: message => net.send(message),
  tip: {
    show: (item, event) => ui.showItemTip(item, event, 'reward'),
    move: event => ui.placeTip(event),
    hide: () => ui.hideTip(),
  },
  onComplete: () => openDialog(dialogNpc),
});

// its ×, like Farewell or Esc
$('dlgX').onclick = () => {
  $('dialog').classList.remove('open');
  dialogNpc = null;
  voice?.stop();
};

// what someone says depends on what they have for you: a reward to hand over, something to tell you, work to offer, or
// small talk
function openDialog(n) {
  const m = meQ();
  const questNpc = QUEST_NPCS[n.id];
  const top = npcQuests(m, n.id)[0];
  dialogNpc = n;
  $('dlgName').textContent = questNpc.name;
  $('dlgPortrait').textContent = questNpc.name.split(' ').pop()[0];
  const act = $('dlgActions');
  const show = (text, buttons, extra = '', said = text) => {
    voice?.say(n.id, said);
    $('dlgText').textContent = text;
    $('dlgExtra').innerHTML = extra;
    act.innerHTML = '';
    for (const [label, fn] of buttons) {
      const element = document.createElement('button');
      element.textContent = label;
      element.onclick = fn;
      act.appendChild(element);
    }
    $('dialog').classList.add('open');
  };
  const close = () => {
    $('dialog').classList.remove('open');
    dialogNpc = null;
    voice?.stop();
  };
  const lines = (list, last, extra) => {
    let i = 0;
    const step = () => (i < list.length - 1 ? show(list[i++], [['Continue', step]]) : show(list[i], last, extra));
    step();
  };
  if (!top) return show(questNpc.idle, [['Farewell', close]]);
  const quest = QUESTS[top.id];
  const arms = npcQuests(m, n.id).find(q => q.kind === 'arms');
  const handOverArms = () => {
    show(QUESTS[arms.id].active, [['Farewell', close]]);
    $('dlgExtra').append(armsDesk.open());
  };
  if (top.kind === 'arms') return handOverArms();
  // a story mission's turn-in ends with where the story goes next (Q.next)
  if (top.kind === 'turnin') {
    lines(
      quest.turnIn,
      [
        [
          'Claim reward',
          () => {
            net.send({ t: 'quest', id: top.id });
            close();
          },
        ],
      ],
      rewardHtml(top.id, m, icon) +
        (quest.main && quest.next ? `<p class="dlg-next"><b>Next in the story:</b> ${esc(quest.next)}</p>` : ''),
    );
  } else if (top.kind === 'talk') {
    lines(stepOf(m, top.id).say, [
      [
        'Continue',
        () => {
          net.send({ t: 'talk', npc: n.id });
          close();
        },
      ],
    ]);
  }
  // before you accept: what the quest asks of you, and what it pays
  else if (top.kind === 'offer') {
    lines(
      quest.offer,
      [
        [
          'Accept',
          () => {
            net.send({ t: 'questaccept', id: top.id });
            close();
          },
        ],
        ...(arms ? [['Hand over arms', handOverArms]] : []),
        ['Not now', close],
      ],
      `<div class="dlg-q"><div class="dlg-qt">${quest.title} <small>level ${quest.level}</small></div>${objectivesHtml(
        top.id,
      )}${rewardHtml(top.id, m, icon)}</div>`,
    );
  } else {
    // spoken without the count
    const step = stepOf(m, top.id);
    const goal = stepGoal(step);
    show(
      quest.active + (goal > 1 ? ` (${Math.min(m.qstate[top.id].n, goal)}/${goal})` : ''),
      [['Farewell', close]],
      '',
      quest.active,
    );
  }
}

// story text found in the world (an inscription, a journal page, a letter), read in the dialogue box like a page
function showLore(title, lines) {
  if (!lines?.length) return;
  $('dlgName').textContent = title;
  $('dlgPortrait').textContent = '✦';
  const act = $('dlgActions');
  let i = 0;
  $('dialog').classList.add('open', 'lore');
  const close = () => $('dialog').classList.remove('open', 'lore');
  $('dlgExtra').innerHTML = '';
  const step = () => {
    $('dlgText').textContent = lines[i];
    act.innerHTML = '';
    const element = document.createElement('button');
    element.textContent = ++i < lines.length ? 'Read on' : 'Close';
    element.onclick = i < lines.length ? step : close;
    act.appendChild(element);
  };
  step();
}

// quest items lying in the world, for collect steps under way: a glowing crate, herb or book you click to pick up
const gatherViews = new Map();
let gatherTo = null;

const GATHER_MAT = {
  crate: new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 }),
  herb: new THREE.MeshStandardMaterial({ color: 0xc8d8d0, emissive: 0x405a55, roughness: 0.4 }),
  book: new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.6 }),
};

function makeGather(item, x, z, zone = 'town') {
  // zone 'home': inside your house (Marsh's letter)
  const group = new THREE.Group();
  let kind;
  if (/moonwort/i.test(item)) {
    kind = 'herb';
  } else if (/ledger|letter/i.test(item)) {
    kind = 'book';
  } else {
    kind = 'crate';
  }
  if (kind === 'crate') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), GATHER_MAT.crate);
    mesh.position.y = 0.2;
    mesh.rotation.y = 0.5;
    mesh.castShadow = true;
    group.add(mesh);
  } else if (kind === 'herb') {
    for (let index = 0; index < 6; index++) {
      const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 5), GATHER_MAT.herb);
      const a = (index / 6) * 6.28;
      mesh.position.set(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08);
      mesh.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
      group.add(mesh);
    }
  } else {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), GATHER_MAT.book);
    mesh.position.y = 0.05;
    mesh.rotation.y = 0.3;
    group.add(mesh);
  }
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.6, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffd27a,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  ring.position.y = 0.04;
  group.add(ring);
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hit.position.y = 0.6;
  group.add(hit);
  group.position.set(x, 0, z);
  (zone === 'home' ? world.home : world.town).add(group);
  return { g: group, ring, hit, x, z, item, zn: zone };
}

function syncGather() {
  const m = meQ();
  const want = new Set();
  for (const id of Object.keys(m.qstate || {})) {
    const step = stepOf(m, id);
    if (step?.type !== 'collect') continue;
    step.spots.forEach(([x, z], index) => {
      if (m.qstate[id].got.includes(index)) return;
      const k = id + ':' + index;
      want.add(k);
      if (!gatherViews.has(k)) {
        const gather = makeGather(step.item, x, z, step.zone || 'town');
        gather.q = id;
        gather.i = index;
        gather.hit.userData.gather = k;
        gatherViews.set(k, gather);
      }
    });
  }
  for (const [k, v] of gatherViews) {
    if (!want.has(k)) {
      v.g.parent?.remove(v.g);
      gatherViews.delete(k);
    }
  }
}

// ------------------------------------------------------------------ network
let net = null;
let online = 0;
let dgKey = 'null';

function dropView(id, v) {
  if (v.emb) {
    emitters.splice(emitters.indexOf(v.emb), 1);
    v.emb = null;
  }
  if (v.bemb) {
    emitters.splice(emitters.indexOf(v.bemb), 1);
    v.bemb = null;
  }
  removeView(v);
  ents.delete(id);
}

// channels (server/channels.js): which one you're in, and every open one with how many are in it
// (the players already in a channel you come into aren't each announced)
let myCh = 0;
let chList = [];
let chCap = 32;
let chSwitching = false;
let quietArrivals = true;

function onServerMsg(m) {
  if (m.t === 'channel') {
    // moved to another channel: the old world's creatures, players, loot and chests all go; the new one's come with the
    // next update
    chSwitching = true;
    quietArrivals = true;
    myCh = m.n;
    loadScreen.show('channel', { title: `Channel ${m.n}`, town: inTownWalls() });
    for (const [id, v] of ents) {
      if (id !== myId) dropView(id, v);
    }
    syncLoot([]);
    clearChests();
    targetId = null;
    hover = null;
    log(`You are now in <b>channel ${m.n}</b>.`, 'sys');
    dispatchEvent(new CustomEvent('rh-channels'));
  } else if (m.t === 'chdeny') {
    notice(m.msg);
    snd.ui('deny');
  }
  // parties (server/parties.js): who's in yours, an invitation, a note, party chat
  else if (m.t === 'party') {
    myParty = m.p;
    partyUI.update(myParty);
    dispatchEvent(new CustomEvent('rh-channels'));
  } else if (m.t === 'pinvite') {
    partyUI.invite(m);
    snd.ui('click', { gain: 0.6, rate: 1.2 });
  } else if (m.t === 'pnote') {
    log(esc(m.msg), 'sys party');
    notice(m.msg);
  } else if (m.t === 'friends') {
    // server/friends.js
    myFriends = m.list;
    dispatchEvent(new CustomEvent('rh-channels'));
  } else if (m.t === 'freq') {
    partyUI.invite(m, 'friend');
    snd.ui('click', { gain: 0.6, rate: 1.2 });
  } else if (m.t === 'fnote') {
    log(esc(m.msg), 'sys party');
    notice(m.msg);
  } else if (m.t === 'whisper') {
    // a private message, to you ([From X]) or the copy of yours ([To X]); /r answers the last one to you
    const inn = m.dir === 'in';
    if (inn) {
      lastWhisper = { id: m.id, name: m.name };
      snd.ui('click', { gain: 0.5, rate: 1.9 });
    }
    log(`<b class="wh">[${inn ? 'From' : 'To'} ${esc(m.name)}]</b> ${esc(m.text)}`, 'chat whisper');
  } else if (m.t === 'wnote') {
    notice(m.msg);
  } else if (m.t === 'ranks') {
    ui.setRanking(m);
  } else if (m.t === 'market') {
    // the market board's view (server/market.js)
    ui.setMarket(m);
  } else if (m.t === 'mnote') {
    notice(m.msg);
    log(esc(m.msg), m.bad ? 'sys' : 'loot');
    if (m.buy || m.sold) {
      snd.ui('coins', { gain: 0.7, rate: m.sold ? 1.4 : 1.2 });
    } else if (m.bad) snd.ui('deny', { gain: 0.6 });
  } else if (m.t === 'ping') {
    // a party member's ping (server/parties.js)
    if (m.id !== myId) {
      addPing(m.x, m.z, myZone, m.name, false);
      snd.ui('click', { gain: 0.5, rate: 2.2 });
    }
  } else if (m.t === 'pchat') {
    log(`<b class="${m.id === myId ? 'me' : ''}">[Party] ${esc(m.from)}:</b> ${esc(m.text)}`, 'chat pchat');
    if (m.id !== myId) snd.ui('click', { gain: 0.35, rate: 1.6 });
  }
}

// lastWhisper: who /r answers
let myParty = null;
let myFriends = null;
let lastWhisper = null;
// the party frames (top left) and an invitation's Accept / Decline (src/ui/social.js)
const partyUI = createPartyUI({ send: m => net?.send(m), viewOf: id => ents.get(id), myId: () => myId });

const playerBar = createPlayerBar({
  send: m => net?.send(m),
  message: t => chatUI.openTo(t),
  viewOf: id => {
    const entity = ents.get(id);
    return entity && entity.zone === myZone ? entity : null;
  },
  getSocial: () => ({ party: myParty, myId, friends: myFriends }),
});

function trackEntryGear(view) {
  const outfit = view.d;
  const key = [outfit.wp, outfit.wq, outfit.wl, outfit.sh, outfit.sq, outfit.ar].join(':');
  if (view.entryGear?.key === key) return;

  const gear = { key, ready: false };
  view.entryGear = gear;
  equipmentReady(view.c, outfit)
    .catch(() => false)
    .then(ready => {
      if (ents.get(myId) !== view || view.entryGear !== gear || !enteringWorld()) return;
      gear.ready = ready;
      if (!ready) failEntry('Could not load your equipment. Please reload to try again.');
    });
}

function onSnap(s) {
  online = s.online;
  if (s.ch) {
    myCh = s.ch;
    if (chSwitching) {
      chSwitching = false;
      loadScreen.hide();
    }
  }
  if (s.chs) {
    chList = s.chs;
    chCap = s.cap || chCap;
    dispatchEvent(new CustomEvent('rh-channels'));
  }
  const seen = new Set();
  const now = performance.now();
  for (let entity of s.ents) {
    let v = ents.get(entity.id);
    if (entity.k == null) {
      // a creature we already have comes without its fixed details (server.js)
      if (!v) continue;
      // another player: a far dot, or near without its unchanged look and gear (server.js)
      if (v.d.k === 'player') {
        entity = entity.f
          ? { ...v.d, x: entity.x, z: entity.z, zn: entity.zn, hp: entity.hp, f: 1, st: 'idle', tg: null }
          : { ...pickKeys(v.d, PLAYER_GEAR), ...entity };
      } else {
        entity.k = v.d.k;
        entity.n = v.d.n;
        entity.zn = v.d.zn;
      }
    }
    seen.add(entity.id);
    if (!v) {
      v = makeView(entity);
      ents.set(entity.id, v);
      if (entity.k === 'player' && myId && entity.id !== myId && !quietArrivals) {
        log(`${esc(entity.n)} has arrived in Ravenhold.`, 'sys');
      }
    }
    v.seenAt = now;
    const jumped = v.zone !== entity.zn || Math.hypot(entity.x - v.x, entity.z - v.z) > 6;
    v.d = entity;
    v.tx = entity.x;
    v.tz = entity.z;
    v.trot = entity.r;
    v.zone = entity.zn;
    if (jumped) {
      v.x = entity.x;
      v.z = entity.z;
      v.rot = entity.r;
    }
    v.c.setDead(entity.hp <= 0);
    if (DARK && entity.k !== 'player' && entity.k !== 'escort') {
      if (entity.hp > 0) v.deathAt = null;
      else v.deathAt ??= performance.now();
    }
    if (entity.k === 'player' && v.c.setGear) {
      v.c.setGear(entity.wp, entity.sh, entity.wq, entity.sq, entity.wl);
      v.c.setArmour?.(entity.ar);
      v.c.setGlints?.(entity.glints);
      v.c.setStyle?.(entity.wp === 'sword2' || entity.wp === 'hammer' ? 'melee2' : 'melee1');
    }
    if (entity.id === myId && enteringWorld()) trackEntryGear(v);
  }
  // (a far player's dot comes 4 times a second: it's kept between them)
  for (const [id, v] of ents) {
    if (!seen.has(id) && !(v.d.f && now - (v.seenAt || 0) < 1500)) {
      if (v.d.k === 'player') log(`${esc(v.d.n)} has left.`, 'sys');
      dropView(id, v);
    }
  }
  me = ents.get(myId)?.d || null;
  // announced from the next update on (after the first one with you in it)
  if (me) quietArrivals = false;
  // the cave's objective changed
  if (s.me && JSON.stringify(s.me.dg ?? null) !== dgKey) {
    dgKey = JSON.stringify(s.me.dg ?? null);
    if (s.me.dg?.dk === 'glacier' && world.glacierObj) {
      world.glacierObj.set(s.me.dg, glacierFresh);
      glacierFresh = false;
    }
    if (s.me.dg) dgPhase = s.me.dg.ph;
    if (ui.state.me) ui.state.me.dg = s.me.dg;
    setTimeout(renderQuest, 0);
  }
  // (a save from an older tree; once a session)
  if (s.me?.treeReset && !toast.treeNote) {
    toast.treeNote = 1;
    toast(
      'The passive tree was rebuilt<br><small style="font-size:18px">every passive point is back: press P to spend them</small>',
      6000,
    );
    log(
      'The passive tree was rebuilt: <b class="gold">all your passive points are back</b> to spend on the new tree (P).',
      'quest',
    );
  }
  // "X would like to trade with you"
  if (s.me?.treq) {
    partyUI.invite(s.me.treq, 'trade');
    snd.ui('click', { gain: 0.6, rate: 1.2 });
  }
  if (s.me) {
    ui.update(s.me);
    if (s.me.flags) syncWays(ui.state.me);
    if (s.me.full && s.me.level) {
      if (s.me.level !== myLevel && myKey) touchChar(myKey, { level: s.me.level });
      myLevel = s.me.level;
    }
  }
  // after ui.update, so it reads the new quest state
  if (s.me?.full) {
    renderQuest();
    syncGather();
    journal.render();
    armsDesk.refresh();
  }
  syncLoot(s.loot || []);
  if (s.chests) syncChests(s.chests);
  if (s.dp != null) {
    dayP = s.dp;
    dayAt = performance.now();
  }
  // after a dungeon's boss: its gold way out
  const wo = s.me?.dg?.ho;
  townPortals.sync(wo ? [...(s.tps || []), [myId, 'The way out', myZone, wo[0], wo[1], 0, 1]] : s.tps, myZone, myId);
  lastTps = s.tps || [];
  {
    const mine2 = (s.tps || []).filter(t => t[0] === myId);
    myTp = mine2.length ? { home: mine2.find(t => t[5]), far: mine2.find(t => !t[5]) } : null;
    if (myTp?.far) lastTpFar = myTp.far;
  }
  for (const e of s.ev) {
    handleEvent(e);
  }
}

const headPos = (v, h = 1.9) => new THREE.Vector3(v.x, h, v.z);

// the players near you that aren't in your party (the Social window's Invite list), nearest first
function nearbyPlayers() {
  const entity = ents.get(myId);
  const inParty = new Set((myParty?.members || []).map(x => x.id));
  const out = [];
  if (!entity) return out;
  for (const v of ents.values()) {
    if (v.d.k === 'player' && v.d.id !== myId && !inParty.has(v.d.id) && !v.d.f && v.zone === entity.zone) {
      out.push({ id: v.d.id, n: v.d.n, lv: v.d.lv, cls: v.d.cls, d: Math.hypot(v.x - entity.x, v.z - entity.z) });
    }
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 8);
}

const PLAYER_GEAR = ['k', 'n', 'lk', 'cls', 'wp', 'sh', 'wq', 'wl', 'sq', 'ar', 'pvp', 'zn', 'mhp', 'lv', 'bf', 'dt'];

const pickKeys = (o, ks) => {
  const r = {};
  for (const k of ks) {
    r[k] = o[k];
  }
  return r;
};

function enterGame(o) {
  // from the landing page: { name, cls, look, key (guest) | token + char | token + create }
  startJourney('enter');
  if (o.key) {
    myKey = o.key;
    touchChar(o.key, { last: Date.now() });
  }
  net = connect({
    name: o.name,
    look: o.look | 0,
    cls: o.cls,
    key: o.key || null,
    token: o.token || null,
    char: o.char || null,
    create: o.create || null,
    onWelcome: (id, w) => {
      myId = id;
      landing.noteChar(w?.charId);
      ui.state.dev = !!w?.dev;
      if (!w?.dev) {
        for (let index = vendorNpcs.length - 1; index >= 0; index--) {
          const vendorNpc = vendorNpcs[index];
          if (vendorNpc.V.dev) {
            vendorNpc.c?.root.removeFromParent();
            const k = npcs.indexOf(vendorNpc.c);
            if (k >= 0) npcs.splice(k, 1);
            vendorNpc.el.remove();
            vendorNpcs.splice(index, 1);
          }
        }
      }
      if (!w?.dev) {
        for (let index = VENDORS.length - 1; index >= 0; index--) {
          if (VENDORS[index].dev) VENDORS.splice(index, 1);
        }
      }
      // (and off the world map) // the scribe sells test books on a dev server only (shared/world.js) // a dev server:
      // Mira's shop lists her test stock of gems and sockets (shared/gems.js)
      // ?tp=x,z (and ?dg=key: into a fresh copy of that dungeon first): the map editor's "Play here" (dev servers only;
      // others ignore it)
      const uRLSearchParams = new URLSearchParams(location.search);
      const tp = /^(-?[\d.]+),(-?[\d.]+)$/.exec(uRLSearchParams.get('tp') || '');
      const dgq = /^[a-z][a-z0-9_]*$/.test(uRLSearchParams.get('dg') || '') ? uRLSearchParams.get('dg') : null;
      if (dgq) setTimeout(() => net.send({ t: 'dev', c: 'dungeon', k: dgq }), 300);
      if (tp) {
        setTimeout(() => net.send({ t: 'dev', c: 'tp', x: +tp[1], z: +tp[2] }), dgq ? 2500 : 300);
      }
      // ?kit=gems (dev servers): every gem your class's skills can take, and sockets
      if (uRLSearchParams.get('kit') === 'gems') {
        setTimeout(() => net.send({ t: 'dev', c: 'gemkit' }), 600);
      }
      if (tp || dgq || uRLSearchParams.get('kit')) history.replaceState(null, '', location.pathname);
      if (w?.loaded) {
        if (myKey) touchChar(myKey, { name: w.name, cls: w.cls, level: w.level });
        log(`Welcome back, <b>${esc(w.name)}</b>.`, 'sys');
        return;
      }
      log(
        FAN
          ? 'Welcome to Ravenhold. Strange green light flickers beyond the east gate…'
          : 'Welcome to Ravenhold. The harbourmaster is looking for a sellsword…',
        'sys',
      );
    },
    onSnap,
    onMsg: onServerMsg,
    onMode: (m, msg) => {
      $('netmode').textContent =
        m === 'online'
          ? 'multiplayer'
          : m === 'offline'
          ? 'offline (local sim)'
          : m === 'elsewhere'
          ? 'opened in another window'
          : m === 'refused'
          ? 'not allowed'
          : 'disconnected';
      if (m === 'refused') {
        alert(msg || 'Could not enter the game.');
        location.reload();
      }
      if (m === 'disconnected' || m === 'elsewhere') failEntry($('netmode').textContent);
    },
  });
}

// ------------------------------------------------------------------ input
const ray = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let mouseIn = false;
let hover = null;
let holding = false;
let holdAt = 0;
let lastMoveSend = 0;
let targetId = null;
let shake = 0;
let kick = 0;
let talkTo = null;
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

function pick() {
  ray.setFromCamera(mouse, camera);
  // (only what's on screen: hidden models keep old positions, see `actors`)
  const hitMeshes = [];
  for (const entity of ents.values()) {
    if (
      entity.d.k !== 'player' &&
      entity.d.k !== 'escort' &&
      entity.zone === myZone &&
      entity.d.hp > 0 &&
      entity.c.root.visible
    ) {
      hitMeshes.push(entity.hit);
    }
  }
  if (ui.state.me?.pvp) {
    for (const entity of ents.values()) {
      if (
        entity.d.k === 'player' &&
        entity.d.id !== myId &&
        entity.d.pvp &&
        entity.zone === myZone &&
        entity.d.hp > 0 &&
        entity.c.root.visible
      ) {
        hitMeshes.push(entity.hit);
      }
    }
  }
  const h = ray.intersectObjects(hitMeshes, false)[0];
  if (h) return { kind: 'enemy', view: h.object.userData.view };
  {
    const pl = [];
    for (const entity of ents.values()) {
      // another player (not a foe): the bar at the top
      if (
        entity.d.k === 'player' &&
        entity.d.id !== myId &&
        entity.zone === myZone &&
        entity.d.hp > 0 &&
        entity.c.root.visible &&
        !(ui.state.me?.pvp && entity.d.pvp)
      ) {
        pl.push(entity.hit);
      }
    }
    const ph = pl.length && ray.intersectObjects(pl, false)[0];
    if (ph) return { kind: 'player', view: ph.object.userData.view };
  }
  {
    // the vendors in town, the stash at home
    const vh = ray.intersectObjects(
      vendorNpcs.filter(vendorNpc => (vendorNpc.V.zone || 'town') === myZone).map(vendorNpc => vendorNpc.hit),
      false,
    )[0];
    if (vh) return { kind: 'vendor', V: vh.object.userData.vendor };
  }
  if (myZone === 'town') {
    const nh = ray.intersectObjects(
      questNpcs.map(questNpc => questNpc.hit),
      false,
    )[0];
    if (nh) return { kind: 'npc', n: nh.object.userData.npc };
  }
  if (gatherViews.size) {
    const gh = ray.intersectObjects(
      [...gatherViews.values()].filter(gatherView => gatherView.zn === myZone).map(gatherView => gatherView.hit),
      false,
    )[0];
    if (gh) return { kind: 'gather', k: gh.object.userData.gather };
  }
  if (townPortals.size) {
    const th = ray.intersectObjects(townPortals.pickMeshes(), false)[0];
    if (th) return { kind: 'tp', v: th.object.userData.tp };
  }
  if (chestViews.size) {
    const hits = [];
    for (const chestView of chestViews.values()) {
      if (chestView.zn === myZone && !chestView.open && chestView.g.visible) hits.push(chestView.hit);
    }
    const ch = ray.intersectObjects(hits, false)[0];
    if (ch) return { kind: 'chest', v: ch.object.userData.chest };
  }
  // an unlit brazier
  if (myZone === 'glacier' && world.glacierObj) {
    const bz = world.glacierObj.braziers.filter(brazier => !brazier.lit);
    const bh = ray.intersectObjects(
      bz.map(b => b.pick),
      false,
    )[0];
    if (bh) return { kind: 'brazier', i: bh.object.userData.brazier };
  }
  const pk = world.pickables.filter(pickable => PORTALS.find(portal => portal.id === pickable.id)?.zone === myZone);
  const ph = ray.intersectObjects(
    pk.map(p => p.mesh),
    false,
  )[0];
  if (ph) return { kind: 'portal', p: pk.find(p => p.mesh === ph.object) };
  const g = new THREE.Vector3();
  if (ray.ray.intersectPlane(groundPlane, g)) return { kind: 'ground', point: g };
  return null;
}

canvas.addEventListener('pointermove', event => {
  mouse.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
  mouseIn = true;
});

canvas.addEventListener('contextmenu', event => event.preventDefault());

canvas.addEventListener('pointerdown', event => {
  if (!net || !me) return;
  mouse.set((event.clientX / innerWidth) * 2 - 1, -(event.clientY / innerHeight) * 2 + 1);
  // Alt-click: a ping for your party
  if (event.altKey && event.button === 0) {
    ray.setFromCamera(mouse, camera);
    const g = new THREE.Vector3();
    if (ray.ray.intersectPlane(groundPlane, g)) ping(g.x, g.z);
    return;
  }
  const p = pick();
  if (!p) return;
  if (event.button === 2) {
    castBar('rmb', p);
    return;
  }
  if (event.button !== 0) return;
  talkTo = null;
  talkVendor = null;
  gatherTo = null;
  if (p.kind === 'enemy') {
    net.send({ t: 'attack', id: p.view.d.id });
    targetId = p.view.d.id;
    fx.clickAt(p.view.x, p.view.z, 0xff6a4a);
  } else if (p.kind === 'player') {
    // party, friend, trade (src/ui/social.js)
    playerBar.show(p.view.d.id);
    fx.clickAt(p.view.x, p.view.z, 0x8ad0ff);
  } else if (p.kind === 'vendor') {
    talkVendor = p.V;
    const angle = Math.atan2(me.x - p.V.x, me.z - p.V.z);
    net.send({ t: 'move', x: p.V.x + Math.sin(angle) * 1.6, z: p.V.z + Math.cos(angle) * 1.6 });
    fx.clickAt(p.V.x, p.V.z, 0xffd27a);
  } else if (p.kind === 'npc') {
    talkTo = p.n;
    const angle = Math.atan2(me.x - p.n.x, me.z - p.n.z);
    net.send({ t: 'move', x: p.n.x + Math.sin(angle) * 1.4, z: p.n.z + Math.cos(angle) * 1.4 });
    fx.clickAt(p.n.x, p.n.z, 0xffd27a);
  } else if (p.kind === 'gather') {
    const gatherView = gatherViews.get(p.k);
    if (gatherView) {
      gatherTo = p.k;
      net.send({ t: 'move', x: gatherView.x, z: gatherView.z });
      fx.clickAt(gatherView.x, gatherView.z, 0xffd27a);
    }
  } else if (p.kind === 'tp' && p.v.dg) {
    // the dungeon's way out
    net.send({ t: 'portal', id: 'dg-home' });
    fx.clickAt(p.v.x, p.v.z, 0xffc060);
  } else if (p.kind === 'tp') {
    if (p.v.owner !== myId) {
      notice(`${p.v.name}'s portal`);
    } else {
      net.send({ t: 'portal', id: p.v.home ? 'tp-back' : 'tp-home' });
      fx.clickAt(p.v.x, p.v.z, 0x6ab0ff);
    }
  } else if (p.kind === 'chest') {
    net.send({ t: 'chest', id: p.v.id });
    fx.clickAt(p.v.x, p.v.z, 0xffd27a);
  } else if (p.kind === 'brazier') {
    net.send({ t: 'brazier', i: p.i });
    const brazier = GLACIER.braziers[p.i];
    fx.clickAt(brazier.x, brazier.z, 0xff9a4a);
  } else if (p.kind === 'portal') {
    net.send({ t: 'portal', id: p.p.id });
    const worldPosition = p.p.mesh.getWorldPosition(new THREE.Vector3());
    fx.clickAt(worldPosition.x, worldPosition.z);
  } else {
    net.send({ t: 'move', x: p.point.x, z: p.point.z });
    fx.clickAt(p.point.x, p.point.z);
    targetId = null;
    holding = true;
    lastMoveSend = holdAt = performance.now();
  }
});

addEventListener('pointerup', () => (holding = false));
// a map ping (Alt-click the ground or the world map; src/game/pings.js): shown at once here, and sent to your party
let pingTold = false;

function ping(x, z) {
  addPing(x, z, myZone, ents.get(myId)?.d.n || '', true);
  snd.ui('click', { gain: 0.5, rate: 2.2 });
  if (myParty) {
    net?.send({ t: 'ping', x, z });
  } else if (!pingTold) {
    pingTold = true;
    notice('Only you see your pings until you join a party');
  }
}

if (CAM_TURN.on) {
  // no auto-scroll on a middle click
  canvas.addEventListener('mousedown', event => {
    if (event.button === 1) event.preventDefault();
  });
  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 1) return;
    event.preventDefault();
    // double-click: the usual view
    const now = performance.now();
    if (now - CAM_TURN.lastDown < 320) {
      CAM_TURN.outdoor = CAM_TURN.yaw0;
      CAM_TURN.tilt = CAM_TURN.pitch0;
      CAM_TURN.lastDown = 0;
      return;
    }
    CAM_TURN.lastDown = now;
    CAM_TURN.drag = {
      x: event.clientX,
      y: event.clientY,
      y0: CAM_TURN.outdoor,
      p0: CAM_TURN.tilt,
      id: event.pointerId,
    };
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {}
    document.body.classList.add('c-turn');
  });
  canvas.addEventListener('pointermove', event => {
    const drag = CAM_TURN.drag;
    if (!drag || event.pointerId !== drag.id) return;
    CAM_TURN.outdoor = drag.y0 - (event.clientX - drag.x) * 0.006; // a screen's width ≈ one and a half turns
    // drag down: more from above
    CAM_TURN.tilt = Math.min(CAM_TURN.pMax, Math.max(CAM_TURN.pMin, drag.p0 + (event.clientY - drag.y) * 0.004));
    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 60) tut('turn');
  });
  const end = e => {
    if (CAM_TURN.drag?.id === e.pointerId) {
      CAM_TURN.drag = null;
      document.body.classList.remove('c-turn');
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
}

canvas.addEventListener(
  'wheel',
  event => {
    zoomT = Math.min(CAM.zoomMax, Math.max(CAM.zoomMin, zoomT * (event.deltaY > 0 ? 0.9 : 1.1)));
    tut('zoom');
  },
  { passive: true },
);

// cast the skill bound to a bar key: enemy-targeted, ground-targeted or self-centred
function castBar(key, pk) {
  const s = ui.state.me?.bar?.[key];
  if (!s) {
    ui.flash(key);
    notice('No skill on this slot — open Skills (K)');
    return;
  }
  const skill = ACTIVE[s];
  const aim = aimOf(s);
  if (!skill) return;
  pk = pk || pick();
  ui.flash(key);
  if (aim === 'self') return net.send({ t: 'cast', s });
  // nothing under the cursor: the server aims at the nearest enemy
  if (aim === 'ground') {
    const pt = pk?.kind === 'enemy' ? { x: pk.view.x, z: pk.view.z } : pk?.point;
    if (pt) {
      net.send({ t: 'cast', s, x: pt.x, z: pt.z });
      fx.clickAt(pt.x, pt.z, 0xffb060);
    } else {
      net.send({ t: 'cast', s });
    }
    return;
  }
  // the enemy under the cursor, else the current target if it's still alive here, else the nearest enemy in reach that
  // is fighting
  const live = v => v && v.d.hp > 0 && v.zone === myZone;
  let id;
  if (pk?.kind === 'enemy') {
    id = pk.view.d.id;
  } else if (live(ents.get(targetId))) {
    id = targetId;
  } else {
    id = null;
  }
  if (!id) {
    const reach = (ui.state.me?.stats?.range || 10) + 2;
    let nearestDistance = reach;
    for (const entity of ents.values()) {
      if (!live(entity) || !entity.d.fg || entity.d.k === 'player' || entity.d.k === 'escort') {
        continue;
      }
      const distance = Math.hypot(entity.x - me.x, entity.z - me.z);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        id = entity.d.id;
      }
    }
  }
  if (!id) {
    notice('No target');
    return;
  }
  targetId = id;
  net.send({ t: 'cast', s, id });
}

const POTION_SLOTS = { q: 'hp', e: 'mp' };

function useSlot(slot) {
  const kind = POTION_SLOTS[slot];
  if (!kind) return castBar(slot);
  net.send({ t: 'potion', kind });
  ui.flash(slot);
}

const flashSlot = () => {};
let talkVendor = null;
let myLevel = 1;

function groundUnderMouse() {
  ray.setFromCamera(mouse, camera);
  const g = new THREE.Vector3();
  return ray.ray.intersectPlane(groundPlane, g) ? g : null;
}

let night = 0;
let nightT = 0;

document.addEventListener(
  'click',
  event => {
    if (event.target.closest?.('button, .slot, .it, .hbm, .wm-f')) snd.ui('click');
  },
  true,
);

addEventListener('keydown', event => {
  if (
    !event.repeat &&
    'ikcpjmlIKCPJML'.includes(event.key) &&
    event.key.length === 1 &&
    net &&
    document.activeElement?.tagName !== 'INPUT'
  ) {
    snd.ui('page');
  }
  const chat = $('chatin');
  if (document.activeElement === chat) {
    if (event.key === 'Enter') {
      const t = chat.value.trim();
      const to = chatUI.target();
      const pc = /^\/p(?:arty)?\s+(.+)/i.exec(t);
      const wc = /^\/(?:w|whisper|msg|tell)\s+(.+)/i.exec(t);
      const rc = /^\/r(?:eply)?\s+(.+)/i.exec(t);
      if (!t) {
      } else if (to) {
        // the line opened by Message: to that player only
        net?.send({ t: 'whisper', id: to.id, name: to.name, text: t });
      } else if (pc) {
        // "/p words": party chat
        net?.send({ t: 'pchat', text: pc[1] });
      } else if (wc) {
        // "/w Name words": a private message (server/whispers.js)
        net?.send({ t: 'whisper', line: wc[1] });
      } else if (rc) {
        // "/r words": answer the last one
        if (lastWhisper) {
          net?.send({ t: 'whisper', id: lastWhisper.id, name: lastWhisper.name, text: rc[1] });
        } else {
          notice('Nobody has sent you a private message yet');
        }
      } else {
        net?.send({ t: 'chat', text: t });
      }
      chatUI.close();
    } else if (event.key === 'Escape') chatUI.close();
    return;
  }
  if (!net) return;
  // typing in a UI field (inventory search) isn't a hotkey
  if (event.target?.matches?.('input, textarea')) {
    if (event.key === 'Escape') event.target.blur();
    return;
  }
  // the Esc menu is up: only Esc (back out of Settings, then close)
  if (escMenu?.isOpen()) {
    if (event.key === 'Escape') escMenu.back();
    return;
  }
  if (event.key === 'Escape' && worldMap.isOpen()) {
    worldMap.close();
  } else if (event.key === 'Escape' && journal.isOpen()) {
    journal.close();
  } else if (event.key === 'j' || event.key === 'J') {
    journal.toggle();
  } else if (event.key === 'm' || event.key === 'M') {
    worldMap.toggle();
  } else if (event.key === 'Escape') {
    // nothing open: the Esc menu
    if (dialogNpc) {
      $('dialog').classList.remove('open');
      dialogNpc = null;
      voice?.stop();
    } else if (escMenu && !ui.isOpen()) escMenu.open();
    else ui.closeAll();
  } else if (event.key === 'Enter') {
    chatUI.open();
    event.preventDefault();
  } else if (slotForKey(event)) {
    useSlot(slotForKey(event));
    event.preventDefault();
  } else if (event.key === ' ') {
    const g = groundUnderMouse();
    if (g) net.send({ t: 'roll', x: g.x, z: g.z });
    ui.flash('space');
    event.preventDefault();
  } else if (event.key === 'i' || event.key === 'I' || event.key === 'c' || event.key === 'C') {
    ui.toggle('inv');
  } else if (event.key === 'k' || event.key === 'K') {
    ui.toggle('skills');
  } else if (event.key === 'p' || event.key === 'P') {
    ui.toggle('passives');
  } else if (event.key === 'l' || event.key === 'L') {
    ui.toggle('standings');
  } else if (event.key === 'g' || event.key === 'G') {
    // parties, friends, channels
    ui.toggle('social');
  } else if (event.key === 't' || event.key === 'T') {
    townPortalKey();
  } else if ((event.key === 'f' || event.key === 'F') && !event.shiftKey) {
    // F: use what's beside you (a brazier in Frostfang Glacier)
    net?.send({ t: 'interact' });
  } else if (!CYCLE && (event.key === 'n' || event.key === 'N')) {
    nightT = nightT ? 0 : 1;
  } else if (DARK_UI && (event.key === 'o' || event.key === 'O')) {
    ui.togglePvp();
  } else if (DARK_UI && (event.key === 'h' || event.key === 'H')) {
    document.body.classList.toggle('help-open');
  } else if (
    event.key === 'o' ||
    event.key === 'O' ||
    (DARK_UI && (event.key === 'f' || event.key === 'F') && event.shiftKey)
  ) {
    fxOn = !fxOn;
    toast(fxOn ? 'Post-FX on' : 'Post-FX off');
  }
});

const fitView = () => {
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
};

addEventListener('resize', fitView);

// a window moved to a screen of another scale (a Retina laptop and a 1× monitor) changes devicePixelRatio, which
// doesn't always come with a resize event
{
  const watchScale = () =>
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        fitView();
        watchScale();
      },
      { once: true },
    );
  watchScale();
}

const { DAY, CYCLE, sunFor, applyLighting } = createLighting(game); // src/game/lighting.js
let dusk = 0;
let dayHour = 9;
let dayP = 0.375;
let dayAt = performance.now();
// over the foot of the minimap (style.css .mm-time)

// ------------------------------------------------------------------ fading occluders (anything between camera and
// hero)
const _ray = new THREE.Ray();
const _v = new THREE.Vector3();
const _rc = new THREE.Raycaster();
const _off = new THREE.Vector3();

function updateFades(dt, focus) {
  _off.copy(camera.position).sub(camTarget);
  const L = _off.length();
  _off.normalize();
  for (const fadeable of world.fadeables) {
    let target = 1;
    if (myZone === 'town' && focus) {
      for (const h of [0.3, 1.0, 1.8]) {
        _ray.origin.set(focus.x, h, focus.z).addScaledVector(_off, L);
        _ray.direction.copy(_off).negate();
        const hit = _ray.intersectBox(fadeable.box, _v);
        if (hit && hit.distanceTo(_ray.origin) < L - 0.5) {
          _rc.ray.copy(_ray);
          _rc.far = L - 0.5;
          if (_rc.intersectObject(fadeable.group, true).some(i => i.object.material.visible !== false)) {
            target = 0.22;
            break;
          }
        }
      }
    }
    fadeable.opacity = damp(fadeable.opacity, target, 10, dt);
    for (const material of fadeable.mats) {
      const tr = fadeable.opacity < 0.985;
      if (material.transparent !== tr) {
        material.transparent = tr;
        material.needsUpdate = true;
      }
      material.opacity = fadeable.opacity;
      material.depthWrite = !tr;
    }
  }
}

const { mmc, drawMinimap, promptEl } = createMinimap(game); // src/ui/minimap.js

function updatePrompt() {
  const G2 = myZone === 'glacier' && me?.hp > 0 && world.glacierObj;
  promptEl.classList.toggle(
    'on',
    !!G2 &&
      G2.braziers.some(
        (brazier, index) =>
          !brazier.lit && Math.hypot(GLACIER.braziers[index].x - me.x, GLACIER.braziers[index].z - me.z) < 2.6,
      ),
  );
}

let questGoals = [];
let glacierFresh = true;
let shieldHintAt = 0;
let riftHint = false;
// the whiteout (the Colossus's last phase): the snow closes in round you for a few seconds, and blows harder
// over the world, under the HUD
const whiteEl = Object.assign(document.createElement('div'), { className: 'whiteout' });
canvas.after(whiteEl);

function whiteout(sec) {
  // glacierFresh: the next glacier state is shown as it is, without effects (just went in)
  whiteEl.classList.add('on');
  notice('Whiteout!');
  const snow = emitters.filter(
    emitter => emitter.zone === 'glacier' && (emitter.type === 'snow' || emitter.type === 'gust'),
  );
  snow.forEach(q => {
    q.base ??= q.rate;
    q.rate = q.base * 3;
  });
  setTimeout(() => {
    whiteEl.classList.remove('on');
    snow.forEach(q => {
      q.rate = q.base;
    });
  }, sec * 1000);
}

// the guide in the world: a pillar of light where you have to go (places to reach, the end of an escort);
// the way there is shown on the minimap and the world map
const guide = (() => {
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.3, 30, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc850,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  pillar.visible = false;
  world.town.add(pillar);
  return { pillar };
})();

function updateGuide() {
  const entity = ents.get(myId);
  let best = null;
  if (entity && myZone === 'town' && me?.hp > 0) {
    for (const questGoal of questGoals) {
      if (best && questGoal.q !== best.T.q) break;
      const d =
        Math.hypot(questGoal.x - entity.x, questGoal.z - entity.z) -
        (questGoal.kind === 'hunt' ? questGoal.r * 0.7 : questGoal.r);
      if (!best || d < best.d) best = { T: questGoal, d };
    }
  }
  guide.pillar.visible = !!best && (best.T.kind === 'reach' || best.T.kind === 'escort');
  if (guide.pillar.visible) {
    guide.pillar.position.set(best.T.x, 15, best.T.z);
    guide.pillar.material.opacity = 0.16 + 0.08 * Math.sin(time * 2.5);
  }
}

// ------------------------------------------------------------------ world map (M): src/ui/world-map.js
const worldMap = createWorldMap({
  glacierState: () => world.glacierObj,
  zone: () => myZone,
  me: () => me && { x: me.x, z: me.z, rot: ents.get(myId)?.rot || 0 },
  myId: () => myId,
  ents: function* () {
    for (const entity of ents.values()) {
      yield {
        zone: entity.zone,
        id: entity.d.id,
        k: entity.d.k,
        hp: entity.d.hp,
        x: entity.x,
        z: entity.z,
        n: entity.d.n,
        elite: !!ENEMY[entity.d.k]?.elite,
      };
    }
  },
  questPlayer: () => meQ(),
  zoneTitle: z => THEME.zones?.[z] || ZONES[z].name,
  portals: () => lastTps,
  onTravel: (x, z) => {
    if (!me || me.hp <= 0) return;
    net.send({ t: 'move', x, z });
    fx.clickAt(x, z, 0xffd27a);
  },
  onPing: (x, z) => ping(x, z), // Alt-click on the map
  party: () => new Set((myParty?.members || []).map(member => member.id).filter(Boolean)),
  pings: () => pings,
});

{
  // opening it counts for the tutorial
  const open = worldMap.open;
  const toggle = worldMap.toggle;
  worldMap.open = () => {
    open();
    tut('map');
  };
  worldMap.toggle = () => {
    toggle();
    if (worldMap.isOpen()) tut('map');
  };
}

mmc.style.pointerEvents = 'auto';
mmc.style.cursor = 'pointer';
mmc.title = 'Open the map (M)';
mmc.addEventListener('click', () => worldMap.open());
addEventListener('rh-whisper', event => chatUI.openTo(event.detail)); // Message on a friend in the Social window

// the quest journal (J): opens from the key, the quest tracker under the minimap, or the Quests button on the HUD
{
  const tr = $('quest');
  tr.style.pointerEvents = 'auto';
  tr.style.cursor = 'pointer';
  tr.title = 'Open the quest journal (J)';
  tr.addEventListener('click', () => journal.open());
  const side = document.querySelector('.hb-side');
  const menu = side || document.querySelector('.gmenu');
  if (menu) {
    const before = menu.querySelector('.pvp') || menu.querySelector('.tp');
    for (const [label, key, image, action] of [
      ['Quests', 'J', 'quests.webp', () => journal.toggle()],
      ['Map', 'M', 'map.svg', () => worldMap.toggle()],
    ]) {
      const button = document.createElement('button');
      button.className = side ? 'hbm' : 'gmb';
      button.title = `${label} (${key})`;
      button.setAttribute('aria-keyshortcuts', key);
      const icon = side ? `<img class="hic" src="/img/hud/${image}" alt="" draggable="false">` : '';
      button.innerHTML = `${icon}<span>${label}</span><kbd>${key}</kbd>`;
      button.onclick = action;
      menu.insertBefore(button, before);
    }
  }
}

// ------------------------------------------------------------------ HUD
function updateHud() {
  if (!me) return;
  $('hpfill').style.height = (Math.max(0, me.hp / me.mhp) * 100).toFixed(1) + '%';
  $('hptxt').textContent = `${Math.max(0, me.hp)} / ${me.mhp}`;
  // (mmp 0: Blood Magic)
  const mmp = me.mmp || 100;
  const mp = me.mmp === 0 ? 0 : me.mp ?? mmp;
  $('mpfill').style.height = (Math.max(0, mp / mmp) * 100).toFixed(1) + '%';
  $('mptxt').textContent = `${mp} / ${mmp}`;
  $('lvl').textContent = me.lv;
  const need = me.xpn || me.lv * 100;
  $('xpfill').style.width = (me.xp / need) * 100 + '%';
  $('xptxt').textContent = `${me.xp} / ${need} xp`;
  ui.tickBar();
  ui.setVitals({
    hp: me.hp,
    maxHp: me.mhp,
    mp,
    maxMp: mmp,
    level: me.lv,
    xp: me.xp,
    xpNeeded: need,
    hpRestoring: ui.state.me?.hpp || 0,
    mpRestoring: ui.state.me?.mpp || 0,
  });
  const t = targetId && ents.get(targetId);
  if (t && t.d.hp <= 0) targetId = null;
  ui.setTarget(t && t.d.hp > 0 ? { name: dname(t.d), lv: t.d.lv, hp: t.d.hp, mhp: t.d.mhp } : null);
  $('targetbox').innerHTML = t ? `${esc(dname(t.d))} · level ${t.d.lv}<br>${t.d.hp} / ${t.d.mhp}` : '';
  $('death').style.display = me.hp <= 0 ? 'flex' : 'none';
  $('deathT').textContent = Math.max(0, Math.ceil(me.dt));
  $('online').textContent = myCh ? `channel ${myCh} · ${online}` : online;
  partyUI.tick(); // the party frames' health bars
  playerBar.tick(); // the clicked player's bar at the top (gone when they are)
  tickPings(myZone); // map pings fading (nothing while there are none)
  // walked away from Hesper Vane: the board closes
  if (ui.state.mk && (!me || myZone !== 'market' || Math.hypot(me.x - 268, me.z + 2.75) > 5.5)) {
    ui.closeMarket();
  }
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let frames = 0;
let fpsT = 0;
let time = 0;
let hoverT = 0;
let mapT = 0;
const proj = new THREE.Vector3();
// what the camera sees (with a margin, so shadows at the edge stay)
const VIEW = new THREE.Frustum();
const VIEW_M = new THREE.Matrix4();
const VIEW_S = new THREE.Sphere(new THREE.Vector3(), 6);

function toScreen(p) {
  // where a label for this spot in the world goes, in the interface's pixels
  proj.copy(p).project(camera);
  return [(proj.x * 0.5 + 0.5) * uiWidth(), (-proj.y * 0.5 + 0.5) * uiHeight(), proj.z];
}

// frame pacing: at most 60 frames a second (ProMotion screens would otherwise ask for 120), and 20 while the window
// isn't in focus; the sun's shadow map is redrawn every other frame (it's about a third of the frame's GPU time)
let lastFrameAt = 0;
let frameNo = 0;
let lastRaf = 0;
let refreshMs = 1000 / 60;
let zoneAt = 0;
renderer.shadowMap.autoUpdate = false;
// Balanced: 30 frames a second while it's calm: a window open (the bag, skills, the map, the journal), or the hero
// standing still for 1.5 s with no creature within 20 m and no input. Any click, key, wheel or mouse move, or the hero
// moving, brings 60 back on the next frame. Checked four times a second.
// Also (the fans again) inside the town walls with no fight within 20 m, walking or not: the town is where you shop,
// talk and walk, and input doesn't break that kind of calm (`calmTown`), or every mouse move would bring 60 back.
let calm = false;
let calmTown = false;
let calmAt = 0;
let heroAt = [NaN, NaN];
let heroMovedAt = 0;
let inputAt = 0;

for (const event of ['pointerdown', 'pointermove', 'keydown', 'wheel']) {
  addEventListener(
    event,
    () => {
      inputAt = performance.now();
      if (calm && !calmTown) {
        calm = false;
        calmAt = inputAt;
      }
    },
    { passive: true, capture: true },
  );
}

function checkCalm(now) {
  calmAt = now;
  const entity = ents.get(myId);
  if (!entity) {
    calm = false;
    return;
  }
  if (Math.hypot(entity.x - heroAt[0], entity.z - heroAt[1]) > 0.05 || !(heroAt[0] === heroAt[0])) {
    heroAt = [entity.x, entity.z];
    heroMovedAt = now;
  }
  // only a creature that's fighting (fg: after someone) keeps the 60: the main map's creatures leave you alone until
  // attacked, so a calm pack wandering 15 m off kept the town gate at 60 for nothing; one that turns on you is fighting
  // by the next check (a quarter of a second)
  let foe = false;
  for (const v of ents.values()) {
    if (
      v !== entity &&
      v.d?.k !== 'player' &&
      v.d?.hp > 0 &&
      v.d.fg &&
      v.zone === entity.zone &&
      Math.abs(v.x - entity.x) < 20 &&
      Math.abs(v.z - entity.z) < 20 &&
      Math.hypot(v.x - entity.x, v.z - entity.z) < 20
    ) {
      foe = true;
      break;
    }
  }
  calmTown = !foe && inTownWalls();
  calm =
    calmTown ||
    ui.isOpen() ||
    worldMap.isOpen() ||
    journal.isOpen() ||
    (!foe && now - heroMovedAt > 1500 && now - inputAt > 1500);
}

// the window not in focus (another app in front, the game on a second screen): 20 frames a second, and 10 after 3 s of
// that: nobody's playing, and 20 cost about half of what playing does
let blurAt = 0;

function frame(now = performance.now()) {
  if (gfx.calm30 && now - calmAt > 250) checkCalm(now);
  const away = !document.hasFocus();
  if (!away) {
    blurAt = 0;
  } else if (!blurAt) blurAt = now;
  let minGap;
  if (away) {
    if (now - blurAt > 3000) {
      minGap = 1000 / 10;
    } else {
      minGap = 1000 / 20;
    }
  } else if (gfx.fps >= 60 && !(gfx.calm30 && calm)) {
    minGap = 1000 / 70;
  } else {
    // 70: a 60 Hz screen never skips, a 120 Hz one draws every other refresh; 35: every other (every fourth at 120 Hz)
    minGap = 1000 / 35;
  }
  // the screen's refresh: the shortest gap between two callbacks
  if (now - lastRaf >= 4.5 && now - lastRaf < refreshMs) refreshMs = Math.max(6.9, now - lastRaf);
  lastRaf = now;
  if (now - lastFrameAt < minGap) {
    requestAnimationFrame(frame);
    return;
  }
  // for Auto: how long this frame took to come, and what it aimed at
  const gap = now - lastFrameAt;
  const aim = Math.min(gfx.fps >= 60 && !(gfx.calm30 && calm) ? 60 : 30, 1000 / refreshMs);
  lastFrameAt = now;
  frameNo++;
  const t0 = performance.now();
  // at 30 a second, every frame (the shadows still move 30 times a second)
  renderer.shadowMap.needsUpdate = gfx.fps < 60 || (gfx.calm30 && calm) || away || frameNo % 2 === 0 || frameNo < 3;
  // the bow looks' clock (bow-look.js), whoever is playing
  const dt = Math.min(0.05, clock.getDelta());
  time += dt;
  shared.uTime.value = time;
  BOW_T.value = performance.now() * 0.001;
  const entity = ents.get(myId);
  if (THEME.id === 'dark') {
    // grass bends round the hero and the two nearest moving walkers (Dark fantasy; src/render/nature.js)
    const here = entity && myZone === 'town' ? entity : null;
    let a = null;
    let b = null;
    let da = 144;
    let db = 144;
    if (here) {
      for (const e of ents.values()) {
        if (e === entity || e.zone !== 'town' || Math.abs(e.tx - e.x) + Math.abs(e.tz - e.z) < 0.02) {
          continue;
        }
        const d2 = (e.x - entity.x) ** 2 + (e.z - entity.z) ** 2;
        if (d2 < da) {
          b = a;
          db = da;
          a = e;
          da = d2;
        } else if (d2 < db) {
          b = e;
          db = d2;
        }
      }
    }
    GRASS_OTHERS[0] = a;
    GRASS_OTHERS[1] = b;
    grassPush(dt, here, GRASS_OTHERS);
  }
  if (entity && entity.zone !== myZone) {
    myZone = entity.zone;
    zoneAt = now;
    // building the cave takes about a second the first time: let the loading screen paint first, then build it behind
    // it building a dungeon takes about a second the first time: let the loading screen paint first, then build it
    // behind it
    const dgz = DGN(myZone);
    if (dgz && !world.dg[myZone] && !caveWait) {
      caveWait = true;
      world.town.visible = false;
      const want = myZone;
      requestAnimationFrame(() =>
        setTimeout(
          () =>
            ensureDungeon(want).then(
              g => {
                caveWait = false;
                if (myZone !== want) return;
                g.visible = true;
                sun.castShadow = false;
                renderer.compile(scene, camera);
                loadScreen.hide();
              },
              e => {
                caveWait = false;
                console.error('dungeon failed to load', e);
                loadScreen.hide();
              },
            ),
          30,
        ),
      );
    } else {
      for (const [key, value] of Object.entries(world.dg)) {
        value.visible = myZone === key;
      }
      if (dgz || Object.keys(world.dg).length) {
        sun.castShadow = !dgz;
        renderer.compile(scene, camera);
      }
      loadScreen.hide();
    }
    world.town.visible = myZone === 'town';
    world.tavern.visible = myZone === 'tavern';
    world.home.visible = myZone === 'home';
    world.farm.visible = myZone === 'farm';
    world.market.visible = myZone === 'market';
    $('zone').textContent = THEME.zones?.[myZone] || ZONES[myZone].name;
    $('zone').classList.toggle('in-town', DARK_UI && myZone === 'town');
    if (world.fireplaceLight) world.fireplaceLight.shadow.autoUpdate = myZone === 'tavern';
    if (world.homeHearth) world.homeHearth.shadow.autoUpdate = myZone === 'home';
  }
  zoom = damp(zoom, zoomT, 8, dt);
  if (PERSP) {
    camera.aspect = aspect();
    camera.updateProjectionMatrix();
  } else {
    const vh = CAM.viewH / zoom;
    camera.left = (-vh * aspect()) / 2;
    camera.right = (vh * aspect()) / 2;
    camera.top = vh / 2;
    camera.bottom = -vh / 2;
    camera.updateProjectionMatrix();
  }
  if (entity) {
    const snap = enteringWorld() || Math.hypot(entity.x - camTarget.x, entity.z - camTarget.z) > 20;
    const follow = snap ? 1 : 1 - Math.exp(-6 * dt);
    camTarget.x = lerp(camTarget.x, entity.x, follow);
    camTarget.z = lerp(camTarget.z, entity.z, follow);
  }
  shake = Math.max(0, shake - dt);
  const sh = shake * shake * (PERSP ? 0.6 : 1.2);
  // the punch: the camera thrown in towards the ground and eased back over 0.2 s
  kick = Math.max(0, kick - dt * 5);
  const kk = kick * kick;
  {
    const out = camOut(myZone);
    const wy = out ? CAM_TURN.outdoor : CAM_TURN.yaw0;
    const wp = out ? CAM_TURN.tilt : CAM_TURN.pitch0; // the camera's turn and tilt:
    // at once when the zone changes, else eased towards where you dragged it
    if (myZone !== CAM_TURN.zone) {
      CAM_TURN.zone = myZone;
      setCamView(wy, wp);
    } else if (Math.abs(wy - CAM.yaw) > 1e-4 || Math.abs(wp - CAM.pitch) > 1e-4) {
      const k = 1 - Math.exp(-14 * dt);
      setCamView(CAM.yaw + (wy - CAM.yaw) * k, CAM.pitch + (wp - CAM.pitch) * k);
    } else {
      setCamView(wy, wp);
    }
  }
  camera.position
    .copy(camTarget)
    .addScaledVector(CAM_DIR, camDist() * (1 - 0.07 * kk))
    .add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh - 0.35 * kk, 0));
  camera.lookAt(camTarget.x, camTarget.y + (PERSP ? 0.6 : 0), camTarget.z);
  // sun follows focus so the shadow map stays sharp around the hero
  if (CYCLE) sunFor(dayHour);
  else sunOff.copy(SUN_DAY).lerp(SUN_NIGHT, night);
  // the glacier's own low sun, whatever the hour
  if (DGN(myZone)?.theme === 'ice') sunOff.copy(ICE_SUN);
  fitSunShadow(camTarget, sunOff);
  applyLighting(dt);
  motes.pos.copy(camTarget);
  {
    // a dungeon's own per-frame work (the cave's lights follow the hero; the glacier's footprints)
    const dg = world.dg[myZone];
    if (dg?.visible) dg.userData.tick?.(dt, camTarget, ents.get(myId));
  }

  // entities
  townPortals.update(camera);
  if (tpCasting > 0) tpCasting = Math.max(0, tpCasting - dt);
  // music and ambience only once you're in the world
  // every dungeon sounds like one
  if (myId) {
    snd.setScene({
      zone: DGN(myZone)?.theme === 'ice' ? 'glacier' : DGN(myZone) ? 'cave' : myZone,
      inTown: inTownWalls(),
      night,
      boss: !!DGN(myZone) && dgPhase === 'boss',
    });
    snd.tick(dt);
  }
  footsteps(ents.get(myId));
  ui.setTownPortal({ casting: tpCasting > 0 ? 2.5 : 0, ret: !!myTp && inTownWalls() });
  camera.updateMatrixWorld();
  VIEW.setFromProjectionMatrix(VIEW_M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const v of ents.values()) {
    const k = 1 - Math.exp(-14 * dt);
    const ox = v.x;
    const oz = v.z;
    // hit-stop (combat feel): a crit or a killing blow holds the creature still for a few hundredths of a second, the
    // blow landing (src/game/events/ sets stopT); it catches up after
    const stop = v.stopT > 0;
    if (stop) v.stopT -= dt;
    if (!stop) {
      v.x = lerp(v.x, v.tx, k);
      v.z = lerp(v.z, v.tz, k);
      v.rot = angLerp(v.rot, v.trot, 1 - Math.exp(-16 * dt));
    }
    const sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, 1e-4);
    // a killing blow knocks the body back along the shot, a small creature off its feet (events/deaths.js sets kb); the corpse
    // stays where it lands, and comes back to its place when the creature does
    let kx = 0;
    let ky = 0;
    let kz = 0;
    if (v.kb) {
      if (v.d.hp > 0) {
        v.kb = null;
      } else {
        const K = v.kb;
        if (!stop) K.t = Math.min(1, K.t + dt / 0.4);
        const e = 1 - (1 - K.t) ** 3;
        kx = K.dx * K.d * e;
        kz = K.dz * K.d * e;
        ky = K.hop * 4 * K.t * (1 - K.t);
      }
    }
    const sink = v.deathAt == null ? 0 : Math.min(1, Math.max(0, (performance.now() - v.deathAt - 3000) / 850));
    v.c.root.position.set(v.x + kx, ky - sink * 2.5, v.z + kz);
    v.c.root.rotation.y = v.rot;
    v.c.root.visible = v.zone === myZone && sink < 1 && !(v.gone && v.d.hp <= 0);
    // off screen: don't draw or animate it (character models never cull themselves, and the wilds hold ~90 creatures)
    if (v.c.root.visible && v.d.k !== 'player') {
      VIEW_S.center.set(v.x, 1, v.z);
      if (!VIEW.intersectsSphere(VIEW_S)) v.c.root.visible = false;
    }
    const frozen = !!(v.d.hp > 0 && v.d.fx & 8);
    const [, br, bh] = BODY[v.d.k] || BODY.default;
    // the Crystal Matron's shield
    if (v.d.ms && !v.shieldM) {
      v.shieldM = new THREE.Mesh(SHIELD.geo, SHIELD.mat);
      v.shieldM.position.y = 1.9;
      v.c.root.add(v.shieldM);
    }
    if (v.shieldM) {
      v.shieldM.visible = !!v.d.ms && v.d.hp > 0;
      if (v.shieldM.visible) v.shieldM.rotation.y += dt * 0.6;
    }
    // the Colossus's ice armour
    if (v.d.ia && !v.armourM) {
      v.armourM = new THREE.Mesh(ARMOUR.geo, ARMOUR.mat);
      v.armourM.position.y = 1.5;
      v.c.root.add(v.armourM);
    }
    if (v.armourM) {
      v.armourM.visible = !!v.d.ia && v.d.hp > 0;
      if (v.armourM.visible) v.armourM.rotation.y -= dt * 0.3;
    }
    if (v.c.rift) v.c.setLife(v.d.hp / (v.d.mhp || 1));
    // running again after a roll: no getting up while he moves (the archer model)
    if (v.d.st === 'run') v.c.cutRoll?.();
    // Legendary armour: embers rising round him (the shared particle pool)
    if (v.c.legendary && v.d.hp > 0 && v.zone === myZone) {
      if (!v.emb) {
        v.emb = { type: 'ember', zone: myZone, pos: new THREE.Vector3(), rate: 2.5 };
        emitters.push(v.emb);
      }
      v.emb.zone = myZone;
      v.emb.pos.set(v.x, 0.5, v.z);
    } else if (v.emb) {
      emitters.splice(emitters.indexOf(v.emb), 1);
      v.emb = null;
    }
    // a Legendary bow's own particles (bow-look.js)
    if (v.c.bowFx && v.d.hp > 0 && v.zone === myZone) {
      if (!v.bemb) {
        v.bemb = { type: 'ember', zone: myZone, pos: v.c.bowPos, rate: 3, r: 0.15, col: v.c.bowFx };
        emitters.push(v.bemb);
      }
      v.bemb.zone = myZone;
      v.bemb.col = v.c.bowFx;
    } else if (v.bemb) {
      emitters.splice(emitters.indexOf(v.bemb), 1);
      v.bemb = null;
    }
    // creatures more than 15 m from the camera's focus animate every other frame, with twice the step (the wilds hold
    // ~50 on screen at once; at that distance 30 poses a second look the same); the player's own and other players
    // every frame
    let adt = stop ? 0 : dt;
    if (v.d.k !== 'player' && (v.x - camTarget.x) ** 2 + (v.z - camTarget.z) ** 2 > 225) {
      v.animAcc = (v.animAcc || 0) + adt;
      adt = (frameNo + (v.animPar ??= (Math.random() * 2) | 0)) & 1 ? -1 : v.animAcc;
      if (adt >= 0) v.animAcc = 0;
    } else {
      v.animAcc = 0;
    }
    if (!frozen && v.c.root.visible && adt >= 0) {
      v.c.update(
        adt,
        v.d.hp > 0 ? (v.d.st === 'run' || v.d.st === 'walk' ? Math.max(sp, 0.5) : sp * 0.3) : 0,
        v.d.st === 'fight',
      );
    }
    if (frozen && !v.ice) {
      // sized from the creature's body (BODY): a wolf is low, a man tall and narrow
      // a block of ice with crystals jutting out of it (frost.js)
      if (DARK) {
        v.ice = fx.frost.encase(br, bh);
      } else {
        const k = 1 / BLOCK_RADIUS;
        v.ice = createFrozenBlock();
        v.ice.userData.sharedMat = true;
        v.ice.scale.set(br * 1.2 * k, bh * 0.58 * k, br * 1.2 * k);
        v.ice.position.y = bh * 0.5;
      }
      v.ice.visible = false;
      v.c.root.add(v.ice);
    }
    // the ice breaks off as it thaws (or dies)
    if (v.ice && v.ice.visible !== frozen) {
      v.ice.visible = frozen;
      if (!frozen && DARK && v.zone === myZone) {
        fx.frost.thaw(v.c.root.position, br, bh);
        snd.play('shatter', v, { gain: 0.55 });
      }
    }
    if (v.d.fx && v.d.hp > 0 && v.zone === myZone) {
      fx.statusTick(v.c.root.position, v.d.fx, dt, BODY[v.d.k] || BODY.default, v.d.sk);
    }
    if (v.d.bf?.length && v.d.hp > 0 && v.zone === myZone) {
      for (const b of v.d.bf) {
        if (ACTIVE[b]?.el) fx.buffAura(v.c.root.position, ACTIVE[b].el, dt);
      }
    }
    // Frost Ward: a coat of ice on the Meshy archer, shattering off him when it ends
    const wardOn = !!(v.d.hp > 0 && v.d.bf?.some(b => ACTIVE[b]?.ward));
    if (v.wardOn && !wardOn && DARK && v.zone === myZone) {
      fx.frost.shards(headPos(v, 1.0), new THREE.Vector3(1, 0, 0), 1.6, Math.PI, 18);
      snd.play('shatter', v, { gain: 0.6 });
    }
    v.wardOn = wardOn;
    v.c.setWard?.(wardOn);
    if (sp > 3 && v.c.root.visible && myZone === 'town') {
      v.stepT -= dt;
      if (v.stepT <= 0) {
        fx.dust(v.c.root.position);
        v.stepT = 0.18;
      }
    }
    const allNames =
      // Settings → Names: Show all (within 30 m)
      SHOW_NAMES.all && v.d.k !== 'player' && entity && (v.x - entity.x) ** 2 + (v.z - entity.z) ** 2 < 900;
    // a bounty's hunted creature wears its name within 40 m (shared/bounty.js)
    const hunted = !!v.d.hn && entity && (v.x - entity.x) ** 2 + (v.z - entity.z) ** 2 < 1600;
    const show =
      v.c.root.visible &&
      (v.d.k === 'player' ||
        v.c.rift ||
        v.d.hp < v.d.mhp ||
        hover?.view === v ||
        targetId === v.d.id ||
        allNames ||
        hunted) &&
      v.d.hp > 0;
    if (hunted !== v.hunted) {
      v.hunted = hunted;
      v.el.classList.toggle('hunted', hunted);
    }
    v.el.style.display = show ? 'block' : 'none';
    if (show) {
      const [sx, sy] = toScreen(headPos(v, d2label(v.d.k)));
      v.el.style.left = sx + 'px';
      v.el.style.top = sy + 'px';
      const txt = v.d.k === 'player' ? `${v.d.n}  ·  ${v.d.lv}${v.d.pvp ? '  ⚔' : ''}` : `${dname(v.d)}  ·  ${v.d.lv}`;
      if (txt !== v.nmText) {
        v.nm.textContent = txt;
        v.nmText = txt;
      }
      // passive creatures' names in yellow
      const calm = v.d.k !== 'player' && v.d.k !== 'escort' && !v.d.ag && !v.c.rift;
      if (calm !== v.calm) {
        v.el.classList.toggle('calm', calm);
        v.calm = calm;
      }
      v.hpb.style.width = (v.d.hp / v.d.mhp) * 100 + '%';
      v.hpw.style.display = v.d.k === 'player' && v.d.hp >= v.d.mhp ? 'none' : 'block';
    }
    if (v.bubble) {
      // Dark: just above the name (style.css lifts it)
      v.bubble.t -= dt;
      const [sx, sy] = toScreen(headPos(v, DARK ? d2label(v.d.k) : 2.5));
      v.bubble.el.style.left = sx + 'px';
      v.bubble.el.style.top = sy + 'px';
      v.bubble.el.style.display = v.c.root.visible && v.zone === myZone ? 'block' : 'none';
      if (v.bubble.t < 0.4) v.bubble.el.classList.add('out');
      if (v.bubble.t <= 0) {
        v.bubble.el.remove();
        v.bubble = null;
      }
    }
  }
  // the Meshy figures: talk while you're in their dialogue or their shop; Oswin works at his anvil unless someone's
  // close
  for (const npcModel of npcModels) {
    const talking = (dialogNpc && dialogNpc === npcModel.n) || (npcModel.V && ui.state.vendor === npcModel.V);
    const near = me && Math.hypot(me.x - npcModel.n.x, me.z - npcModel.n.z) < 3.5;
    npcModel.c.setIdle(talking ? 'talk' : npcModel.V?.id === 'smith' && !near ? 'work' : null);
    // vendors turn to you, then back to their work
    if (npcModel.V && me) {
      const to = near || talking ? Math.atan2(me.x - npcModel.n.x, me.z - npcModel.n.z) : npcModel.rot;
      const rotation = npcModel.c.root.rotation;
      rotation.y += Math.atan2(Math.sin(to - rotation.y), Math.cos(to - rotation.y)) * Math.min(1, dt * 5);
    }
  }
  // only those on screen animate; the Meshy figures (which never cull themselves) are hidden off screen too
  for (const npc of npcs) {
    if (npc.root.parent.visible) {
      VIEW_S.center.set(npc.root.position.x, 1, npc.root.position.z);
      const on = VIEW.intersectsSphere(VIEW_S);
      if (npc.skinned) npc.root.visible = on;
      if (on) npc.update(dt, 0);
    }
  }
  if (folk && myZone === 'town') folk.update(dt, dayHour, VIEW, VIEW_S);
  if (farmFolk && myZone === 'town') farmFolk.update(dt, dayHour, VIEW, VIEW_S);
  if (wildlife && myZone === 'town') wildlife.update(dt, dayHour, VIEW, VIEW_S, me);
  // walking to a quest item: pick it up on arrival (the server checks you're there)
  if (gatherTo && me) {
    const gatherView = gatherViews.get(gatherTo);
    if (!gatherView) {
      gatherTo = null;
    } else if (Math.hypot(me.x - gatherView.x, me.z - gatherView.z) < 1.6) {
      net.send({ t: 'gather', q: gatherView.q, i: gatherView.i });
      gatherTo = null;
    }
  }
  for (const gatherView of gatherViews.values()) {
    gatherView.ring.material.opacity = 0.35 + Math.sin(time * 3 + gatherView.x) * 0.2;
    gatherView.ring.scale.setScalar(1 + Math.sin(time * 2 + gatherView.z) * 0.08);
  }
  for (const questNpc of questNpcs) {
    const vis = myZone === 'town';
    questNpc.el.style.display = vis ? 'block' : 'none';
    if (vis) {
      const [sx, sy] = toScreen(new THREE.Vector3(questNpc.n.x, 2.15, questNpc.n.z));
      questNpc.el.style.left = sx + 'px';
      questNpc.el.style.top = sy + 'px';
    }
    const nq = npcQuests(meQ(), questNpc.n.id);
    questNpc.has = nq.some(x => (x.kind === 'arms' ? armsDesk.carriesPieces() : x.kind !== 'active'));
    questNpc.offer = nq.some(x => x.kind === 'offer');
    const beamOn = questNpc.has;
    questNpc.beam.visible = beamOn;
    questNpc.ring.visible = beamOn;
    questNpc.ring.rotation.y = time;
    if (false) {
    }
    // he talks with his hands (the archer model)
    if (talkTo === questNpc.n && me && Math.hypot(me.x - questNpc.n.x, me.z - questNpc.n.z) < 2.2) {
      talkTo = null;
      questNpc.c.root.rotation.y = Math.atan2(me.x - questNpc.n.x, me.z - questNpc.n.z);
      openDialog(questNpc.n);
      ents.get(myId)?.c.play?.('talk');
    }
  }
  if (dialogNpc && me && Math.hypot(me.x - dialogNpc.x, me.z - dialogNpc.z) > 4) {
    $('dialog').classList.remove('open');
    dialogNpc = null;
    voice?.stop();
  }
  for (const s of world.swing) {
    s.rotation.x = Math.sin(time * 1.7) * 0.08;
  }
  // the windmill's sails (src/render/world.js windmillSails)
  if (myZone === 'town') {
    for (const s of world.spin) {
      s.obj.rotation.z -= dt * s.speed;
    }
  }
  for (const sp of world.spin || []) {
    if (sp.axis === 'z') {
      sp.obj.rotation.z += dt * sp.speed;
    } else {
      sp.obj.rotation.y += dt * sp.speed;
      if (sp.bob) sp.obj.position.y = sp.y + Math.sin(time * 1.3) * sp.bob;
    }
  }
  for (const pu of world.pulse || []) {
    pu.mat.opacity = pu.base + Math.sin(time * pu.speed) * pu.amp;
    if (pu.rot) pu.rot.rotation.z = time * 0.05;
  }
  for (const fireLight of world.fireLights) {
    fireLight.light.intensity =
      fireLight.base *
      (0.82 +
        Math.sin(time * 13 + fireLight.base) * 0.06 +
        Math.sin(time * 7.3) * 0.07 +
        Math.random() * (fireLight.soft ? 0.04 : 0.1));
  }
  world.water.material.normalMap.offset.set(time * 0.012, time * 0.007);

  // hover
  hoverT -= dt;
  if (mouseIn && net && hoverT <= 0) {
    hoverT = 0.05;
    const p = pick();
    hover = p && p.kind !== 'ground' ? p : null;
    document.body.classList.toggle('c-attack', hover?.kind === 'enemy');
    document.body.classList.toggle(
      'c-door',
      hover?.kind === 'portal' || hover?.kind === 'tp' || hover?.kind === 'chest' || hover?.kind === 'brazier',
    );
    document.body.classList.toggle('c-npc', hover?.kind === 'npc');
    if (holding && p?.kind === 'ground' && performance.now() - lastMoveSend > 140) {
      net.send({ t: 'move', x: p.point.x, z: p.point.z });
      lastMoveSend = performance.now();
      if (lastMoveSend - holdAt > 900) tut('hold');
    }
  }
  for (const pickable of world.pickables) {
    const material = pickable.glow.material;
    if (material.emissive) {
      material.emissive.setRGB(hover?.p === pickable ? 0.35 : 0, hover?.p === pickable ? 0.22 : 0, 0);
    }
  }
  const hv = hover?.kind === 'enemy' ? hover.view : null;
  fx.hoverRing.visible = !!hv;
  if (hv) fx.hoverRing.position.set(hv.x, 0.05, hv.z);
  const tv = targetId && ents.get(targetId);
  fx.targetRing.visible = !!(tv && tv.zone === myZone && tv.d.hp > 0);
  if (fx.targetRing.visible) fx.targetRing.position.set(tv.x, 0.06, tv.z);

  updateFades(dt, entity);
  if (PERSP) {
    fx.setScale(
      (renderer.getPixelRatio() * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)),
      true,
    );
  } else {
    fx.setScale((renderer.getPixelRatio() * innerHeight) / (camera.top - camera.bottom), false);
  }
  fx.update(dt, myZone, time);

  tickCombatFeel(dt); // stuck arrows follow their bones, blood fades (src/game/combat-feel.js)
  for (let index = floats.length - 1; index >= 0; index--) {
    const float = floats[index];
    float.t += dt;
    const [sx, sy] = toScreen(float.pos);
    // up and away to one side, easing
    if (float.arc) {
      float.el.style.left = sx + float.dx * float.t * 1.25 + 'px';
      float.el.style.top = sy - float.t * 78 + float.t * float.t * 44 + 'px';
    } else {
      float.el.style.left = sx + float.dx * float.t + 'px';
      float.el.style.top = sy - float.t * 60 + 'px';
    }
    float.el.style.opacity = Math.min(1, 2.2 - float.t * 2);
    if (float.t > 1.1) {
      float.el.remove();
      floats.splice(index, 1);
    }
  }
  for (const vendorNpc of vendorNpcs) {
    const vis = (vendorNpc.V.zone || 'town') === myZone;
    vendorNpc.el.style.display = vis ? 'block' : 'none';
    if (vis) {
      const [sx, sy] = toScreen(new THREE.Vector3(vendorNpc.V.x, vendorNpc.V.labelY || 2.15, vendorNpc.V.z));
      vendorNpc.el.style.left = sx + 'px';
      vendorNpc.el.style.top = sy + 'px';
    }
  }
  if (talkVendor && me && Math.hypot(me.x - talkVendor.x, me.z - talkVendor.z) < 3.2) {
    ui.openVendor(talkVendor);
    talkVendor = null;
    ents.get(myId)?.c.play?.('talk');
  }
  if (ui.state.vendor && me && Math.hypot(me.x - ui.state.vendor.x, me.z - ui.state.vendor.z) > 6) {
    ui.closeAll();
  }
  for (const chestView of chestViews.values()) {
    const vis = chestView.zn === myZone;
    chestView.g.visible = vis;
    if (vis) {
      VIEW_S.center.set(chestView.x, 0.5, chestView.z);
      if (VIEW.intersectsSphere(VIEW_S)) chestView.update(dt);
    }
  }
  for (const lootView of lootViews.values()) {
    // bursting out of the body (loot.js): an arc to where it lands, spinning
    if (lootView.arc) {
      const A = lootView.arc;
      A.t = Math.min(1, A.t + dt / 0.5);
      const t = A.t;
      lootView.mesh.position.set(
        A.sx + (lootView.pos.x - A.sx) * t,
        A.h * 4 * t * (1 - t),
        A.sz + (lootView.pos.z - A.sz) * t,
      );
      lootView.mesh.rotation.y += dt * 9;
      // a small puff where it lands (4 particles; dustBurst is 50)
      if (t >= 1) {
        lootView.arc = null;
        lootView.mesh.position.copy(lootView.pos);
        lootView.vis = null;
        if (lootView.zn === myZone) {
          fx.dust(lootView.pos);
          fx.dust(lootView.pos);
        }
      }
    }
    const vis = lootView.zn === myZone && lootShown(lootView);
    const lab = vis && !lootView.arc;
    if (lab !== lootView.vis) {
      lootView.vis = lab;
      lootView.el.style.display = lab ? 'block' : 'none';
    }
    lootView.mesh.visible = vis;
    if (lootView.beacon) {
      lootView.beacon.visible = lab;
      if (lab) {
        const angle = Math.atan2(camera.position.x - lootView.pos.x, camera.position.z - lootView.pos.z);
        lootView.beacon.rotation.y = angle - lootView.mesh.rotation.y - dt * 0.6;
        lootView.beacon.scale.x = 1.1 + Math.sin(now * 0.004) * 0.28;
      }
    }
    // the label once it has landed; display only when it changes; no new vector each frame
    if (lab) {
      const [sx, sy] = toScreen(lootView.lab);
      lootView.el.style.left = sx + 'px';
      lootView.el.style.top = sy + 'px';
    }
    lootView.mesh.rotation.y += dt * 0.6;
  }
  for (const entity of ents.values()) {
    if (entity.d.k === 'player') {
      entity.c.setLift?.(entity.d.lp != null ? Math.sin(entity.d.lp * Math.PI) * 2.2 : 0);
      // Flame Vault: fire trailing him through the air
      if (entity.d.lp != null && DARK && entity.d.cls === 'archer' && entity.zone === myZone) {
        fx.fire.trail(LEAP_P.set(entity.x, Math.sin(entity.d.lp * Math.PI) * 2.2, entity.z));
      }
    }
  }
  updateHud();
  mapT -= dt;
  if (mapT <= 0) {
    mapT = 0.08;
    drawMinimap();
    if (worldMap.isOpen()) worldMap.draw();
    updatePrompt();
  }
  updateGuide();
  if (myZone === 'glacier') world.glacierObj?.tick(dt, time, camera);
  if (ICICLE.live.length) tickIcicles(dt);
  if (SHOT.live.size) tickShots(dt);
  post.grade.uniforms.uTime.value = time % 10;
  scene.updateMatrixWorld(); // once a frame (scene.matrixWorldAutoUpdate is off: see `actors`)
  const gq = gpuScale.begin();
  if (fxOn) post.render();
  else renderer.render(scene, camera);
  gpuScale.end(gq);
  if (entity && !caveWait) loadScreen.rendered?.();
  if (enteringWorld() && entity?.entryGear?.ready && !caveWait && (!DGN(myZone) || world.dg[myZone]?.visible)) {
    finishJourney('enter');
  }
  // Auto graphics (auto-quality.js): this frame's timing; it decides only in Auto, but measures for the reports in any
  // mode
  autoQ.frame(
    gap,
    aim,
    performance.now() - t0,
    !away && !document.hidden && !loadScreen.on && now - zoneAt > 3000 && frameNo > 30,
  );
  autoQ.gpu(gpuScale.ms);
  autoQ.tick(now, gpuScale.ms, !!gfx.dyn && gpuScale.ms != null && gpuScale.k > gfx.dyn.min + 0.01, gfxMode === 'auto');
  // automatic resolution (gpu-scale.js)
  if (gpuScale.poll(now, gfx.dyn)) {
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(innerWidth, innerHeight);
    post.setSize(innerWidth, innerHeight);
  }
  frames++;
  fpsT += dt;
  if (fpsT > 0.5) {
    $('fps').textContent = Math.round(frames / fpsT);
    frames = 0;
    fpsT = 0;
  }
  requestAnimationFrame(frame);
}

// warm-up: compile shaders for both zones before the player clicks Play
{
  const cw = chestWarmup();
  scene.add(cw);
  world.tavern.visible = true;
  renderer.compile(scene, camera);
  world.tavern.visible = false;
  scene.remove(cw);
  cw.userData.dispose();
}

// your house: its shaders (the indoor lights' set) are compiled in the background a few seconds after you're in, not at
// load (+40 shaders, a longer load) and not on the way in (a 1.6 s freeze the first time). compileAsync starts the
// compiles in this tick with the town hidden and the house shown, then the browser finishes them off the main thread.
setTimeout(function warmHome() {
  if (!me || myZone !== 'town' || !renderer.compileAsync) {
    setTimeout(warmHome, 3000);
    return;
  }
  world.town.visible = false;
  world.home.visible = true;
  try {
    renderer.compileAsync(scene, camera).catch(() => {});
  } finally {
    world.home.visible = false;
    world.town.visible = true;
  }
  setTimeout(function warmFarm() {
    // the farmhouse: the same lights, its own furniture's materials, a few seconds later
    if (!me || myZone !== 'town') {
      setTimeout(warmFarm, 3000);
      return;
    }
    world.town.visible = false;
    world.farm.visible = true;
    try {
      renderer.compileAsync(scene, camera).catch(() => {});
    } finally {
      world.farm.visible = false;
      world.town.visible = true;
    }
    setTimeout(function warmMarket() {
      // the Exchange: the same again
      if (!me || myZone !== 'town') {
        setTimeout(warmMarket, 3000);
        return;
      }
      world.town.visible = false;
      world.market.visible = true;
      try {
        renderer.compileAsync(scene, camera).catch(() => {});
      } finally {
        world.market.visible = false;
        world.town.visible = true;
      }
    }, 3000);
  }, 3000);
}, 4000);

// the town's people (Meshy quest givers, vendors, townsfolk): send their textures to the graphics card now, behind the
// loading screen, not the first time each one comes on screen (a small hitch each, and the perf check read them as
// growth)
{
  const up = new Set();
  for (const object of [
    ...npcModels.map(npcModel => npcModel.c.root),
    ...(folk?.people || []).map(P => P.c.root),
    ...(farmFolk?.people || []).map(P => P.c.root),
  ]) {
    object.traverse(part => {
      if (part.isMesh) {
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
          const t = part.material[k];
          if (t && !up.has(t)) {
            up.add(t);
            renderer.initTexture(t);
          }
        }
      }
    });
  }
}

gameReady = true;
loadMsg = '';
landing.refresh();

// fetch the Blender item models in the background (about 1.6 MB) so weapons and drops show them straight away
// higher armour tiers load when first worn or dropped
setTimeout(() => {
  preloadItemModels(MODEL_BASES.flatMap(modelBase => [0, 1, 2].map(v => [modelBase, v])));
  preloadArmour([0, 1, 2]);
}, 1500);

requestAnimationFrame(frame);

// debug handle
window.__rh = {
  gpuScale,
  autoQ,
  sharpState,
  get gfxLevel() {
    return gfxKey;
  },
  get gfxMode() {
    return gfxMode;
  },
  unloadDungeon,
  THREE,
  fx,
  folk,
  farmFolk,
  wildlife,
  npcModels,
  snd,
  CAM_DIR,
  world,
  ents,
  lootViews,
  camera,
  scene,
  MODELS,
  cachedItemModels,
  get quests() {
    const m = meQ();
    return Object.fromEntries(ACT1.map(id => [id, questState(m, id)]));
  },
  ui,
  VENDORS,
  post,
  renderer,
  modelCharacter,
  get me() {
    return me;
  },
  get net() {
    return net;
  },
  setZoom(z) {
    zoomT = z;
  },
};
