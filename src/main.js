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
import { ZONES, NPCS, BUILDINGS, WALLS, STREETS, DIRT_PATHS, PROPS, PORTALS, QUAY_X, PIER, questTargets } from '../shared/world.js';
import { SKILLS, ENEMY } from '../shared/sim.js';
import { VENDORS, STASH, REGIONS, DAY as DAYC, dayLight } from '../shared/world.js';
import { contractText } from '../shared/bounty.js';
import { roadPath } from '../shared/roads.js';
import { ACTIVE, CLASSES, ELEMENTS, aimOf } from '../shared/skills.js';
import { QUESTS, ACT1, MAIN, SIDE, QUEST_NPCS, questState, stepOf, stepGoal, npcQuests, questRewardItem, nextMain } from '../shared/quests.js';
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
  equipmentReady, groundModel, variantOf, tierOf, preloadItemModels, preloadArmour, armourGroundModel, ARMOUR_SLOTS,
  MODEL_BASES, cachedItemModels,
} from './render/item-models.js';
import { initEvents, EL_ARROW, ICE_GEO, ICE_MAT, handleEvent } from './game/events.js';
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
const GRASS_OTHERS = [null, null];   // reused every frame

// The game's shared state, for the parts of the client in their own files (split out of this file 17 Nov 2026):
// they read and change these through `game.<name>`. Getters, so they always see the current value.
const game = {
  get party() { return myParty; },   // (the minimap: party members in green)
  get pings() { return pings; },
  get BODY() { return BODY; },
  get $() { return $; },
  get CAM() { return CAM; },
  get DARK() { return DARK; },
  get DARKHUD() { return DARKHUD; },
  get DGN() { return DGN; },
  get EL_ARROW() { return EL_ARROW; },
  get FAN() { return FAN; },
  get GOLEM() { return GOLEM; },
  get ICICLE() { return ICICLE; },
  get SHOT() { return SHOT; },
  get SUN_DAY() { return SUN_DAY; },
  get SUN_NIGHT() { return SUN_NIGHT; },
  get chestViews() { return chestViews; },
  get damp() { return damp; },
  get dayAt() { return dayAt; },
  get dayHour() { return dayHour; }, set dayHour(v) { dayHour = v; },
  get dayP() { return dayP; },
  get dgPhase() { return dgPhase; },
  get dname() { return dname; },
  get dropIcicle() { return dropIcicle; },
  get dusk() { return dusk; }, set dusk(v) { dusk = v; },
  get ents() { return ents; },
  get esc() { return esc; },
  get floatText() { return floatText; },
  get fog() { return fog; },
  get fx() { return fx; },
  get gatherViews() { return gatherViews; },
  get glacierFresh() { return glacierFresh; }, set glacierFresh(v) { glacierFresh = v; },
  get handPos() { return handPos; },
  get headPos() { return headPos; },
  get hemi() { return hemi; },
  get labels() { return labels; },
  get lastTpFar() { return lastTpFar; },
  get lastTps() { return lastTps; },
  get lerp() { return lerp; },
  get loadScreen() { return loadScreen; },
  get log() { return log; },
  get lootMin() { return lootMin; },
  get lootViews() { return lootViews; },
  get me() { return me; },
  get meQ() { return meQ; },
  get myId() { return myId; },
  get myZone() { return myZone; },
  get net() { return net; },
  get night() { return night; }, set night(v) { night = v; },
  get nightT() { return nightT; },
  get notice() { return notice; },
  get npcName() { return npcName; },
  get placeName() { return placeName; },
  get playSkill() { return playSkill; },
  get post() { return post; },
  get questGoals() { return questGoals; }, set questGoals(v) { questGoals = v; },
  get questNpcs() { return questNpcs; },
  get renderer() { return renderer; },
  get riftHint() { return riftHint; }, set riftHint(v) { riftHint = v; },
  get scene() { return scene; },
  get shake() { return shake; }, set shake(v) { shake = v; },
  get kick() { return kick; }, set kick(v) { kick = v; },   // a heavy blow's camera punch (0..1; Earthbreaker, 7 Dec 2026)
  get shieldHintAt() { return shieldHintAt; }, set shieldHintAt(v) { shieldHintAt = v; },
  get showLore() { return showLore; },
  get skillSound() { return skillSound; },
  get snd() { return snd; },
  get sun() { return sun; },
  get sunOff() { return sunOff; },
  get time() { return time; },
  get toast() { return toast; },
  get tpCasting() { return tpCasting; }, set tpCasting(v) { tpCasting = v; },
  get ui() { return ui; },
  get whiteout() { return whiteout; },
  get world() { return world; },
};
initEvents(game);
initSkillFx(game); initMasteryFx(game);
initLoot(game);

const $ = id => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const FAN = THEME.world.style === 'fantasy', DARKHUD = THEME.id !== 'classic';
const DARK = THEME.id === 'dark';   // Dark fantasy-only visuals (the Meshy archer, frost ice)
const DARK_UI = THEME.id === 'dark'; // the Dark fantasy HUD: bottom bar, framed minimap, tabbed windows
const mkChar = look => FAN ? makeFantasyCharacter(look) : makeCharacter(look);
const dname = d => d.k === 'player' || d.hn ? d.n : (THEME.names?.[d.k] || d.n);   // (hn: a bounty's hunted creature keeps its own name)
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ start screen (src/ui/landing.js builds the pages; this keeps the in-game help text)
const LOOK_COLORS = FAN ? ['#8a1a1a', '#2a2a7a', '#2f4a2a', '#d8c890'] : THEME.id === 'dark' ? ['#4a1a16', '#23303e', '#2e3428', '#2a2228'] : ['#7a1f1f', '#1f3a6a', '#2f4a2a', '#3a2a3e'];
if (FAN) { document.querySelector('.help').innerHTML = 'LMB move / attack · hold to walk · <b>1</b> arcane bolt · <b>2</b> elixir · RMB bolt · <b>N</b> night · <b>Enter</b> chat · wheel zoom'; const sl = $('slot-pistol'); sl.title = 'Arcane Bolt — 25 mana, 11 m, 6 s cooldown'; sl.querySelector('svg').outerHTML = '<svg viewBox="0 0 48 48"><defs><radialGradient id="ab"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#b9a2ff"/><stop offset="1" stop-color="#3a1a8a" stop-opacity="0"/></radialGradient></defs><circle cx="28" cy="20" r="14" fill="url(#ab)"/><path d="M6 42 L24 24" stroke="#b9a2ff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M10 44 L22 30" stroke="#8a6aff" stroke-width="2" opacity=".6"/></svg>'; $('slot-potion').title = 'Healing Elixir — +45 life, 14 s cooldown'; }
if (DARK_UI) document.querySelector('.help').innerHTML = '<b>LMB</b> move / attack · hold to walk · <b>RMB</b> and <b data-keys="skills"></b> skills · <b data-keys="q"></b> / <b data-keys="e"></b> potions · <b>Space</b> roll · <b>T</b> town portal · <b>I</b> character · <b>K</b> skills · <b>P</b> passives · <b>L</b> leaderboard · <b>O</b> PvP · <b>H</b> help · <b>Enter</b> chat · wheel zoom · hold the <b>wheel</b> and drag to turn and tilt the camera outdoors (double-click it to reset) · <b>Shift+F</b> effects';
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
let loadMsg = 'Loading…', gameReady = false;
landing = createLanding({ root: $('start'), lookColors: LOOK_COLORS, lookNames: FAN ? LOOK_COLORS.map((_, i) => F_LOOKS['hero' + i]?.name) : null,
  lookId: (cls, look) => (FAN ? 'hero' : cls) + look, themes: Object.values(THEMES), themeId: THEME.id, setTheme, onPlay: enterGame,
  questRows, status: () => ({ msg: loadMsg, ready: gameReady }) });

// ------------------------------------------------------------------ renderer / scene
const canvas = $('game');
// when the browser won't give us 3D graphics, say so plainly instead of leaving a dead start screen
function graphicsProblem(title, html, reload) {
  let d = document.getElementById('gfx-error'); if (!d) { d = document.createElement('div'); d.id = 'gfx-error'; document.body.appendChild(d); }
  d.innerHTML = `<div class="gfx-box"><h2>${title}</h2>${html}${reload ? '<button onclick="location.reload()">Reload</button>' : ''}</div>`; d.hidden = false;
}
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); }
catch (err) {
  graphicsProblem('3D graphics are turned off', `<p>Ravenhold needs WebGL, and this browser won't provide it right now. Chrome switches it off after the graphics card has crashed a few times.</p>
    <ol><li>Quit the browser completely (<b>⌘Q</b> on a Mac) and open it again.</li><li>If it still fails, check that <i>Settings → System → Use graphics acceleration when available</i> is on.</li></ol>`, true);
  throw err;
}
// the browser can drop the 3D context mid-game (usually the GPU running out of memory); offer a reload instead of a frozen screen
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); graphicsProblem('The 3D view was reset', '<p>The browser reset the game\'s graphics. Reload to carry on; your character is saved.</p>', true); });
canvas.addEventListener('webglcontextrestored', () => { const d = document.getElementById('gfx-error'); if (d) d.hidden = true; });
// render resolution: at most 1.5x, and never more than ~4.2 million pixels (about 2720 x 1530). AO and bloom on a huge
// Retina window (13M+ pixels) run the GPU out of memory and Chrome drops the WebGL context; the browser upscales instead.
// Graphics (16 Nov 2026; the user: "the laptop fans start spinning"): three presets, chosen in the Help menu and kept in
// this browser. High is how the game was: 60 frames a second, up to 3.2 million pixels (1.5x), ambient occlusion every
// frame, edge smoothing; on a Retina screen (2x and over) up to 2.3 million pixels (`rpx`, 6 Dec 2026: the user's laptop ran
// hot; 2160x1350 to 1918x1198 at a 1440x900 window, 4.48 to 3.71 ms a frame, and at that pixel density it looks the same). Balanced (the default) draws up to 2.2 million pixels (1.25x) and works out the ambient
// occlusion every other frame, and draws 30 frames a second while things are calm (see `calm` below). Battery saver: 30 frames a second, up to 1.4 million pixels (1x), no ambient occlusion
// or edge smoothing. Measured in PERFORMANCE.md.
// dyn: automatic resolution (src/render/gpu-scale.js, 14 Dec 2026); sharp: the 2048 px ground and building textures
// (src/render/sharp-textures.js); shadow: the sun's shadow map. high1k, low and minimum are levels Auto can use (below).
const GFX = {
  high: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, sharp: true, shadow: 2048, label: 'High' },
  high1k: { fps: 60, px: 3.2e6, rpx: 2.3e6, pr: 1.5, ao: 1, aa: true, shadow: 2048, label: 'High, lighter textures' },
  balanced: { fps: 60, px: 2.2e6, pr: 1.25, ao: 0.5, aoLite: true, aa: 'fx', calm30: true, dyn: { gpu: 7, min: 0.7 }, shadow: 2048, label: 'Balanced' },
  low: { fps: 60, px: 1.6e6, pr: 1.0, ao: 0, aa: 'fx', calm30: true, dyn: { gpu: 7, min: 0.7 }, shadow: 1024, label: 'Low' },
  battery: { fps: 30, px: 1.4e6, pr: 1.0, ao: 0, aa: false, dyn: { gpu: 6, min: 0.6 }, shadow: 1024, label: 'Battery saver' },
  minimum: { fps: 30, px: 0.9e6, pr: 1.0, ao: 0, aa: false, dyn: { gpu: 6, min: 0.6 }, shadow: 512, label: 'Minimum' },
};
// Auto (14 Dec 2026, the default; src/render/auto-quality.js): the game moves itself along this ladder by how well the
// device keeps up, and remembers where it got to in this browser (rh-gfx-auto). The player can still pick High, Balanced
// or Battery saver by hand (rh-gfx). Browsers left on the old default, Balanced, move to Auto once (rh-gfx-v2).
const AUTO_LADDER = ['high', 'high1k', 'balanced', 'low', 'battery', 'minimum'];
let gfxMode = 'auto';
try { const k = localStorage.getItem('rh-gfx'); if (!localStorage.getItem('rh-gfx-v2')) { localStorage.setItem('rh-gfx-v2', '1'); if (k === 'balanced') localStorage.setItem('rh-gfx', 'auto'); }
  const k2 = localStorage.getItem('rh-gfx'); if (k2 === 'high' || k2 === 'balanced' || k2 === 'battery') gfxMode = k2; } catch {}
let gfxKey = gfxMode; if (gfxMode === 'auto') { gfxKey = 'balanced'; try { const a = localStorage.getItem('rh-gfx-auto'); if (AUTO_LADDER.includes(a)) gfxKey = a; } catch {} }
let gfx = GFX[gfxKey];
const gpuScale = makeGpuScale(renderer);
const pixelRatio = () => Math.min(devicePixelRatio, gfx.pr, Math.sqrt(((devicePixelRatio > 1.5 && gfx.rpx) || gfx.px) / (innerWidth * innerHeight))) * (gfx.dyn ? gpuScale.k : 1);   // the preset's cap (High: at most ~3.2 million pixels, 2.3 on Retina (rpx), was 4.2: Retina screens otherwise keep the GPU flat out)
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = THEME.day.exp;
const scene = new THREE.Scene();
// Positions are worked out once a frame, just before drawing (see frame()), not again by every pass that draws the scene
// (the scene, the AO normal pass): with ~8,600 objects, ~4,500 of them skeleton bones, each update cost about 0.4 ms.
scene.matrixWorldAutoUpdate = false;
// ...and the parts of the world that are hidden (the tavern and the dungeons while you're outside, the town while you're in one) are skipped
scene.updateMatrixWorld = function (force) { if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; } for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); };
// Every creature and player model lives in `actors`, which skips the ones that are hidden (off screen, in another
// zone) when positions are updated: their bones don't move, and the wilds hold ~200 models of which ~60 are on screen
// (14 Nov 2026 performance pass). A model that comes back into view is updated in that same frame, before it's drawn.
const actors = new THREE.Group(); actors.name = 'actors'; scene.add(actors);
actors.updateMatrixWorld = function (force) { if (this.matrixWorldNeedsUpdate || force) { this.matrixWorld.copy(this.matrix); this.matrixWorldNeedsUpdate = false; } for (const c of this.children) if (c.visible) c.updateMatrixWorld(force); };

const CAM = THEME.camera, PERSP = CAM.type === 'persp';
let zoom = 1, zoomT = 1;
const aspect = () => innerWidth / innerHeight;
const camera = PERSP ? new THREE.PerspectiveCamera(CAM.fov, aspect(), 1, 300) : new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
const CAM_DIR = new THREE.Vector3(Math.sin(CAM.yaw) * Math.cos(CAM.pitch), Math.sin(CAM.pitch), Math.cos(CAM.yaw) * Math.cos(CAM.pitch)).normalize();
// turning the camera (18 Nov 2026, Dark fantasy): hold the middle mouse button (the wheel) and drag: sideways turns it all the
// way round, up and down tilts it between 41° and 74° (the usual view is 53°; lower showed so much more of the town that a frame
// cost 3 ms more at 34°, against +0.2 ms at 41°); a double-click of it goes back to the usual view.
// While you drag, the cursor is a turning arrow (body.c-turn). Only outdoors (town and wilds): the house, tavern and dungeons are built for
// the usual view (their near walls are cut away), so there it uses that one and your angle comes back when you step out.
// CAM.yaw is what the minimap turns by, so it follows.
const CAM_TURN = { on: THEME.id === 'dark', yaw0: CAM.yaw, pitch0: CAM.pitch, outdoor: CAM.yaw, tilt: CAM.pitch, pMin: 0.72, pMax: 1.3, drag: null, lastDown: 0, zone: null };
const camOut = zone => CAM_TURN.on && zone === 'town';
function setCamView(y, p) { if (y === CAM.yaw && p === CAM.pitch) return; CAM.yaw = y; CAM.pitch = p; CAM_DIR.set(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)).normalize(); }
const camDist = () => PERSP ? CAM.dist / zoom : 90;
const camTarget = new THREE.Vector3(2, 0, 4);

// sky env for reflections (water, steel, glass)
{
  const pm = new THREE.PMREMGenerator(renderer);
  const sky = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vP; void main(){ float h = normalize(vP).y; vec3 c = mix(vec3(0.55,0.5,0.42), vec3(1.0,0.86,0.66), smoothstep(-0.2,0.05,h)); c = mix(c, vec3(0.45,0.62,0.9), smoothstep(0.05,0.6,h)); gl_FragColor = vec4(c*1.2,1.); }' });
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), mat));
  scene.environment = pm.fromScene(sky, 0.02).texture;
  // Dark fantasy (4 Dec 2026, the user: more Poly Haven textures): the light and reflections from a photographed overcast sky
  // over pines (Poly Haven's misty_pines, CC0; tools/sky_env.py, levelled to the drawn sky's light from above). Loaded with the
  // models and swapped in before the first frame: built while the game was already drawing, a PMREM left the sun's shadows missing
  var skyEnv = THEME.id === 'dark' ? new RGBELoader().loadAsync('/img/sky/env.hdr').then(t => {   // (on the sky sphere, through the same fromScene as the drawn sky)
    t.mapping = THREE.EquirectangularReflectionMapping; const ps = new THREE.Scene(); ps.background = t;
    const old = scene.environment; scene.environment = pm.fromScene(ps, 0.02).texture; old?.dispose(); t.dispose();
  }).catch(err => console.warn('sky env failed', err)) : null;
}

