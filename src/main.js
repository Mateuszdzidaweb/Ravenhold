import { THEME } from './theme.js';
import { makeTextures } from './render/textures.js';
import { buildWorld } from './render/world.js';
import { loadModels } from './render/models.js';
import { makeLoadingScreen } from './ui/loading-screen.js';
import { makeTownPortals } from './render/town-portal.js';
import { createGameUI } from './ui/game-ui.js';
import { initHelpLine } from './ui/help-line.js';
import { allowPlaying, leaveGame, openStartScreen, showLoading } from './ui/start-screen.js';
import { enterGame, initEnterGame } from './game/entry/enter-game.js';
import { initFirstView } from './game/entry/first-view.js';
import { createEscMenu } from './ui/esc-menu.js';
import { createKeySettings } from './ui/key-settings.js';
import { log, chatUI } from './ui/chat.js';
import { initEvents, ELEMENT_COLORS } from './game/events.js';
import { initSkillFx, playSkill } from './game/skill-fx.js';
import { initMasteryFx } from './game/mastery-fx.js';
import { initCombatFeel } from './game/combat-feel.js';
import { initLoot, lootViews } from './game/loot.js';
import { chestViews, initChests } from './game/loot/chests.js';
import { lootMin } from './game/loot/filter.js';
import { createMinimap } from './ui/minimap.js';
import { initPings, pings } from './game/pings.js';
import { createVoices } from './audio/voice.js';
import { initFootsteps } from './game/footsteps.js';
import { initSkillSounds, skillSound } from './game/skill-sounds.js';
import { SHOT, dropIcicle, initCreatureMissiles } from './game/creature-missiles.js';
import { gatherViews, initGathering } from './game/gathering.js';
import { applyTextureDetail, getLevel, initQuality } from './game/picture/quality.js';
import { getPost, initDrawing } from './game/picture/draw.js';
import { initFramePace } from './game/picture/frame-pace.js';
import { initLighting } from './game/picture/lighting.js';
import { initSun } from './game/picture/sun.js';
import { jolt } from './game/picture/camera.js';
import { initSeeThroughWalls } from './game/picture/see-through-walls.js';
import { addTownspeople, getTownspeopleModels } from './game/townspeople/townspeople.js';
import { initDungeonScenes } from './game/places/dungeon-scenes.js';
import { fetchItemModels, sendTextures, warmUpPlaces } from './game/places/warm-up.js';
import { initWhere } from './game/places/where.js';
import { initZoneChange } from './game/places/zone-change.js';
import { initBrazierPrompt } from './ui/brazier-prompt.js';
import { initWhiteout } from './ui/whiteout.js';
import { createRenderer } from './render/renderer.js';
import { createScene, skipSoftShadows } from './render/scene.js';
import { addSkyLight } from './render/sky-light.js';
import { initDayClock } from './ui/day-clock.js';
import { addDebugHandle } from './game/debug-handle.js';
import { handPos, headPos } from './game/entities/body-points.js';
import { getTime, startFrames } from './game/frame.js';
import { initGrass } from './game/grass.js';
import { initLootMotion } from './game/loot-motion.js';
import { createSound } from './game/sound.js';
import { createEffects } from './game/world-effects.js';
import { initMovingParts } from './game/world-motion.js';
import { initQuestGoals } from './game/quest-goals.js';
import { createJournalWindow } from './ui/journal-window.js';
import { createMapWindow } from './ui/map-window.js';
import { addMenuButtons } from './ui/menu-buttons.js';
import { initMessages, notice, toast } from './ui/messages.js';
import { initRewardTips } from './ui/reward-tips.js';
import { addSoundSettings } from './ui/sound-settings.js';
import { initStatusDisplay } from './ui/status-display.js';
import { initTutorial } from './game/tutorial.js';
import { initInput } from './game/input.js';
import { initEntityDrawing } from './game/entities/draw-entities.js';
import { initServerMessages } from './game/server/messages.js';
import { getParty, getSocialState } from './game/server/social.js';
import { getLastFarEnd, getOpenPortals, initTownPortals, useTownPortalKey } from './game/town-portals.js';
import { floatText, initFloatText } from './ui/float-text.js';
import { initQuestTracker, npcName, renderQuestTracker } from './ui/quest-tracker.js';
import { initNpcDialog, showLore } from './ui/npc-dialog.js';

