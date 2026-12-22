import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { THEME } from './theme.js';
import { makeTextures } from './render/textures.js';
import { buildWorld } from './render/world.js';
import { loadModels, modelCharacter, MODELS } from './render/models.js';
import { Effects } from './render/effects.js';
import { buildCaveMouth } from './render/cave.js';
import { DUNGEONS, GLACIER } from '../shared/dungeon.js';
import { buildGlacierMouth } from './render/glacier.js';
import { createTownsfolk } from './render/townsfolk.js';
import { createFarmfolk } from './render/farmfolk.js';
import { createWildlife } from './render/wildlife.js';
import { makeLoadingScreen } from './ui/loading-screen.js';
import { makeTownPortals } from './render/town-portal.js';
import { makeChest, setChestFx, chestWarmup } from './render/chests.js';
import { makeSound } from './audio/sound.js';
import { sharpState } from './render/sharp-textures.js';
import { ZONES, NPCS } from '../shared/world.js';
import { ENEMY } from '../shared/sim.js';
import { VENDORS, STASH, REGIONS } from '../shared/world.js';
import { ACT1, questState, npcQuests, questRewardItem } from '../shared/quests.js';
import { WAYSTONES, litWays } from '../shared/waystones.js';
import { createGameUI, icon } from './ui/game-ui.js';
import { createWorldMap } from './ui/world-map.js';
import { createQuestJournal } from './ui/quest-journal.js';
import { initHelpLine } from './ui/help-line.js';
import { allowPlaying, leaveGame, openStartScreen, showLoading } from './ui/start-screen.js';
import { enterGame, initEnterGame } from './game/entry/enter-game.js';
import { initFirstView, showWorldWhenReady } from './game/entry/first-view.js';
import { createEscMenu } from './ui/esc-menu.js';
import { createKeySettings } from './ui/key-settings.js';
import { log, chatUI } from './ui/chat.js';
import { preloadItemModels, preloadArmour, MODEL_BASES, cachedItemModels } from './render/item-models.js';
import { initEvents, ELEMENT_COLORS } from './game/events.js';
import { initSkillFx, playSkill } from './game/skill-fx.js';
import { initMasteryFx } from './game/mastery-fx.js';
import { BOW_T } from './render/bow-look.js';
import { initCombatFeel, tickCombatFeel } from './game/combat-feel.js';
import { initLoot, lootViews, lootMin, lootShown, chestViews } from './game/loot.js';
import { createMinimap } from './ui/minimap.js';
import { initPings, tickPings, pings } from './game/pings.js';
import { grassPush } from './render/nature.js';
import { createVoices } from './audio/voice.js';
import { initFootsteps, updateFootsteps } from './game/footsteps.js';
import { initSkillSounds, skillSound } from './game/skill-sounds.js';
import { SHOT, dropIcicle, initCreatureMissiles, updateCreatureMissiles } from './game/creature-missiles.js';
import { gatherViews, initGathering, updateGathering } from './game/gathering.js';
import {
  applyTextureDetail,
  getAutoQuality,
  getLevel,
  getLevelName,
  getMode,
  initQuality,
  measureFrame,
} from './game/picture/quality.js';
import { drawPicture, getPost, initDrawing } from './game/picture/draw.js';
import { getGpuScale } from './game/picture/resolution.js';
import { initFramePace, needsNewShadows, pace, startFrame } from './game/picture/frame-pace.js';
import { applyLighting, initLighting } from './game/picture/lighting.js';
import { daylight, updateDaylight } from './game/picture/day-cycle.js';
import { initSun, sun, updateSun } from './game/picture/sun.js';
import {
  bodySphere,
  camera,
  cameraDirection,
  cameraTarget,
  HAS_PERSPECTIVE,
  isInView,
  jolt,
  pixelsPerMetre,
  toScreen,
  updateCamera,
  viewFrustum,
} from './game/picture/camera.js';
import { damp } from './game/easing.js';
import { createRenderer } from './render/renderer.js';
import { createScene } from './render/scene.js';
import { addSkyLight } from './render/sky-light.js';
import { initDayClock, updateDayClock } from './ui/day-clock.js';
import { initTutorial, reportControlUsed } from './game/tutorial.js';
import { initInput, updateCursor } from './game/input.js';
import { getWantedZoom, setWantedZoom, updateCameraTurn } from './game/input/camera-control.js';
import { pingSpot } from './game/input/map-ping.js';
import { setTarget, showSelection, targetView } from './game/input/selection.js';
import { talkOnArrival } from './game/input/talk-on-arrival.js';
import { drawEntities, initEntityDrawing } from './game/entities/draw-entities.js';
import { updateLeaps } from './game/entities/leaps.js';
import { createDrawnFigure } from './render/drawn-figure.js';
import { initServerMessages } from './game/server/messages.js';
import { onlineLabel } from './game/server/channels.js';
import { getParty, getSocialState, updateSocialBars } from './game/server/social.js';
import {
  canReturnThroughPortal,
  getLastFarEnd,
  getOpenPortals,
  initTownPortals,
  useTownPortalKey,
} from './game/town-portals.js';
import { floatText, initFloatText, updateFloatText } from './ui/float-text.js';
import { getTracked, initQuestTracker, npcName, renderQuestTracker, setTracked } from './ui/quest-tracker.js';
import { closeDialog, dialogNpc, hasNews, initNpcDialog, showLore } from './ui/npc-dialog.js';