loadMsg = 'Loading models…'; landing.refresh();
await loadModels(id => { loadMsg = 'Loaded ' + id + '…'; landing.refresh(); });
await skyEnv;   // (the photographed sky, above)
loadMsg = 'Painting the town…'; landing.refresh();
await new Promise(r => setTimeout(r, 0));
const shared = { uTime: { value: 0 } };
const T = makeTextures(THEME.tex);
const world = buildWorld(T, shared);
(scene.userData.noAO ||= []).push(...(world.noAO || []));
scene.add(world.town, world.tavern, world.home, world.farm, world.market);
const fx = new Effects(scene, T); fx.camera = camera; fx.posOf = id => ents.get(id); initPings(scene);   // (map pings: src/game/pings.js)
fx.kickNear = (x, z, k) => { const m = ents.get(myId); if (m && (m.x - x) ** 2 + (m.z - z) ** 2 < 144) kick = Math.max(kick, k); };   // a big burst within 12 m punches the camera (Ball Lightning, Blizzard: zones, no owner known)   // fire.js turns its flames to face it; posOf: a zone that follows someone (a Mantle gem's Blizzard)
initCombatFeel(game);   // stuck arrows and blood on the ground (src/game/combat-feel.js)
setChestFx(fx);   // chests' motes
const emitters = [...world.emitters];
const motes = { type: THEME.world.wisps ? 'wisps' : 'motes', zone: 'town', pos: new THREE.Vector3(), rate: THEME.world.dust ? 14 : THEME.world.wisps ? 10 : 0 };
emitters.push(motes); fx.setEmitters(emitters);
// every dungeon's door on the main map now (shared/maps/dungeons.json): the Hollow Deep's cave mouth, Frostfang Glacier's ice
// cave in the side of Frostfang Ridge, and any made in /editor, by theme ('cave' or 'ice'); the dungeon itself is built
// the first time someone goes in
for (const D of Object.values(DUNGEONS)) { const o = { emitters, pickables: world.pickables, tex: T }; world.town.add(D.theme === 'ice' ? buildGlacierMouth(o, D) : buildCaveMouth(o, D)); (scene.userData.noAO ||= []).push(...(o.noAO || [])); }
// the loading screen while going into or out of the cave, or waking outside it after dying (src/ui/loading-screen.js)
const loadScreen = makeLoadingScreen();
let dgPhase = null, caveWait = false;   // the cave's objective phase ('clear' | 'boss' | 'done'), so leaving a cleared cave says so
// the dungeons' own scenes, built the first time someone goes into each (world.dg[key]; the Hollow Deep's is also world.cave)
world.dg = {};
// Their code (src/render/dungeons/) isn't in the first download (17 Nov 2026): it's fetched the first time it's needed, while the
// loading screen shows, or a little earlier when you walk up to a dungeon's mouth (dungeonCode below)
const DG_CODE = { ice: () => import('./render/dungeons/glacier-interior.js').then(m => m.buildGlacier), cave: () => import('./render/dungeons/cave-interior.js').then(m => m.buildCave) }, dgCode = {};
const dungeonCode = theme => dgCode[theme] ||= DG_CODE[theme === 'ice' ? 'ice' : 'cave']();
async function ensureDungeon(key) { if (world.dg[key]) return world.dg[key];
  const D = DUNGEONS[key], build = await dungeonCode(D.theme); if (world.dg[key]) return world.dg[key];
  const o = { emitters, pickables: world.pickables, uTime: shared.uTime, motesPos: motes.pos, tex: T }, g = build(o, D);   // tex: the wilds' photo scans, which the cave shares
  world.dg[key] = g; if (key === 'cave') world.cave = g; if (o.glacierObj) world.glacierObj = o.glacierObj; scene.add(g);
  (scene.userData.noAO ||= []).push(...(o.noAO || []));
  if (D.theme !== 'ice') emitters.push({ type: 'motes', zone: key, pos: motes.pos, rate: 9 });   // dust drifting in the torchlight round the hero
  if (o.glacierObj && ui.state.me?.dg?.dk === 'glacier') { o.glacierObj.set(ui.state.me.dg, true); glacierFresh = false; }   // the run's state as it is now (rebuilt after an unload, or built after the state came)
  return g; }
// a dungeon left alone for 2 minutes is taken down (14 Dec 2026, the fans and the browser's memory): its scene, its
// emitters, pick targets and AO exclusions, and the GPU copies of the geometry, materials, textures and lights only it
// used (whatever the town or anything else still shows is kept). Going back in builds it again behind the loading screen
// (about a second). Measured in PERFORMANCE.md.
const dgLeftAt = {};
function unloadDungeon(key) {
  const g = world.dg[key]; if (!g) return;
  const mine = new Set(); g.traverse(o => mine.add(o));
  scene.remove(g); delete world.dg[key]; delete dgLeftAt[key]; if (world.cave === g) world.cave = null; if (DUNGEONS[key].theme === 'ice') world.glacierObj = null;
  const keep = a => a.filter(o => !mine.has(o));
  if (scene.userData.noAO) scene.userData.noAO = keep(scene.userData.noAO);
  { const left = keep(world.pickables); world.pickables.length = 0; world.pickables.push(...left); }
  for (let i = emitters.length - 1; i >= 0; i--) if (emitters[i].zone === key) emitters.splice(i, 1);
  const used = new Set(), texOf = m => Object.values(m).filter(v => v?.isTexture);
  scene.traverse(o => { if (o.geometry) used.add(o.geometry); for (const m of [].concat(o.material || [])) { used.add(m); texOf(m).forEach(t => used.add(t)); } });
  const gone = new Set();
  for (const o of mine) { if (o.isLight) o.dispose?.(); if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !used.has(o.geometry)) gone.add(o.geometry);
    for (const m of [].concat(o.material || [])) if (!used.has(m)) { gone.add(m); texOf(m).forEach(t => { if (!used.has(t)) gone.add(t); }); } }
  for (const x of gone) x.dispose();
}
setInterval(() => { const now = performance.now(); for (const k of Object.keys(world.dg)) {
  if (k === myZone || caveWait) { delete dgLeftAt[k]; continue; }
  if (!dgLeftAt[k]) dgLeftAt[k] = now; else if (now - dgLeftAt[k] > 120000) unloadDungeon(k); } }, 10000);
// walking up to a dungeon's mouth fetches its code (checked every 2 s; nothing once both are here)
setInterval(() => { if (!me || myZone !== 'town' || (dgCode.ice && dgCode.cave)) return; for (const D of Object.values(DUNGEONS)) if (Math.hypot(me.x - D.mouth.x, me.z - D.mouth.z) < 30) dungeonCode(D.theme); }, 2000);
const DGN = z => DUNGEONS[z] || null;
const GOLEM = /golem|frost_colossus|crystal|bridge_warden/;   // Frostfang Glacier's creatures made of ice or crystal: they chip and shatter   // the dungeon a (client) zone is, if any
// sound (src/audio/sound.js): made in code, switched on by the first click or key (browsers allow nothing before)
const snd = makeSound({ main: THEME.id === 'dark' });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => snd.unlock(), { capture: true });
{ const v = new THREE.Vector3(); snd.setLocator((x, z) => { v.set(x, 1, z).project(camera); return [v.x, Math.hypot(x - camTarget.x, z - camTarget.z)]; }); }
// footsteps: your own, one per stride, by what you walk on
let stepX = null, stepZ = 0, stepLeft = 0;
function footsteps(mv) {
  if (!mv || mv.d.hp <= 0) { stepX = null; return; }
  if (stepX == null) { stepX = mv.x; stepZ = mv.z; return; }
  const d = Math.hypot(mv.x - stepX, mv.z - stepZ); stepX = mv.x; stepZ = mv.z;
  if (d > 3 || mv.d.st === 'roll') { stepLeft = 0; return; }   // a jump (teleport, zone change) or a roll: no steps
  if ((stepLeft -= d) > 0) return; stepLeft = d / 0.016 > 4.2 ? 1.5 : 1.15;   // stride: longer when running
  const grass = myZone === 'town' && !inTownWalls();   // cobbles in town, earth and grass outside, boards in the tavern, rock in the cave
  snd.play(grass ? 'step_grass' : 'step_stone', { x: mv.x, z: mv.z }, { gain: 0.8, rate: myZone === 'tavern' || myZone === 'home' || myZone === 'farm' || myZone === 'market' ? 0.85 : DGN(myZone) ? 0.9 : 1 });
}
// the sound of each skill, by its element, or what it does for the warrior's
const SKILL_SND = { heavy: ['swing', 0.8], cleave: ['swing', 0.9], slam: ['rubble', 0.8, 0.38], leap: ['roll', 0.8], warcry: ['warcry', 1], whirl: ['swing', 1.1],
  bash: ['thunk', 0.9], wall: ['warcry', 0.8], riposte: ['warcry', 0.9], charge: ['roll', 0.9], unbreakable: ['warcry', 0.7], execute: ['swing', 0.7], berserk: ['warcry', 1.1],   // (the warrior's tree, 26 Nov 2026)
  fault: ['rubble', 1.1, 0.35], tremor: ['thump', 0.9, 0.45], roar: ['warcry', 0.75], rift: ['rubble', 0.8, 0.45], spires: ['crack', 0.8, 0.4], titan: ['swing', 0.6] };   // (Earthbreaker, 6 Dec 2026; the eruptions and the maul's crash sound with their 'quake' events)
function skillSound(e, v) {
  const A = ACTIVE[e.s]; if (!A || !v) return; const k = SKILL_SND[e.s], p = { x: v.x, z: v.z };
  if (k) { snd.play(k[0], p, { rate: k[1], at: k[2] || 0 }); if (e.s === 'slam') snd.play('thump', p, { at: 0.38 }); if (e.s === 'fault') snd.play('crack', p, { gain: 0.6, rate: 1.2, at: 0.38 }); if (e.s === 'tremor' || e.s === 'spires') snd.play('rubble', p, { gain: 0.6, at: 0.45 }); if (e.s === 'whirl') { snd.play('swing', p, { rate: 1.2, at: 0.25 }); snd.play('swing', p, { rate: 1.3, at: 0.5 }); } return; }
  const el = e.el || A.el;
  if (el === 'frost') { snd.play('icecast', p); snd.play('frost', p, { gain: 0.35 }); }   // a cold rush, with a faint chime
  else if (el === 'fire' || el === 'poison') snd.play(el, p);
  else if (el === 'lightning' && game.DARK) {   // (19 Nov 2026) power gathering, deeper for the bigger casts; the arrows loosed with the bow. The thunder comes with the strike (skill-fx.js)
    const deep = { rod: 1.05, orb: 0.85, storm: 0.7 }[e.s]; snd.play('charge', p, { rate: deep || 1.6, gain: deep ? 0.55 : 0.32 }); if (!deep) { snd.play('bow', p, { at: 0.2 }); snd.play('zap', p, { at: 0.22, gain: 0.35, rate: 1.4 }); } }
  else if (el === 'lightning') { snd.play('lightning', p, { gain: 0.7 }); snd.play('magic', p, { rate: 1.3, gain: 0.6 }); }
  else if (A.kind === 'multishot' || A.kind === 'barrage' || A.kind === 'pierce') { snd.play('bow', p); snd.play('arrow', p, { at: 0.08, rate: 1.1 }); }
  else snd.play('magic', p);
}
// town portals (shared/sim.js "Town portal"): drawn from the snapshot's list; T or the bar button opens one or takes you back
const townPortals = makeTownPortals(scene, shared.uTime);
let myTp = null, tpCasting = 0, lastTpFar = null, lastTps = [];   // your open portal ([owner, name, zone, x, z, home] of its town end, and its far end); seconds of cast left
const inTownWalls = () => myZone === 'tavern' || myZone === 'home' || (myZone === 'town' && me && me.x < 34.5 && Math.abs(me.z) < 34.5);
// a spot on the main map by name: its region, the town, or the wilds
const placeName = (x, z) => { if (x == null) return 'The Wilds'; if (x < 34.5 && Math.abs(z) < 34.5) return 'Ravenhold';
  let best = null, bd = 1.5; for (const r of REGIONS) { const d = Math.hypot(x - r.x, z - r.z) / r.r; if (d < bd) { bd = d; best = r; } } return best ? best.name : 'The Wilds'; };
function townPortalKey() {
  if (!net || !me || me.hp <= 0) return;
  if (myTp && myZone === 'town' && inTownWalls()) { net.send({ t: 'portal', id: 'tp-back' }); fx.clickAt(myTp.home[3], myTp.home[4], 0x6ab0ff); return; }   // back through it
  if (inTownWalls()) { notice('You are already in town'); return; }
  net.send({ t: 'townportal' });
}
const post = makePost(renderer, scene, camera);
post.setQuality(gfx);
let fxOn = true;
// a preset picked in the Help menu (src/ui/game-ui.js): the resolution, the effects and the frame rate change at once
// (and 'auto': back to the level Auto last reached)
function applyGfx() {
  renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); post.setQuality(gfx);
  if (sun.shadow.mapSize.x !== gfx.shadow) { sun.shadow.mapSize.set(gfx.shadow, gfx.shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; renderer.shadowMap.needsUpdate = true; }
  setSharp(!!gfx.sharp);
  dispatchEvent(new CustomEvent('rh-gfx-level', { detail: { mode: gfxMode, level: gfxKey, label: gfx.label } }));   // the Settings line shows it (game-ui.js)
}
addEventListener('rh-gfx', e => { const k = e.detail; if (k !== 'auto' && !GFX[k]) return; gfxMode = k; try { localStorage.setItem('rh-gfx', k); } catch {}
  if (k === 'auto') { let a = 'balanced'; try { const s = localStorage.getItem('rh-gfx-auto'); if (AUTO_LADDER.includes(s)) a = s; } catch {} gfxKey = a; autoQ.reset(AUTO_LADDER.indexOf(a)); } else gfxKey = k;
  gfx = GFX[gfxKey]; gpuScale.reset(); applyGfx(); });
const autoQ = makeAutoQuality({ ladder: AUTO_LADDER, fps: AUTO_LADDER.map(k => GFX[k].fps), start: Math.max(0, AUTO_LADDER.indexOf(gfxKey)),
  onChange(to, from, why) { if (gfxMode !== 'auto') return; gfxKey = to; gfx = GFX[to]; gpuScale.reset(); try { localStorage.setItem('rh-gfx-auto', to); } catch {} applyGfx(); console.info(`graphics: ${from} -> ${to} (${why})`); },
  report: r => { if (!net) return; net.send({ t: 'perf', v: 1, mode: gfxMode, ...r, ...(perfDevice && { dev: perfDevice }), zone: myZone }); perfDevice = null; } });
// what kind of machine (sent with the first report of each visit): the graphics chip's name where the browser tells it
let perfDevice = (() => { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), ua = navigator.userAgent;
  return { gpu: String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '').slice(0, 120), cores: navigator.hardwareConcurrency || null, mem: navigator.deviceMemory || null,
    dpr: +devicePixelRatio.toFixed(2), screen: [screen.width, screen.height], win: [innerWidth, innerHeight], timer: !!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    browser: (ua.match(/(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/) || [])[0]?.replace('Version', 'Safari') || 'other', os: /Mac OS X/.test(ua) ? 'mac' : /Windows/.test(ua) ? 'windows' : /Android/.test(ua) ? 'android' : /iPhone|iPad/.test(ua) ? 'ios' : /Linux/.test(ua) ? 'linux' : 'other' }; })();

// lights
const sun = new THREE.DirectionalLight(THEME.day.sun, THEME.day.sunI);
sun.castShadow = true; sun.shadow.mapSize.set(gfx.shadow, gfx.shadow); setSharp(!!gfx.sharp);
Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });
// The sun's shadow covers only what the camera shows (fitSunShadow, every frame), not a fixed 68 m square: about a
// fifth of the area, so far fewer objects are drawn into it, and a 2048 map is as sharp as the old 4096 one (PERFORMANCE.md).
// Shadows fall along the light, so in the light's own x/y every caster sits on the spot it shades: the box only has
// to cover the visible ground (and what stands on it) as seen from the sun.
const SH = { margin: 3, step: 2, max: 40, size: 2048, corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]], heights: [0, 5],
  m: new THREE.Matrix4(), r: new THREE.Vector3(), u: new THREE.Vector3(), f: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(),
  up: new THREE.Vector3(0, 1, 0), zero: new THREE.Vector3(), box: [0, 0, 0, 0] };