// The game's shared state, for the parts of the client in their own files (split out of this file): they read and
// change these through `game.<name>`. Getters, so they always see the current value.
const game = {
  get actors() {
    return actors;
  },
  get emitters() {
    return emitters;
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
  get dname() {
    return dname;
  },
  get drawMinimap() {
    return drawMinimap;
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
  get handPos() {
    return handPos;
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
  set myZone(v) {
    myZone = v;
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
  get playSkill() {
    return playSkill;
  },
  get post() {
    return getPost();
  },
  get renderer() {
    return renderer;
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
    return getTime();
  },
  get toast() {
    return toast;
  },
  get ui() {
    return ui;
  },
  get voice() {
    return voice;
  },
  get world() {
    return world;
  },
};

initEvents(game);
initSkillFx(game);
initMasteryFx(game);
initLoot(game);
initChests(game);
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
initWhere(game);
initZoneChange(game);
initSeeThroughWalls(game);
initGrass(game);
initMovingParts(game);
initLootMotion(game);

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
skipSoftShadows(scene, world.noAO);
scene.add(world.town, world.tavern, world.home, world.farm, world.market);
const { fx, emitters, motesPosition } = createEffects(game, T);
initPings(scene);
initCombatFeel(game); // stuck arrows and blood on the ground (src/game/combat-feel.js)

initDungeonScenes(game, { textures: T, time: shared.uTime, motesPosition });

// the loading screen while going into or out of the cave, or waking outside it after dying (src/ui/loading-screen.js)
const loadScreen = makeLoadingScreen();
// Frostfang Glacier's creatures made of ice or crystal: they chip and shatter
const GOLEM = /golem|frost_colossus|crystal|bridge_warden/;
const snd = createSound(game);

// town portals (shared/sim/portals.js): drawn from the snapshot's list; T or the bar button opens one or takes
// you back
const townPortals = makeTownPortals(scene, shared.uTime);

initDrawing(game);
initSun(game, getLevel().shadow);
initLighting(game);
applyTextureDetail();

addTownspeople(game, shared.uTime);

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

initMessages();

// ------------------------------------------------------------------ quests (shared/quests.js; the server tracks
// progress and pays rewards)
const meQ = () => ui.state.me || { level: 1, quests: {}, qstate: {} };
renderQuestTracker();
initRewardTips(game);
ui.state.onTownPortal = useTownPortalKey;
// spoken NPC dialogue (Dark fantasy; src/audio/voice.js)
const voice = DARK_UI ? createVoices({ snd }) : null;
// (Dark fantasy: in the Esc menu's Settings)
addSoundSettings(ui.settingsEl || document.querySelector('.help'), snd, voice);
ui.settingsEl?.append(createKeySettings());

// the Esc menu (Dark fantasy): Resume, Settings, Back to dashboard, Log out (src/ui/esc-menu.js)
const escMenu = DARK_UI
  ? createEscMenu({
      settingsEl: ui.settingsEl,
      onLeaderboard: () => ui.toggle('standings'),
      onLeave: leaveGame,
    })
  : null;

const journal = createJournalWindow(game);

// ------------------------------------------------------------------ network
let net = null;
initServerMessages(game); // what the server sends (src/game/server/)

initInput(game); // the mouse and the keyboard (src/game/input.js)

initDayClock();

const { mmc, drawMinimap, promptEl } = createMinimap(game); // src/ui/minimap.js

initBrazierPrompt(game, promptEl);
initWhiteout(game);
initQuestGoals(game);
initStatusDisplay(game);
const worldMap = createMapWindow(game);
addMenuButtons(game, mmc);
addEventListener('rh-whisper', event => chatUI.openTo(event.detail)); // Message on a friend in the Social window

warmUpPlaces(game);
sendTextures(getTownspeopleModels());

allowPlaying();

fetchItemModels();
startFrames(game, shared.uTime);
addDebugHandle(game);