const GRASS_OTHERS = [null, null]; // reused every frame

// The game's shared state, for the parts of the client in their own files (split out of this file): they read and
// change these through `game.<name>`. Getters, so they always see the current value.
const game = {
  get actors() {
    return actors;
  },
  get emitters() {
    return emitters;
  },
  get syncWays() {
    return syncWays;
  },
  get npcs() {
    return npcs;
  },
  get canvas() {
    return canvas;
  },
  get escMenu() {
    return escMenu;
  },
  get journal() {
    return journal;
  },
  get townPortals() {
    return townPortals;
  },
  get vendorNpcs() {
    return vendorNpcs;
  },
  get worldMap() {
    return worldMap;
  },
  get party() {
    return getParty();
  }, // (the minimap: party members in green)
  get pings() {
    return pings;
  },
  get $() {
    return $;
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
  get SHOT() {
    return SHOT;
  },
  get chestViews() {
    return chestViews;
  },
  get dgPhase() {
    return dgPhase;
  },
  set dgPhase(v) {
    dgPhase = v;
  },
  get dname() {
    return dname;
  },
  get dropIcicle() {
    return dropIcicle;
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
  get inTownWalls() {
    return inTownWalls;
  },
  get headPos() {
    return headPos;
  },
  get labels() {
    return labels;
  },
  get lastTpFar() {
    return getLastFarEnd();
  },
  get lastTps() {
    return getOpenPortals();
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
  set me(v) {
    me = v;
  },
  get meQ() {
    return meQ;
  },
  get myId() {
    return myId;
  },
  set myId(v) {
    myId = v;
  },
  get myZone() {
    return myZone;
  },
  get net() {
    return net;
  },
  set net(v) {
    net = v;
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
    return getPost();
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
    return jolt.shake;
  },
  set shake(v) {
    jolt.shake = v;
  },
  get kick() {
    return jolt.kick;
  },
  set kick(v) {
    jolt.kick = v;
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
  get voice() {
    return voice;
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
initFootsteps(game);
initSkillSounds(game);
initCreatureMissiles(game);
initGathering(game);
initTutorial(game);
initFloatText(game);
initQuestTracker(game);
initNpcDialog(game);
initEnterGame(game);
initFirstView(game);
initTownPortals(game);
initEntityDrawing(game);
initFramePace(game);

const $ = id => document.getElementById(id);
const FAN = THEME.world.style === 'fantasy';
const DARKHUD = THEME.id !== 'classic';
const DARK = THEME.id === 'dark'; // Dark fantasy-only visuals (the Meshy archer, frost ice)
const DARK_UI = THEME.id === 'dark'; // the Dark fantasy HUD: bottom bar, framed minimap, tabbed windows
// (hn: a bounty's hunted creature keeps its own name)
const dname = d => (d.k === 'player' || d.hn ? d.n : THEME.names?.[d.k] || d.n);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

initHelpLine();
openStartScreen(enterGame);

// ------------------------------------------------------------------ renderer / scene
const canvas = $('game');
const renderer = createRenderer(canvas);
const { scene, actors } = createScene();
initQuality(game);
const skyLight = addSkyLight(renderer, scene);

showLoading('Loading models…');

await loadModels(id => {
  showLoading('Loaded ' + id + '…');
});

await skyLight;
showLoading('Painting the town…');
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
  if (entity && (entity.x - x) ** 2 + (entity.z - z) ** 2 < 144) jolt.kick = Math.max(jolt.kick, k);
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
    return [v.x, Math.hypot(x - cameraTarget.x, z - cameraTarget.z)];
  });
}

// town portals (shared/sim.js "Town portal"): drawn from the snapshot's list; T or the bar button opens one or takes
// you back
const townPortals = makeTownPortals(scene, shared.uTime);
let tpCasting = 0; // seconds of cast left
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

initDrawing(game);
initSun(game, getLevel().shadow);
initLighting(game);
applyTextureDetail();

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
  const c = mc || createDrawnFigure(NPC_LOOK[npc.look]);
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
const labels = $('labels');

// ------------------------------------------------------------------ game UI, loot, skills
const ui = createGameUI({
  send: m => net?.send(m),
  getSocial: getSocialState,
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

const headPos = (v, h = 1.9) => new THREE.Vector3(v.x, h, v.z);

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
renderQuestTracker();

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
ui.state.onTownPortal = useTownPortalKey;
// spoken NPC dialogue (Dark fantasy; src/audio/voice.js)
const voice = DARK_UI ? createVoices({ snd }) : null;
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
      onLeave: leaveGame,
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
    reportControlUsed('journal');
  },
  toggle: () => {
    journal0.toggle();
    if (journal0.isOpen()) reportControlUsed('journal');
  },
};

// ------------------------------------------------------------------ network
let net = null;
initServerMessages(game); // what the server sends (src/game/server/)

initInput(game); // the mouse and the keyboard (src/game/input.js)

initDayClock();

// ------------------------------------------------------------------ fading occluders (anything between camera and
// hero)
const _ray = new THREE.Ray();
const _v = new THREE.Vector3();
const _rc = new THREE.Raycaster();
const _off = new THREE.Vector3();

function updateFades(dt, focus) {
  _off.copy(camera.position).sub(cameraTarget);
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
  portals: getOpenPortals,
  onTravel: (x, z) => {
    if (!me || me.hp <= 0) return;
    net.send({ t: 'move', x, z });
    fx.clickAt(x, z, 0xffd27a);
  },
  onPing: pingSpot, // Alt-click on the map
  party: () => new Set((getParty()?.members || []).map(member => member.id).filter(Boolean)),
  pings: () => pings,
});

{
  // opening it counts for the tutorial
  const open = worldMap.open;
  const toggle = worldMap.toggle;
  worldMap.open = () => {
    open();
    reportControlUsed('map');
  };
  worldMap.toggle = () => {
    toggle();
    if (worldMap.isOpen()) reportControlUsed('map');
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
  const t = targetView();
  if (t && t.d.hp <= 0) setTarget(null);
  ui.setTarget(t && t.d.hp > 0 ? { name: dname(t.d), lv: t.d.lv, hp: t.d.hp, mhp: t.d.mhp } : null);
  $('targetbox').innerHTML = t ? `${esc(dname(t.d))} · level ${t.d.lv}<br>${t.d.hp} / ${t.d.mhp}` : '';
  $('death').style.display = me.hp <= 0 ? 'flex' : 'none';
  $('deathT').textContent = Math.max(0, Math.ceil(me.dt));
  $('online').textContent = onlineLabel();
  updateSocialBars();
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
let mapT = 0;
let zoneAt = 0;

function frame(now = performance.now()) {
  if (!startFrame(now, getLevel())) {
    requestAnimationFrame(frame);
    return;
  }
  const startedAt = performance.now();
  renderer.shadowMap.needsUpdate = needsNewShadows();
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
  updateCameraTurn(dt);
  updateCamera(dt, entity, getWantedZoom());
  updateSun();
  updateDayClock(dt);
  updateDaylight(dt);
  applyLighting();
  motes.pos.copy(cameraTarget);
  {
    // a dungeon's own per-frame work (the cave's lights follow the hero; the glacier's footprints)
    const dg = world.dg[myZone];
    if (dg?.visible) dg.userData.tick?.(dt, cameraTarget, ents.get(myId));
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
      night: daylight.night,
      boss: !!DGN(myZone) && dgPhase === 'boss',
    });
    snd.tick(dt);
  }
  updateFootsteps(ents.get(myId));
  ui.setTownPortal({ casting: tpCasting > 0 ? 2.5 : 0, ret: canReturnThroughPortal() });
  drawEntities(dt);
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
      const on = isInView(npc.root.position.x, npc.root.position.z);
      if (npc.skinned) npc.root.visible = on;
      if (on) npc.update(dt, 0);
    }
  }
  if (folk && myZone === 'town') folk.update(dt, daylight.hour, viewFrustum, bodySphere);
  if (farmFolk && myZone === 'town') farmFolk.update(dt, daylight.hour, viewFrustum, bodySphere);
  if (wildlife && myZone === 'town') wildlife.update(dt, daylight.hour, viewFrustum, bodySphere, me);
  updateGathering(time);
  for (const questNpc of questNpcs) {
    const vis = myZone === 'town';
    questNpc.el.style.display = vis ? 'block' : 'none';
    if (vis) {
      const [sx, sy] = toScreen(new THREE.Vector3(questNpc.n.x, 2.15, questNpc.n.z));
      questNpc.el.style.left = sx + 'px';
      questNpc.el.style.top = sy + 'px';
    }
    const nq = npcQuests(meQ(), questNpc.n.id);
    questNpc.has = hasNews(nq);
    questNpc.offer = nq.some(x => x.kind === 'offer');
    const beamOn = questNpc.has;
    questNpc.beam.visible = beamOn;
    questNpc.ring.visible = beamOn;
    questNpc.ring.rotation.y = time;
  }
  talkOnArrival();
  if (dialogNpc && me && Math.hypot(me.x - dialogNpc.x, me.z - dialogNpc.z) > 4) {
    closeDialog();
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

  updateCursor(dt);
  showSelection();

  updateFades(dt, entity);
  fx.setScale(pixelsPerMetre(renderer.getPixelRatio()), HAS_PERSPECTIVE);
  fx.update(dt, myZone, time);

  tickCombatFeel(dt); // stuck arrows follow their bones, blood fades (src/game/combat-feel.js)
  updateFloatText(dt, toScreen);
  for (const vendorNpc of vendorNpcs) {
    const vis = (vendorNpc.V.zone || 'town') === myZone;
    vendorNpc.el.style.display = vis ? 'block' : 'none';
    if (vis) {
      const [sx, sy] = toScreen(new THREE.Vector3(vendorNpc.V.x, vendorNpc.V.labelY || 2.15, vendorNpc.V.z));
      vendorNpc.el.style.left = sx + 'px';
      vendorNpc.el.style.top = sy + 'px';
    }
  }
  if (ui.state.vendor && me && Math.hypot(me.x - ui.state.vendor.x, me.z - ui.state.vendor.z) > 6) {
    ui.closeAll();
  }
  for (const chestView of chestViews.values()) {
    const vis = chestView.zn === myZone;
    chestView.g.visible = vis;
    if (vis) {
      if (isInView(chestView.x, chestView.z, 0.5)) chestView.update(dt);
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
  updateLeaps();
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
  updateCreatureMissiles(dt);
  drawPicture(time);
  if (entity && !caveWait) loadScreen.rendered?.();
  showWorldWhenReady(entity, caveWait);
  const isSettled = !loadScreen.on && now - zoneAt > 3000 && pace.frameNumber > 30;
  measureFrame(now, performance.now() - startedAt, isSettled && !pace.isAway && !document.hidden);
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
// load (+40 shaders, a longer load) and not on the way in (a 1.6 s freeze the first time). compile starts
// them in this tick with the town hidden and the house shown, then the browser finishes them off the main thread.
// (three's compileAsync only adds a wait for the result, and that wait fails when a material is thrown away meanwhile.)
setTimeout(function warmHome() {
  if (!me || myZone !== 'town') {
    setTimeout(warmHome, 3000);
    return;
  }
  world.town.visible = false;
  world.home.visible = true;
  try {
    renderer.compile(scene, camera);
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
      renderer.compile(scene, camera);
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
        renderer.compile(scene, camera);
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

allowPlaying();

// fetch the Blender item models in the background (about 1.6 MB) so weapons and drops show them straight away
// higher armour tiers load when first worn or dropped
setTimeout(() => {
  preloadItemModels(MODEL_BASES.flatMap(modelBase => [0, 1, 2].map(v => [modelBase, v])));
  preloadArmour([0, 1, 2]);
}, 1500);

requestAnimationFrame(frame);

// debug handle
window.__rh = {
  gpuScale: getGpuScale(),
  autoQ: getAutoQuality(),
  sharpState,
  get gfxLevel() {
    return getLevelName();
  },
  get gfxMode() {
    return getMode();
  },
  unloadDungeon,
  THREE,
  fx,
  folk,
  farmFolk,
  wildlife,
  npcModels,
  snd,
  CAM_DIR: cameraDirection,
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
  post: getPost(),
  renderer,
  modelCharacter,
  get me() {
    return me;
  },
  get net() {
    return net;
  },
  setZoom(z) {
    setWantedZoom(z);
  },
};