function fitSunShadow(focus, off) {
  SH.m.lookAt(off, SH.zero, SH.up).extractBasis(SH.r, SH.u, SH.f);   // the shadow camera's own axes
  camera.updateMatrixWorld();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [cx, cy] of SH.corners) {
    SH.a.set(cx, cy, -1).unproject(camera); SH.b.set(cx, cy, 1).unproject(camera);
    for (const h of SH.heights) {
      const dy = SH.a.y - SH.b.y, t = dy > 1e-4 ? Math.min(1, Math.max(0, (SH.a.y - h) / dy)) : 1;   // where the corner's ray meets height h
      const px = SH.a.x + (SH.b.x - SH.a.x) * t - focus.x, py = SH.a.y + (SH.b.y - SH.a.y) * t, pz = SH.a.z + (SH.b.z - SH.a.z) * t - focus.z;
      const lx = px * SH.r.x + py * SH.r.y + pz * SH.r.z, ly = px * SH.u.x + py * SH.u.y + pz * SH.u.z;
      x0 = Math.min(x0, lx); x1 = Math.max(x1, lx); y0 = Math.min(y0, ly); y1 = Math.max(y1, ly);
    }
  }
  // whole steps, so the box only changes while zooming (a changing box would make shadow edges crawl)
  const q = (v, dir) => Math.max(-SH.max, Math.min(SH.max, (dir < 0 ? Math.floor : Math.ceil)((v + dir * SH.margin) / SH.step) * SH.step));
  const L = q(x0, -1), R = q(x1, 1), B = q(y0, -1), T = q(y1, 1), c = sun.shadow.camera;
  if (L !== SH.box[0] || R !== SH.box[1] || B !== SH.box[2] || T !== SH.box[3]) {
    SH.box = [L, R, B, T]; c.left = L; c.right = R; c.bottom = B; c.top = T; c.updateProjectionMatrix();
  }
  // move in whole shadow texels across the light's view, so edges stay still while the hero walks
  const tx = (R - L) / SH.size, ty = (T - B) / SH.size, lx = focus.x * SH.r.x + focus.z * SH.r.z, ly = focus.x * SH.u.x + focus.z * SH.u.z;
  sun.target.position.set(focus.x, 0, focus.z).addScaledVector(SH.r, Math.round(lx / tx) * tx - lx).addScaledVector(SH.u, Math.round(ly / ty) * ty - ly);
  sun.position.copy(sun.target.position).add(off);
}
// the glacier's sun (19 Nov 2026): low and on the far side, so shadows stretch towards the camera where you can see them
// (the day's sun stands behind the camera there, and its shadows hid behind what cast them)
const ICE_SUN = new THREE.Vector3(-36, 23, -5);
const SUN_DAY = new THREE.Vector3(...THEME.sunDir), SUN_NIGHT = new THREE.Vector3(...(DARKHUD ? [24, 40, 14] : [26, 50, -18])), sunOff = new THREE.Vector3();
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = THEME.shadowRadius;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(THEME.day.hemiS, THEME.day.hemiG, THEME.day.hemiI); scene.add(hemi);
const fog = new THREE.Fog(THEME.day.fog, ...THEME.fogRange); scene.fog = fog;

// ------------------------------------------------------------------ NPCs (decorative + quest giver)
const npcs = []; const questNpcs = []; const vendorNpcs = [];
const NPC_LOOK = { barkeep: 'barkeep', sailor: 'sailor', sailor2: 'sailor2', merchant: 'merchant', noble: 'noble', woman: 'woman', smith: 'smith', guard: 'guard', harbour: 'harbour', lapidary: 'merchant', scribe: 'noble', glamourer: 'woman' };   // (scribe: the test book seller, 11 Dec 2026)   // (lapidary: the gem trader's code-built fallback, 23 Nov 2026)
// the Meshy figures of the quest people and the vendors (14 Nov 2026); everyone else keeps the code-built figure
const NPC_MODEL = { sentinel: 'sentinel', wend: 'harbourmaster', hale: 'captain_hale', aldous: 'aldous', hesk: 'tanner', fenn: 'fenn', tamsin: 'tamsin', corin: 'corin', smith: 'smith', herbalist: 'herbalist', ysolde: 'ysolde', bram: 'bram', orla: 'orla', jory: 'jory', lapidary: 'lapidary',
  haldane: 'labourer', marta: 'townswoman', gerrit: 'townsman', nan: 'townswoman', glamourer: 'townswoman' };   // (the outposts' and huts' people, 15 Dec 2026)   // (lapidary: Idony the gem trader, 23 Nov 2026)   // (the last four: the rebuilt questline's people, 18 Nov 2026)
// the stash chest in your house (17 Nov 2026; STASH.zone): an iron-bound chest, a bit larger than the ones in the wilds;
// clicked like a vendor, it opens your stash (game-ui renderStash). Built once, never opens or animates: it costs nothing per frame
{ const v = makeChest({ id: 'stash', zn: 'town', x: STASH.x, z: STASH.z, k: 'iron', r: STASH.r, o: false }); v.g.scale.setScalar(1.3); v.glint.visible = false; v.glow.visible = false;
  v.hit.userData.chest = null; v.hit.userData.vendor = STASH; world.home.add(v.g);
  const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(STASH.name)}</div>`; $('labels').appendChild(el);
  vendorNpcs.push({ V: { ...STASH, labelY: 1.35 }, c: null, hit: v.hit, el }); }
// the bounty board by the east gate (26 Nov 2026; shared/bounty.js): the board itself is in the town's batch (src/render/world.js); this is what you click, and its label
{ const B = VENDORS.find(v => v.kind === 'board'); if (B) {
  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.9, 2.6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(B.x, 1.45, B.z); hit.userData.vendor = B; world.town.add(hit);
  const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(B.name)}</div>`; $('labels').appendChild(el);
  vendorNpcs.push({ V: { ...B, labelY: 2.95 }, c: null, hit, el }); } }
// the waystones (15 Dec 2026; shared/waystones.js): a tapered standing stone and a rune that glows once you have lit it. Shared
// geometry and two materials for all four; no lights. Clicked like a vendor: it opens the travel window (game-ui renderWays)
const wayViews = [];
{ const gS = new THREE.CylinderGeometry(0.32, 0.55, 2.3, 5), gR = new THREE.PlaneGeometry(0.42, 0.9), gB = new THREE.CylinderGeometry(0.9, 1.05, 0.22, 7);
  const mS = new THREE.MeshStandardMaterial({ color: 0x5a5852, roughness: 0.95 }), mOn = new THREE.MeshBasicMaterial({ color: 0x4f8fd8, transparent: true, opacity: 0.8 }), mOff = new THREE.MeshBasicMaterial({ color: 0x2c2b29 });
  for (const W of WAYSTONES) {
    const g = new THREE.Group(); g.position.set(W.x, 0, W.z); g.rotation.y = W.rot;
    const base = new THREE.Mesh(gB, mS); base.position.y = 0.11; const st = new THREE.Mesh(gS, mS); st.position.y = 1.37; st.castShadow = true;
    const rune = new THREE.Mesh(gR, mOff); rune.position.set(0, 1.5, 0.47); rune.rotation.x = -0.1; g.add(base, st, rune); world.town.add(g);
    const V = { id: 'way:' + W.id, kind: 'way', name: W.name, x: W.x, z: W.z, w: W.id, labelY: 2.85 };
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.3; g.add(hit); hit.userData.vendor = V;
    const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(W.name)}</div>`; $('labels').appendChild(el);
    vendorNpcs.push({ V, c: null, hit, el }); wayViews.push({ W, rune, on: null });
  }
  // a lit stone's rune: checked when your snapshot changes (cheap: four stones)
  var syncWays = me => { const lit = litWays(me); for (const v of wayViews) { const on = lit.includes(v.W); if (on !== v.on) { v.on = on; v.rune.material = on ? mOn : mOff; } } };
}
const npcModels = [];   // { c, n, V, rot }: those with a Meshy figure (they talk while you speak to them; Oswin hammers at his anvil)
for (const n of NPCS) {
  const V0 = VENDORS.find(v => v.npc === n.look && Math.hypot(v.x - n.x, v.z - n.z) < 1.5), mid = n.zone === 'town' ? NPC_MODEL[n.id || V0?.id] : null;
  const mc = mid && THEME.id === 'dark' && THEME.useModels !== false ? modelCharacter(mid, mid === 'smith' ? { hold: 'hammer' } : {}) : null;
  const c = mc || mkChar(NPC_LOOK[n.look]); c.root.position.set(n.x, 0, n.z);
  if (mc) npcModels.push({ c, n, V: V0, rot: n.rot }); c.root.rotation.y = n.rot; c.setSit(n.pose === 'sit');
  c.state.phase = Math.random() * 10; (world[n.zone] || world.tavern).add(c.root); npcs.push(c);
  const V = VENDORS.find(v => v.npc === n.look && Math.hypot(v.x - n.x, v.z - n.z) < 1.5);
  if (V) {
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.1, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1; c.root.add(hit); hit.userData.vendor = V;
    const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(V.name)}</div>`; $('labels').appendChild(el);
    vendorNpcs.push({ V, c, hit, el });
  }
  if (n.id) { // a quest NPC: talkable, with a beam whenever they have something for you
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.1, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1; c.root.add(hit);
    const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(n.name)}</div>`; $('labels').appendChild(el);
    // quest light beam
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 26, 24, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: shared.uTime },
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform float uTime; varying vec2 vUv; varying vec3 vN, vV; void main(){ float edge = pow(1.0 - abs(dot(vN, vV)), 1.5); float core = 1.0 - edge; float h = vUv.y; float a = (core * 0.22 + 0.12) * pow(1.0 - h, 1.4) * smoothstep(0.0, 0.12, h) * smoothstep(0.0, 0.03, h); a *= 0.8 + 0.2 * sin(uTime * 2.0 + h * 20.0); gl_FragColor = vec4(vec3(1.0, 0.75, 0.3) * a * 1.2, a); }' }));
    beam.position.set(n.x, 13, n.z); world.town.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.9, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.set(n.x, 0.05, n.z); world.town.add(ring);
    hit.userData.npc = n;
    questNpcs.push({ n, c, hit, el, beam, ring });
  }
}
// townsfolk walking about the town, going about their day (src/render/townsfolk.js): only the Meshy townsfolk that exist
// (the code-built figures are too heavy to have walking about: see townsfolk.js)
const folk = THEME.id === 'dark' && THEME.useModels !== false ? createTownsfolk({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }), count: 9 }) : null;
// the farm's workers (src/render/farmfolk.js; 9 Dec 2026): five people at work on Haldane Farm and at the woodcutter's camp
const farmFolk = THEME.id === 'dark' && THEME.useModels !== false ? createFarmfolk({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }) }) : null;
// deer, crows and fireflies in the wilds (src/render/wildlife.js; 9 Dec 2026), decoration only
const wildlife = THEME.id === 'dark' && THEME.useModels !== false ? createWildlife({ parent: world.town, make: model => modelCharacter(model, { strideFit: true }) }) : null;
if (wildlife) (scene.userData.noAO ||= []).push(...wildlife.noAO);

// ------------------------------------------------------------------ entity views
const ents = new Map(); let myId = null, me = null, myZone = 'town', myKey = null;
const labels = $('labels');
// nameplate height, click radius and click height per enemy type (animals are low and long)
const LEAP_P = new THREE.Vector3();   // scratch: where a vaulting archer is in the air
const BODY = { candle_wraith: [3.1, 0.75, 2.8], rift_stone: [3.0, 1.3, 2.2], crystal_matron: [3.6, 1.0, 3.4], bridge_warden: [3.9, 1.1, 3.6], pale_herald: [2.4, 0.6, 2.3], crystal_pillar: [3.0, 0.75, 2.6], ice_golem: [3.0, 0.8, 2.8], shard_golem: [2.0, 0.55, 1.6], frost_colossus: [5.2, 1.7, 4.6], cave_wolf: [1.3, 0.6, 1.05], cultist: [2.05, 0.55, 2], brute: [2.8, 0.75, 2.7], hollow_king: [4.4, 1.6, 3.6], default: [2.05, 0.55, 2], captain: [2.3, 0.6, 2.2], wolf: [1.2, 0.6, 1.0], wolf_black: [1.25, 0.6, 1.05], dire_wolf: [1.6, 0.75, 1.3], pack_leader: [1.8, 0.8, 1.45],
  bear: [1.85, 0.9, 1.5], bear_black: [1.85, 0.9, 1.5], cave_bear: [2.35, 1.1, 1.9],
  blight_wolf: [1.35, 0.65, 1.1], frost_wolf: [1.4, 0.68, 1.15], ash_bear: [2.0, 0.95, 1.6], storm_bear: [2.6, 1.2, 2.1], warlord: [2.6, 0.7, 2.5] };
function makeView(d) {
  const look = d.k === 'player' ? (FAN ? 'hero' : (d.cls || 'warrior')) + (d.lk || 0) : d.k === 'escort' ? d.lk : d.k;
  const c = (d.k === 'crystal_pillar' ? pillarView() : d.k === 'rift_stone' ? riftView(d.zn, fx) : THEME.useModels === false || d.k === 'player' || d.k === 'escort' ? null : modelCharacter(d.k)) || mkChar(look); actors.add(c.root);
  const [, hr, hh] = BODY[d.k] || BODY.default;
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, hh, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = hh / 2; c.root.add(hit);
  const el = document.createElement('div'); el.className = 'lbl ' + (d.k === 'player' ? (d.id === myId ? 'me friend' : 'friend') : d.k === 'escort' ? 'friend escort' : 'enemy');
  el.innerHTML = `<div class="nm"></div><div class="hp"><i></i></div>`; labels.appendChild(el);
  const v = { d, c, hit, el, nm: el.querySelector('.nm'), hpb: el.querySelector('.hp i'), hpw: el.querySelector('.hp'), x: d.x, z: d.z, rot: d.r, tx: d.x, tz: d.z, trot: d.r, bubble: null, zone: d.zn, stepT: 0 };
  if (c.rift) { el.classList.add('rift'); el.style.setProperty('--rift', '#' + (RIFT_COLOUR[d.zn] || RIFT_COLOUR.town).toString(16).padStart(6, '0')); }
  hit.userData.view = v; c.root.position.set(d.x, 0, d.z);
  return v;
}
const SHIELD = { geo: new THREE.IcosahedronGeometry(1.75, 1), mat: new THREE.MeshBasicMaterial({ color: 0xb890ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, wireframe: false }) };
const ARMOUR = { geo: new THREE.IcosahedronGeometry(1.7, 0), mat: new THREE.MeshStandardMaterial({ color: 0xbfe8ff, emissive: 0x2a6a9a, emissiveIntensity: 0.8, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.35, flatShading: true, depthWrite: false }) };
// the Colossus's icicles: a few cones drop from above onto the red circles just before the ice lands (shared shape and material)
const ICICLE = { geo: new THREE.ConeGeometry(0.4, 2.4, 6).rotateX(Math.PI).translate(0, 1.2, 0), mat: new THREE.MeshStandardMaterial({ color: 0xd8f2ff, emissive: 0x2a6a9a, emissiveIntensity: 0.6, roughness: 0.1, flatShading: true }), live: [] };
// the Rime Casters' ice shards in flight (the server moves them; this draws them on the same line, at the same speed)
const SHOT = { geo: new THREE.OctahedronGeometry(0.22, 0).scale(0.6, 0.6, 2.2), live: new Map(),
  // a Bone Archer's arrow (9 Dec 2026): a thin shaft along z, its point forward; one shared shape and material
  arrowGeo: mergeGeometries([new THREE.CylinderGeometry(0.018, 0.018, 0.85, 4).rotateX(Math.PI / 2), new THREE.ConeGeometry(0.045, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.49)]),
  arrowMat: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.8 }) };
function tickShots(dt) { for (const [sid, q] of SHOT.live) { q.t -= dt; q.m.position.x += q.vx * dt; q.m.position.z += q.vz * dt; if (q.t <= 0) { scene.remove(q.m); SHOT.live.delete(sid); } } }
function dropIcicle(x, z, land) { const m = new THREE.Mesh(ICICLE.geo, ICICLE.mat); m.position.set(x, 14, z); m.visible = false; scene.add(m); ICICLE.live.push({ m, t: -land, x, z }); }
function tickIcicles(dt) {
  for (let i = ICICLE.live.length - 1; i >= 0; i--) { const I = ICICLE.live[i]; I.t += dt; if (I.t < -0.3) continue;
    I.m.visible = true; I.m.position.y = Math.max(0, 14 * (-I.t / 0.3));
    if (I.t >= 0) { scene.remove(I.m); ICICLE.live.splice(i, 1); fx.shatter(new THREE.Vector3(I.x, 0, I.z), 0.55); } }
}
const d2label = k => (BODY[k] || BODY.default)[0];
function removeView(v) { v.c.root.removeFromParent(); v.ice?.userData.dispose?.(); v.el.remove(); v.bubble?.el.remove(); v.hit.geometry.dispose(); v.hit.material.dispose(); if (v.d.k !== 'player') v.c.dispose?.(); }   // free what the view made (dungeon copies bring new creatures every run)

// ------------------------------------------------------------------ game UI, loot, skills
const ui = createGameUI({ send: m => net?.send(m), getSocial: () => ({ myCh, chList, chCap, party: myParty, myId, nearby: nearbyPlayers(), friends: myFriends }), getMe: () => { const d = ents.get(myId)?.d; return d ? { name: d.n, look: (FAN ? 'hero' : (d.cls || 'warrior')) + (d.lk || 0) } : null; } });
const noticeEl = Object.assign(document.createElement('div'), { className: 'notice' }); document.body.appendChild(noticeEl);
function notice(msg) { noticeEl.textContent = msg; noticeEl.style.opacity = 1; clearTimeout(notice.h); notice.h = setTimeout(() => noticeEl.style.opacity = 0, 1400); }
const handPos = v => { const p = new THREE.Vector3(); v.c.muzzle.getWorldPosition(p); if (p.y < 0.5 || !isFinite(p.y)) p.set(v.x + Math.sin(v.rot) * 0.5, 1.4, v.z + Math.cos(v.rot) * 0.5); return p; };

    // Alt held
   // salvage materials on the ground



const floats = [];
// floating numbers. Your hits (19 Nov 2026, combat feel; m = { key: the target, amt, crit }): they arc away to one side, a
// crit pops out big and gold, and quick hits on one target add into one number that pops again (POP) as it grows
const POP = [{ transform: 'translate(-50%, -50%) scale(1.35)' }, { transform: 'translate(-50%, -50%) scale(1)' }], POP_BIG = [{ transform: 'translate(-50%, -50%) scale(1.9)' }, { transform: 'translate(-50%, -50%) scale(1)' }];
function floatText(pos, text, cls, m) {
  if (m) { const f = floats.find(q => q.key === m.key && q.t < 0.45);
    if (f) { f.sum += m.amt; if (m.crit && !f.crit) { f.crit = true; f.el.className = 'float crit'; } f.el.textContent = f.sum + (f.crit ? '!' : ''); f.t = Math.min(f.t, 0.12); f.el.animate?.(m.crit ? POP_BIG : POP, 170); return; } }
  const el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text; labels.appendChild(el);
  floats.push({ el, pos: pos.clone(), t: 0, dx: m ? (Math.random() < 0.5 ? -1 : 1) * (28 + Math.random() * 22) : (Math.random() - 0.5) * 30, key: m?.key, sum: m?.amt || 0, crit: !!m?.crit, arc: !!m });
  if (/\bcrit\b/.test(cls)) el.animate?.(POP_BIG, 230);
}
function toast(text, ms = 2400) { const t = $('toast'); t.innerHTML = text; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, ms); }

// ------------------------------------------------------------------ quests (shared/quests.js; the server tracks progress and pays rewards)
const meQ = () => ui.state.me || { level: 1, quests: {}, qstate: {} };
// the quest you track from the journal (Track quest, 18 Nov 2026): first in the tracker with a pin; kept in this browser
// (var and a function: the front page's dashboard builds its quest card with questRows before these lines run)
var trackedQ;
function getTracked() { if (trackedQ === undefined) try { trackedQ = localStorage.getItem('rh-qtrack') || null; } catch { trackedQ = null; } return trackedQ; }
function setTracked(id) { trackedQ = id || null; try { if (trackedQ) localStorage.setItem('rh-qtrack', trackedQ); else localStorage.removeItem('rh-qtrack'); } catch {} renderQuest(); }
function npcName(id) { return QUEST_NPCS[id]?.name || id; }
// the controls tutorial (18 Nov 2026): when a quest step is waiting for one of these, tell the server you've done it
// ('hold' to walk, 'zoom', 'turn' the camera, open the 'map' or 'journal'); at most once a second and a half each
const tutSent = {};
function tut(k) {
  const now = performance.now(); if (!net || (tutSent[k] && now - tutSent[k] < 1500)) return;
  const m = meQ(); for (const id in m.qstate || {}) { const s = stepOf(m, id); if (s?.type === 'tut' && s.k === k) { tutSent[k] = now; net.send({ t: 'tut', k }); return; } }
}   // a declaration: the landing page may render quests before this line runs
// what the tracker asks you to do: kill and collect steps are written as results in the quest data
// ("Cave Bear slain", "Wolf Pelts gathered"), so turn them into the task; other steps already are one
function trackerTask(step) {
  if (step.type === 'kill' && !step.kinds) return 'Kill monsters';
  if (step.type === 'kill') return 'Kill ' + step.text.replace(/\s+slain\b/i, '');
  if (step.type === 'loot') return 'Collect ' + step.text.replace(/\s+(gathered|taken|collected)\b/i, '');
  return step.text;
}
// the tracker: every quest under way, its current step and count, and the tutorial hint
// the quests in hand as rows { title, task, count, hint, done } (the tracker and the dashboard's quest card)
function questRows(m, all = false) {
  const rows = [], D = m.dg;   // in the Hollow Deep: its objective comes first
  if (D && D.dk === 'glacier') {   // Frostfang Glacier: objectives, one at a time (milestone 1: the braziers, then the Colossus)
    const lit = (D.br || []).filter(Boolean).length, of = (D.br || []).length || 3;
    const open = D.open || [], ru = D.ru || 0, left = GLACIER.minis.filter(M => !D.mini?.[M.id]);
    if (D.ph === 'done') rows.push({ title: GLACIER.name, task: 'The glacier is quiet', count: '✓', hint: 'Take the treasure, then step into the golden portal where he fell (or leave by the Ice Gate).', done: true });
    else {
      if (!open.includes('icewall')) rows.push({ title: GLACIER.name, task: 'Light the braziers', count: `${lit}/${of}`, hint: 'Press F beside one, or hit it with a fire skill. Together they melt the Ice Wall.' });
      if (!open.includes('colossus')) rows.push({ title: open.includes('icewall') ? GLACIER.name : '', task: 'Frost Runes', count: `${ru}/${GLACIER.minis.length}`,
        hint: left.length ? 'Guardians: ' + left.map(M => `${ENEMY[M.kind].name.replace(/^The /, 'the ')} (${M.where})`).join(', ') + '.' : 'Pick up the Frost Runes the guardians dropped.' });
      else rows.push({ title: GLACIER.name, task: 'Defeat the Glacial Colossus', count: '', hint: !D.bp ? 'The Colossus Seal is broken. He waits in his hall, north-east.' : D.bp === 1 ? 'Step out of the red circles: icicles fall.' : D.bp === 2 ? (D.ba ? 'Ice armour: lead him past one of the burning braziers in his hall.' : 'His armour is broken: hit him hard before it forms again.') : 'Whiteout: keep moving, and kill the golems that come.' });
    }
  }
  else if (D) { const DG = DUNGEONS[D.dk] || CAVE, cave = DG.theme !== 'ice', boss = ENEMY[DG.boss?.kind]?.name || 'the boss';
    rows.push({ title: DG.name, task: D.ph === 'clear' ? (cave ? 'Kill all the monsters in the cave' : 'Kill every creature here') : D.ph === 'boss' ? `Defeat ${boss}` : `${DG.key === 'cave' ? 'The cave' : DG.name} is cleared`, count: D.ph === 'clear' ? `${D.k}/${D.n}` : D.ph === 'boss' ? '' : '✓', hint: D.ph === 'boss' ? 'He waits in the deepest chamber.' : D.ph === 'clear' ? '' : `Take the treasure, then step into the golden portal where he fell (or leave by the ${cave ? 'cave mouth' : 'way you came in'}).`, done: D.ph === 'done' }); }
  const tq = getTracked();
  // (15 Dec 2026) the tracked quest first, then the main story's mission, then the side missions; between story missions, where the story goes next
  const order = [...MAIN, ...SIDE.filter(id => !QUESTS[id].deed)];
  let mainRow = false;
  for (const id of tq && ACT1.includes(tq) ? [tq, ...order.filter(x => x !== tq)] : order) {
    const Q = QUESTS[id], st = questState(m, id); if (st !== 'active' && st !== 'ready') continue; if (Q.main) mainRow = true;
    if (Q.deed) {
      rows.push(deedRow(m, id, true));
      continue;
    }
    if (st === 'ready') { rows.push({ title: Q.title, task: `Return to ${npcName(Q.to)}`, count: '✓', done: true, pin: id === tq, main: !!Q.main }); continue; }
    const step = stepOf(m, id), n = m.qstate[id].n, goal = stepGoal(step);
    const counted = goal > 1 || step.type === 'kill' || step.type === 'loot';
    const hint = step.type === 'arms' ? armsProgressText(m) : step.hint || '';
    rows.push({ title: Q.title, task: trackerTask(step), count: counted ? `${Math.min(n, goal)}/${goal}` : '', hint, pin: id === tq, main: !!Q.main });
  }
  { const nm = !mainRow && nextMain(m), Q = nm && QUESTS[nm];
    if (Q && !Q.auto) { const st = questState(m, nm), prev = MAIN[MAIN.indexOf(nm) - 1];
      rows.unshift({ title: Q.title, task: st === 'offer' ? `Speak with ${npcName(Q.from)}` : `Reach level ${Q.level} to go on with the story`, hint: (prev && m.quests?.[prev] && QUESTS[prev].next) || '', main: true }); } }
  for (const c of m.bounty?.taken || []) rows.push({ title: 'Contract: ' + c.title, task: c.done ? 'Fulfilled: claim it at the Bounty Board' : contractText(c), count: c.done ? '✓' : c.t === 'hunt' ? '' : `${c.got || 0}/${c.n}`, done: !!c.done });   // the bounty board's contracts (26 Nov 2026)
  const deeds = SIDE.filter(id => QUESTS[id].deed && id !== tq && questState(m, id) === 'active');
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
document.addEventListener('pointerover', e => {
  const card = e.target.closest?.('.qr-item[data-rq]'); if (!card || card.contains(e.relatedTarget)) return;
  ui.showItemTip(questRewardItem(meQ(), card.dataset.rq, +card.dataset.ri), e, 'reward');
});
document.addEventListener('pointermove', e => { if (e.target.closest?.('.qr-item[data-rq]')) ui.placeTip(e); });
document.addEventListener('pointerout', e => { const card = e.target.closest?.('.qr-item[data-rq]'); if (card && !card.contains(e.relatedTarget)) ui.hideTip(); });
// the quest journal (J); its button and tracker click are set up with the world map below
ui.state.onTownPortal = () => townPortalKey();
// spoken NPC dialogue (Dark fantasy, 18 Nov 2026; src/audio/voice.js)
const voice = DARK_UI ? createVoices({ snd }) : null;
// creature names: Settings → Names (src/ui/game-ui.js); 'all' shows every creature near you
const SHOW_NAMES = { all: false }; try { SHOW_NAMES.all = localStorage.getItem('rh-names') === 'all'; } catch {}
addEventListener('rh-names', e => { SHOW_NAMES.all = e.detail === 'all'; });
// sound-effects and music volume, each on its own (17 Dec 2026), in the Help line (H); remembered in this browser
{ const help = ui.settingsEl || document.querySelector('.help');   // Dark fantasy: in the Esc menu's Settings
  if (help && !help.querySelector('.snd-ctl')) {
    help.insertAdjacentHTML('beforeend', `<span class="snd-ctl"><em>· Effects</em><input type="range" min="0" max="100" data-k="fx" value="${Math.round(snd.vol.fx * 100)}"><em>Music</em><input type="range" min="0" max="100" data-k="music" value="${Math.round(snd.vol.music * 100)}">${voice ? `<em><label class="vo-on"><input type="checkbox" data-voices ${voice.on ? 'checked' : ''}> Voices</label></em><input type="range" min="0" max="100" data-k="voice" value="${Math.round(snd.vol.voice * 100)}">` : ''}</span>`);
    help.querySelectorAll('.snd-ctl input[type=range]').forEach(r => r.addEventListener('input', () => { snd.unlock(); if (r.dataset.k === 'voice') voice?.setVolume(r.value / 100); else snd.setVolume(r.dataset.k, r.value / 100); }));
    help.querySelector('.snd-ctl input[data-voices]')?.addEventListener('change', e => voice?.setOn(e.target.checked));
  } }
ui.settingsEl?.append(createKeySettings());
// the Esc menu (Dark fantasy): Resume, Settings, Back to dashboard, Log out (src/ui/esc-menu.js)
const escMenu = DARK_UI ? createEscMenu({ settingsEl: ui.settingsEl, onLeaderboard: () => ui.toggle('standings'), onLeave: to => landing.leaveGame(to) }) : null;
const journal0 = createQuestJournal({ player: () => meQ(), potionIcon: icon, onShowMap: () => worldMap.open(), tracked: getTracked, onTrack: setTracked });
const journal = { ...journal0, open: id => { journal0.open(id); tut('journal'); }, toggle: () => { journal0.toggle(); if (journal0.isOpen()) tut('journal'); } };   // opening it counts for the tutorial
let dialogNpc = null;
// handing gear over for "An Empty Armoury": a part of the dialogue box (src/ui/armoury.js)
const armsDesk = createArmsDesk({
  getPlayer: meQ,
  send: message => net.send(message),
  tip: { show: (item, event) => ui.showItemTip(item, event, 'reward'), move: event => ui.placeTip(event), hide: () => ui.hideTip() },
  onComplete: () => openDialog(dialogNpc),
});
$('dlgX').onclick = () => { $('dialog').classList.remove('open'); dialogNpc = null; voice?.stop(); };   // its × (18 Nov 2026), like Farewell or Esc
// what someone says depends on what they have for you: a reward to hand over, something to tell you, work to offer, or small talk
function openDialog(n) {
  const m = meQ(), N = QUEST_NPCS[n.id], top = npcQuests(m, n.id)[0]; dialogNpc = n;
  $('dlgName').textContent = N.name; $('dlgPortrait').textContent = N.name.split(' ').pop()[0];
  const act = $('dlgActions'); const show = (text, buttons, extra = '', said = text) => { voice?.say(n.id, said); $('dlgText').textContent = text; $('dlgExtra').innerHTML = extra; act.innerHTML = ''; for (const [label, fn] of buttons) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; act.appendChild(b); } $('dialog').classList.add('open'); };
  const close = () => { $('dialog').classList.remove('open'); dialogNpc = null; voice?.stop(); };
  const lines = (list, last, extra) => { let i = 0; const step = () => i < list.length - 1 ? show(list[i++], [['Continue', step]]) : show(list[i], last, extra); step(); };
  if (!top) return show(N.idle, [['Farewell', close]]);
  const Q = QUESTS[top.id];
  const arms = npcQuests(m, n.id).find(q => q.kind === 'arms');
  const handOverArms = () => { show(QUESTS[arms.id].active, [['Farewell', close]]); $('dlgExtra').append(armsDesk.open()); };
  if (top.kind === 'arms') return handOverArms();
  // a story mission's turn-in ends with where the story goes next (15 Dec 2026, Q.next)
  if (top.kind === 'turnin') lines(Q.turnIn, [['Claim reward', () => { net.send({ t: 'quest', id: top.id }); close(); }]], rewardHtml(top.id, m, icon) + (Q.main && Q.next ? `<p class="dlg-next"><b>Next in the story:</b> ${esc(Q.next)}</p>` : ''));
  else if (top.kind === 'talk') lines(stepOf(m, top.id).say, [['Continue', () => { net.send({ t: 'talk', npc: n.id }); close(); }]]);
  // before you accept: what the quest asks of you, and what it pays
  else if (top.kind === 'offer') lines(Q.offer, [['Accept', () => { net.send({ t: 'questaccept', id: top.id }); close(); }], ...(arms ? [['Hand over arms', handOverArms]] : []), ['Not now', close]], `<div class="dlg-q"><div class="dlg-qt">${Q.title} <small>level ${Q.level}</small></div>${objectivesHtml(top.id)}${rewardHtml(top.id, m, icon)}</div>`);
  else { const step = stepOf(m, top.id), goal = stepGoal(step); show(Q.active + (goal > 1 ? ` (${Math.min(m.qstate[top.id].n, goal)}/${goal})` : ''), [['Farewell', close]], '', Q.active); }   // spoken without the count
}
// story text found in the world (an inscription, a journal page, a letter), read in the dialogue box like a page
function showLore(title, lines) {
  if (!lines?.length) return;
  $('dlgName').textContent = title; $('dlgPortrait').textContent = '✦';
  const act = $('dlgActions'); let i = 0; $('dialog').classList.add('open', 'lore');
  const close = () => $('dialog').classList.remove('open', 'lore');
  $('dlgExtra').innerHTML = '';
  const step = () => { $('dlgText').textContent = lines[i]; act.innerHTML = ''; const b = document.createElement('button'); b.textContent = ++i < lines.length ? 'Read on' : 'Close'; b.onclick = i < lines.length ? step : close; act.appendChild(b); };
  step();
}
// quest items lying in the world, for collect steps under way: a glowing crate, herb or book you click to pick up
const gatherViews = new Map(); let gatherTo = null;
const GATHER_MAT = { crate: new THREE.MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 }), herb: new THREE.MeshStandardMaterial({ color: 0xc8d8d0, emissive: 0x405a55, roughness: 0.4 }), book: new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.6 }) };
function makeGather(item, x, z, zone = 'town') {   // zone 'home': inside your house (Marsh's letter)
  const g = new THREE.Group(), kind = /moonwort/i.test(item) ? 'herb' : /ledger|letter/i.test(item) ? 'book' : 'crate';
  if (kind === 'crate') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), GATHER_MAT.crate); b.position.y = 0.2; b.rotation.y = 0.5; b.castShadow = true; g.add(b); }
  else if (kind === 'herb') for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 5), GATHER_MAT.herb); const a = i / 6 * 6.28; l.position.set(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); g.add(l); }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), GATHER_MAT.book); b.position.y = 0.05; b.rotation.y = 0.3; g.add(b); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = 0.04; g.add(ring);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.6; g.add(hit);
  g.position.set(x, 0, z); (zone === 'home' ? world.home : world.town).add(g);
  return { g, ring, hit, x, z, item, zn: zone };
}
function syncGather() {
  const m = meQ(), want = new Set();
  for (const id of Object.keys(m.qstate || {})) { const step = stepOf(m, id); if (step?.type !== 'collect') continue;
    step.spots.forEach(([x, z], i) => { if (m.qstate[id].got.includes(i)) return; const k = id + ':' + i; want.add(k);
      if (!gatherViews.has(k)) { const v = makeGather(step.item, x, z, step.zone || 'town'); v.q = id; v.i = i; v.hit.userData.gather = k; gatherViews.set(k, v); } }); }
  for (const [k, v] of gatherViews) if (!want.has(k)) { v.g.parent?.remove(v.g); gatherViews.delete(k); }
}

// ------------------------------------------------------------------ network
let net = null, online = 0, dgKey = 'null';
function dropView(id, v) { if (v.emb) { emitters.splice(emitters.indexOf(v.emb), 1); v.emb = null; } if (v.bemb) { emitters.splice(emitters.indexOf(v.bemb), 1); v.bemb = null; } removeView(v); ents.delete(id); }
// channels (14 Dec 2026, server/channels.js): which one you're in, and every open one with how many are in it
let myCh = 0, chList = [], chCap = 32, chSwitching = false, quietArrivals = true;   // (the players already in a channel you come into aren't each announced)
function onServerMsg(m) {
  if (m.t === 'channel') {   // moved to another channel: the old world's creatures, players, loot and chests all go; the new one's come with the next update
    chSwitching = true; quietArrivals = true; myCh = m.n; loadScreen.show('channel', { title: `Channel ${m.n}`, town: inTownWalls() });
    for (const [id, v] of ents) if (id !== myId) dropView(id, v);
    syncLoot([]); clearChests(); targetId = null; hover = null;
    log(`You are now in <b>channel ${m.n}</b>.`, 'sys'); dispatchEvent(new CustomEvent('rh-channels'));
  } else if (m.t === 'chdeny') { notice(m.msg); snd.ui('deny'); }
  // parties (server/parties.js): who's in yours, an invitation, a note, party chat
  else if (m.t === 'party') { myParty = m.p; partyUI.update(myParty); dispatchEvent(new CustomEvent('rh-channels')); }
  else if (m.t === 'pinvite') { partyUI.invite(m); snd.ui('click', { gain: 0.6, rate: 1.2 }); }
  else if (m.t === 'pnote') { log(esc(m.msg), 'sys party'); notice(m.msg); }
  else if (m.t === 'friends') { myFriends = m.list; dispatchEvent(new CustomEvent('rh-channels')); }   // server/friends.js
  else if (m.t === 'freq') { partyUI.invite(m, 'friend'); snd.ui('click', { gain: 0.6, rate: 1.2 }); }
  else if (m.t === 'fnote') { log(esc(m.msg), 'sys party'); notice(m.msg); }
  else if (m.t === 'whisper') {   // a private message, to you ([From X]) or the copy of yours ([To X]); /r answers the last one to you
    const inn = m.dir === 'in'; if (inn) { lastWhisper = { id: m.id, name: m.name }; snd.ui('click', { gain: 0.5, rate: 1.9 }); }
    log(`<b class="wh">[${inn ? 'From' : 'To'} ${esc(m.name)}]</b> ${esc(m.text)}`, 'chat whisper'); }
  else if (m.t === 'wnote') notice(m.msg);
  else if (m.t === 'ranks') ui.setRanking(m);
  else if (m.t === 'market') ui.setMarket(m);   // the market board's view (server/market.js)
  else if (m.t === 'mnote') { notice(m.msg); log(esc(m.msg), m.bad ? 'sys' : 'loot'); if (m.buy || m.sold) snd.ui('coins', { gain: 0.7, rate: m.sold ? 1.4 : 1.2 }); else if (m.bad) snd.ui('deny', { gain: 0.6 }); }
  else if (m.t === 'ping') { if (m.id !== myId) { addPing(m.x, m.z, myZone, m.name, false); snd.ui('click', { gain: 0.5, rate: 2.2 }); } }   // a party member's ping (server/parties.js)
  else if (m.t === 'pchat') { log(`<b class="${m.id === myId ? 'me' : ''}">[Party] ${esc(m.from)}:</b> ${esc(m.text)}`, 'chat pchat'); if (m.id !== myId) snd.ui('click', { gain: 0.35, rate: 1.6 }); }
}
let myParty = null, myFriends = null, lastWhisper = null;   // lastWhisper: who /r answers
// the party frames (top left) and an invitation's Accept / Decline (src/ui/social.js)
const partyUI = createPartyUI({ send: m => net?.send(m), viewOf: id => ents.get(id), myId: () => myId });
const playerBar = createPlayerBar({ send: m => net?.send(m), message: t => chatUI.openTo(t), viewOf: id => { const v = ents.get(id); return v && v.zone === myZone ? v : null; }, getSocial: () => ({ party: myParty, myId, friends: myFriends }) });
function trackEntryGear(view) {
  const outfit = view.d;
  const key = [outfit.wp, outfit.wq, outfit.wl, outfit.sh, outfit.sq, outfit.ar].join(':');
  if (view.entryGear?.key === key) return;

  const gear = { key, ready: false };
  view.entryGear = gear;
  equipmentReady(view.c, outfit).catch(() => false).then(ready => {
    if (ents.get(myId) !== view || view.entryGear !== gear || !enteringWorld()) return;
    gear.ready = ready;
    if (!ready) failEntry('Could not load your equipment. Please reload to try again.');
  });
}

function onSnap(s) {
  online = s.online;
  if (s.ch) { myCh = s.ch; if (chSwitching) { chSwitching = false; loadScreen.hide(); } }
  if (s.chs) { chList = s.chs; chCap = s.cap || chCap; dispatchEvent(new CustomEvent('rh-channels')); }
  const seen = new Set(), now = performance.now();
  for (let d of s.ents) {
    let v = ents.get(d.id);
    if (d.k == null) { if (!v) continue;
      if (v.d.k === 'player') d = d.f ? { ...v.d, x: d.x, z: d.z, zn: d.zn, hp: d.hp, f: 1, st: 'idle', tg: null } : { ...pickKeys(v.d, PLAYER_GEAR), ...d };   // another player: a far dot, or near without its unchanged look and gear (server.js, 14 Dec 2026)
      else { d.k = v.d.k; d.n = v.d.n; d.zn = v.d.zn; } }   // a creature we already have comes without its fixed details (server.js)
    seen.add(d.id);
    if (!v) { v = makeView(d); ents.set(d.id, v); if (d.k === 'player' && myId && d.id !== myId && !quietArrivals) log(`${esc(d.n)} has arrived in Ravenhold.`, 'sys'); }
    v.seenAt = now;
    const jumped = v.zone !== d.zn || Math.hypot(d.x - v.x, d.z - v.z) > 6;
    v.d = d; v.tx = d.x; v.tz = d.z; v.trot = d.r; v.zone = d.zn;
    if (jumped) { v.x = d.x; v.z = d.z; v.rot = d.r; }
    v.c.setDead(d.hp <= 0);
    if (DARK && d.k !== 'player' && d.k !== 'escort') {
      if (d.hp > 0) v.deathAt = null;
      else v.deathAt ??= performance.now();
    }
    if (d.k === 'player' && v.c.setGear) {
      v.c.setGear(d.wp, d.sh, d.wq, d.sq, d.wl);
      v.c.setArmour?.(d.ar);
      v.c.setGlints?.(d.glints);
      v.c.setStyle?.(d.wp === 'sword2' || d.wp === 'hammer' ? 'melee2' : 'melee1');
    }
    if (d.id === myId && enteringWorld()) trackEntryGear(v);
  }
  // (a far player's dot comes 4 times a second: it's kept between them)
  for (const [id, v] of ents) if (!seen.has(id) && !(v.d.f && now - (v.seenAt || 0) < 1500)) { if (v.d.k === 'player') log(`${esc(v.d.n)} has left.`, 'sys'); dropView(id, v); }
  me = ents.get(myId)?.d || null;
  if (me) quietArrivals = false;   // announced from the next update on (after the first one with you in it)
  if (s.me && JSON.stringify(s.me.dg ?? null) !== dgKey) { dgKey = JSON.stringify(s.me.dg ?? null); if (s.me.dg?.dk === 'glacier' && world.glacierObj) { world.glacierObj.set(s.me.dg, glacierFresh); glacierFresh = false; } if (s.me.dg) dgPhase = s.me.dg.ph; ui.state.me && (ui.state.me.dg = s.me.dg); setTimeout(renderQuest, 0); }   // the cave's objective changed
  if (s.me?.treeReset && !toast.treeNote) { toast.treeNote = 1; toast('The passive tree was rebuilt<br><small style="font-size:18px">every passive point is back: press P to spend them</small>', 6000); log('The passive tree was rebuilt: <b class="gold">all your passive points are back</b> to spend on the new tree (P).', 'quest'); }   // (a save from an older tree; once a session)
  if (s.me?.treq) { partyUI.invite(s.me.treq, 'trade'); snd.ui('click', { gain: 0.6, rate: 1.2 }); }   // "X would like to trade with you"
  if (s.me) { ui.update(s.me); if (s.me.flags) syncWays(ui.state.me); if (s.me.full && s.me.level) { if (s.me.level !== myLevel && myKey) touchChar(myKey, { level: s.me.level }); myLevel = s.me.level; } }
  if (s.me?.full) { renderQuest(); syncGather(); journal.render(); armsDesk.refresh(); } // after ui.update, so it reads the new quest state
  syncLoot(s.loot || []); if (s.chests) syncChests(s.chests);
  if (s.dp != null) { dayP = s.dp; dayAt = performance.now(); }
  const wo = s.me?.dg?.ho; townPortals.sync(wo ? [...(s.tps || []), [myId, 'The way out', myZone, wo[0], wo[1], 0, 1]] : s.tps, myZone, myId); lastTps = s.tps || [];   // after a dungeon's boss: its gold way out
  { const mine2 = (s.tps || []).filter(t => t[0] === myId); myTp = mine2.length ? { home: mine2.find(t => t[5]), far: mine2.find(t => !t[5]) } : null; if (myTp?.far) lastTpFar = myTp.far; }
  for (const e of s.ev) handleEvent(e);
}
const headPos = (v, h = 1.9) => new THREE.Vector3(v.x, h, v.z);
// the players near you that aren't in your party (the Social window's Invite list), nearest first
function nearbyPlayers() { const m = ents.get(myId), inParty = new Set((myParty?.members || []).map(x => x.id)), out = [];
  if (!m) return out; for (const v of ents.values()) if (v.d.k === 'player' && v.d.id !== myId && !inParty.has(v.d.id) && !v.d.f && v.zone === m.zone) out.push({ id: v.d.id, n: v.d.n, lv: v.d.lv, cls: v.d.cls, d: Math.hypot(v.x - m.x, v.z - m.z) });
  return out.sort((a, b) => a.d - b.d).slice(0, 8); }
const PLAYER_GEAR = ['k', 'n', 'lk', 'cls', 'wp', 'sh', 'wq', 'wl', 'sq', 'ar', 'pvp', 'zn', 'mhp', 'lv', 'bf', 'dt'], pickKeys = (o, ks) => { const r = {}; for (const k of ks) r[k] = o[k]; return r; };

function enterGame(o) {   // from the landing page: { name, cls, look, key (guest) | token + char | token + create }
  startJourney('enter');
  if (o.key) { myKey = o.key; touchChar(o.key, { last: Date.now() }); }
  net = connect({
    name: o.name, look: o.look | 0, cls: o.cls, key: o.key || null, token: o.token || null, char: o.char || null, create: o.create || null,
    onWelcome: (id, w) => { myId = id; landing.noteChar(w?.charId); ui.state.dev = !!w?.dev; if (!w?.dev) for (let i = vendorNpcs.length - 1; i >= 0; i--) { const vn = vendorNpcs[i]; if (vn.V.dev) { vn.c?.root.removeFromParent(); const k = npcs.indexOf(vn.c); if (k >= 0) npcs.splice(k, 1); vn.el.remove(); vendorNpcs.splice(i, 1); } } if (!w?.dev) for (let i = VENDORS.length - 1; i >= 0; i--) if (VENDORS[i].dev) VENDORS.splice(i, 1);   // (and off the world map)   // the scribe sells test books on a dev server only (shared/world.js)   // a dev server: Mira's shop lists her test stock of gems and sockets (shared/gems.js)
      // ?tp=x,z (and ?dg=key: into a fresh copy of that dungeon first): the map editor's "Play here" (dev servers only; others ignore it)
      const Q = new URLSearchParams(location.search), tp = /^(-?[\d.]+),(-?[\d.]+)$/.exec(Q.get('tp') || ''), dgq = /^[a-z][a-z0-9_]*$/.test(Q.get('dg') || '') ? Q.get('dg') : null;
      if (dgq) setTimeout(() => net.send({ t: 'dev', c: 'dungeon', k: dgq }), 300);
      if (tp) setTimeout(() => net.send({ t: 'dev', c: 'tp', x: +tp[1], z: +tp[2] }), dgq ? 2500 : 300);
      if (Q.get('kit') === 'gems') setTimeout(() => net.send({ t: 'dev', c: 'gemkit' }), 600);   // ?kit=gems (dev servers): every gem your class's skills can take, and sockets (30 Nov 2026)
      if (tp || dgq || Q.get('kit')) history.replaceState(null, '', location.pathname);
      if (w?.loaded) { if (myKey) touchChar(myKey, { name: w.name, cls: w.cls, level: w.level }); log(`Welcome back, <b>${esc(w.name)}</b>.`, 'sys'); return; }
      log(FAN ? 'Welcome to Ravenhold. Strange green light flickers beyond the east gate…' : 'Welcome to Ravenhold. The harbourmaster is looking for a sellsword…', 'sys'); },
    onSnap, onMsg: onServerMsg, onMode: (m, msg) => {
      $('netmode').textContent = m === 'online' ? 'multiplayer' : m === 'offline' ? 'offline (local sim)' : m === 'elsewhere' ? 'opened in another window' : m === 'refused' ? 'not allowed' : 'disconnected';
      if (m === 'refused') { alert(msg || 'Could not enter the game.'); location.reload(); }
      if (m === 'disconnected' || m === 'elsewhere') failEntry($('netmode').textContent);
    },
  });
}

// ------------------------------------------------------------------ input
const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let mouseIn = false;
let hover = null, holding = false, holdAt = 0, lastMoveSend = 0, targetId = null, shake = 0, kick = 0, talkTo = null;
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function pick() {
  ray.setFromCamera(mouse, camera);
  const hitMeshes = []; for (const v of ents.values()) if (v.d.k !== 'player' && v.d.k !== 'escort' && v.zone === myZone && v.d.hp > 0 && v.c.root.visible) hitMeshes.push(v.hit);   // (only what's on screen: hidden models keep old positions, see `actors`)
  if (ui.state.me?.pvp) for (const v of ents.values()) if (v.d.k === 'player' && v.d.id !== myId && v.d.pvp && v.zone === myZone && v.d.hp > 0 && v.c.root.visible) hitMeshes.push(v.hit);
  const h = ray.intersectObjects(hitMeshes, false)[0];
  if (h) return { kind: 'enemy', view: h.object.userData.view };
  { const pl = []; for (const v of ents.values()) if (v.d.k === 'player' && v.d.id !== myId && v.zone === myZone && v.d.hp > 0 && v.c.root.visible && !(ui.state.me?.pvp && v.d.pvp)) pl.push(v.hit);   // another player (not a foe): the bar at the top
    const ph = pl.length && ray.intersectObjects(pl, false)[0]; if (ph) return { kind: 'player', view: ph.object.userData.view }; }
  { const vh = ray.intersectObjects(vendorNpcs.filter(q => (q.V.zone || 'town') === myZone).map(q => q.hit), false)[0]; if (vh) return { kind: 'vendor', V: vh.object.userData.vendor }; }   // the vendors in town, the stash at home
  if (myZone === 'town') { const nh = ray.intersectObjects(questNpcs.map(q => q.hit), false)[0]; if (nh) return { kind: 'npc', n: nh.object.userData.npc }; }
  if (gatherViews.size) { const gh = ray.intersectObjects([...gatherViews.values()].filter(g => g.zn === myZone).map(g => g.hit), false)[0]; if (gh) return { kind: 'gather', k: gh.object.userData.gather }; }
  if (townPortals.size) { const th = ray.intersectObjects(townPortals.pickMeshes(), false)[0]; if (th) return { kind: 'tp', v: th.object.userData.tp }; }
  if (chestViews.size) { const hits = []; for (const v of chestViews.values()) if (v.zn === myZone && !v.open && v.g.visible) hits.push(v.hit); const ch = ray.intersectObjects(hits, false)[0]; if (ch) return { kind: 'chest', v: ch.object.userData.chest }; }
  if (myZone === 'glacier' && world.glacierObj) { const bz = world.glacierObj.braziers.filter(b => !b.lit), bh = ray.intersectObjects(bz.map(b => b.pick), false)[0]; if (bh) return { kind: 'brazier', i: bh.object.userData.brazier }; }   // an unlit brazier
  const pk = world.pickables.filter(p => PORTALS.find(q => q.id === p.id)?.zone === myZone);
  const ph = ray.intersectObjects(pk.map(p => p.mesh), false)[0];
  if (ph) return { kind: 'portal', p: pk.find(p => p.mesh === ph.object) };
  const g = new THREE.Vector3(); if (ray.ray.intersectPlane(groundPlane, g)) return { kind: 'ground', point: g };
  return null;
}
canvas.addEventListener('pointermove', e => { mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); mouseIn = true; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => {
  if (!net || !me) return; mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (e.altKey && e.button === 0) { ray.setFromCamera(mouse, camera); const g = new THREE.Vector3(); if (ray.ray.intersectPlane(groundPlane, g)) ping(g.x, g.z); return; }   // Alt-click: a ping for your party
  const p = pick(); if (!p) return;
  if (e.button === 2) { castBar('rmb', p); return; }
  if (e.button !== 0) return;
  talkTo = null; talkVendor = null; gatherTo = null;
  if (p.kind === 'enemy') { net.send({ t: 'attack', id: p.view.d.id }); targetId = p.view.d.id; fx.clickAt(p.view.x, p.view.z, 0xff6a4a); }
  else if (p.kind === 'player') { playerBar.show(p.view.d.id); fx.clickAt(p.view.x, p.view.z, 0x8ad0ff); }   // party, friend, trade (src/ui/social.js)
  else if (p.kind === 'vendor') { talkVendor = p.V; const a = Math.atan2(me.x - p.V.x, me.z - p.V.z); net.send({ t: 'move', x: p.V.x + Math.sin(a) * 1.6, z: p.V.z + Math.cos(a) * 1.6 }); fx.clickAt(p.V.x, p.V.z, 0xffd27a); }
  else if (p.kind === 'npc') { talkTo = p.n; const a = Math.atan2(me.x - p.n.x, me.z - p.n.z); net.send({ t: 'move', x: p.n.x + Math.sin(a) * 1.4, z: p.n.z + Math.cos(a) * 1.4 }); fx.clickAt(p.n.x, p.n.z, 0xffd27a); }
  else if (p.kind === 'gather') { const g = gatherViews.get(p.k); if (g) { gatherTo = p.k; net.send({ t: 'move', x: g.x, z: g.z }); fx.clickAt(g.x, g.z, 0xffd27a); } }
  else if (p.kind === 'tp' && p.v.dg) { net.send({ t: 'portal', id: 'dg-home' }); fx.clickAt(p.v.x, p.v.z, 0xffc060); }   // the dungeon's way out
  else if (p.kind === 'tp') { if (p.v.owner !== myId) notice(`${p.v.name}'s portal`); else { net.send({ t: 'portal', id: p.v.home ? 'tp-back' : 'tp-home' }); fx.clickAt(p.v.x, p.v.z, 0x6ab0ff); } }
  else if (p.kind === 'chest') { net.send({ t: 'chest', id: p.v.id }); fx.clickAt(p.v.x, p.v.z, 0xffd27a); }
  else if (p.kind === 'brazier') { net.send({ t: 'brazier', i: p.i }); const B = GLACIER.braziers[p.i]; fx.clickAt(B.x, B.z, 0xff9a4a); }
  else if (p.kind === 'portal') { net.send({ t: 'portal', id: p.p.id }); const wp = p.p.mesh.getWorldPosition(new THREE.Vector3()); fx.clickAt(wp.x, wp.z); }
  else { net.send({ t: 'move', x: p.point.x, z: p.point.z }); fx.clickAt(p.point.x, p.point.z); targetId = null; holding = true; lastMoveSend = holdAt = performance.now(); }
});
addEventListener('pointerup', () => holding = false);
// a map ping (Alt-click the ground or the world map; src/game/pings.js): shown at once here, and sent to your party
let pingTold = false;
function ping(x, z) {
  addPing(x, z, myZone, ents.get(myId)?.d.n || '', true); snd.ui('click', { gain: 0.5, rate: 2.2 });
  if (myParty) net?.send({ t: 'ping', x, z }); else if (!pingTold) { pingTold = true; notice('Only you see your pings until you join a party'); }
}
if (CAM_TURN.on) {
  canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });   // no auto-scroll on a middle click
  canvas.addEventListener('pointerdown', e => {
    if (e.button !== 1) return; e.preventDefault();
    const now = performance.now(); if (now - CAM_TURN.lastDown < 320) { CAM_TURN.outdoor = CAM_TURN.yaw0; CAM_TURN.tilt = CAM_TURN.pitch0; CAM_TURN.lastDown = 0; return; }   // double-click: the usual view
    CAM_TURN.lastDown = now; CAM_TURN.drag = { x: e.clientX, y: e.clientY, y0: CAM_TURN.outdoor, p0: CAM_TURN.tilt, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch {}
    document.body.classList.add('c-turn');
  });
  canvas.addEventListener('pointermove', e => { const d = CAM_TURN.drag; if (!d || e.pointerId !== d.id) return;
    CAM_TURN.outdoor = d.y0 - (e.clientX - d.x) * 0.006;   // a screen's width ≈ one and a half turns
    CAM_TURN.tilt = Math.min(CAM_TURN.pMax, Math.max(CAM_TURN.pMin, d.p0 + (e.clientY - d.y) * 0.004));   // drag down: more from above
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 60) tut('turn'); });
  const end = e => { if (CAM_TURN.drag?.id === e.pointerId) { CAM_TURN.drag = null; document.body.classList.remove('c-turn'); } };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
}
canvas.addEventListener('wheel', e => { zoomT = Math.min(CAM.zoomMax, Math.max(CAM.zoomMin, zoomT * (e.deltaY > 0 ? 0.9 : 1.1))); tut('zoom'); }, { passive: true });
// cast the skill bound to a bar key: enemy-targeted, ground-targeted or self-centred
function castBar(key, pk) {
  const s = ui.state.me?.bar?.[key]; if (!s) { ui.flash(key); notice('No skill on this slot — open Skills (K)'); return; }
  const A = ACTIVE[s], aim = aimOf(s); if (!A) return; pk = pk || pick(); ui.flash(key);
  if (aim === 'self') return net.send({ t: 'cast', s });
  if (aim === 'ground') { const pt = pk?.kind === 'enemy' ? { x: pk.view.x, z: pk.view.z } : pk?.point; if (pt) { net.send({ t: 'cast', s, x: pt.x, z: pt.z }); fx.clickAt(pt.x, pt.z, 0xffb060); } else net.send({ t: 'cast', s }); return; }   // nothing under the cursor: the server aims at the nearest enemy
  // the enemy under the cursor, else the current target if it's still alive here, else the nearest enemy in reach that is
  // fighting (18 Nov 2026, the user: never pick a calm one by itself; with none fighting, say so and do nothing)
  const live = v => v && v.d.hp > 0 && v.zone === myZone;
  let id = pk?.kind === 'enemy' ? pk.view.d.id : live(ents.get(targetId)) ? targetId : null;
  if (!id) { const reach = (ui.state.me?.stats?.range || 10) + 2; let bd = reach;
    for (const v of ents.values()) { if (!live(v) || !v.d.fg || v.d.k === 'player' || v.d.k === 'escort') continue; const d = Math.hypot(v.x - me.x, v.z - me.z); if (d < bd) { bd = d; id = v.d.id; } } }
  if (!id) { notice('No target'); return; }
  targetId = id; net.send({ t: 'cast', s, id });
}
const POTION_SLOTS = { q: 'hp', e: 'mp' };
function useSlot(slot) {
  const kind = POTION_SLOTS[slot];
  if (!kind) return castBar(slot);
  net.send({ t: 'potion', kind });
  ui.flash(slot);
}
const flashSlot = () => {};
let talkVendor = null, myLevel = 1;
function groundUnderMouse() { ray.setFromCamera(mouse, camera); const g = new THREE.Vector3(); return ray.ray.intersectPlane(groundPlane, g) ? g : null; }
let night = 0, nightT = 0;
document.addEventListener('click', e => { if (e.target.closest?.('button, .slot, .it, .hbm, .wm-f')) snd.ui('click'); }, true);
addEventListener('keydown', e => {
  if (!e.repeat && 'ikcpjmlIKCPJML'.includes(e.key) && e.key.length === 1 && net && document.activeElement?.tagName !== 'INPUT') snd.ui('page');
  const chat = $('chatin');
  if (document.activeElement === chat) {
    if (e.key === 'Enter') { const t = chat.value.trim(), to = chatUI.target(), pc = /^\/p(?:arty)?\s+(.+)/i.exec(t), wc = /^\/(?:w|whisper|msg|tell)\s+(.+)/i.exec(t), rc = /^\/r(?:eply)?\s+(.+)/i.exec(t);
      if (!t) {}
      else if (to) net?.send({ t: 'whisper', id: to.id, name: to.name, text: t });   // the line opened by Message: to that player only
      else if (pc) net?.send({ t: 'pchat', text: pc[1] });   // "/p words": party chat
      else if (wc) net?.send({ t: 'whisper', line: wc[1] });   // "/w Name words": a private message (server/whispers.js)
      else if (rc) { if (lastWhisper) net?.send({ t: 'whisper', id: lastWhisper.id, name: lastWhisper.name, text: rc[1] }); else notice('Nobody has sent you a private message yet'); }   // "/r words": answer the last one
      else net?.send({ t: 'chat', text: t });
      chatUI.close(); }
    else if (e.key === 'Escape') chatUI.close();
    return;
  }
  if (!net) return;
  if (e.target?.matches?.('input, textarea')) { if (e.key === 'Escape') e.target.blur(); return; } // typing in a UI field (inventory search) isn't a hotkey
  if (escMenu?.isOpen()) { if (e.key === 'Escape') escMenu.back(); return; }   // the Esc menu is up: only Esc (back out of Settings, then close)
  if (e.key === 'Escape' && worldMap.isOpen()) worldMap.close();
  else if (e.key === 'Escape' && journal.isOpen()) journal.close();
  else if (e.key === 'j' || e.key === 'J') journal.toggle();
  else if (e.key === 'm' || e.key === 'M') worldMap.toggle();
  else if (e.key === 'Escape') { if (dialogNpc) { $('dialog').classList.remove('open'); dialogNpc = null; voice?.stop(); } else if (escMenu && !ui.isOpen()) escMenu.open(); else ui.closeAll(); }   // nothing open: the Esc menu
  else if (e.key === 'Enter') { chatUI.open(); e.preventDefault(); }
  else if (slotForKey(e)) { useSlot(slotForKey(e)); e.preventDefault(); }
  else if (e.key === ' ') { const g = groundUnderMouse(); if (g) net.send({ t: 'roll', x: g.x, z: g.z }); ui.flash('space'); e.preventDefault(); }
  else if (e.key === 'i' || e.key === 'I' || e.key === 'c' || e.key === 'C') ui.toggle('inv');
  else if (e.key === 'k' || e.key === 'K') ui.toggle('skills');
  else if (e.key === 'p' || e.key === 'P') ui.toggle('passives');
  else if (e.key === 'l' || e.key === 'L') ui.toggle('standings');
  else if (e.key === 'g' || e.key === 'G') ui.toggle('social');   // parties, friends, channels
  else if (e.key === 't' || e.key === 'T') townPortalKey();
  else if ((e.key === 'f' || e.key === 'F') && !e.shiftKey) net?.send({ t: 'interact' });   // F: use what's beside you (a brazier in Frostfang Glacier)
  else if (!CYCLE && (e.key === 'n' || e.key === 'N')) nightT = nightT ? 0 : 1;
  else if (DARK_UI && (e.key === 'o' || e.key === 'O')) ui.togglePvp();
  else if (DARK_UI && (e.key === 'h' || e.key === 'H')) document.body.classList.toggle('help-open');
  else if ((e.key === 'o' || e.key === 'O') || (DARK_UI && (e.key === 'f' || e.key === 'F') && e.shiftKey)) { fxOn = !fxOn; toast(fxOn ? 'Post-FX on' : 'Post-FX off'); }
});
const fitView = () => { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); };
addEventListener('resize', fitView);
// a window moved to a screen of another scale (a Retina laptop and a 1× monitor) changes devicePixelRatio, which doesn't
// always come with a resize event
{ const watchScale = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { fitView(); watchScale(); }, { once: true }); watchScale(); }

const { DAY, CYCLE, sunFor, applyLighting } = createLighting(game);   // src/game/lighting.js
let dusk = 0, dayHour = 9, dayP = 0.375, dayAt = performance.now();
    // over the foot of the minimap (style.css .mm-time)

// ------------------------------------------------------------------ fading occluders (anything between camera and hero)
const _ray = new THREE.Ray(), _v = new THREE.Vector3(), _rc = new THREE.Raycaster(), _off = new THREE.Vector3();
function updateFades(dt, focus) {
  _off.copy(camera.position).sub(camTarget); const L = _off.length(); _off.normalize();
  for (const f of world.fadeables) {
    let target = 1;
    if (myZone === 'town' && focus) {
      for (const h of [0.3, 1.0, 1.8]) {
        _ray.origin.set(focus.x, h, focus.z).addScaledVector(_off, L); _ray.direction.copy(_off).negate();
        const hit = _ray.intersectBox(f.box, _v);
        if (hit && hit.distanceTo(_ray.origin) < L - 0.5) {
          _rc.ray.copy(_ray); _rc.far = L - 0.5;
          if (_rc.intersectObject(f.group, true).some(i => i.object.material.visible !== false)) { target = 0.22; break; }
        }
      }
    }
    f.opacity = damp(f.opacity, target, 10, dt);
    for (const m of f.mats) { const tr = f.opacity < 0.985; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = f.opacity; m.depthWrite = !tr; }
  }
}

const { mmc, drawMinimap, promptEl } = createMinimap(game);   // src/ui/minimap.js
 function updatePrompt() {
  const G2 = myZone === 'glacier' && me?.hp > 0 && world.glacierObj;
  promptEl.classList.toggle('on', !!G2 && G2.braziers.some((b, i) => !b.lit && Math.hypot(GLACIER.braziers[i].x - me.x, GLACIER.braziers[i].z - me.z) < 2.6));
}
let questGoals = [], glacierFresh = true, shieldHintAt = 0, riftHint = false;
// the whiteout (the Colossus's last phase): the snow closes in round you for a few seconds, and blows harder
const whiteEl = Object.assign(document.createElement('div'), { className: 'whiteout' }); canvas.after(whiteEl);   // over the world, under the HUD
function whiteout(sec) {
  whiteEl.classList.add('on'); notice('Whiteout!');
  const snow = emitters.filter(q => q.zone === 'glacier' && (q.type === 'snow' || q.type === 'gust')); snow.forEach(q => { q.base ??= q.rate; q.rate = q.base * 3; });
  setTimeout(() => { whiteEl.classList.remove('on'); snow.forEach(q => { q.rate = q.base; }); }, sec * 1000);
}   // glacierFresh: the next glacier state is shown as it is, without effects (just went in)
// the guide in the world: a pillar of light where you have to go (places to reach, the end of an escort);
// the way there is shown on the minimap and the world map
const guide = (() => {
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 30, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc850, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  pillar.visible = false; world.town.add(pillar);
  return { pillar };
})();
function updateGuide() {
  const mv = ents.get(myId); let best = null;
  if (mv && myZone === 'town' && me?.hp > 0) for (const T of questGoals) { if (best && T.q !== best.T.q) break; const d = Math.hypot(T.x - mv.x, T.z - mv.z) - (T.kind === 'hunt' ? T.r * 0.7 : T.r); if (!best || d < best.d) best = { T, d }; }
  guide.pillar.visible = !!best && (best.T.kind === 'reach' || best.T.kind === 'escort');
  if (guide.pillar.visible) { guide.pillar.position.set(best.T.x, 15, best.T.z); guide.pillar.material.opacity = 0.16 + 0.08 * Math.sin(time * 2.5); }
}

// ------------------------------------------------------------------ world map (M): src/ui/world-map.js
const worldMap = createWorldMap({
  glacierState: () => world.glacierObj,
  zone: () => myZone,
  me: () => me && { x: me.x, z: me.z, rot: ents.get(myId)?.rot || 0 },
  myId: () => myId,
  ents: function* () { for (const v of ents.values()) yield { zone: v.zone, id: v.d.id, k: v.d.k, hp: v.d.hp, x: v.x, z: v.z, n: v.d.n, elite: !!ENEMY[v.d.k]?.elite }; },
  questPlayer: () => meQ(),
  zoneTitle: z => THEME.zones?.[z] || ZONES[z].name,
  portals: () => lastTps,
  onTravel: (x, z) => { if (!me || me.hp <= 0) return; net.send({ t: 'move', x, z }); fx.clickAt(x, z, 0xffd27a); },
  onPing: (x, z) => ping(x, z),   // Alt-click on the map
  party: () => new Set((myParty?.members || []).map(m => m.id).filter(Boolean)), pings: () => pings,
});
{ const o = worldMap.open, t = worldMap.toggle; worldMap.open = () => { o(); tut('map'); }; worldMap.toggle = () => { t(); if (worldMap.isOpen()) tut('map'); }; }   // opening it counts for the tutorial
mmc.style.pointerEvents = 'auto'; mmc.style.cursor = 'pointer'; mmc.title = 'Open the map (M)'; mmc.addEventListener('click', () => worldMap.open());
addEventListener('rh-whisper', e => chatUI.openTo(e.detail));   // Message on a friend in the Social window
// the quest journal (J): opens from the key, the quest tracker under the minimap, or the Quests button on the HUD
{ const tr = $('quest'); tr.style.pointerEvents = 'auto'; tr.style.cursor = 'pointer'; tr.title = 'Open the quest journal (J)'; tr.addEventListener('click', () => journal.open());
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
  $('hpfill').style.height = (Math.max(0, me.hp / me.mhp) * 100).toFixed(1) + '%'; $('hptxt').textContent = `${Math.max(0, me.hp)} / ${me.mhp}`;
  const mmp = me.mmp || 100, mp = me.mmp === 0 ? 0 : me.mp ?? mmp;   // (mmp 0: Blood Magic)
  $('mpfill').style.height = (Math.max(0, mp / mmp) * 100).toFixed(1) + '%'; $('mptxt').textContent = `${mp} / ${mmp}`;
  $('lvl').textContent = me.lv; const need = me.xpn || me.lv * 100; $('xpfill').style.width = (me.xp / need * 100) + '%'; $('xptxt').textContent = `${me.xp} / ${need} xp`;
  ui.tickBar(); ui.setVitals(me.hp, me.mhp, mp, mmp, me.lv, me.xp, need, ui.state.me?.hpp || 0, ui.state.me?.mpp || 0);
  const t = targetId && ents.get(targetId); if (t && t.d.hp <= 0) targetId = null;
  ui.setTarget(t && t.d.hp > 0 ? { name: dname(t.d), lv: t.d.lv, hp: t.d.hp, mhp: t.d.mhp } : null);
  $('targetbox').innerHTML = t ? `${esc(dname(t.d))} · level ${t.d.lv}<br>${t.d.hp} / ${t.d.mhp}` : '';
  $('death').style.display = me.hp <= 0 ? 'flex' : 'none'; $('deathT').textContent = Math.max(0, Math.ceil(me.dt));
  $('online').textContent = myCh ? `channel ${myCh} · ${online}` : online;
  partyUI.tick();   // the party frames' health bars
  playerBar.tick();   // the clicked player's bar at the top (gone when they are)
  tickPings(myZone);   // map pings fading (nothing while there are none)
  if (ui.state.mk && (!me || myZone !== 'market' || Math.hypot(me.x - 268, me.z + 2.75) > 5.5)) ui.closeMarket();   // walked away from Hesper Vane: the board closes
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, time = 0, hoverT = 0, mapT = 0;
const proj = new THREE.Vector3();
const VIEW = new THREE.Frustum(), VIEW_M = new THREE.Matrix4(), VIEW_S = new THREE.Sphere(new THREE.Vector3(), 6); // what the camera sees (with a margin, so shadows at the edge stay)
function toScreen(p) { // where a label for this spot in the world goes, in the interface's pixels
  proj.copy(p).project(camera);
  return [(proj.x * 0.5 + 0.5) * uiWidth(), (-proj.y * 0.5 + 0.5) * uiHeight(), proj.z];
}

// frame pacing: at most 60 frames a second (ProMotion screens would otherwise ask for 120), and 20 while the window
// isn't in focus; the sun's shadow map is redrawn every other frame (it's about a third of the frame's GPU time)
let lastFrameAt = 0, frameNo = 0, lastRaf = 0, refreshMs = 1000 / 60, zoneAt = 0;
renderer.shadowMap.autoUpdate = false;
// Balanced (16 Nov 2026): 30 frames a second while it's calm: a window open (the bag, skills, the map, the journal), or the
// hero standing still for 1.5 s with no creature within 20 m and no input. Any click, key, wheel or mouse move, or the
// hero moving, brings 60 back on the next frame. Checked four times a second.
// Also (14 Dec 2026, the fans again) inside the town walls with no fight within 20 m, walking or not: the town is where you
// shop, talk and walk, and input doesn't break that kind of calm (`calmTown`), or every mouse move would bring 60 back.
let calm = false, calmTown = false, calmAt = 0, heroAt = [NaN, NaN], heroMovedAt = 0, inputAt = 0;
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(ev, () => { inputAt = performance.now(); if (calm && !calmTown) { calm = false; calmAt = inputAt; } }, { passive: true, capture: true });
function checkCalm(now) {
  calmAt = now; const me = ents.get(myId); if (!me) { calm = false; return; }
  if (Math.hypot(me.x - heroAt[0], me.z - heroAt[1]) > 0.05 || !(heroAt[0] === heroAt[0])) { heroAt = [me.x, me.z]; heroMovedAt = now; }
  // only a creature that's fighting (fg: after someone, 19 Nov 2026) keeps the 60: the main map's creatures leave you alone
  // until attacked, so a calm pack wandering 15 m off kept the town gate at 60 for nothing; one that turns on you is
  // fighting by the next check (a quarter of a second)
  let foe = false; for (const v of ents.values()) if (v !== me && v.d?.k !== 'player' && v.d?.hp > 0 && v.d.fg && v.zone === me.zone && Math.abs(v.x - me.x) < 20 && Math.abs(v.z - me.z) < 20 && Math.hypot(v.x - me.x, v.z - me.z) < 20) { foe = true; break; }
  calmTown = !foe && inTownWalls();
  calm = calmTown || ui.isOpen() || worldMap.isOpen() || journal.isOpen() || (!foe && now - heroMovedAt > 1500 && now - inputAt > 1500);
}
// the window not in focus (another app in front, the game on a second screen): 20 frames a second, and 10 after 3 s of
// that (19 Nov 2026): nobody's playing, and 20 cost about half of what playing does
let blurAt = 0;
function frame(now = performance.now()) {
  if (gfx.calm30 && now - calmAt > 250) checkCalm(now);
  const away = !document.hasFocus(); if (!away) blurAt = 0; else if (!blurAt) blurAt = now;
  const minGap = away ? (now - blurAt > 3000 ? 1000 / 10 : 1000 / 20) : gfx.fps >= 60 && !(gfx.calm30 && calm) ? 1000 / 70 : 1000 / 35;   // 70: a 60 Hz screen never skips, a 120 Hz one draws every other refresh; 35: every other (every fourth at 120 Hz)
  if (now - lastRaf >= 4.5 && now - lastRaf < refreshMs) refreshMs = Math.max(6.9, now - lastRaf); lastRaf = now;   // the screen's refresh: the shortest gap between two callbacks
  if (now - lastFrameAt < minGap) { requestAnimationFrame(frame); return; }
  const gap = now - lastFrameAt, aim = Math.min(gfx.fps >= 60 && !(gfx.calm30 && calm) ? 60 : 30, 1000 / refreshMs);   // for Auto: how long this frame took to come, and what it aimed at
  lastFrameAt = now; frameNo++; const t0 = performance.now();
  renderer.shadowMap.needsUpdate = gfx.fps < 60 || (gfx.calm30 && calm) || away || frameNo % 2 === 0 || frameNo < 3;   // at 30 a second, every frame (the shadows still move 30 times a second)
  const dt = Math.min(0.05, clock.getDelta()); time += dt; shared.uTime.value = time; BOW_T.value = performance.now() * 0.001;   // the bow looks' clock (bow-look.js), whoever is playing
  const mv = ents.get(myId);
  if (THEME.id === 'dark') {   // grass bends round the hero and the two nearest moving walkers (Dark fantasy, 18 Nov 2026; src/render/nature.js)
    const here = mv && myZone === 'town' ? mv : null; let a = null, b = null, da = 144, db = 144;
    if (here) for (const e of ents.values()) { if (e === mv || e.zone !== 'town' || Math.abs(e.tx - e.x) + Math.abs(e.tz - e.z) < 0.02) continue;
      const d2 = (e.x - mv.x) ** 2 + (e.z - mv.z) ** 2; if (d2 < da) { b = a; db = da; a = e; da = d2; } else if (d2 < db) { b = e; db = d2; } }
    GRASS_OTHERS[0] = a; GRASS_OTHERS[1] = b; grassPush(dt, here, GRASS_OTHERS);
  }
  if (mv && mv.zone !== myZone) { myZone = mv.zone; zoneAt = now;
    // building the cave takes about a second the first time: let the loading screen paint first, then build it behind it
    // building a dungeon takes about a second the first time: let the loading screen paint first, then build it behind it
    const dgz = DGN(myZone);
    if (dgz && !world.dg[myZone] && !caveWait) { caveWait = true; world.town.visible = false; const want = myZone; requestAnimationFrame(() => setTimeout(() => ensureDungeon(want).then(g => { caveWait = false; if (myZone !== want) return; g.visible = true; sun.castShadow = false; renderer.compile(scene, camera); loadScreen.hide(); }, e => { caveWait = false; console.error('dungeon failed to load', e); loadScreen.hide(); }), 30)); }
    else { for (const [k, g] of Object.entries(world.dg)) g.visible = myZone === k; if (dgz || Object.keys(world.dg).length) { sun.castShadow = !dgz; renderer.compile(scene, camera); } loadScreen.hide(); } world.town.visible = myZone === 'town'; world.tavern.visible = myZone === 'tavern'; world.home.visible = myZone === 'home'; world.farm.visible = myZone === 'farm'; world.market.visible = myZone === 'market';
    $('zone').textContent = THEME.zones?.[myZone] || ZONES[myZone].name;
    $('zone').classList.toggle('in-town', DARK_UI && myZone === 'town');
    if (world.fireplaceLight) world.fireplaceLight.shadow.autoUpdate = myZone === 'tavern'; if (world.homeHearth) world.homeHearth.shadow.autoUpdate = myZone === 'home'; }
  zoom = damp(zoom, zoomT, 8, dt);
  if (PERSP) { camera.aspect = aspect(); camera.updateProjectionMatrix(); }
  else { const vh = CAM.viewH / zoom; camera.left = -vh * aspect() / 2; camera.right = vh * aspect() / 2; camera.top = vh / 2; camera.bottom = -vh / 2; camera.updateProjectionMatrix(); }
  if (mv) {
    const snap = enteringWorld() || Math.hypot(mv.x - camTarget.x, mv.z - camTarget.z) > 20;
    const follow = snap ? 1 : 1 - Math.exp(-6 * dt);
    camTarget.x = lerp(camTarget.x, mv.x, follow);
    camTarget.z = lerp(camTarget.z, mv.z, follow);
  }
  shake = Math.max(0, shake - dt); const sh = shake * shake * (PERSP ? 0.6 : 1.2);
  kick = Math.max(0, kick - dt * 5); const kk = kick * kick;   // the punch: the camera thrown in towards the ground and eased back over 0.2 s
  { const out = camOut(myZone), wy = out ? CAM_TURN.outdoor : CAM_TURN.yaw0, wp = out ? CAM_TURN.tilt : CAM_TURN.pitch0;   // the camera's turn and tilt:
    if (myZone !== CAM_TURN.zone) { CAM_TURN.zone = myZone; setCamView(wy, wp); }   // at once when the zone changes, else eased towards where you dragged it
    else if (Math.abs(wy - CAM.yaw) > 1e-4 || Math.abs(wp - CAM.pitch) > 1e-4) { const k = 1 - Math.exp(-14 * dt); setCamView(CAM.yaw + (wy - CAM.yaw) * k, CAM.pitch + (wp - CAM.pitch) * k); }
    else setCamView(wy, wp); }
  camera.position.copy(camTarget).addScaledVector(CAM_DIR, camDist() * (1 - 0.07 * kk)).add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh - 0.35 * kk, 0));
  camera.lookAt(camTarget.x, camTarget.y + (PERSP ? 0.6 : 0), camTarget.z);
  // sun follows focus so the shadow map stays sharp around the hero
  if (CYCLE) sunFor(dayHour); else sunOff.copy(SUN_DAY).lerp(SUN_NIGHT, night);
  if (DGN(myZone)?.theme === 'ice') sunOff.copy(ICE_SUN);   // the glacier's own low sun, whatever the hour (19 Nov 2026)
  fitSunShadow(camTarget, sunOff);
  applyLighting(dt);
  motes.pos.copy(camTarget);
  { const dg = world.dg[myZone]; if (dg?.visible) dg.userData.tick?.(dt, camTarget, ents.get(myId)); }   // a dungeon's own per-frame work (the cave's lights follow the hero; the glacier's footprints)

  // entities
  townPortals.update(camera); if (tpCasting > 0) tpCasting = Math.max(0, tpCasting - dt);
  // music and ambience only once you're in the world (17 Dec 2026, the user: no soundtrack in the menus; this loop also runs
  // behind the start pages, where it took you for someone standing in town and played the town's music after the first click)
  if (myId) { snd.setScene({ zone: DGN(myZone)?.theme === 'ice' ? 'glacier' : DGN(myZone) ? 'cave' : myZone, inTown: inTownWalls(), night, boss: !!DGN(myZone) && dgPhase === 'boss' }); snd.tick(dt); } footsteps(ents.get(myId));   // every dungeon sounds like one
  ui.setTownPortal({ casting: tpCasting > 0 ? 2.5 : 0, ret: !!myTp && inTownWalls() });
  camera.updateMatrixWorld(); VIEW.setFromProjectionMatrix(VIEW_M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const v of ents.values()) {
    const k = 1 - Math.exp(-14 * dt), ox = v.x, oz = v.z;
    // hit-stop (19 Nov 2026, combat feel): a crit or a killing blow holds the creature still for a few hundredths of a
    // second, the blow landing (src/game/events.js sets stopT); it catches up after
    const stop = v.stopT > 0; if (stop) v.stopT -= dt;
    if (!stop) { v.x = lerp(v.x, v.tx, k); v.z = lerp(v.z, v.tz, k); v.rot = angLerp(v.rot, v.trot, 1 - Math.exp(-16 * dt)); }
    const sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, 1e-4);
    // a killing blow knocks the body back along the shot, a small creature off its feet (events.js sets kb); the corpse
    // stays where it lands, and comes back to its place when the creature does
    let kx = 0, ky = 0, kz = 0;
    if (v.kb) { if (v.d.hp > 0) v.kb = null; else { const K = v.kb; if (!stop) K.t = Math.min(1, K.t + dt / 0.4); const e = 1 - (1 - K.t) ** 3; kx = K.dx * K.d * e; kz = K.dz * K.d * e; ky = K.hop * 4 * K.t * (1 - K.t); } }
    const sink = v.deathAt == null ? 0 : Math.min(1, Math.max(0, (performance.now() - v.deathAt - 3000) / 850));
    v.c.root.position.set(v.x + kx, ky - sink * 2.5, v.z + kz);
    v.c.root.rotation.y = v.rot;
    v.c.root.visible = v.zone === myZone && sink < 1 && !(v.gone && v.d.hp <= 0);
    if (v.c.root.visible && v.d.k !== 'player') { VIEW_S.center.set(v.x, 1, v.z); if (!VIEW.intersectsSphere(VIEW_S)) v.c.root.visible = false; } // off screen: don't draw or animate it (character models never cull themselves, and the wilds hold ~90 creatures)
    const frozen = !!(v.d.hp > 0 && (v.d.fx & 8)), [, br, bh] = BODY[v.d.k] || BODY.default;
    if (v.d.ms && !v.shieldM) { v.shieldM = new THREE.Mesh(SHIELD.geo, SHIELD.mat); v.shieldM.position.y = 1.9; v.c.root.add(v.shieldM); }   // the Crystal Matron's shield
    if (v.shieldM) { v.shieldM.visible = !!v.d.ms && v.d.hp > 0; if (v.shieldM.visible) v.shieldM.rotation.y += dt * 0.6; }
    if (v.d.ia && !v.armourM) { v.armourM = new THREE.Mesh(ARMOUR.geo, ARMOUR.mat); v.armourM.position.y = 1.5; v.c.root.add(v.armourM); }   // the Colossus's ice armour
    if (v.armourM) { v.armourM.visible = !!v.d.ia && v.d.hp > 0; if (v.armourM.visible) v.armourM.rotation.y -= dt * 0.3; }
    if (v.c.rift) v.c.setLife(v.d.hp / (v.d.mhp || 1));
    if (v.d.st === 'run') v.c.cutRoll?.();   // running again after a roll: no getting up while he moves (the archer model)
    if (v.c.legendary && v.d.hp > 0 && v.zone === myZone) { if (!v.emb) { v.emb = { type: 'ember', zone: myZone, pos: new THREE.Vector3(), rate: 2.5 }; emitters.push(v.emb); } v.emb.zone = myZone; v.emb.pos.set(v.x, 0.5, v.z); }   // Legendary armour: embers rising round him (the shared particle pool)
    else if (v.emb) { emitters.splice(emitters.indexOf(v.emb), 1); v.emb = null; }
    if (v.c.bowFx && v.d.hp > 0 && v.zone === myZone) { if (!v.bemb) { v.bemb = { type: 'ember', zone: myZone, pos: v.c.bowPos, rate: 3, r: 0.15, col: v.c.bowFx }; emitters.push(v.bemb); } v.bemb.zone = myZone; v.bemb.col = v.c.bowFx; }   // a Legendary bow's own particles (bow-look.js)
    else if (v.bemb) { emitters.splice(emitters.indexOf(v.bemb), 1); v.bemb = null; }
    // creatures more than 15 m from the camera's focus animate every other frame, with twice the step (14 Dec 2026: the wilds
    // hold ~50 on screen at once; at that distance 30 poses a second look the same); the player's own and other players every frame
    let adt = stop ? 0 : dt; if (v.d.k !== 'player' && (v.x - camTarget.x) ** 2 + (v.z - camTarget.z) ** 2 > 225) { v.animAcc = (v.animAcc || 0) + adt; adt = (frameNo + (v.animPar ??= (Math.random() * 2) | 0)) & 1 ? -1 : v.animAcc; if (adt >= 0) v.animAcc = 0; } else v.animAcc = 0;
    if (!frozen && v.c.root.visible && adt >= 0) v.c.update(adt, v.d.hp > 0 ? (v.d.st === 'run' || v.d.st === 'walk' ? Math.max(sp, 0.5) : sp * 0.3) : 0, v.d.st === 'fight');
    if (frozen && !v.ice) { // sized from the creature's body (BODY): a wolf is low, a man tall and narrow
      if (DARK) v.ice = fx.frost.encase(br, bh);   // a block of ice with crystals jutting out of it (frost.js)
      else { const k = 1 / 0.7; v.ice = new THREE.Mesh(ICE_GEO, ICE_MAT); v.ice.userData.sharedMat = true; v.ice.scale.set(br * 1.2 * k, bh * 0.58 * k, br * 1.2 * k); v.ice.position.y = bh * 0.5; } // ICE_GEO has a radius of 0.7
      v.ice.visible = false; v.c.root.add(v.ice); }
    if (v.ice && v.ice.visible !== frozen) { v.ice.visible = frozen; if (!frozen && DARK && v.zone === myZone) { fx.frost.thaw(v.c.root.position, br, bh); snd.play('shatter', v, { gain: 0.55 }); } }   // the ice breaks off as it thaws (or dies)
    if (v.d.fx && v.d.hp > 0 && v.zone === myZone) fx.statusTick(v.c.root.position, v.d.fx, dt, BODY[v.d.k] || BODY.default, v.d.sk);
    if (v.d.bf?.length && v.d.hp > 0 && v.zone === myZone) for (const b of v.d.bf) if (ACTIVE[b]?.el) fx.buffAura(v.c.root.position, ACTIVE[b].el, dt);
    const wardOn = !!(v.d.hp > 0 && v.d.bf?.some(b => ACTIVE[b]?.ward));   // Frost Ward: a coat of ice on the Meshy archer, shattering off him when it ends
    if (v.wardOn && !wardOn && DARK && v.zone === myZone) { fx.frost.shards(headPos(v, 1.0), new THREE.Vector3(1, 0, 0), 1.6, Math.PI, 18); snd.play('shatter', v, { gain: 0.6 }); }
    v.wardOn = wardOn; v.c.setWard?.(wardOn);
    if (sp > 3 && v.c.root.visible && myZone === 'town') { v.stepT -= dt; if (v.stepT <= 0) { fx.dust(v.c.root.position); v.stepT = 0.18; } }
    const allNames = SHOW_NAMES.all && v.d.k !== 'player' && mv && (v.x - mv.x) ** 2 + (v.z - mv.z) ** 2 < 900;   // Settings → Names: Show all (within 30 m)
    const hunted = !!v.d.hn && mv && (v.x - mv.x) ** 2 + (v.z - mv.z) ** 2 < 1600;   // a bounty's hunted creature wears its name within 40 m (shared/bounty.js)
    const show = v.c.root.visible && (v.d.k === 'player' || v.c.rift || v.d.hp < v.d.mhp || hover?.view === v || targetId === v.d.id || allNames || hunted) && v.d.hp > 0;
    if (hunted !== v.hunted) { v.hunted = hunted; v.el.classList.toggle('hunted', hunted); }
    v.el.style.display = show ? 'block' : 'none';
    if (show) {
      const [sx, sy] = toScreen(headPos(v, d2label(v.d.k)));
      v.el.style.left = sx + 'px'; v.el.style.top = sy + 'px';
      const txt = v.d.k === 'player' ? `${v.d.n}  ·  ${v.d.lv}${v.d.pvp ? '  ⚔' : ''}` : `${dname(v.d)}  ·  ${v.d.lv}`; if (txt !== v.nmText) { v.nm.textContent = txt; v.nmText = txt; }
      const calm = v.d.k !== 'player' && v.d.k !== 'escort' && !v.d.ag && !v.c.rift; if (calm !== v.calm) { v.el.classList.toggle('calm', calm); v.calm = calm; }   // passive creatures' names in yellow
      v.hpb.style.width = (v.d.hp / v.d.mhp * 100) + '%';
      v.hpw.style.display = v.d.k === 'player' && v.d.hp >= v.d.mhp ? 'none' : 'block';
    }
    if (v.bubble) {
      v.bubble.t -= dt; const [sx, sy] = toScreen(headPos(v, DARK ? d2label(v.d.k) : 2.5)); v.bubble.el.style.left = sx + 'px'; v.bubble.el.style.top = sy + 'px';   // Dark: just above the name (style.css lifts it)
      v.bubble.el.style.display = v.c.root.visible && v.zone === myZone ? 'block' : 'none'; if (v.bubble.t < 0.4) v.bubble.el.classList.add('out'); if (v.bubble.t <= 0) { v.bubble.el.remove(); v.bubble = null; }
    }
  }
  for (const M of npcModels) {   // the Meshy figures: talk while you're in their dialogue or their shop; Oswin works at his anvil unless someone's close
    const talking = (dialogNpc && dialogNpc === M.n) || (M.V && ui.state.vendor === M.V), near = me && Math.hypot(me.x - M.n.x, me.z - M.n.z) < 3.5;
    M.c.setIdle(talking ? 'talk' : M.V?.id === 'smith' && !near ? 'work' : null);
    if (M.V && me) { const to = near || talking ? Math.atan2(me.x - M.n.x, me.z - M.n.z) : M.rot, r = M.c.root.rotation; r.y += Math.atan2(Math.sin(to - r.y), Math.cos(to - r.y)) * Math.min(1, dt * 5); }   // vendors turn to you, then back to their work
  }
  for (const n of npcs) if (n.root.parent.visible) { VIEW_S.center.set(n.root.position.x, 1, n.root.position.z); const on = VIEW.intersectsSphere(VIEW_S); if (n.skinned) n.root.visible = on; if (on) n.update(dt, 0); }   // only those on screen animate; the Meshy figures (which never cull themselves) are hidden off screen too
  if (folk && myZone === 'town') folk.update(dt, dayHour, VIEW, VIEW_S);
  if (farmFolk && myZone === 'town') farmFolk.update(dt, dayHour, VIEW, VIEW_S);
  if (wildlife && myZone === 'town') wildlife.update(dt, dayHour, VIEW, VIEW_S, me);
  // walking to a quest item: pick it up on arrival (the server checks you're there)
  if (gatherTo && me) { const g = gatherViews.get(gatherTo); if (!g) gatherTo = null; else if (Math.hypot(me.x - g.x, me.z - g.z) < 1.6) { net.send({ t: 'gather', q: g.q, i: g.i }); gatherTo = null; } }
  for (const g of gatherViews.values()) { g.ring.material.opacity = 0.35 + Math.sin(time * 3 + g.x) * 0.2; g.ring.scale.setScalar(1 + Math.sin(time * 2 + g.z) * 0.08); }
  for (const q of questNpcs) {
    const vis = myZone === 'town'; q.el.style.display = vis ? 'block' : 'none';
    if (vis) { const [sx, sy] = toScreen(new THREE.Vector3(q.n.x, 2.15, q.n.z)); q.el.style.left = sx + 'px'; q.el.style.top = sy + 'px'; }
    const nq = npcQuests(meQ(), q.n.id); q.has = nq.some(x => x.kind === 'arms' ? armsDesk.carriesPieces() : x.kind !== 'active'); q.offer = nq.some(x => x.kind === 'offer'); const beamOn = q.has; q.beam.visible = beamOn; q.ring.visible = beamOn; q.ring.rotation.y = time;
    if (false) {}
    if (talkTo === q.n && me && Math.hypot(me.x - q.n.x, me.z - q.n.z) < 2.2) { talkTo = null; q.c.root.rotation.y = Math.atan2(me.x - q.n.x, me.z - q.n.z); openDialog(q.n); ents.get(myId)?.c.play?.('talk'); }   // he talks with his hands (the archer model)
  }
  if (dialogNpc && me && Math.hypot(me.x - dialogNpc.x, me.z - dialogNpc.z) > 4) { $('dialog').classList.remove('open'); dialogNpc = null; voice?.stop(); }
  for (const s of world.swing) s.rotation.x = Math.sin(time * 1.7) * 0.08;
  if (myZone === 'town') for (const s of world.spin) s.obj.rotation.z -= dt * s.speed;   // the windmill's sails (src/render/world.js windmillSails)
  for (const sp of world.spin || []) { if (sp.axis === 'z') sp.obj.rotation.z += dt * sp.speed; else { sp.obj.rotation.y += dt * sp.speed; if (sp.bob) sp.obj.position.y = sp.y + Math.sin(time * 1.3) * sp.bob; } }
  for (const pu of world.pulse || []) { pu.mat.opacity = pu.base + Math.sin(time * pu.speed) * pu.amp; if (pu.rot) pu.rot.rotation.z = time * 0.05; }
  for (const f of world.fireLights) f.light.intensity = f.base * (0.82 + Math.sin(time * 13 + f.base) * 0.06 + Math.sin(time * 7.3) * 0.07 + Math.random() * (f.soft ? 0.04 : 0.1));
  world.water.material.normalMap.offset.set(time * 0.012, time * 0.007);

  // hover
  hoverT -= dt;
  if (mouseIn && net && hoverT <= 0) {
    hoverT = 0.05; const p = pick(); hover = p && p.kind !== 'ground' ? p : null;
    document.body.classList.toggle('c-attack', hover?.kind === 'enemy'); document.body.classList.toggle('c-door', hover?.kind === 'portal' || hover?.kind === 'tp' || hover?.kind === 'chest' || hover?.kind === 'brazier'); document.body.classList.toggle('c-npc', hover?.kind === 'npc');
    if (holding && p?.kind === 'ground' && performance.now() - lastMoveSend > 140) { net.send({ t: 'move', x: p.point.x, z: p.point.z }); lastMoveSend = performance.now(); if (lastMoveSend - holdAt > 900) tut('hold'); }
  }
  for (const pk of world.pickables) { const m = pk.glow.material; if (m.emissive) m.emissive.setRGB(hover?.p === pk ? 0.35 : 0, hover?.p === pk ? 0.22 : 0, 0); }
  const hv = hover?.kind === 'enemy' ? hover.view : null; fx.hoverRing.visible = !!hv; if (hv) fx.hoverRing.position.set(hv.x, 0.05, hv.z);
  const tv = targetId && ents.get(targetId); fx.targetRing.visible = !!(tv && tv.zone === myZone && tv.d.hp > 0); if (fx.targetRing.visible) fx.targetRing.position.set(tv.x, 0.06, tv.z);

  updateFades(dt, mv);
  if (PERSP) fx.setScale(renderer.getPixelRatio() * innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)), true);
  else fx.setScale(renderer.getPixelRatio() * innerHeight / (camera.top - camera.bottom), false);
  fx.update(dt, myZone, time);

  tickCombatFeel(dt);   // stuck arrows follow their bones, blood fades (src/game/combat-feel.js)
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt; const [sx, sy] = toScreen(f.pos);
    if (f.arc) { f.el.style.left = (sx + f.dx * f.t * 1.25) + 'px'; f.el.style.top = (sy - f.t * 78 + f.t * f.t * 44) + 'px'; }   // up and away to one side, easing
    else { f.el.style.left = (sx + f.dx * f.t) + 'px'; f.el.style.top = (sy - f.t * 60) + 'px'; }
    f.el.style.opacity = Math.min(1, 2.2 - f.t * 2);
    if (f.t > 1.1) { f.el.remove(); floats.splice(i, 1); }
  }
  for (const vn of vendorNpcs) { const vis = (vn.V.zone || 'town') === myZone; vn.el.style.display = vis ? 'block' : 'none'; if (vis) { const [sx, sy] = toScreen(new THREE.Vector3(vn.V.x, vn.V.labelY || 2.15, vn.V.z)); vn.el.style.left = sx + 'px'; vn.el.style.top = sy + 'px'; } }
  if (talkVendor && me && Math.hypot(me.x - talkVendor.x, me.z - talkVendor.z) < 3.2) { ui.openVendor(talkVendor); talkVendor = null; ents.get(myId)?.c.play?.('talk'); }
  if (ui.state.vendor && me && Math.hypot(me.x - ui.state.vendor.x, me.z - ui.state.vendor.z) > 6) ui.closeAll();
  for (const c of chestViews.values()) { const vis = c.zn === myZone; c.g.visible = vis; if (vis) { VIEW_S.center.set(c.x, 0.5, c.z); if (VIEW.intersectsSphere(VIEW_S)) c.update(dt); } }
  for (const l of lootViews.values()) {
    if (l.arc) { const A = l.arc; A.t = Math.min(1, A.t + dt / 0.5); const t = A.t;   // bursting out of the body (loot.js): an arc to where it lands, spinning
      l.mesh.position.set(A.sx + (l.pos.x - A.sx) * t, A.h * 4 * t * (1 - t), A.sz + (l.pos.z - A.sz) * t); l.mesh.rotation.y += dt * 9;
      if (t >= 1) { l.arc = null; l.mesh.position.copy(l.pos); l.vis = null; if (l.zn === myZone) { fx.dust(l.pos); fx.dust(l.pos); } } }   // a small puff where it lands (4 particles; dustBurst is 50)
    const vis = l.zn === myZone && lootShown(l), lab = vis && !l.arc;
    if (lab !== l.vis) { l.vis = lab; l.el.style.display = lab ? 'block' : 'none'; } l.mesh.visible = vis;
    if (l.beacon) {
      l.beacon.visible = lab;
      if (lab) {
        const angle = Math.atan2(camera.position.x - l.pos.x, camera.position.z - l.pos.z);
        l.beacon.rotation.y = angle - l.mesh.rotation.y - dt * 0.6;
        l.beacon.scale.x = 1.1 + Math.sin(now * 0.004) * 0.28;
      }
    }
    if (lab) { const [sx, sy] = toScreen(l.lab); l.el.style.left = sx + 'px'; l.el.style.top = sy + 'px'; } l.mesh.rotation.y += dt * 0.6; }   // the label once it has landed; display only when it changes; no new vector each frame
  for (const v of ents.values()) if (v.d.k === 'player') { v.c.setLift?.(v.d.lp != null ? Math.sin(v.d.lp * Math.PI) * 2.2 : 0);
    if (v.d.lp != null && DARK && v.d.cls === 'archer' && v.zone === myZone) fx.fire.trail(LEAP_P.set(v.x, Math.sin(v.d.lp * Math.PI) * 2.2, v.z)); }   // Flame Vault: fire trailing him through the air
  updateHud();
  mapT -= dt; if (mapT <= 0) { mapT = 0.08; drawMinimap(); if (worldMap.isOpen()) worldMap.draw(); updatePrompt(); } updateGuide();
  if (myZone === 'glacier') world.glacierObj?.tick(dt, time, camera);
  if (ICICLE.live.length) tickIcicles(dt);
  if (SHOT.live.size) tickShots(dt);
  post.grade.uniforms.uTime.value = time % 10;
  scene.updateMatrixWorld();   // once a frame (scene.matrixWorldAutoUpdate is off: see `actors`)
  const gq = gpuScale.begin(); if (fxOn) post.render(); else renderer.render(scene, camera); gpuScale.end(gq);
  if (mv && !caveWait) loadScreen.rendered?.();
  if (enteringWorld() && mv?.entryGear?.ready && !caveWait && (!DGN(myZone) || world.dg[myZone]?.visible)) {
    finishJourney('enter');
  }
  // Auto graphics (auto-quality.js): this frame's timing; it decides only in Auto, but measures for the reports in any mode
  autoQ.frame(gap, aim, performance.now() - t0, !away && !document.hidden && !loadScreen.on && now - zoneAt > 3000 && frameNo > 30); autoQ.gpu(gpuScale.ms);
  autoQ.tick(now, gpuScale.ms, !!gfx.dyn && gpuScale.ms != null && gpuScale.k > gfx.dyn.min + 0.01, gfxMode === 'auto');
  if (gpuScale.poll(now, gfx.dyn)) { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); }   // automatic resolution (gpu-scale.js)
  frames++; fpsT += dt; if (fpsT > 0.5) { $('fps').textContent = Math.round(frames / fpsT); frames = 0; fpsT = 0; }
  requestAnimationFrame(frame);
}

// warm-up: compile shaders for both zones before the player clicks Play
{ const cw = chestWarmup(); scene.add(cw); world.tavern.visible = true; renderer.compile(scene, camera); world.tavern.visible = false;
  scene.remove(cw); cw.userData.dispose(); }
// your house (17 Nov 2026): its shaders (the indoor lights' set) are compiled in the background a few seconds after you're in,
// not at load (+40 shaders, a longer load) and not on the way in (a 1.6 s freeze the first time). compileAsync starts the
// compiles in this tick with the town hidden and the house shown, then the browser finishes them off the main thread.
setTimeout(function warmHome() {
  if (!me || myZone !== 'town' || !renderer.compileAsync) return void setTimeout(warmHome, 3000);
  world.town.visible = false; world.home.visible = true;
  try { renderer.compileAsync(scene, camera).catch(() => {}); } finally { world.home.visible = false; world.town.visible = true; }
  setTimeout(function warmFarm() {   // the farmhouse (9 Dec 2026): the same lights, its own furniture's materials, a few seconds later
    if (!me || myZone !== 'town') return void setTimeout(warmFarm, 3000);
    world.town.visible = false; world.farm.visible = true;
    try { renderer.compileAsync(scene, camera).catch(() => {}); } finally { world.farm.visible = false; world.town.visible = true; }
    setTimeout(function warmMarket() {   // the Exchange (15 Dec 2026): the same again
      if (!me || myZone !== 'town') return void setTimeout(warmMarket, 3000);
      world.town.visible = false; world.market.visible = true;
      try { renderer.compileAsync(scene, camera).catch(() => {}); } finally { world.market.visible = false; world.town.visible = true; }
    }, 3000);
  }, 3000);
}, 4000);
// the town's people (Meshy quest givers, vendors, townsfolk): send their textures to the graphics card now, behind the
// loading screen, not the first time each one comes on screen (a small hitch each, and the perf check read them as growth)
{ const up = new Set(); for (const r of [...npcModels.map(M => M.c.root), ...(folk?.people || []).map(P => P.c.root), ...(farmFolk?.people || []).map(P => P.c.root)]) r.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) { const t = o.material[k]; if (t && !up.has(t)) { up.add(t); renderer.initTexture(t); } } }); }
gameReady = true; loadMsg = ''; landing.refresh();
// fetch the Blender item models in the background (about 1.6 MB) so weapons and drops show them straight away
setTimeout(() => { preloadItemModels(MODEL_BASES.flatMap(b => [0, 1, 2].map(v => [b, v]))); preloadArmour([0, 1, 2]); }, 1500); // higher armour tiers load when first worn or dropped
requestAnimationFrame(frame);
// debug handle
window.__rh = { gpuScale, autoQ, sharpState, get gfxLevel() { return gfxKey; }, get gfxMode() { return gfxMode; }, unloadDungeon, THREE, fx, folk, farmFolk, wildlife, npcModels, snd, CAM_DIR, world, ents, lootViews, camera, scene, MODELS, cachedItemModels, get quests() { const m = meQ(); return Object.fromEntries(ACT1.map(id => [id, questState(m, id)])); }, ui, VENDORS, post, renderer, modelCharacter, get me() { return me; }, get net() { return net; }, setZoom(z) { zoomT = z; } };
