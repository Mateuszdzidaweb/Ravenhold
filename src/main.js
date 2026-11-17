import * as THREE from 'three';
import { THEME, THEMES, setTheme } from './theme.js';
import { makeTextures } from './render/textures.js';
import { buildWorld } from './render/world.js';
import { makeCharacter } from './render/characters.js';
import { makeFantasyCharacter, F_LOOKS } from './render/fantasy-characters.js';
import { loadModels, modelCharacter } from './render/models.js';
import { Effects } from './render/effects.js';
import { buildCaveMouth } from './render/cave.js';
import { CAVE, DUNGEONS, GLACIER } from '../shared/dungeon.js';
import { buildGlacierMouth, pillarView } from './render/glacier.js';
import { riftView, RIFT_COLOUR } from './render/rift.js';
import { createTownsfolk } from './render/townsfolk.js';
import { makeLoadingScreen } from './ui/loading-screen.js';
import { makeTownPortals } from './render/town-portal.js';
import { makeChest, chestBurst, setChestFx, chestWarmup } from './render/chests.js';
import { makeSound } from './audio/sound.js';
import { makePost } from './render/post.js';
import { connect } from './net.js';
import { ZONES, NPCS, BUILDINGS, WALLS, STREETS, DIRT_PATHS, PROPS, PORTALS, QUAY_X, PIER, questTargets } from '../shared/world.js';
import { SKILLS, ENEMY } from '../shared/sim.js';
import { VENDORS, STASH, REGIONS, DAY as DAYC, dayLight } from '../shared/world.js';
import { roadPath } from '../shared/roads.js';
import { ACTIVE, CLASSES, ELEMENTS, aimOf } from '../shared/skills.js';
import { QUESTS, ACT1, QUEST_NPCS, questState, stepOf, stepGoal, npcQuests, questRewardItem } from '../shared/quests.js';
import { RARITY, MATS, STONES, AFFIXES, TIER_COL } from '../shared/items.js';
import { createGameUI, icon } from './ui/game-ui.js';
import { createWorldMap, zoneArt, zoneArtReady } from './ui/world-map.js';
import { createQuestJournal, rewardHtml, objectivesHtml } from './ui/quest-journal.js';
import { createLanding, touchChar } from './ui/landing.js';
import { groundModel, variantOf, tierOf, preloadItemModels, preloadArmour, armourGroundModel, ARMOUR_SLOTS, MODEL_BASES } from './render/item-models.js';

const $ = id => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angLerp = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
const FAN = THEME.world.style === 'fantasy', DARKHUD = THEME.id !== 'classic';
const DARK = THEME.id === 'dark';   // Dark fantasy-only visuals (the Meshy archer, frost ice)
const DARK_UI = THEME.id === 'dark'; // the Dark fantasy HUD: bottom bar, framed minimap, tabbed windows
const mkChar = look => FAN ? makeFantasyCharacter(look) : makeCharacter(look);
const dname = d => d.k === 'player' ? d.n : (THEME.names?.[d.k] || d.n);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ------------------------------------------------------------------ start screen (src/ui/landing.js builds the pages; this keeps the in-game help text)
const LOOK_COLORS = FAN ? ['#8a1a1a', '#2a2a7a', '#2f4a2a', '#d8c890'] : THEME.id === 'dark' ? ['#4a1a16', '#23303e', '#2e3428', '#2a2228'] : ['#7a1f1f', '#1f3a6a', '#2f4a2a', '#3a2a3e'];
if (FAN) { document.querySelector('.help').innerHTML = 'LMB move / attack · hold to walk · <b>1</b> arcane bolt · <b>2</b> elixir · RMB bolt · <b>N</b> night · <b>Enter</b> chat · wheel zoom'; const sl = $('slot-pistol'); sl.title = 'Arcane Bolt — 25 mana, 11 m, 6 s cooldown'; sl.querySelector('svg').outerHTML = '<svg viewBox="0 0 48 48"><defs><radialGradient id="ab"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#b9a2ff"/><stop offset="1" stop-color="#3a1a8a" stop-opacity="0"/></radialGradient></defs><circle cx="28" cy="20" r="14" fill="url(#ab)"/><path d="M6 42 L24 24" stroke="#b9a2ff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M10 44 L22 30" stroke="#8a6aff" stroke-width="2" opacity=".6"/></svg>'; $('slot-potion').title = 'Healing Elixir — +45 life, 14 s cooldown'; }
if (DARK_UI) document.querySelector('.help').innerHTML = '<b>LMB</b> move / attack · hold to walk · <b>RMB</b> and <b>1–4</b> skills · <b>Q</b> / <b>E</b> potions · <b>Space</b> roll · <b>T</b> town portal · <b>I</b> character · <b>K</b> skills · <b>P</b> passives · <b>O</b> PvP · <b>H</b> help · <b>Enter</b> chat · wheel zoom · <b>Shift+F</b> effects';
// ---- accounts, characters and the dashboard live in src/ui/landing.js; it calls back with what to play
let landing = null;
let loadMsg = 'Loading…', gameReady = false;
landing = createLanding({ root: $('start'), lookColors: LOOK_COLORS, lookNames: FAN ? LOOK_COLORS.map((_, i) => F_LOOKS['hero' + i]?.name) : null,
  lookId: (cls, look) => (FAN ? 'hero' : cls) + look, themes: Object.values(THEMES), themeId: THEME.id, setTheme, onPlay: enterGame,
  helpHtml: document.querySelector('.help').innerHTML, questRows, status: () => ({ msg: loadMsg, ready: gameReady }) });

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
// frame, edge smoothing. Balanced (the default) draws up to 2.2 million pixels (1.25x) and works out the ambient
// occlusion every other frame, and draws 30 frames a second while things are calm (see `calm` below). Battery saver: 30 frames a second, up to 1.4 million pixels (1x), no ambient occlusion
// or edge smoothing. Measured in PERFORMANCE.md.
const GFX = { high: { fps: 60, px: 3.2e6, pr: 1.5, ao: 1, aa: true }, balanced: { fps: 60, px: 2.2e6, pr: 1.25, ao: 0.5, aa: true, calm30: true }, battery: { fps: 30, px: 1.4e6, pr: 1.0, ao: 0, aa: false } };
let gfxKey = 'balanced'; try { const k = localStorage.getItem('rh-gfx'); if (GFX[k]) gfxKey = k; } catch {}
let gfx = GFX[gfxKey];
const pixelRatio = () => Math.min(devicePixelRatio, gfx.pr, Math.sqrt(gfx.px / (innerWidth * innerHeight)));   // the preset's cap (High: at most ~3.2 million pixels, was 4.2: Retina screens otherwise keep the GPU flat out)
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
}

loadMsg = 'Loading models…'; landing.refresh();
await loadModels(id => { loadMsg = 'Loaded ' + id + '…'; landing.refresh(); });
loadMsg = 'Painting the town…'; landing.refresh();
await new Promise(r => setTimeout(r, 0));
const shared = { uTime: { value: 0 } };
const T = makeTextures(THEME.tex);
const world = buildWorld(T, shared);
scene.add(world.town, world.tavern, world.home);
const fx = new Effects(scene, T); fx.camera = camera;   // fire.js turns its flames to face it
setChestFx(fx);   // chests' motes
const emitters = [...world.emitters];
const motes = { type: THEME.world.wisps ? 'wisps' : 'motes', zone: 'town', pos: new THREE.Vector3(), rate: THEME.world.dust ? 14 : THEME.world.wisps ? 10 : 0 };
emitters.push(motes); fx.setEmitters(emitters);
// every dungeon's door on the main map now (shared/maps/dungeons.json): the Hollow Deep's cave mouth, Frostfang Glacier's ice
// cave in the side of Frostfang Ridge, and any made in /editor, by theme ('cave' or 'ice'); the dungeon itself is built
// the first time someone goes in
for (const D of Object.values(DUNGEONS)) { const o = { emitters, pickables: world.pickables }; world.town.add(D.theme === 'ice' ? buildGlacierMouth(o, D) : buildCaveMouth(o, D)); (scene.userData.noAO ||= []).push(...(o.noAO || [])); }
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
  const o = { emitters, pickables: world.pickables, uTime: shared.uTime, motesPos: motes.pos }, g = build(o, D);
  world.dg[key] = g; if (key === 'cave') world.cave = g; if (o.glacierObj) world.glacierObj = o.glacierObj; scene.add(g);
  (scene.userData.noAO ||= []).push(...(o.noAO || []));
  if (D.theme !== 'ice') emitters.push({ type: 'motes', zone: key, pos: motes.pos, rate: 9 });   // dust drifting in the torchlight round the hero
  return g; }
// walking up to a dungeon's mouth fetches its code (checked every 2 s; nothing once both are here)
setInterval(() => { if (!me || myZone !== 'town' || (dgCode.ice && dgCode.cave)) return; for (const D of Object.values(DUNGEONS)) if (Math.hypot(me.x - D.mouth.x, me.z - D.mouth.z) < 30) dungeonCode(D.theme); }, 2000);
const DGN = z => DUNGEONS[z] || null;
const GOLEM = /golem|frost_colossus|crystal|bridge_warden|rime_caster/;   // Frostfang Glacier's creatures made of ice or crystal: they chip and shatter   // the dungeon a (client) zone is, if any
// sound (src/audio/sound.js): made in code, switched on by the first click or key (browsers allow nothing before)
const snd = makeSound();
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
  snd.play(grass ? 'step_grass' : 'step_stone', { x: mv.x, z: mv.z }, { gain: 0.8, rate: myZone === 'tavern' || myZone === 'home' ? 0.85 : DGN(myZone) ? 0.9 : 1 });
}
// the sound of each skill, by its element, or what it does for the warrior's
const SKILL_SND = { heavy: ['swing', 0.8], cleave: ['swing', 0.9], slam: ['rubble', 0.8, 0.38], leap: ['roll', 0.8], warcry: ['warcry', 1], whirl: ['swing', 1.1] };
function skillSound(e, v) {
  const A = ACTIVE[e.s]; if (!A || !v) return; const k = SKILL_SND[e.s], p = { x: v.x, z: v.z };
  if (k) { snd.play(k[0], p, { rate: k[1], at: k[2] || 0 }); if (e.s === 'slam') snd.play('thump', p, { at: 0.38 }); if (e.s === 'whirl') { snd.play('swing', p, { rate: 1.2, at: 0.25 }); snd.play('swing', p, { rate: 1.3, at: 0.5 }); } return; }
  const el = e.el || A.el;
  if (el === 'frost') { snd.play('icecast', p); snd.play('frost', p, { gain: 0.35 }); }   // a cold rush, with a faint chime
  else if (el === 'fire' || el === 'poison') snd.play(el, p);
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
addEventListener('rh-gfx', e => { if (!GFX[e.detail]) return; gfxKey = e.detail; gfx = GFX[gfxKey]; try { localStorage.setItem('rh-gfx', gfxKey); } catch {}
  renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); post.setQuality(gfx); });

// lights
const sun = new THREE.DirectionalLight(THEME.day.sun, THEME.day.sunI);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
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
const SUN_DAY = new THREE.Vector3(...THEME.sunDir), SUN_NIGHT = new THREE.Vector3(...(DARKHUD ? [24, 40, 14] : [26, 50, -18])), sunOff = new THREE.Vector3();
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04; sun.shadow.radius = THEME.shadowRadius;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(THEME.day.hemiS, THEME.day.hemiG, THEME.day.hemiI); scene.add(hemi);
const fog = new THREE.Fog(THEME.day.fog, ...THEME.fogRange); scene.fog = fog;

// ------------------------------------------------------------------ NPCs (decorative + quest giver)
const npcs = []; const questNpcs = []; const vendorNpcs = [];
const NPC_LOOK = { barkeep: 'barkeep', sailor: 'sailor', sailor2: 'sailor2', merchant: 'merchant', noble: 'noble', woman: 'woman', smith: 'smith', guard: 'guard', harbour: 'harbour' };
// the Meshy figures of the quest people and the vendors (14 Nov 2026); everyone else keeps the code-built figure
const NPC_MODEL = { wend: 'harbourmaster', hale: 'captain_hale', aldous: 'aldous', hesk: 'tanner', fenn: 'fenn', tamsin: 'tamsin', corin: 'corin', smith: 'smith', herbalist: 'herbalist' };
// the stash chest in your house (17 Nov 2026; STASH.zone): an iron-bound chest, a bit larger than the ones in the wilds;
// clicked like a vendor, it opens your stash (game-ui renderStash). Built once, never opens or animates: it costs nothing per frame
{ const v = makeChest({ id: 'stash', zn: 'town', x: STASH.x, z: STASH.z, k: 'iron', r: STASH.r, o: false }); v.g.scale.setScalar(1.3); v.glint.visible = false; v.glow.visible = false;
  v.hit.userData.chest = null; v.hit.userData.vendor = STASH; world.home.add(v.g);
  const el = document.createElement('div'); el.className = 'lbl npc'; el.innerHTML = `<div class="nm">${esc(STASH.name)}</div>`; $('labels').appendChild(el);
  vendorNpcs.push({ V: { ...STASH, labelY: 1.35 }, c: null, hit: v.hit, el }); }
const npcModels = [];   // { c, n, V, rot }: those with a Meshy figure (they talk while you speak to them; Oswin hammers at his anvil)
for (const n of NPCS) {
  const V0 = VENDORS.find(v => v.npc === n.look && Math.hypot(v.x - n.x, v.z - n.z) < 1.5), mid = n.zone === 'town' ? NPC_MODEL[n.id || V0?.id] : null;
  const mc = mid && THEME.id === 'dark' && THEME.useModels !== false ? modelCharacter(mid, mid === 'smith' ? { hold: 'hammer' } : {}) : null;
  const c = mc || mkChar(NPC_LOOK[n.look]); c.root.position.set(n.x, 0, n.z);
  if (mc) npcModels.push({ c, n, V: V0, rot: n.rot }); c.root.rotation.y = n.rot; c.setSit(n.pose === 'sit');
  c.state.phase = Math.random() * 10; (n.zone === 'town' ? world.town : world.tavern).add(c.root); npcs.push(c);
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
const folk = THEME.id === 'dark' && THEME.useModels !== false ? createTownsfolk({ parent: world.town, make: model => modelCharacter(model), count: 9 }) : null;

// ------------------------------------------------------------------ entity views
const ents = new Map(); let myId = null, me = null, myZone = 'town', myKey = null;
const labels = $('labels');
// nameplate height, click radius and click height per enemy type (animals are low and long)
const LEAP_P = new THREE.Vector3();   // scratch: where a vaulting archer is in the air
const BODY = { rift_stone: [3.0, 1.3, 2.2], crystal_matron: [3.6, 1.0, 3.4], bridge_warden: [3.9, 1.1, 3.6], pale_herald: [2.4, 0.6, 2.3], crystal_pillar: [3.0, 0.75, 2.6], ice_golem: [3.0, 0.8, 2.8], shard_golem: [2.0, 0.55, 1.6], frost_colossus: [5.2, 1.7, 4.6], cave_wolf: [1.3, 0.6, 1.05], cultist: [2.05, 0.55, 2], brute: [2.8, 0.75, 2.7], hollow_king: [4.4, 1.6, 3.6], default: [2.05, 0.55, 2], captain: [2.3, 0.6, 2.2], wolf: [1.2, 0.6, 1.0], wolf_black: [1.25, 0.6, 1.05], dire_wolf: [1.6, 0.75, 1.3], pack_leader: [1.8, 0.8, 1.45],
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
const SHOT = { geo: new THREE.OctahedronGeometry(0.22, 0).scale(0.6, 0.6, 2.2), live: new Map() };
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
const ui = createGameUI({ send: m => net?.send(m), getMe: () => { const d = ents.get(myId)?.d; return d ? { name: d.n, look: (FAN ? 'hero' : (d.cls || 'warrior')) + (d.lk || 0) } : null; } });
const noticeEl = Object.assign(document.createElement('div'), { className: 'notice' }); document.body.appendChild(noticeEl);
function notice(msg) { noticeEl.textContent = msg; noticeEl.style.opacity = 1; clearTimeout(notice.h); notice.h = setTimeout(() => noticeEl.style.opacity = 0, 1400); }
const handPos = v => { const p = new THREE.Vector3(); v.c.muzzle.getWorldPosition(p); if (p.y < 0.5 || !isFinite(p.y)) p.set(v.x + Math.sin(v.rot) * 0.5, 1.4, v.z + Math.cos(v.rot) * 0.5); return p; };

// loot lying on the ground: small item model + clickable label coloured by rarity
const lootViews = new Map();
// the loot filter (17 Nov 2026; chosen in the Help panel, remembered in this browser): gear below this rarity lies on the
// ground unseen (no label, no model, no drop sound); gold, potions, materials, stones and quest items always show. Alt shows it all.
const LOOT_MIN = { all: 0, rare: 1, unique: 2 };
let lootMin = 0; try { lootMin = LOOT_MIN[localStorage.getItem('rh-loot')] || 0; } catch {}
let lootAll = false;   // Alt held
addEventListener('rh-loot', e => { lootMin = LOOT_MIN[e.detail] || 0; });
addEventListener('keydown', e => { if (e.key === 'Alt') { lootAll = true; e.preventDefault(); } });
addEventListener('keyup', e => { if (e.key === 'Alt') lootAll = false; });
addEventListener('blur', () => { lootAll = false; });
const isGearLoot = l => !!l.b && !STONES[l.b] && l.b !== 'hp_potion' && l.b !== 'mp_potion';
const lootShown = v => !v.gear || lootAll || v.r >= lootMin;
// treasure chests (shared/chests.js, src/render/chests.js): the server sends the whole list when it changes
const chestViews = new Map();
function syncChests(list) {
  const seen = new Set();
  for (const d of list) { seen.add(d.id); let v = chestViews.get(d.id);
    if (!v) { v = makeChest(d); chestViews.set(d.id, v); scene.add(v.g); }
    else if (d.o && !v.open) v.openNow();
    v.zn = d.zn; }
  for (const [id, v] of chestViews) if (!seen.has(id) && !v.gone) { v.gone = true; setTimeout(() => { scene.remove(v.g); v.dispose(); chestViews.delete(id); }, 700); }
}
const LOOT_MAT = RARITY.map(r => new THREE.MeshStandardMaterial({ color: 0x6a6258, roughness: 0.5, metalness: 0.6, emissive: new THREE.Color(r.color), emissiveIntensity: 0.25 }));
const COIN = new THREE.MeshStandardMaterial({ color: 0xe0b84a, metalness: 0.9, roughness: 0.3, emissive: 0x3a2a00 });
// a quest item on the ground (a pelt, a sample, a letter): a small sack with a faint gold beam, shared geometry and materials
const QI = { sack: new THREE.SphereGeometry(0.16, 10, 8), knot: new THREE.CylinderGeometry(0.05, 0.08, 0.1, 8), beam: new THREE.CylinderGeometry(0.05, 0.14, 2.6, 8, 1, true),
  cloth: new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9, emissive: 0x3a2400, emissiveIntensity: 0.4 }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }) };
const RUNE = { geo: new THREE.OctahedronGeometry(0.22, 0), mat: new THREE.MeshStandardMaterial({ color: 0xbff2ff, emissive: 0x40b8ff, emissiveIntensity: 2, roughness: 0.2, flatShading: true }), beam: new THREE.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }) };
const MATM = { scrap: new THREE.MeshStandardMaterial({ color: 0x8a847a, roughness: 0.6, metalness: 0.7 }), gstone: new THREE.MeshStandardMaterial({ color: 0xf2c84a, emissive: 0xb07a10, emissiveIntensity: 1.4, roughness: 0.25, flatShading: true }), box: new THREE.BoxGeometry(0.16, 0.06, 0.1) };   // salvage materials on the ground
// a crafting stone on the ground: a dark pebble glowing in its stone's colour, in a beam of it (one geometry; a material
// pair per kind, made the first time one drops and kept)
const STONEM = { geo: new THREE.DodecahedronGeometry(0.11, 0), kinds: {} };
const stoneMats = k => STONEM.kinds[k] ||= { mat: new THREE.MeshStandardMaterial({ color: 0x3a3644, emissive: STONES[k]?.glow ?? 0x7a4cff, emissiveIntensity: 0.6, roughness: 0.7, flatShading: true }),
  beam: new THREE.MeshBasicMaterial({ color: new THREE.Color(STONES[k]?.col || '#b48cff'), transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }) };
function lootMesh(l) {
  const g = new THREE.Group();
  if (STONES[l.b]) { const M = stoneMats(l.b), s = new THREE.Mesh(STONEM.geo, M.mat); s.scale.set(1.2, 0.75, 1); s.position.y = 0.08; s.castShadow = true; const b = new THREE.Mesh(QI.beam, M.beam); b.position.y = 1.3; g.add(s, b); return g; }
  if (l.m === 'gstone') { const s = new THREE.Mesh(RUNE.geo, MATM.gstone); s.userData.sharedGeo = true; s.scale.set(0.8, 1.3, 0.8); s.position.y = 0.3; const b = new THREE.Mesh(QI.beam, QI.glow); b.position.y = 1.3; g.add(s, b); return g; }   // a Golden Stone: a glowing gold crystal in a beam
  if (l.m) { for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(MATM.box, MATM.scrap); c.position.set((Math.random() - 0.5) * 0.25, 0.03 + (i > 2 ? 0.05 : 0), (Math.random() - 0.5) * 0.25); c.rotation.y = Math.random() * 3; c.castShadow = true; g.add(c); } return g; }   // Iron Scrap: a few bits of metal
  if (l.qi === 'Frost Rune') { const r = new THREE.Mesh(RUNE.geo, RUNE.mat); r.scale.y = 1.5; r.position.y = 0.45; const b = new THREE.Mesh(QI.beam, RUNE.beam); b.position.y = 1.3; g.add(r, b); return g; }   // a Frost Rune: a glowing blue stone in a beam
  if (l.qi) { const s = new THREE.Mesh(QI.sack, QI.cloth); s.scale.y = 0.8; s.position.y = 0.13; s.castShadow = true; const k = new THREE.Mesh(QI.knot, QI.cloth); k.position.y = 0.28; const b = new THREE.Mesh(QI.beam, QI.glow); b.position.y = 1.3; g.add(s, k, b); return g; }
  if (l.g) { for (let i = 0; i < 5; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), COIN); c.position.set((Math.random() - 0.5) * 0.25, 0.02 + i * 0.012, (Math.random() - 0.5) * 0.25); c.rotation.set(Math.random() * 0.4, 0, Math.random() * 0.4); g.add(c); } return g; }
  const m = LOOT_MAT[l.r] || LOOT_MAT[0], b = l.b?.startsWith('a_') ? l.b.slice(2) : l.b;   // leather armour (a_<slot>) lies on the ground like its slot's piece
  const model = ARMOUR_SLOTS.includes(b) ? armourGroundModel(b, tierOf(l.lv)) : groundModel(b, variantOf(l.lv), tierOf(l.lv)); // Blender model lying on the ground, when there is one
  if (model) { model.rotation.y = [...String(l.id)].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7) % 628 / 100; g.add(model); } // loot ids are strings: hash one into a stable angle
  const add = (geo, x, y, z, rx = 0, rz = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, 0, rz); me.castShadow = true; g.add(me); };
  if (b === 'hp_potion' || b === 'mp_potion') { const pm = new THREE.MeshStandardMaterial({ color: b === 'hp_potion' ? 0xc02020 : 0x2040c0, emissive: b === 'hp_potion' ? 0x400000 : 0x000840, roughness: 0.2 }); const k = l.lv >= 30 ? 1.45 : l.lv >= 15 ? 1.2 : 1;   // a bigger bottle for a bigger potion
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.11 * k, 10, 8), pm); f.position.y = 0.11 * k; g.add(f); return g; }
  if (model) { /* the Blender model is already in */ } else if (['sword1', 'sword2', 'hammer', 'bow', 'crossbow'].includes(b)) add(new THREE.BoxGeometry(0.9, 0.04, 0.08), 0, 0.04, 0);
  else if (b === 'shield') add(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 12), 0, 0.03, 0);
  else if (b === 'helmet') add(new THREE.SphereGeometry(0.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0);
  else if (b === 'amulet') add(new THREE.TorusGeometry(0.12, 0.015, 4, 12), 0, 0.02, 0, Math.PI / 2);
  else if (b === 'belt') { add(new THREE.TorusGeometry(0.17, 0.03, 3, 14), 0, 0.03, 0, Math.PI / 2); add(new THREE.BoxGeometry(0.08, 0.03, 0.1), 0.17, 0.05, 0); }   // a coiled strap and its buckle
  else add(new THREE.BoxGeometry(0.4, 0.08, 0.32), 0, 0.04, 0);
  if (l.r >= 2) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.18, 4, 8, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(RARITY[l.r].color).multiplyScalar(1.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false })); beam.position.y = 2; g.add(beam); }
  return g;
}
function syncLoot(list) {
  const seen = new Set();
  for (const l of list) {
    if (l.qi && l.o !== myId) continue; // someone else's quest item
    seen.add(l.id); if (lootViews.has(l.id)) continue;
    const mesh = lootMesh(l); mesh.position.set(l.x, 0, l.z); scene.add(mesh);
    const el = document.createElement('div'); el.className = l.qi ? 'loot qitem' : l.m ? 'loot mat ' + l.m : 'loot r' + (l.g ? 0 : l.r);
    el.style.color = l.qi === 'Frost Rune' ? '#9fdcff' : l.qi ? '#ffd27a' : l.g ? '#f2d24a' : l.m ? MATS[l.m].col : STONES[l.b] ? STONES[l.b].col : RARITY[l.r].color; el.textContent = l.qi ? `◆ ${l.qi}` : l.g ? `${l.g} Gold` : l.m ? `${MATS[l.m].name} ×${l.mn}` : (l.q > 1 ? `${l.n} ×${l.q}` : l.n);
    el.onclick = ev => { ev.stopPropagation(); net?.send({ t: 'pickup', id: l.id }); };
    el.onpointerdown = ev => ev.stopPropagation();
    $('labels').appendChild(el);
    lootViews.set(l.id, { mesh, el, pos: new THREE.Vector3(l.x, 0, l.z), zn: l.zn, gear: isGearLoot(l), r: l.r | 0 });
  }
  for (const [id, v] of lootViews) if (!seen.has(id)) { scene.remove(v.mesh); v.el.remove(); lootViews.delete(id); }
}

// play a skill's animation and effects from the server's 'skill' event
function playSkill(e, v) {
  if (!v) return; const A = ACTIVE[e.s], t = e.tid && ents.get(e.tid), at = e.x != null ? new THREE.Vector3(e.x, 0, e.z) : null, here = headPos(v, 0), mine = e.id === myId;
  const bowAnim = () => v.c.play(v.c.weapon === 'crossbow' ? 'xbow' : 'bow', 0.45);
  switch (e.s) {
    case 'heavy': if (!v.c.skill?.('heavy')) v.c.swing(); if (t) setTimeout(() => { fx.shock(headPos(t, 0), 1.6, 0xffb060); }, 250); break;
    case 'cleave': if (!v.c.skill?.('cleave')) v.c.swing(); setTimeout(() => fx.slash(here, v.rot, A.radius), 180); break;
    case 'slam': v.c.play('slam', 0.6); setTimeout(() => { fx.shock(here, A.radius, 0xffa040); if (mine) shake = 0.35; }, 380); break;
    case 'leap': v.c.skill?.('leap'); break; // landing handled by 'land'
    case 'warcry': v.c.play('cry', 0.7); fx.aura(here, 0xff4a2a); break;
    case 'whirl': v.c.play('spin', 0.85); for (let i = 0; i < 3; i++) setTimeout(() => fx.slash(headPos(v, 0), v.rot + i * 2.1, A.radius), 120 + i * 250); break;
    default: if (A?.cls === 'archer') archerSkill(e, v, A, t, at, here, mine, bowAnim);
  }
}

// archer skills, drawn by their kind of shot in their element's colour (docs/archer-paths.md)
function archerSkill(e, v, A, t, at, here, mine, bowAnim) {
  const col = EL_ARROW[A.el] || 0xffd060, el = A.el, anim = name => { if (!v.c.skill?.(name)) bowAnim(); };
  const FIRE = DARK && el === 'fire', near = v.zone === myZone;   // the Fire path's skills draw with fire.js
  const fly = (to, heavy, then) => setTimeout(() => { fx.arrow(handPos(v), to, heavy, col, el); if (then) setTimeout(then, handPos(v).distanceTo(to) / 32 * 1000); }, 220);
  if (el && near && !FIRE) setTimeout(() => fx.castFlash(handPos(v), el), 160);
  switch (A.kind) {
    case 'single': case 'fork': anim('power'); if (t) fly(headPos(t, 1.2), true); break;
    case 'cone': anim('power'); if (t) { const to = headPos(t, 1.2);
      if (DARK && el === 'frost') { if (near) fx.frost.charge(handPos(v), 0.22);   // Ice Shot: frost drawn into the arrow; it bursts into crystals on the target, splinters of real ice flying on behind
        fly(to, true, () => { if (v.zone !== myZone) return; const dir = to.clone().sub(handPos(v)).setY(0).normalize(); fx.frost.burst(to, 7, 0.8); fx.frost.shards(to, dir, A.reach, 0.5, 30); fx.frost.decal(to, 1.4, 2.5); snd.play('shatter', t, { gain: 0.7 }); }); }
      else fly(to, true, () => fx.shards(handPos(v), to, A.reach)); } break;
    case 'pierce': anim('power'); if (t) { const from = handPos(v), dir = headPos(t, 1.2).sub(from).setY(0).normalize(), to = from.clone().addScaledVector(dir, A.len);
      if (FIRE) { if (near) { fx.fire.charge(from, 0.22, A.big ? 34 : 20);   // Phoenix Arrow: a bird of flame; Incendiary Shot: a burning arrow and fire bursting up along its path
          setTimeout(() => { if (A.big) fx.fire.phoenix(from, to); else { fx.arrow(from, to, true, col, el); fx.fire.line(from, to, false); } }, 220); }
        if (mine) shake = A.big ? 0.35 : 0.15; break; }
      setTimeout(() => { fx.arrow(from, to, true, col, el); fx.streak(from, to, col, A.big);
        if (A.big) { const side = new THREE.Vector3(-dir.z, 0, dir.x); for (const w of [-1, 1]) { const o = side.clone().multiplyScalar(w * 0.7).setY(0.25); fx.streak(from.clone().add(o.clone().multiplyScalar(0.3)), to.clone().add(o), col, false); } } // Phoenix Arrow's wings
      }, 220); if (mine) shake = A.big ? 0.3 : 0.15; } break;
    case 'multishot': bowAnim(); if (t) { const base = Math.atan2(t.x - v.x, t.z - v.z); setTimeout(() => { for (let i = 0; i < A.arrows; i++) { const a = base + (i / (A.arrows - 1) - 0.5) * A.spread; fx.arrow(handPos(v), new THREE.Vector3(v.x + Math.sin(a) * 11, 1.2, v.z + Math.cos(a) * 11), false, col, el); } }, 220); } break;
    case 'barrage': if (t && DARK && el === 'frost' && near) fx.frost.charge(handPos(v), 0.15);   // Hail Barrage: a breath of frost first; each hailstone cracks on the target, the last freezes it in a burst of crystals
      if (t) for (let i = 0; i < A.arrows; i++) setTimeout(() => { bowAnim(); const to = headPos(t, 1.2); fx.arrow(handPos(v), to, false, col, el);
        if (DARK && el === 'frost' && near) { const last = i === A.arrows - 1; setTimeout(() => { if (v.zone !== myZone) return; if (last) { fx.frost.burst(to, 8, 0.9); fx.frost.decal(to, 1.6, 2.5); snd.play('freeze', t, { gain: 0.6, rate: 1.2 }); } else snd.play('shatter', t, { gain: 0.3, rate: 1.3 + Math.random() * 0.3 }); }, handPos(v).distanceTo(to) / 32 * 1000); } }, i * 90); break;
    case 'groundAoe': if (!at) break;
      if (A.hits > 1) { anim('rain'); fx.rain(at, A.radius, A.hits, col, el); break; }
      if (FIRE && A.big && A.delay) { anim('rain');   // Meteor Arrow: an arrow loosed at the sky, a circle burning on the spot, a meteor crashing into it
        if (near) { const h = handPos(v); setTimeout(() => fx.arrow(h, h.clone().add(new THREE.Vector3(0.6, 9, 0.4)), true, col, el), 150); fx.fire.meteor(at, A.delay, A.radius); }
        setTimeout(() => { if (near) { fx.fire.burst(at, A.radius, true); fx.fire.debris(at); } if (mine) shake = 0.5; }, A.delay * 1000); break; }
      if (FIRE) { anim('power'); if (near) fx.fire.charge(handPos(v), 0.22);   // Explosive Arrow: the arrow bursts into a fireball where it lands
        setTimeout(() => { fx.arrow(handPos(v), at.clone().setY(0.3), true, col, el); setTimeout(() => { if (near) fx.fire.burst(at, A.radius); if (mine) shake = 0.25; }, here.distanceTo(at) / 32 * 1000); }, 220); break; }
      if (A.big && A.delay) { anim('rain'); fx.meteor(at.clone().setY(0.4), A.delay); setTimeout(() => { fx.boom(at, col); fx.shock(at, A.radius, col); fx.impact(at.clone().setY(0.5), el, true); if (mine) shake = 0.45; }, A.delay * 1000); break; } // Meteor Arrow
      bowAnim(); setTimeout(() => { const top = A.delay ? at.clone().add(new THREE.Vector3(-2, 10, 1)) : handPos(v); fx.arrow(top, at.clone().setY(0.3), true, col, el);
        setTimeout(() => { if (A.el === 'frost') { fx.shock(at, A.radius, 0xc8dce6); fx.statusBurst(at.clone().setY(0.6), 'frz'); } else fx.boom(at, col); if (A.big) { fx.shock(at, A.radius, col); if (mine) shake = 0.4; } }, (A.delay || here.distanceTo(at) / 32) * 1000); }, 220); break;
    case 'zone': if (!at) break;
      if (A.zone?.k === 'trap' && DARK && el === 'frost') {   // Frost Trap: crouch and throw the iron ring along the ground; it lands with a clank and a crack of frost
        if (!v.c.skill?.('trap')) bowAnim();
        if (near) { snd.play('icecast', v, { gain: 0.5, rate: 1.2 }); setTimeout(() => { if (v.zone !== myZone) return; fx.frost.throwTrap(handPos(v), at.clone().setY(0.05), 0.42);
          setTimeout(() => { if (v.zone !== myZone) return; snd.play('thunk', at, { gain: 0.7 }); snd.play('icecrack', at, { gain: 0.5, rate: 1.4 }); }, 420); }, 300); }
      } else if (A.zone?.k === 'blizzard' && DARK && el === 'frost') {   // Blizzard: both arms hurl an orb of ice at the sky; it bursts into the storm cloud
        if (!v.c.skill?.('blizzard')) anim('rain');
        if (near) { snd.play('icecast', v, { gain: 0.8, rate: 0.8 }); setTimeout(() => { if (v.zone !== myZone) return;
          fx.frost.orb(headPos(v, 1.3), at.clone().setY(6.8), 0.7, () => { if (v.zone !== myZone) return; snd.play('icecrack', at, { gain: 0.9, far: 45 }); snd.play('gale', at, { gain: 0.9, far: 45 }); if (mine) shake = 0.25; }); }, 500); }
      } else { if (A.zone?.k === 'trap') bowAnim(); else anim('rain'); fly(at.clone().setY(0.2), true); }   // a trap is shot into the ground; the rest called down from the sky
      break;
    case 'buff': if (DARK && el === 'frost') {   // Frost Ward: arms flung out, a dome of frost closing over him and crystals rising round his feet; the coat of ice itself is drawn on the archer (meshy-hero setWard)
        if (!v.c.skill?.('ward')) anim('focus'); fx.aura(here, col);
        if (near) { snd.play('icecast', v, { gain: 0.7 }); fx.frost.charge(headPos(v, 1.1), 0.35);
          setTimeout(() => { if (v.zone !== myZone) return; const c = headPos(v, 0); fx.frost.dome(c, 1.35, 0.8, false); fx.frost.spikes(c, 1.1, 8, 1, 1.4); fx.frost.decal(c, 1.5, 2); snd.play('freeze', v, { gain: 0.55, rate: 1.1 }); }, 330); }
        break; }
      anim('focus'); if (FIRE) { if (near) fx.fire.pillar(here); break; }   // Kindle: a pillar of fire; the sigil at his feet comes with the buff
      fx.aura(here, col); break;
    case 'vault': v.c.skill?.('leap'); if (FIRE) { if (near) fx.fire.launch(here); break; } fx.boom(here, col); break; // the fire left behind comes as a zone
    case 'orb': anim('power'); break; // the orb itself comes as a zone
    case 'selfAoe': if (DARK && el === 'frost') { if (!v.c.skill?.('nova')) anim('focus');   // Frost Nova: his fist hits the ground; a dome of ice swells out and shatters, a shockwave, two rings of crystals, rime left behind
        if (near) snd.play('icecast', v, { gain: 0.6, rate: 0.9 });
        setTimeout(() => { if (v.zone !== myZone) return; const c = headPos(v, 0); fx.frost.dome(c, A.radius, 0.6, true); fx.frost.wave(c, A.radius); fx.frost.spikes(c, A.radius * 0.9, 13, 2); fx.frost.decal(c, A.radius, 3.5); fx.statusBurst(headPos(v, 0.8), 'frz');
          snd.play('freeze', v, { gain: 1 }); snd.play('thump', v, { gain: 0.6 }); setTimeout(() => snd.play('shatter', v, { gain: 0.9, rate: 0.9 }), 520); if (mine) shake = 0.4; }, 320); break; }
      anim('focus'); fx.iceSpikes(here, A.radius * 0.8, 16); fx.shock(here, A.radius, 0xc8dce6); fx.statusBurst(headPos(v, 0.8), 'frz'); fx.shards(here.clone().setY(0.6), here.clone().setY(0.6).add(new THREE.Vector3(0.01, 0, 0)), A.radius, Math.PI); if (mine) shake = 0.3; break;
  }
}

const floats = [];
function floatText(pos, text, cls) { const el = document.createElement('div'); el.className = 'float ' + cls; el.textContent = text; labels.appendChild(el); floats.push({ el, pos: pos.clone(), t: 0, dx: (Math.random() - 0.5) * 30 }); }
function toast(text) { const t = $('toast'); t.innerHTML = text; t.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => t.style.opacity = 0, 2400); }
// the log under the chat (17 Nov 2026, Dark fantasy): 80 lines kept, scrollable while you're chatting; elsewhere the last 9
function log(html, cls = '') { const L = $('chatlog'), atEnd = L.scrollTop + L.clientHeight >= L.scrollHeight - 4, d = document.createElement('div'); d.className = cls; d.innerHTML = html; L.appendChild(d);
  while (L.children.length > (DARK ? 80 : 9)) L.firstChild.remove(); if (atEnd) L.scrollTop = L.scrollHeight; }
// chat (17 Nov 2026): Enter (or the bar under the log) opens the line; Dark fantasy adds All / Chat tabs and a scrollable log
const chatUI = (() => {
  const inp = $('chatin'), L = $('chatlog');
  if (DARK) {
    inp.placeholder = 'Say something to everyone…  (Enter to send, Esc to close)'; inp.maxLength = 160;
    const bar = document.createElement('div'); bar.id = 'chatbar'; bar.innerHTML = '<span class="k">Enter</span> to chat'; document.body.appendChild(bar);
    const tabs = document.createElement('div'); tabs.id = 'chattabs'; tabs.innerHTML = '<button data-f="all" class="sel">All</button><button data-f="chat">Chat</button>'; document.body.appendChild(tabs);
    bar.onclick = () => open();
    tabs.addEventListener('pointerdown', e => e.preventDefault());   // keep the typing line focused
    tabs.querySelectorAll('button').forEach(b => b.onclick = () => { tabs.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); document.body.classList.toggle('chat-only', b.dataset.f === 'chat'); L.scrollTop = L.scrollHeight; });
    inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) close(); }, 0));
  }
  function open() { inp.style.display = 'block'; inp.focus(); document.body.classList.add('chat-open'); L.scrollTop = L.scrollHeight; }
  function close() { inp.value = ''; inp.style.display = 'none'; if (document.activeElement === inp) inp.blur(); document.body.classList.remove('chat-open'); L.scrollTop = L.scrollHeight; }
  return { open, close };
})();

// ------------------------------------------------------------------ quests (shared/quests.js; the server tracks progress and pays rewards)
const meQ = () => ui.state.me || { level: 1, quests: {}, qstate: {} };
function npcName(id) { return QUEST_NPCS[id]?.name || id; }   // a declaration: the landing page may render quests before this line runs
// what the tracker asks you to do: kill and collect steps are written as results in the quest data
// ("Cave Bear slain", "Wolf Pelts gathered"), so turn them into the task; other steps already are one
function trackerTask(step) {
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
  for (const id of ACT1) {
    const Q = QUESTS[id], st = questState(m, id); if (st !== 'active' && st !== 'ready') continue;
    if (st === 'ready') { rows.push({ title: Q.title, task: `Return to ${npcName(Q.to)}`, count: '✓', done: true }); continue; }
    const step = stepOf(m, id), n = m.qstate[id].n, goal = stepGoal(step);
    const counted = goal > 1 || step.type === 'kill' || step.type === 'loot';
    rows.push({ title: Q.title, task: trackerTask(step), count: counted ? `${Math.min(n, goal)}/${goal}` : '', hint: step.hint || '' });
  }
  if (!rows.length) { const next = ACT1.find(id => questState(m, id) === 'offer' && !QUESTS[id].auto); if (next) rows.push({ title: QUESTS[next].title, task: `Speak with ${npcName(QUESTS[next].from)}` }); }
  return all ? rows : rows.slice(0, 4);
}
function renderQuest() {
  $('quest').innerHTML = questRows(meQ()).map(q => `${q.title ? `<div class="qt">${q.title}</div>` : ''}<div class="qo ${q.done ? 'done' : ''}"><span>${q.task}</span>${q.count ? `<b class="qn">${q.count}</b>` : ''}</div>${q.hint ? `<div class="qh">${q.hint}</div>` : ''}`).join('<div class="qsep"></div>');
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
// sound and music volume, in the Help line (H); remembered in this browser
{ const help = document.querySelector('.help');
  if (help && !help.querySelector('.snd-ctl')) {
    help.insertAdjacentHTML('beforeend', `<span class="snd-ctl"><em>· Sound</em><input type="range" min="0" max="100" data-k="master" value="${Math.round(snd.vol.master * 100)}"><em>Music</em><input type="range" min="0" max="100" data-k="music" value="${Math.round(snd.vol.music * 100)}"></span>`);
    help.querySelectorAll('.snd-ctl input').forEach(r => r.addEventListener('input', () => { snd.unlock(); snd.setVolume(r.dataset.k, r.value / 100); }));
  } }
const journal = createQuestJournal({ player: () => meQ(), potionIcon: icon, onShowMap: () => worldMap.open() });
let dialogNpc = null;
// what someone says depends on what they have for you: a reward to hand over, something to tell you, work to offer, or small talk
function openDialog(n) {
  const m = meQ(), N = QUEST_NPCS[n.id], top = npcQuests(m, n.id)[0]; dialogNpc = n;
  $('dlgName').textContent = N.name; $('dlgPortrait').textContent = N.name.split(' ').pop()[0];
  const act = $('dlgActions'); const show = (text, buttons, extra = '') => { $('dlgText').textContent = text; $('dlgExtra').innerHTML = extra; act.innerHTML = ''; for (const [label, fn] of buttons) { const b = document.createElement('button'); b.textContent = label; b.onclick = fn; act.appendChild(b); } $('dialog').classList.add('open'); };
  const close = () => { $('dialog').classList.remove('open'); dialogNpc = null; };
  const lines = (list, last, extra) => { let i = 0; const step = () => i < list.length - 1 ? show(list[i++], [['Continue', step]]) : show(list[i], last, extra); step(); };
  if (!top) return show(N.idle, [['Farewell', close]]);
  const Q = QUESTS[top.id];
  if (top.kind === 'turnin') lines(Q.turnIn, [['Claim reward', () => { net.send({ t: 'quest', id: top.id }); close(); }]], rewardHtml(top.id, m, icon));
  else if (top.kind === 'talk') lines(stepOf(m, top.id).say, [['Continue', () => { net.send({ t: 'talk', npc: n.id }); close(); }]]);
  // before you accept: what the quest asks of you, and what it pays
  else if (top.kind === 'offer') lines(Q.offer, [['Accept', () => { net.send({ t: 'questaccept', id: top.id }); close(); }], ['Not now', close]], `<div class="dlg-q"><div class="dlg-qt">${Q.title} <small>level ${Q.level}</small></div>${objectivesHtml(top.id)}${rewardHtml(top.id, m, icon)}</div>`);
  else { const step = stepOf(m, top.id), goal = stepGoal(step); show(Q.active + (goal > 1 ? ` (${Math.min(m.qstate[top.id].n, goal)}/${goal})` : ''), [['Farewell', close]]); }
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
function makeGather(item, x, z) {
  const g = new THREE.Group(), kind = /moonwort/i.test(item) ? 'herb' : /ledger|letter/i.test(item) ? 'book' : 'crate';
  if (kind === 'crate') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.4, 0.45), GATHER_MAT.crate); b.position.y = 0.2; b.rotation.y = 0.5; b.castShadow = true; g.add(b); }
  else if (kind === 'herb') for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.45, 5), GATHER_MAT.herb); const a = i / 6 * 6.28; l.position.set(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08); l.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); g.add(l); }
  else { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), GATHER_MAT.book); b.position.y = 0.05; b.rotation.y = 0.3; g.add(b); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.y = 0.04; g.add(ring);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.2, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.6; g.add(hit);
  g.position.set(x, 0, z); world.town.add(g);
  return { g, ring, hit, x, z, item };
}
function syncGather() {
  const m = meQ(), want = new Set();
  for (const id of Object.keys(m.qstate || {})) { const step = stepOf(m, id); if (step?.type !== 'collect') continue;
    step.spots.forEach(([x, z], i) => { if (m.qstate[id].got.includes(i)) return; const k = id + ':' + i; want.add(k);
      if (!gatherViews.has(k)) { const v = makeGather(step.item, x, z); v.q = id; v.i = i; v.hit.userData.gather = k; gatherViews.set(k, v); } }); }
  for (const [k, v] of gatherViews) if (!want.has(k)) { world.town.remove(v.g); gatherViews.delete(k); }
}

// ------------------------------------------------------------------ network
let net = null, online = 0, dgKey = 'null';
function onSnap(s) {
  online = s.online;
  const seen = new Set();
  for (const d of s.ents) {
    let v = ents.get(d.id);
    if (d.k == null) { if (!v) continue; d.k = v.d.k; d.n = v.d.n; d.zn = v.d.zn; }   // a creature we already have comes without its fixed details (server.js)
    seen.add(d.id);
    if (!v) { v = makeView(d); ents.set(d.id, v); if (d.k === 'player' && myId && d.id !== myId) log(`${esc(d.n)} has arrived in Ravenhold.`, 'sys'); }
    const jumped = v.zone !== d.zn || Math.hypot(d.x - v.x, d.z - v.z) > 6;
    v.d = d; v.tx = d.x; v.tz = d.z; v.trot = d.r; v.zone = d.zn;
    if (jumped) { v.x = d.x; v.z = d.z; v.rot = d.r; }
    v.c.setDead(d.hp <= 0);
    if (d.k === 'player' && v.c.setGear) { v.c.setGear(d.wp, d.sh, d.wq, d.sq); v.c.setArmour?.(d.ar); v.c.setStyle?.(d.wp === 'sword2' || d.wp === 'hammer' ? 'melee2' : 'melee1'); }
  }
  for (const [id, v] of ents) if (!seen.has(id)) { if (v.d.k === 'player') log(`${esc(v.d.n)} has left.`, 'sys'); removeView(v); ents.delete(id); }
  me = ents.get(myId)?.d || null;
  if (s.me && JSON.stringify(s.me.dg ?? null) !== dgKey) { dgKey = JSON.stringify(s.me.dg ?? null); if (s.me.dg?.dk === 'glacier' && world.glacierObj) { world.glacierObj.set(s.me.dg, glacierFresh); glacierFresh = false; } if (s.me.dg) dgPhase = s.me.dg.ph; ui.state.me && (ui.state.me.dg = s.me.dg); setTimeout(renderQuest, 0); }   // the cave's objective changed
  if (s.me) { ui.update(s.me); if (s.me.full && s.me.level) { if (s.me.level !== myLevel && myKey) touchChar(myKey, { level: s.me.level }); myLevel = s.me.level; } }
  if (s.me?.full) { renderQuest(); syncGather(); journal.render(); } // after ui.update, so it reads the new quest state
  syncLoot(s.loot || []); if (s.chests) syncChests(s.chests);
  if (s.dp != null) { dayP = s.dp; dayAt = performance.now(); }
  const wo = s.me?.dg?.ho; townPortals.sync(wo ? [...(s.tps || []), [myId, 'The way out', myZone, wo[0], wo[1], 0, 1]] : s.tps, myZone, myId); lastTps = s.tps || [];   // after a dungeon's boss: its gold way out
  { const mine2 = (s.tps || []).filter(t => t[0] === myId); myTp = mine2.length ? { home: mine2.find(t => t[5]), far: mine2.find(t => !t[5]) } : null; if (myTp?.far) lastTpFar = myTp.far; }
  for (const e of s.ev) handleEvent(e);
}
const headPos = (v, h = 1.9) => new THREE.Vector3(v.x, h, v.z);
// archer paths: arrows take their element's colour, and frozen enemies stand inside rough, pale ice
const EL_ARROW = { fire: 0xffa04a, lightning: 0xb8c8ff, poison: 0xa8b04a, frost: 0xd4e4ec };
const ICE_GEO = new THREE.IcosahedronGeometry(0.7, 1);
const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0x9fb4be, transparent: true, opacity: 0.26, roughness: 0.1, metalness: 0, flatShading: true, depthWrite: false });
function handleEvent(e) {
  const v = ents.get(e.id), mine = e.id === myId;
  switch (e.e) {
    case 'swing': if (!v) break; v.c.swing?.(); snd.play('swing', v, e.big ? { rate: 0.6, gain: 1.2 } : { rate: v.d.k === 'player' ? 1 : 0.9 }); if (e.c) snd.play('swing', v, { rate: 0.65, gain: 1.1, at: e.c });
      // the boss's paw: a claw sweep in front of him (e.big), and every third blow a second swipe right after (e.c seconds later)
      if (e.big && v.zone === myZone) { const sweep = () => fx.slash(headPos(v, 0.9), v.rot, 2.9, 0x9a78d8); setTimeout(sweep, 230);
        if (e.c) setTimeout(() => { if (v.d.hp > 0) { v.c.swing?.(); setTimeout(sweep, 230); } }, e.c * 1000); }
      break;
    case 'aggro': if (v && /bear/.test(v.d.k) && v.zone === myZone) v.c.roar?.();
      if (v && v.zone === myZone) snd.play(/bear|hollow_king/.test(v.d.k) ? 'roar' : /wolf/.test(v.d.k) ? 'growl' : 'grunt', v, /bear/.test(v.d.k) ? { rate: 0.95 } : { gain: 0.8 }); break;   // bears rear up and roar when they spot you
    case 'shoot': { const t = ents.get(e.tid); if (!v || !t) break; snd.play('bow', v, { rate: e.w === 'crossbow' ? 0.8 : 1 }); snd.play('arrow', v, { at: 0.04, rate: e.w === 'crossbow' ? 0.9 : 1.15 }); v.c.play(e.w === 'crossbow' ? 'xbow' : 'bow', e.w === 'crossbow' ? 0.45 : 0.5);
      setTimeout(() => fx.arrow(handPos(v), headPos(t, 1.2), e.w === 'crossbow', EL_ARROW[e.el], e.el), e.w === 'crossbow' ? 120 : 220); break; }
    case 'skill': playSkill(e, v); skillSound(e, v); break;
    case 'roll': if (v) snd.play('roll', v); v?.c.play('roll', 0.42); if (v) fx.dust(v.c.root.position); break;
    case 'land': if (v) { snd.play('thump', v, { gain: 0.7, rate: 1.2 }); snd.play('rubble', v, { gain: 0.5, rate: 1.1 }); if (DARK && v.d.cls === 'archer') { if (v.zone === myZone) fx.fire.land(headPos(v, 0)); if (mine) shake = 0.2; break; }   // Flame Vault coming down
      if (!v.c.skill?.('land')) v.c.play('slam', 0.35); fx.shock(headPos(v, 0), 3, 0xffb060); if (mine) shake = 0.3; } break;
    case 'dodge': if (v) floatText(headPos(v, 2.2), 'Dodge', 'xp'); break;
    case 'block': if (v) { snd.play('block', v); floatText(headPos(v, 2.2), 'Block', 'dmg'); fx.sparks(headPos(v, 1.2), 10); } break;
    case 'mana': if (mine) snd.ui('potion'); if (v) floatText(headPos(v, 2.1), '+' + e.amt + ' mana', 'xp'); break;
    case 'gold': if (mine) { snd.ui('coins'); if (v) floatText(headPos(v, 2.3), `+${e.amt} gold`, 'gold'); log(`Picked up <b class="gold">${e.amt} gold</b>`, 'loot'); } break;
    case 'picked': if (mine) snd.ui('drop', { rate: 1.3, gain: 0.6 }); if (mine) log(`Picked up <b style="color:${e.c || RARITY[e.r].color}">${esc(e.n)}</b>`); break;
    case 'stone': if (mine) { const S = STONES[e.kind], nm = `<b style="color:${RARITY[e.r]?.color}">${esc(e.name)}</b>`, af = e.k && AFFIXES[e.k] ? `<b>${esc(AFFIXES[e.k].label(e.v ?? '#'))}</b>` : '';
      snd.ui('anvil', { gain: 0.7, rate: e.res === 'crumble' ? 0.8 : 1.5 });
      const ts = e.ts?.length ? ` (${e.ts.map(t => `<b style="color:${TIER_COL[t]}">T${t}</b>`).join(' ')})` : '', tg = e.t ? `<b style="color:${TIER_COL[e.t]}">T${e.t}</b> ` : '';   // the new rolls' tiers
      const what = { reroll: `${nm} rolls ${e.n} new affix${e.n === 1 ? '' : 'es'}${ts}`, seal: `${nm} keeps ${af} and rolls the rest anew${ts}`, add: `${nm} gains ${tg}${af}`, remove: `${nm} loses ${af}`,
        rare: `${nm} rises to Rare${ts}`, unique: `${nm} rises to Unique!${ts}`, crumble: `the stone crumbles; ${nm} stays Rare` }[e.res] || nm;
      log(`<span style="color:${S?.col}">${S?.name || 'Stone'}</span>: ${what}.${e.left ? ` (${e.left} left)` : ''}`, 'loot'); } break;
    case 'deny': if (mine) { notice(e.msg); snd.ui('deny'); } break;
    case 'chestopen': { const c = chestViews.get(e.cid); c?.openNow(); if (c && c.zn === myZone) { chestBurst(fx, e.x, e.z); snd.play('click', e, { rate: 0.8 }); snd.play('anvil', e, { gain: 0.35, rate: 1.6, at: 0.08 }); snd.play('coins', e, { at: 0.3 }); }
      if (mine) { v?.c.play?.('pickup', 0.6); floatText(new THREE.Vector3(e.x, 1.6, e.z), e.k === 'iron' ? 'Iron-bound Chest' : 'Wooden Chest', 'gold'); } break; }
    case 'drop': if (e.g && e.r < lootMin) break;   // filtered gear: no sound or sparkle
      if (me && Math.hypot(e.x - me.x, e.z - me.z) < 30) snd.play(e.r >= 2 ? 'rare' : 'drop', e, { gain: e.r >= 2 ? 0.8 : 0.6, far: 40 }); if (e.r >= 1) setTimeout(() => { const l = lootViews.get(e.id); if (l) fx.sparkle(l.pos, RARITY[e.r].color); }, 60); break;
    case 'pvp': if (v) log(`${esc(v.d.n)} ${e.on ? 'is now open to PvP' : 'left PvP'}.`, 'sys'); break;
    case 'hit': {
      if (!v) break;
      if (!e.dot) { snd.play('hit', v); if (e.crit) snd.play('crit', v); if (mine && Math.random() < 0.3) snd.play('grunt', v, { gain: 0.6 }); }
      if (e.dot) { if (mine || e.by === myId) floatText(headPos(v, 1.9), e.dmg, mine ? 'hurt' : e.dot === 'fire' ? 'burn' : 'venom'); break; }
      if (v.d.ms && e.by === myId && !(shieldHintAt > time)) { shieldHintAt = time + 6; notice('Shielded: break her crystal pillars first'); }
      if (v.d.ia && e.by === myId && !(shieldHintAt > time)) { shieldHintAt = time + 6; notice('Ice armour: lead him past a burning brazier'); }
      if (v.c.rift && e.by === myId && !riftHint) { riftHint = true; notice('Rift Stone: creatures pour out as it cracks — break it for its treasure'); }
      v.c.hurt(); if (GOLEM.test(v.d.k)) fx.iceChips(headPos(v, 1.25), e.crit ? 18 : 10); else if (v.c.rift) fx.sparks(headPos(v, 1.3), e.crit ? 16 : 9); else fx.blood(headPos(v, 1.25), e.crit ? 22 : 12);
      if (e.by) { const a = ents.get(e.by); if (a && a.d.k === 'player') fx.sparks(headPos(v, 1.3), 5); }
      if (mine || e.by === myId || v.zone === myZone) floatText(headPos(v, 2.1), e.dmg + (e.crit ? '!' : ''), mine ? (e.fp * 3 >= e.dmg ? 'hurt frosty' : e.bp * 3 >= e.dmg ? 'hurt burning' : 'hurt') : e.crit ? 'crit' : 'dmg');   // a third or more of it frost: icy blue; fire: ember orange
      if (mine) shake = 0.25;
      break;
    }
    case 'shot': {
      const t = ents.get(e.tid); if (!v || !t) break; v.c.shoot();
      setTimeout(() => { const from = new THREE.Vector3(); v.c.muzzle.getWorldPosition(from); if (from.y < 0.5) from.set(v.x + Math.sin(v.rot) * 0.6, 1.35, v.z + Math.cos(v.rot) * 0.6); if (FAN) fx.bolt(from, headPos(t, 1.25), THEME.skill.bolt); else fx.muzzle(from, headPos(t, 1.3)); }, 180);
      if (mine) shake = 0.18;
      break;
    }
    case 'die':
      if (v && v.zone === myZone && GOLEM.test(v.d.k)) {   // a golem shatters: shards, glints and frost, the crack of breaking ice
        const s = v.d.k === 'frost_colossus' ? 2.6 : /ice_golem|matron|warden/.test(v.d.k) ? 1.5 : v.d.k === 'crystal_pillar' ? 1.1 : 0.8; fx.shatter(new THREE.Vector3(v.x, 0, v.z), s);
        snd.play('shatter', v, { rate: 1.15 - s * 0.18, gain: 0.7 + s * 0.15, far: 40 }); snd.play('icecrack', v, { rate: 0.8, gain: 0.6 }); if (s > 2) shake = 0.5; setTimeout(() => { v.gone = true; }, 120); }
      else if (v && v.zone === myZone && v.c.rift) { snd.play('rubble', v, { gain: 1.1, far: 45 }); snd.play('shatter', v, { rate: 0.6, gain: 0.8, far: 45 }); shake = Math.max(shake, 0.35); }   // a Rift Stone breaks
      else if (v && v.zone === myZone) { const k = v.d.k;   // a last cry: a wolf's, a beast's, or a man's
        snd.play(/wolf/.test(k) ? 'wdeath' : /bear|hollow_king/.test(k) ? 'bdeath' : 'hdeath', v, /hollow_king/.test(k) ? { rate: 0.75, gain: 1.2, far: 45 } : {}); }
      if (v && v.d.k !== 'player' && e.by === myId) {
        log(`You defeated <b>${esc(dname(v.d))}</b>.`);
      }
      if (mine) log('You were struck down.', 'sys');
      break;
    case 'arc': { const t = ents.get(e.to); if (!t || t.zone !== myZone) break; snd.play('lightning', t, { gain: 0.5, rate: 1.3 }); const from = e.x != null ? new THREE.Vector3(e.x, 1.25, e.z) : v ? headPos(v, 1.2) : null; if (from) fx.arc(from, headPos(t, 1.2)); break; }
    case 'zone': if (e.zn === myZone) fx.zoneStart(e.zid, e.k, e.x, e.z, e.r, e.dur, e.vx, e.vz); break;
    case 'zoneend': fx.zoneEnd(e.zid); break;
    case 'boom': { const at2 = new THREE.Vector3(e.x, 0, e.z);
      if (e.el === 'nova') { snd.play('freeze', e, { far: 45 }); snd.play('shatter', e, { far: 45, gain: 0.7 }); fx.shock(at2, e.r || 5, 0xa8dcff); fx.iceSpikes(at2, (e.r || 5) * 0.8, 16); fx.frost?.wave?.(at2, e.r || 5); break; }   // a frost nova or a crystal burst (the glacier's guardians)
      if (e.el === 'frost' && DARK) {   // a Frost Trap springing: a column of ice up the middle, a dome of frost that shatters, crystals round it
        snd.play('freeze', e, { far: 45 }); snd.play('thump', e, { far: 45, gain: 0.6 }); setTimeout(() => snd.play('shatter', e, { far: 45, gain: 0.8 }), 440);
        fx.frost.column(at2, 2.4); fx.frost.dome(at2, 3.4, 0.5, true); fx.frost.spikes(at2, 2.4, 10, 1); fx.frost.wave(at2, 3.5); fx.frost.decal(at2, 3.4, 3.5); fx.statusBurst(at2.clone().setY(0.6), 'frz'); break; }
      snd.play('thump', e, { far: 45 }); snd.play('rubble', e, { far: 45, rate: 0.8 });
      if (e.el === 'frost') { fx.iceSpikes(at2, 2.4, 10); fx.shock(at2, 3.5, 0xc8dce6); fx.statusBurst(at2.clone().setY(0.6), 'frz'); fx.shards(at2.clone().setY(0.5), at2.clone().setY(0.5).add(new THREE.Vector3(0.01, 0, 0)), 3.5, Math.PI); break; }
      if (e.el === 'holy') { fx.shock(at2, 3, 0xffe2a0); fx.shock(at2, 1.6, 0xfff6e0); fx.aura(at2, 0xffd27a); break; }   // Saint's Ruin
      if (e.el === 'slam') { fx.shock(at2, 3.6, 0xb08a5a); fx.shock(at2, 2.2, 0xffd0a0); fx.dustBurst(at2, 3.4); shake = Math.max(shake, 0.45); break; }   // the boss's slam lands
      if (e.el === 'fire' && DARK) { fx.fire.burst(at2, 2.6); break; }   // a burning enemy going up (Phoenix Arrow's pyre)
      fx.boom(at2, e.el === 'gas' ? 0xc8a040 : 0xff7a2a); fx.shock(at2, 3, e.el === 'gas' ? 0xa6b04a : 0xff8a3a); break; }
    case 'strike': snd.play('lightning', e, { far: 45 }); fx.skyBolt(new THREE.Vector3(e.x, 0, e.z)); break;
    // the dungeon
    case 'brazier': if (mine) { const at = new THREE.Vector3(e.x, 1.2, e.z); snd.play('fire', { x: e.x, z: e.z }, { gain: 1, rate: 0.85 }); snd.play('thump', { x: e.x, z: e.z }, { gain: 0.5 }); fx.boom(at, 0xff7a2a);
      notice(`Brazier lit (${e.n}/${e.of})`); log(e.n < e.of ? `A brazier flares up on the lake (${e.n}/${e.of}).` : 'The third brazier flares up.', 'quest'); } break;
    case 'gate': if (mine) { const seal = e.g === 'colossus';
      toast(seal ? `${e.name} breaks<br><small style="font-size:18px">The way into the Colossus's hall is open</small>` : `${e.name} melts<br><small style="font-size:18px">The ways north and east are open</small>`);
      log(seal ? `<b>${e.name}</b> breaks under the three runes. The way into the Hall of the Colossus is open.` : `<b>${e.name}</b> melts away. The ways north to the Crystal Grotto and east to the Crevasse are open.`, 'quest');
      snd.ui('quest', { gain: 0.8 }); const w = world.glacierObj?.walls.find(q => q.gate.id === e.g); if (w) { snd.play('icecrack', { x: w.pts[0][0], z: w.pts[0][1] }, { gain: 1, rate: 0.8, far: 60 }); w.pts.forEach(([x, z], i) => i % 2 || fx.shatter(new THREE.Vector3(x, 0, z), 0.9)); } shake = 0.35; } break;
    case 'aim': if (v?.zone === myZone) { fx.warnLine(e.x, e.z, e.tx, e.tz, e.t); v.c.shoot?.(); } break;   // a Rime Caster about to throw: a red line along the throw
    case 'iceshard': if (v?.zone === myZone) { const m = new THREE.Mesh(SHOT.geo, ICICLE.mat); m.position.set(e.x, 1.25, e.z); m.rotation.y = Math.atan2(e.vx, e.vz); scene.add(m); SHOT.live.set(e.sid, { m, vx: e.vx, vz: e.vz, t: e.t }); snd.play('icecast', v, { gain: 0.5, rate: 1.4, far: 30 }); } break;
    case 'shardend': { const q = SHOT.live.get(e.sid); if (q) { scene.remove(q.m); SHOT.live.delete(e.sid); fx.iceChips(new THREE.Vector3(e.x, 1.1, e.z), 8); } } break;
    case 'icicles': if (v?.zone === myZone) { for (const [x, z] of e.pts) { fx.warn(x, z, e.r, e.t); dropIcicle(x, z, e.t); } snd.play('icecast', v, { rate: 0.6, gain: 0.8, far: 40 }); setTimeout(() => snd.play('shatter', me || v, { gain: 0.9, rate: 0.9 }), e.t * 1000); } break;
    case 'phase': if (v?.zone === myZone) { shake = 0.5; snd.play('roar', v, { rate: 0.55, gain: 1.1, far: 60 });
      if (e.n === 2) { toast('His ice armour forms<br><small style="font-size:18px">Lead him past a burning brazier to melt it</small>'); log('The Colossus grows a shell of ice. It melts beside the burning braziers in his hall.', 'quest'); }
      if (e.n === 3) { toast('The storm breaks<br><small style="font-size:18px">Whiteouts, and golems out of the snow</small>'); log('The Colossus calls the storm: whiteouts, and Shard Golems out of the snow. He strikes faster now.', 'quest'); } } break;
    case 'armour': if (v?.zone === myZone) { if (e.on) notice('His ice armour forms again'); else { notice('His ice armour shatters!'); fx.shatter(new THREE.Vector3(e.x, 0, e.z), 2.2); snd.play('shatter', v, { gain: 1, rate: 0.8, far: 60 }); snd.play('icecrack', v, { gain: 0.8, far: 60 }); shake = 0.3; } } break;
    case 'whiteout': if (mine) whiteout(e.t); break;
    case 'enrage': if (v?.zone === myZone) { toast('The Colossus rages<br><small style="font-size:18px">His blows are far harder now</small>'); log('The Colossus rages: every blow far harder now.', 'quest'); snd.play('roar', v, { rate: 0.5, gain: 1.2, far: 80 }); shake = 0.6; } break;
    case 'firstclear': if (mine) { setTimeout(() => toast(`First clear of ${e.name}<br><small style="font-size:18px">+${e.xp} experience, and a Unique at the Colossus's feet</small>`), 2600); log(`Your first clear of <b>${e.name}</b>: +${e.xp} experience, and a Unique lies at the Colossus's feet.`, 'quest'); } break;
    case 'stonewave': if (v && v.zone === myZone) { v.c.wave?.(); snd.play('roar', v, { rate: 0.7, gain: 0.8, far: 40 }); snd.play('magic', v, { rate: 0.6, gain: 0.7 }); if (Math.hypot(v.x - (me?.x ?? 0), v.z - (me?.z ?? 0)) < 30) notice(e.i === 2 ? 'The rift tears wide: its last wave comes out' : 'The Rift Stone cracks, and creatures pour out'); } break;
    case 'stonebreak': if (v && v.zone === myZone && Math.hypot(v.x - (me?.x ?? 0), v.z - (me?.z ?? 0)) < 30) { toast('The Rift Stone breaks<br><small style="font-size:18px">Its treasure lies scattered</small>'); log('The <b>Rift Stone</b> breaks, and its treasure spills out.', 'quest'); snd.ui('quest', { gain: 0.6 }); } break;
    case 'wayout': if (mine) { notice('A way out has opened where the boss fell'); log('A golden portal has opened where the boss fell: step into it to leave, back to the dungeon\'s door.', 'quest'); snd.ui('magic', { rate: 0.8, gain: 0.9 }); fx.aura(new THREE.Vector3(e.x, 0, e.z), 0xffb040); } break;
    case 'minidown': if (mine) { toast(`${e.name} falls<br><small style="font-size:18px">Take the Frost Rune</small>`); log(`<b>${e.name}</b> falls, and a Frost Rune lies where it stood.`, 'quest'); snd.ui('quest', { gain: 0.7 }); } break;
    case 'rune': if (mine) { snd.play('icecast', me, { gain: 0.9, rate: 1.2 }); notice(`Frost Rune (${e.n}/${e.of})`); log(e.n < e.of ? `You take a Frost Rune (${e.n}/${e.of}).` : 'You hold all three Frost Runes. The Colossus Seal gives way.', 'quest'); } break;
    case 'regrow': if (myZone === 'glacier') { fx.sparkle(new THREE.Vector3(e.x, 0, e.z), 0xb890ff); snd.play('icecrack', { x: e.x, z: e.z }, { gain: 0.6, rate: 1.3 }); if (ents.get(e.id)?.d.aggro !== undefined) notice('The Matron grows a crystal pillar back'); } break;
    case 'knock': if (mine) { shake = 0.4; fx.dustBurst(new THREE.Vector3(e.x, 0, e.z), 1); } break;
    case 'dgstart': if (mine) { if (e.dk === 'glacier') { toast(`${GLACIER.name}<br><small style="font-size:18px">Light the three braziers to melt the Ice Wall</small>`); log(`You enter <b>${GLACIER.name}</b>. An Ice Wall seals the way on from the Frozen Lake: light the three braziers on the lake to melt it.`, 'quest'); glacierFresh = true; }
      else { const DG = DUNGEONS[e.dk] || CAVE, where = DG.theme === 'ice' ? 'here' : 'in the cave'; toast(`${DG.name}<br><small style="font-size:18px">Kill all the monsters ${where}</small>`); log(`You enter <b>${DG.name}</b>. Kill every creature ${where}.`, 'quest'); } } break;
    case 'bossrise': if (mine) { snd.ui('roar', { rate: 0.55, gain: 1 }); { const ice = DGN(myZone)?.theme === 'ice'; toast(`${e.name} awakens<br><small style="font-size:18px">${myZone === 'glacier' ? 'The seal is broken. The ice itself stirs.' : ice ? 'The ice is clear. Its master comes.' : 'The cave is clear. Its master comes.'}</small>`); log(`<b>${e.name}</b> has woken in the deepest chamber.`, 'quest'); shake = 0.6; fx.shock(new THREE.Vector3(e.x, 0, e.z), 6, ice ? 0x9fd8f0 : 0x8a6a4a); } } break;
    case 'dgclear': if (mine) { snd.ui('quest', { gain: 1 }); snd.ui('levelup', { rate: 0.8 }); const dn = (DGN(myZone) || CAVE).name; toast(`${e.name} has fallen<br><small style="font-size:18px">${dn} is cleared</small>`); log(`<b>${e.name}</b> has fallen. ${dn} is cleared — take its treasure and leave the way you came in.`, 'quest'); } break;
    case 'tele': if (v?.zone === myZone) { snd.play('roar', v, { rate: 0.7, gain: 1.1 }); fx.warn(e.x, e.z, e.r, e.t); v.c.roar?.(); } break;   // the boss's slam: a red circle, get out
    case 'charge': if (v?.zone === myZone) { snd.play('roar', v, { rate: 0.85 }); fx.warnLine(v.x, v.z, e.x, e.z, e.t); v.c.roar?.(); } break;   // lowers its head, then charges along the line
    case 'summon': if (v?.zone === myZone) { snd.play('howl', v, { gain: 0.9 }); snd.play('roar', v, { rate: 0.65, at: 0.3 }); v.c.roar?.(); fx.shock(headPos(v, 0), 7, 0x6a5a8a); if (mine || v.d.aggro) shake = 0.35; } break;   // calls wolves out of the dark
    case 'bloom': if (v) { fx.boom(headPos(v, 0), 0x8aa040); fx.shock(headPos(v, 0), 4, 0xa6b04a); } break;
    case 'spread': if (v) fx.shock(headPos(v, 0), 5, 0xa6b04a); break;
    case 'fx': if (v && v.zone === myZone) { if (e.k === 'shroud') { fx.aura(headPos(v, 0), 0x6a5aaa); snd.play('magic', v, { rate: 0.5 }); if (e.id === myId) notice('Nightfall shrouds you'); } else { fx.statusBurst(headPos(v, 1.1), e.k); if (e.k === 'frz') { snd.play('freeze', v, { gain: 0.45, rate: 1.15 }); if (DARK) fx.frost.burst(headPos(v, 1.0), 5, 0.5); } } } break;
    case 'respec': if (mine) { toast(`Skill tree reset<br><small style="font-size:18px">${e.cost} gold · choose again</small>`); log(`You reset your skill tree for <b>${e.cost} gold</b>.`, 'quest'); } break;
    case 'pathpick': if (mine) { const A = ACTIVE[e.s]; toast(`${A.name}<br><small style="font-size:18px">${ELEMENTS[e.el].name} skill unlocked</small>`); log(`You unlocked <b style="color:${ELEMENTS[e.el].col}">${A.name}</b>.`, 'quest'); } break;
    case 'heal': if (mine) snd.ui('potion'); if (v) { fx.heal(headPos(v, 0.2)); floatText(headPos(v, 2.1), '+' + e.amt, 'heal'); } break;
    case 'xp': if (mine) floatText(headPos(v, 2.4), '+' + e.amt + ' xp', 'xp'); break;
    case 'lvl': if (mine) snd.ui('levelup', { gain: 1 }); if (v) { fx.levelUp(headPos(v, 0)); if (mine) toast(`Level ${e.lvl}<br><small style="font-size:18px">+1 skill point · +1 passive point · the smith has new stock</small>`); else log(`${esc(v.d.n)} reached level ${e.lvl}.`, 'sys'); } break;
    case 'nomana': if (mine) { notice('Not enough mana'); snd.ui('deny'); } break;
    case 'reroll': if (mine) { snd.ui('anvil', { gain: 1, rate: 1.15 }); ui.rerollResult?.(e); log(`Oswin rerolls <b>${esc(e.name)}</b>: quality ${e.from}% → ${e.to}%.`, 'loot'); } break;
    case 'stashtab': if (mine) { snd.ui('coins'); log(`Your stash has a new tab (tab ${e.n}) for <b class="gold">${e.cost.toLocaleString('en-US')} gold</b>.`, 'loot'); } break;
    case 'salvage': if (mine) { snd.ui('anvil', { gain: 0.9, rate: 0.85 }); ui.salvageResult?.(e); log(`Oswin breaks down ${e.n} item${e.n > 1 ? 's' : ''}: <b>+${e.scrap} Iron Scrap</b>${e.gstone ? `, <b style="color:#f2c84a">+${e.gstone} Golden Stone${e.gstone > 1 ? 's' : ''}</b>` : ''}.`, 'loot'); } break;
    case 'forge': if (mine) { snd.ui(e.ok ? 'anvil' : 'crack', { gain: 1 }); ui.forgeResult?.(e); if (e.ok) log(`The forge holds: <b>${esc(e.name)}</b>.`, 'loot'); else log(`The forging failed${e.up < e.from ? `; it fell back to <b>+${e.up}</b>` : ''}.`, 'sys'); } break;
    case 'nostam': if (mine) { snd.ui('deny'); notice('Too winded to roll'); ui.winded?.(); } break;
    case 'questaccept': if (mine) { snd.ui('page'); log(`Quest accepted: <b>${QUESTS[e.q].title}</b>`, 'quest'); if (QUESTS[e.q].auto) toast(`${QUESTS[e.q].title}<br><small style="font-size:18px">${QUESTS[e.q].steps[0].text}</small>`); } break;
    case 'qprog': if (mine) { const step = QUESTS[e.q].steps[e.s], goal = stepGoal(step); if (goal > 1 && e.n < goal) log(`${step.text}: ${e.n}/${goal}`, 'quest'); if (step.type === 'reach' && step.lore && e.n >= goal) showLore(step.place || QUESTS[e.q].title, step.lore); } break;
    case 'qstep': if (mine) toast(`New objective<br><small style="font-size:18px">${QUESTS[e.q].steps[e.s].text}</small>`); break;
    case 'qready': if (mine) snd.ui('quest', { gain: 0.7 }); if (mine) toast(`Objective complete<br><small style="font-size:18px">Return to ${npcName(QUESTS[e.q].to)}</small>`); break;
    case 'qitem': if (mine && v) { floatText(headPos(v, 2.4), '+ ' + e.item, 'gold'); fx.sparkle(headPos(v, 0), 0xffd27a); } break;
    case 'gather': if (mine) { const lore = QUESTS[e.q].steps[e.s]?.lore?.[e.i]; if (lore) setTimeout(() => showLore(e.item, lore), 700); }
      if (mine && v) { v.c.play('pickup', 0.75); floatText(headPos(v, 2.4), '+ ' + e.item, 'gold'); const g = gatherViews.get(e.q + ':' + e.i); if (g) { fx.sparkle(g.g.position, 0xffd27a); world.town.remove(g.g); gatherViews.delete(e.q + ':' + e.i); } } break;
    case 'escorted': if (mine) log(`${npcName(QUESTS[e.q].steps.find(s2 => s2.type === 'escort').npc)} made it safely.`, 'quest'); break;
    case 'questfail': if (mine) { toast(`Quest failed<br><small style="font-size:18px">${npcName(e.npc)} has fallen. Speak to them to try again.</small>`); log(`<b>${QUESTS[e.q].title}</b> failed: ${npcName(e.npc)} has fallen.`, 'sys'); } break;
    case 'questdone': if (mine) { snd.ui('quest', { gain: 1 }); const q = QUESTS[e.q]; toast(e.q === ACT1.at(-1) ? `Act 1 complete<br><small style="font-size:18px">${q.title}</small>` : `Quest complete<br><small style="font-size:18px">${q.title}</small>`); log(`Quest complete: <b>${q.title}</b>`, 'quest'); } break;
    case 'chat': {   // everyone reads it in the log (with where the speaker is, if not here); those in the same place see it over their head
      const here = v && v.zone === myZone, where = v && !here ? ` <i class="where">· ${esc(v.zone === 'away' ? 'elsewhere' : THEME.zones?.[v.zone] || ZONES[v.zone]?.name || 'elsewhere')}</i>` : '';
      log(`<b class="${mine ? 'me' : ''}">${esc(v?.d.n || 'Someone')}:</b> ${esc(e.text)}${where}`, 'chat');
      if (here) { v.bubble?.el.remove(); const el = document.createElement('div'); el.className = 'bubble' + (mine ? ' me' : ''); el.textContent = e.text; labels.appendChild(el); v.bubble = { el, t: Math.min(9, 4 + e.text.length * 0.06) }; }
      if (!mine && DARK) snd.ui('click', { gain: 0.35, rate: 1.6 });
      break; }
    case 'tpcast': if (v && v.zone === myZone) { fx.aura(headPos(v, 0), 0x4aa0ff); snd.play('magic', v, { rate: 0.6, gain: 0.8 }); } if (mine) { tpCasting = e.t; notice('Opening a portal to town\u2026'); } break;
    case 'tpcancel': if (mine) { tpCasting = 0; notice(e.why === 'hit' ? 'The portal spell was broken' : 'Town portal cancelled'); } break;
    case 'portal': if (v) fx.portal(headPos(v, 0)); if (mine) snd.ui('magic', { rate: 0.7, gain: 0.9 }); if (mine && e.via) { tpCasting = 0;   // through a town portal: its own loading screen, gone again once you're there
        const back = e.via === 'tpback', dgz = back ? DGN(e.zone) : DGN(myZone), cave = !!dgz;
        loadScreen.show(back ? 'tpback' : 'tptown', { title: back ? (cave ? dgz.name : placeName(lastTpFar?.[3], lastTpFar?.[4])) : 'Ravenhold', cave, dg: dgz });
        if (e.zone === myZone) loadScreen.hide(); }
      else if (mine && (DGN(e.zone) || DGN(myZone))) { const dgz = DGN(e.zone) || DGN(myZone); loadScreen.show(DGN(e.zone) ? 'enter' : dgPhase === 'done' ? 'cleared' : 'leave', { dg: dgz }); if (e.zone === myZone) setTimeout(() => loadScreen.hide(), 900); }   // (a fresh copy of the dungeon you're in: no zone change will hide it)
      if (mine) { $('fade').style.opacity = 1; setTimeout(() => $('fade').style.opacity = 0, 280); } break;   // (this break was lost inside the comment above from 14 Nov: leaving a dungeon fell through to 'respawn' and showed the death screen)
    case 'respawn': if (mine && e.cp) { const dgz = DGN(myZone); loadScreen.show('death', { dg: dgz, cp: true }); setTimeout(() => loadScreen.hide(), 1800); log('You wake at the Ice Gate. Everything you have done here stays done.', 'sys'); }   // a dungeon checkpoint: same copy, back at its gate
    else if (mine) { if (DGN(myZone)) { const dgz = DGN(myZone); loadScreen.show('death', { dg: dgz }); log(`You wake outside ${dgz.name}. Going back in starts it afresh.`, 'sys'); }   // died in a dungeon
      $('fade').style.opacity = 1; setTimeout(() => $('fade').style.opacity = 0, 300); } break;
  }
}

function enterGame(o) {   // from the landing page: { name, cls, look, key (guest) | token + char | token + create }
  if (o.key) { myKey = o.key; touchChar(o.key, { last: Date.now() }); }
  net = connect({
    name: o.name, look: o.look | 0, cls: o.cls, key: o.key || null, token: o.token || null, char: o.char || null, create: o.create || null,
    onWelcome: (id, w) => { myId = id; landing.noteChar(w?.charId);
      // ?tp=x,z (and ?dg=key: into a fresh copy of that dungeon first): the map editor's "Play here" (dev servers only; others ignore it)
      const Q = new URLSearchParams(location.search), tp = /^(-?[\d.]+),(-?[\d.]+)$/.exec(Q.get('tp') || ''), dgq = /^[a-z][a-z0-9_]*$/.test(Q.get('dg') || '') ? Q.get('dg') : null;
      if (dgq) setTimeout(() => net.send({ t: 'dev', c: 'dungeon', k: dgq }), 300);
      if (tp) setTimeout(() => net.send({ t: 'dev', c: 'tp', x: +tp[1], z: +tp[2] }), dgq ? 2500 : 300);
      if (tp || dgq) history.replaceState(null, '', location.pathname);
      if (w?.loaded) { if (myKey) touchChar(myKey, { name: w.name, cls: w.cls, level: w.level }); log(`Welcome back, <b>${esc(w.name)}</b>.`, 'sys'); return; }
      log(FAN ? 'Welcome to Ravenhold. Strange green light flickers beyond the east gate…' : 'Welcome to Ravenhold. The harbourmaster is looking for a sellsword…', 'sys'); },
    onSnap, onMode: (m, msg) => {
      $('netmode').textContent = m === 'online' ? 'multiplayer' : m === 'offline' ? 'offline (local sim)' : m === 'elsewhere' ? 'opened in another window' : m === 'refused' ? 'not allowed' : 'disconnected';
      if (m === 'refused') { alert(msg || 'Could not enter the game.'); location.reload(); }
    },
  });
}

// ------------------------------------------------------------------ input
const ray = new THREE.Raycaster(); const mouse = new THREE.Vector2(); let mouseIn = false;
let hover = null, holding = false, lastMoveSend = 0, targetId = null, shake = 0, talkTo = null;
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function pick() {
  ray.setFromCamera(mouse, camera);
  const hitMeshes = []; for (const v of ents.values()) if (v.d.k !== 'player' && v.d.k !== 'escort' && v.zone === myZone && v.d.hp > 0 && v.c.root.visible) hitMeshes.push(v.hit);   // (only what's on screen: hidden models keep old positions, see `actors`)
  if (ui.state.me?.pvp) for (const v of ents.values()) if (v.d.k === 'player' && v.d.id !== myId && v.d.pvp && v.zone === myZone && v.d.hp > 0 && v.c.root.visible) hitMeshes.push(v.hit);
  const h = ray.intersectObjects(hitMeshes, false)[0];
  if (h) return { kind: 'enemy', view: h.object.userData.view };
  { const vh = ray.intersectObjects(vendorNpcs.filter(q => (q.V.zone || 'town') === myZone).map(q => q.hit), false)[0]; if (vh) return { kind: 'vendor', V: vh.object.userData.vendor }; }   // the vendors in town, the stash at home
  if (myZone === 'town') { const nh = ray.intersectObjects(questNpcs.map(q => q.hit), false)[0]; if (nh) return { kind: 'npc', n: nh.object.userData.npc }; }
  if (myZone === 'town' && gatherViews.size) { const gh = ray.intersectObjects([...gatherViews.values()].map(g => g.hit), false)[0]; if (gh) return { kind: 'gather', k: gh.object.userData.gather }; }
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
  const p = pick(); if (!p) return;
  if (e.button === 2) { castBar('rmb', p); return; }
  if (e.button !== 0) return;
  talkTo = null; talkVendor = null; gatherTo = null;
  if (p.kind === 'enemy') { net.send({ t: 'attack', id: p.view.d.id }); targetId = p.view.d.id; fx.clickAt(p.view.x, p.view.z, 0xff6a4a); }
  else if (p.kind === 'vendor') { talkVendor = p.V; const a = Math.atan2(me.x - p.V.x, me.z - p.V.z); net.send({ t: 'move', x: p.V.x + Math.sin(a) * 1.6, z: p.V.z + Math.cos(a) * 1.6 }); fx.clickAt(p.V.x, p.V.z, 0xffd27a); }
  else if (p.kind === 'npc') { talkTo = p.n; const a = Math.atan2(me.x - p.n.x, me.z - p.n.z); net.send({ t: 'move', x: p.n.x + Math.sin(a) * 1.4, z: p.n.z + Math.cos(a) * 1.4 }); fx.clickAt(p.n.x, p.n.z, 0xffd27a); }
  else if (p.kind === 'gather') { const g = gatherViews.get(p.k); if (g) { gatherTo = p.k; net.send({ t: 'move', x: g.x, z: g.z }); fx.clickAt(g.x, g.z, 0xffd27a); } }
  else if (p.kind === 'tp' && p.v.dg) { net.send({ t: 'portal', id: 'dg-home' }); fx.clickAt(p.v.x, p.v.z, 0xffc060); }   // the dungeon's way out
  else if (p.kind === 'tp') { if (p.v.owner !== myId) notice(`${p.v.name}'s portal`); else { net.send({ t: 'portal', id: p.v.home ? 'tp-back' : 'tp-home' }); fx.clickAt(p.v.x, p.v.z, 0x6ab0ff); } }
  else if (p.kind === 'chest') { net.send({ t: 'chest', id: p.v.id }); fx.clickAt(p.v.x, p.v.z, 0xffd27a); }
  else if (p.kind === 'brazier') { net.send({ t: 'brazier', i: p.i }); const B = GLACIER.braziers[p.i]; fx.clickAt(B.x, B.z, 0xff9a4a); }
  else if (p.kind === 'portal') { net.send({ t: 'portal', id: p.p.id }); const wp = p.p.mesh.getWorldPosition(new THREE.Vector3()); fx.clickAt(wp.x, wp.z); }
  else { net.send({ t: 'move', x: p.point.x, z: p.point.z }); fx.clickAt(p.point.x, p.point.z); targetId = null; holding = true; lastMoveSend = performance.now(); }
});
addEventListener('pointerup', () => holding = false);
canvas.addEventListener('wheel', e => { zoomT = Math.min(CAM.zoomMax, Math.max(CAM.zoomMin, zoomT * (e.deltaY > 0 ? 0.9 : 1.1))); }, { passive: true });
// cast the skill bound to a bar key: enemy-targeted, ground-targeted or self-centred
function castBar(key, pk) {
  const s = ui.state.me?.bar?.[key]; if (!s) { ui.flash(key); notice('No skill on this slot — open Skills (K)'); return; }
  const A = ACTIVE[s], aim = aimOf(s); if (!A) return; pk = pk || pick(); ui.flash(key);
  if (aim === 'self') return net.send({ t: 'cast', s });
  if (aim === 'ground') { const pt = pk?.kind === 'enemy' ? { x: pk.view.x, z: pk.view.z } : pk?.point; if (pt) { net.send({ t: 'cast', s, x: pt.x, z: pt.z }); fx.clickAt(pt.x, pt.z, 0xffb060); } else net.send({ t: 'cast', s }); return; }   // nothing under the cursor: the server aims at the nearest enemy
  // the enemy under the cursor, else the current target if it's still alive here, else the nearest enemy in reach
  const live = v => v && v.d.hp > 0 && v.zone === myZone;
  let id = pk?.kind === 'enemy' ? pk.view.d.id : live(ents.get(targetId)) ? targetId : null;
  if (!id) { const reach = (ui.state.me?.stats?.range || 10) + 2; let bd = reach;
    for (const v of ents.values()) { if (!live(v) || v.d.k === 'player' || v.d.k === 'escort') continue; const d = Math.hypot(v.x - me.x, v.z - me.z); if (d < bd) { bd = d; id = v.d.id; } } }
  if (!id) { notice('No target in range'); return; }
  targetId = id; net.send({ t: 'cast', s, id });
}
const flashSlot = () => {};
let talkVendor = null, myLevel = 1;
function groundUnderMouse() { ray.setFromCamera(mouse, camera); const g = new THREE.Vector3(); return ray.ray.intersectPlane(groundPlane, g) ? g : null; }
let night = 0, nightT = 0;
document.addEventListener('click', e => { if (e.target.closest?.('button, .slot, .it, .hbm, .wm-f')) snd.ui('click'); }, true);
addEventListener('keydown', e => {
  if (!e.repeat && 'ikcpjmIKCPJM'.includes(e.key) && e.key.length === 1 && net && document.activeElement?.tagName !== 'INPUT') snd.ui('page');
  const chat = $('chatin');
  if (document.activeElement === chat) {
    if (e.key === 'Enter') { const t = chat.value.trim(); if (t) net?.send({ t: 'chat', text: t }); chatUI.close(); }
    else if (e.key === 'Escape') chatUI.close();
    return;
  }
  if (!net) return;
  if (e.target?.matches?.('input, textarea')) { if (e.key === 'Escape') e.target.blur(); return; } // typing in a UI field (inventory search) isn't a hotkey
  if (e.key === 'Escape' && worldMap.isOpen()) worldMap.close();
  else if (e.key === 'Escape' && journal.isOpen()) journal.close();
  else if (e.key === 'j' || e.key === 'J') journal.toggle();
  else if (e.key === 'm' || e.key === 'M') worldMap.toggle();
  else if (e.key === 'Escape') { if (dialogNpc) { $('dialog').classList.remove('open'); dialogNpc = null; } else ui.closeAll(); }
  else if (e.key === 'Enter') { chatUI.open(); e.preventDefault(); }
  else if (['1', '2', '3', '4'].includes(e.key)) castBar('k' + e.key);
  else if (e.key === 'q' || e.key === 'Q') { net.send({ t: 'potion', kind: 'hp' }); ui.flash('q'); }
  else if (e.key === 'e' || e.key === 'E') { net.send({ t: 'potion', kind: 'mp' }); ui.flash('e'); }
  else if (e.key === ' ') { const g = groundUnderMouse(); if (g) net.send({ t: 'roll', x: g.x, z: g.z }); ui.flash('space'); e.preventDefault(); }
  else if (e.key === 'i' || e.key === 'I' || e.key === 'c' || e.key === 'C') ui.toggle('inv');
  else if (e.key === 'k' || e.key === 'K') ui.toggle('skills');
  else if (e.key === 'p' || e.key === 'P') ui.toggle('passives');
  else if (e.key === 't' || e.key === 'T') townPortalKey();
  else if ((e.key === 'f' || e.key === 'F') && !e.shiftKey) net?.send({ t: 'interact' });   // F: use what's beside you (a brazier in Frostfang Glacier)
  else if (!CYCLE && (e.key === 'n' || e.key === 'N')) nightT = nightT ? 0 : 1;
  else if (DARK_UI && (e.key === 'o' || e.key === 'O')) ui.togglePvp();
  else if (DARK_UI && (e.key === 'h' || e.key === 'H')) document.body.classList.toggle('help-open');
  else if ((e.key === 'o' || e.key === 'O') || (DARK_UI && (e.key === 'f' || e.key === 'F') && e.shiftKey)) { fxOn = !fxOn; toast(fxOn ? 'Post-FX on' : 'Post-FX off'); }
});
addEventListener('resize', () => { renderer.setPixelRatio(pixelRatio()); renderer.setSize(innerWidth, innerHeight); post.setSize(innerWidth, innerHeight); });

// ------------------------------------------------------------------ lighting
const C = h => new THREE.Color(h);
const DAY = Object.fromEntries(Object.entries(THEME.day).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]));
const NIGHT = Object.fromEntries(Object.entries(THEME.night).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v]));
for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) { DAY[k] = C(THEME.day[k]); NIGHT[k] = C(THEME.night[k]); }
// the day/night cycle (Dark fantasy; DAY in shared/world.js): the server's clock comes with every snapshot; between
// snapshots it runs on here. Other themes keep the N key's day/night switch.
const CYCLE = !!THEME.dusk;
const DUSK = CYCLE ? Object.fromEntries(Object.entries(THEME.dusk).map(([k, v]) => [k, typeof v === 'number' && v > 255 ? C(v) : v])) : DAY;
if (CYCLE) for (const k of ['sun', 'hemiS', 'hemiG', 'fog']) DUSK[k] = C(THEME.dusk[k]);
let dusk = 0, dayHour = 9, dayP = 0.375, dayAt = performance.now();
const dayNow = () => dayP + (performance.now() - dayAt) / 1000 / DAYC.len;
const mixS = k => lerp(lerp(DAY[k], DUSK[k], dusk), NIGHT[k], night);
const mixC = (out, k) => out.copy(DAY[k]).lerp(DUSK[k], dusk).lerp(NIGHT[k], night);
// where the sun is: it rises in the east at 5, crosses high at noon and sets at 20; small steps (every ~2 s of play),
// so shadow edges don't crawl. At night the moon's fixed direction (SUN_NIGHT) takes over.
let sunAtH = -1;
function sunFor(h) {
  if (Math.abs(h - sunAtH) < 0.02) return; sunAtH = h;
  const f = THREE.MathUtils.clamp((h - 5) / 15, 0, 1), az = (f - 0.5) * 1.7, up = 0.5 + 0.65 * Math.sin(Math.PI * f), ca = Math.cos(az), sa = Math.sin(az);
  sunOff.set(SUN_DAY.x * ca - SUN_DAY.z * sa, SUN_DAY.y * up, SUN_DAY.x * sa + SUN_DAY.z * ca).lerp(SUN_NIGHT, night);
}
// the time of day under the minimap: a sun or moon, the part of the day and the hour (redrawn once a second)
const clockEl = CYCLE ? Object.assign(document.createElement('div'), { className: 'mm-time' }) : null; if (clockEl) ($('mapbox') || document.body).appendChild(clockEl);   // over the foot of the minimap (style.css .mm-time)
const SUN_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24"><path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="currentColor"/></svg>';
let clockT = 0, clockKey = '';
function updateClock(dt) {
  if (!clockEl || (clockT -= dt) > 0) return; clockT = 1;
  const part = night > 0.6 ? 'Night' : dusk > 0.25 ? (dayHour < 12 ? 'Dawn' : 'Dusk') : 'Day', hh = Math.floor(dayHour), mm = Math.floor((dayHour - hh) * 60 / 10) * 10;
  const key = part + hh + ':' + mm; if (key === clockKey) return; clockKey = key;
  clockEl.className = 'mm-time ' + part.toLowerCase();
  clockEl.innerHTML = (part === 'Night' ? MOON_SVG : SUN_SVG) + `<span>${part}</span><b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b>`;
}
// at night, a soft pool of warm light on the ground round the hero, as if carrying a lantern (14 Nov 2026): one additive
// textured disc that follows them, no real light; it fades in with the night and stays off by day, indoors and in the cave
const heroGlow = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,214,150,0.9)'); gr.addColorStop(0.35, 'rgba(255,180,110,0.45)'); gr.addColorStop(0.7, 'rgba(220,140,80,0.12)'); gr.addColorStop(1, 'rgba(200,120,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.position.y = 0.04; m.renderOrder = 2; m.visible = false; (scene.userData.noAO ||= []).push(m); scene.add(m); return m;
})();
function applyLighting(dt) {
  updateClock(dt);
  if (CYCLE) { const [h, n, d] = dayLight(dayNow()); dayHour = h; night = n; dusk = d; }
  else night = damp(night, nightT, 2.5, dt);
  const inside = myZone !== 'town', n = night;
  mixC(sun.color, 'sun'); mixC(hemi.color, 'hemiS'); mixC(hemi.groundColor, 'hemiG');
  sun.intensity = inside ? 0.0 : mixS('sunI');
  const dgz = DGN(myZone), glacier = dgz?.theme === 'ice';   // the dungeons' light goes by their theme: 'cave' or 'ice' (shared/maps/dungeons.json)
  sun.castShadow = !dgz || glacier;   // no sun in a cave: don't draw its shadow either (the switch recompiles shaders, hidden by the loading screen); the glacier is open to the sky
  hemi.intensity = inside ? 0.5 : mixS('hemiI');
  if (inside) { hemi.color.set(0xffd0a0); hemi.groundColor.set(0x2a1a10); }
  if (dgz && !glacier) { hemi.color.set(0xb0a898); hemi.groundColor.set(0x3a2e24); hemi.intensity = 2.0; }   // the cave: cold, even light from above (no light sources of its own)
  if (glacier) { sun.intensity = 1.9; sun.color.set(0xdce8ff); hemi.color.set(0x8aa8d0); hemi.groundColor.set(0x1c2838); hemi.intensity = 0.85; }   // the glacier: cold blue dusk, bright snow on dark rock
  scene.environmentIntensity = dgz ? 0.35 : inside ? 0.06 : mixS('env');
  mixC(fog.color, 'fog'); if (inside) fog.color.set(glacier ? 0x4a6078 : 0x000000);   // the glacier: blue-grey haze
  scene.background = inside && !glacier ? new THREE.Color(0x000000) : fog.color;
  document.body.classList.toggle('zone-bright', glacier);   // white snow: chat lines get a dark backing (style.css)
  fog.near = glacier ? 32 : THEME.fogRange[0]; fog.far = glacier ? 88 : THEME.fogRange[1];   // the glacier: blue haze that deepens down the chasms
  renderer.toneMappingExposure = glacier ? 0.92 : dgz ? 1.55 : inside ? 1.4 : mixS('exp');
  for (const l of world.lamps) l.light.intensity = lerp(l.day, l.night * (THEME.night.lampMul || 1), n);
  for (const m of world.windowMats) m.emissiveIntensity = lerp(0.0, 2.6, n);
  world.lanternMat.emissiveIntensity = lerp(0.4, 5, n);
  post.grade.uniforms.uNight.value = inside ? 0.2 : n; post.grade.uniforms.uInterior.value = inside ? 1 : 0;
  const hv = ents.get(myId), gl = !hv || inside ? 0 : n * (THEME.night.heroGlow || 0);
  heroGlow.visible = gl > 0.01; if (heroGlow.visible) { heroGlow.material.opacity = gl; heroGlow.position.x = hv.x; heroGlow.position.z = hv.z; }
}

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

// ------------------------------------------------------------------ minimap
const MM = { S: 6, cache: {}, flat: {}, pending: null }, PAINTED_MM = THEME.id === 'dark';
// Dark fantasy (14 Nov 2026): the minimap shows the world map's painted art (forest, hills, roads, town; the glacier's
// snow, chasms and pines), scaled down once per zone. It's painted when the browser is next idle; until then, the plain
// map below stands in
function mapImage(zone) {
  if (MM.cache[zone]) return MM.cache[zone];
  if (!PAINTED_MM) return (MM.cache[zone] = flatImage(zone));
  if (!zoneArtReady(zone)) {
    if (!MM.pending) { MM.pending = zone; (window.requestIdleCallback || setTimeout)(() => { try { zoneArt(MM.pending); } finally { MM.pending = null; } }); }
    return (MM.flat[zone] ||= flatImage(zone));
  }
  const art = zoneArt(zone), b = ZONES[zone].bounds, c = document.createElement('canvas'); c.width = Math.round((b.maxX - b.minX) * MM.S); c.height = Math.round((b.maxZ - b.minZ) * MM.S);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(art, 0, 0, c.width, c.height);
  return (MM.cache[zone] = c);
}
function flatImage(zone) {
  const b = ZONES[zone].bounds, S = MM.S, c = document.createElement('canvas'); c.width = (b.maxX - b.minX) * S; c.height = (b.maxZ - b.minZ) * S;
  const x = c.getContext('2d'), dark = DARKHUD;
  const R = (r, fill, stroke, lw = 2) => { x.beginPath(); x.rect((r.minX - b.minX) * S, (r.minZ - b.minZ) * S, (r.maxX - r.minX) * S, (r.maxZ - r.minZ) * S); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw; x.stroke(); } };
  if (zone === 'town') {
    x.fillStyle = dark ? 'rgba(20,18,14,0.25)' : '#7a8a52'; x.fillRect(0, 0, c.width, c.height);
    R({ minX: b.minX, maxX: QUAY_X, minZ: b.minZ, maxZ: b.maxZ }, dark ? 'rgba(40,80,110,0.35)' : '#3a6a80');
    R(PIER, dark ? 'rgba(200,190,170,0.35)' : '#8a6a42');
    const road = (r, fill) => { x.beginPath(); roadPath(x, r, (px, pz) => [(px - b.minX) * S, (pz - b.minZ) * S], S); x.fillStyle = fill; x.fill(); };   // shared/roads.js
    for (const s of DIRT_PATHS) road(s, dark ? 'rgba(180,160,120,0.18)' : '#a08a5a');
    for (const s of STREETS) road(s, dark ? 'rgba(220,210,190,0.22)' : '#b8ad96');
    for (const w of WALLS) R({ minX: Math.min(w.x1, w.x2) - 0.7, maxX: Math.max(w.x1, w.x2) + 0.7, minZ: Math.min(w.z1, w.z2) - 0.7, maxZ: Math.max(w.z1, w.z2) + 0.7 }, dark ? 'rgba(235,230,215,0.75)' : '#5a5048');
    for (const bd of BUILDINGS) R({ minX: bd.cx - bd.w / 2, maxX: bd.cx + bd.w / 2, minZ: bd.cz - bd.d / 2, maxZ: bd.cz + bd.d / 2 }, dark ? 'rgba(230,225,210,0.32)' : '#6a3a2a', dark ? 'rgba(245,240,225,0.85)' : '#2a1a10', 2);
  } else if (DGN(zone)) {   // a dungeon: chambers and tunnels
    const DG = DGN(zone); x.fillStyle = dark ? 'rgba(200,180,150,0.22)' : '#5e5446'; x.strokeStyle = x.fillStyle; x.lineCap = 'round';
    for (const r of DG.rooms) { x.beginPath(); x.arc((r.x - b.minX) * S, (r.z - b.minZ) * S, r.r * S, 0, Math.PI * 2); x.fill(); }
    for (const t of DG.tunnels) { x.lineWidth = t.w * S; x.beginPath(); x.moveTo((t.x1 - b.minX) * S, (t.z1 - b.minZ) * S); x.lineTo((t.x2 - b.minX) * S, (t.z2 - b.minZ) * S); x.stroke(); }
  } else {
    const rm = ZONES[zone].room; R(rm, dark ? 'rgba(200,170,120,0.25)' : '#8a6a42', dark ? 'rgba(245,240,225,0.85)' : '#2a1a10', 3);
    for (const p of PROPS) if (p.zone === zone) { if (p.shape === 'r') R({ minX: p.x - p.w / 2, maxX: p.x + p.w / 2, minZ: p.z - p.d / 2, maxZ: p.z + p.d / 2 }, dark ? 'rgba(230,225,210,0.4)' : '#4a2a14'); }
  }
  return c;
}
const mmc = $('minimap'), mx = mmc.getContext('2d');
function drawMinimap() {
  if (!me) return;
  const W = mmc.width, S = MM.S, b = ZONES[myZone].bounds, img = mapImage(myZone), round = !DARKHUD;
  mx.clearRect(0, 0, W, W); mx.save();
  if (round) { mx.beginPath(); mx.arc(W / 2, W / 2, W / 2, 0, 7); mx.clip(); mx.fillStyle = '#5a6a3a'; mx.fillRect(0, 0, W, W); }
  if (PAINTED_MM) { mx.fillStyle = DGN(myZone)?.theme === 'ice' ? '#0c1822' : DGN(myZone) ? '#0b0907' : '#14120c'; mx.fillRect(0, 0, W, W); }   // past the map's edge
  mx.translate(W / 2, W / 2); mx.rotate(CAM.yaw); mx.scale(ui.state.mapZoom || 1, ui.state.mapZoom || 1); mx.translate(-(me.x - b.minX) * S, -(me.z - b.minZ) * S);
  mx.drawImage(img, 0, 0);
  const dot = (wx, wz, r, col, ring) => { mx.beginPath(); mx.arc((wx - b.minX) * S, (wz - b.minZ) * S, r, 0, 7); mx.fillStyle = col; mx.fill(); if (ring) { mx.strokeStyle = ring; mx.lineWidth = 2; mx.stroke(); } };
  // your house (17 Nov 2026): a gold house at its door in town, the stash chest inside; drawn upright whichever way the map turns
  const glyph = (wx, wz, path) => { mx.save(); mx.translate((wx - b.minX) * S, (wz - b.minZ) * S); mx.rotate(-CAM.yaw); mx.beginPath(); mx.arc(0, 0, 17, 0, 7); mx.fillStyle = 'rgba(40,24,6,0.85)'; mx.fill(); mx.strokeStyle = '#c9a24a'; mx.lineWidth = 2; mx.stroke(); mx.scale(1.05, 1.05); mx.translate(-12, -12.5); mx.lineJoin = 'round'; mx.lineWidth = 3.5; mx.strokeStyle = '#1a0e02'; mx.stroke(path); mx.fillStyle = '#f0c060'; mx.fill(path); mx.restore(); };
  if (myZone === 'town') { const H = PORTALS.find(p => p.id === 'home-in'); glyph(H.x, H.z - 1.2, MM.house ||= new Path2D('M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z')); }
  if (myZone === STASH.zone) glyph(STASH.x, STASH.z, MM.chest ||= new Path2D('M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z'));
  for (const p of PORTALS) if (p.zone === myZone && p.id !== 'home-in') dot(p.x, p.z, 7, '#c9a24a', '#000');
  if (myZone === 'glacier' && world.glacierObj) {   // the Ice Wall while it stands, and the braziers (lit: orange)
    const G2 = world.glacierObj; mx.lineCap = 'round';
    for (const w of G2.walls) if (!w.open) for (const t of w.gate.segs) { for (const [lw, col] of [[9, '#0c2230'], [6, '#bfe6ff']]) { mx.strokeStyle = col; mx.lineWidth = lw; mx.beginPath(); mx.moveTo((t.x1 - b.minX) * S, (t.z1 - b.minZ) * S); mx.lineTo((t.x2 - b.minX) * S, (t.z2 - b.minZ) * S); mx.stroke(); } }
    G2.braziers.forEach((br, i) => { const B = GLACIER.braziers[i]; dot(B.x, B.z, br.lit ? 8 : 7, br.lit ? '#ff8a2a' : '#3a3634', br.lit ? '#ffe0a0' : '#c8a25a'); });
    for (const B of GLACIER.hallBraziers) dot(B.x, B.z, 7, '#ff8a2a', '#ffe0a0');
  }
  for (const t of lastTps) if (t[2] === myZone) dot(t[3], t[4], t[0] === myId ? 8 : 6, t[0] === myId ? '#3a8cff' : '#6a5ac8', '#d8ecff');   // town portals
  if (myZone === 'town') for (const q of questNpcs) if (q.has) dot(q.n.x, q.n.z, 9, '#ffd060', '#3a2a00');
  for (const c of chestViews.values()) if (c.zn === myZone && !c.open) { const cx = (c.x - b.minX) * S, cz = (c.z - b.minZ) * S; mx.fillStyle = '#e8b84a'; mx.strokeStyle = '#2a1600'; mx.lineWidth = 2; mx.strokeRect(cx - 5, cz - 4, 10, 8); mx.fillRect(cx - 5, cz - 4, 10, 8); mx.fillStyle = '#5a3a10'; mx.fillRect(cx - 5, cz - 1, 10, 1.5); }   // treasure chests
  for (const v of ents.values()) if (v.zone === myZone && v.d.hp > 0 && v.d.id !== myId) {
    const k = v.d.k, E = ENEMY[k];
    if (!PAINTED_MM || k === 'player' || k === 'escort') dot(v.x, v.z, k === 'player' || k === 'escort' ? 6 : 5, k === 'player' ? '#5ad0ff' : k === 'escort' ? '#7ad07a' : '#e0302a', '#000');
    else if (E?.boss) { dot(v.x, v.z, 10, '#c0281e', '#ffd36a'); dot(v.x, v.z, 4, '#ffd36a'); }   // a boss: big, gold-ringed
    else if (k === 'rift_stone') { const cx = (v.x - b.minX) * S, cz = (v.z - b.minZ) * S; mx.save(); mx.translate(cx, cz); mx.rotate(Math.PI / 4); mx.fillStyle = '#' + RIFT_COLOUR[myZone].toString(16).padStart(6, '0'); mx.strokeStyle = '#000'; mx.lineWidth = 2; mx.strokeRect(-5, -5, 10, 10); mx.fillRect(-5, -5, 10, 10); mx.restore(); }   // a Rift Stone: a diamond in its rift's colour
    else if (E?.still) dot(v.x, v.z, 4.5, '#b890ff', '#2a1050');   // the Matron's crystal pillars
    else dot(v.x, v.z, E?.elite ? 7 : 4.5, E?.elite ? '#e04a2a' : '#d8342a', E?.elite ? '#f0c050' : '#1a0505');
  }
  // hero arrow
  mx.translate((me.x - b.minX) * S, (me.z - b.minZ) * S); const mv = ents.get(myId); mx.rotate(-(mv ? mv.rot : 0) + Math.PI);
  if (PAINTED_MM) {   // a soft cone of sight ahead of the hero, and a gold arrow
    const cone = MM.cone ||= (() => { const g = mx.createRadialGradient(0, 0, 4, 0, 0, 70); g.addColorStop(0, 'rgba(255,236,180,0.32)'); g.addColorStop(1, 'rgba(255,236,180,0)'); return g; })();
    mx.fillStyle = cone; mx.beginPath(); mx.moveTo(0, 0); mx.arc(0, 0, 70, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); mx.closePath(); mx.fill();
    mx.beginPath(); mx.moveTo(0, -13); mx.lineTo(8, 9); mx.lineTo(0, 4.5); mx.lineTo(-8, 9); mx.closePath(); mx.fillStyle = '#f4d68a'; mx.fill(); mx.strokeStyle = '#1a1206'; mx.lineWidth = 2.5; mx.stroke();
  } else { mx.beginPath(); mx.moveTo(0, -11); mx.lineTo(7, 8); mx.lineTo(0, 4); mx.lineTo(-7, 8); mx.closePath(); mx.fillStyle = '#fff'; mx.fill(); mx.strokeStyle = '#000'; mx.lineWidth = 2; mx.stroke(); }
  mx.restore();
  if (PAINTED_MM) { mx.fillStyle = MM.vig ||= (() => { const g = mx.createRadialGradient(W / 2, W / 2, W * 0.3, W / 2, W / 2, W * 0.74); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.6)'); return g; })(); mx.fillRect(0, 0, W, W); }   // the edges darken, like the world map's
  // where the quests send you: gold diamonds in view, and an arrow on the rim towards each quest's nearest place out of view
  questGoals = myZone === 'town' ? questTargets(meQ()) : [];
  const k = S * (ui.state.mapZoom || 1), ca = Math.cos(CAM.yaw), sa = Math.sin(CAM.yaw), edge = W / 2 - 14, near = new Map();
  for (const T of questGoals) { const d = Math.hypot(T.x - me.x, T.z - me.z) - (T.kind === 'hunt' ? T.r : 0); if (!near.has(T.q) || d < near.get(T.q).d) near.set(T.q, { T, d }); }
  const pulse = 0.6 + 0.4 * Math.sin(time * 5);
  for (const T of questGoals) {
    const dx = (T.x - me.x) * k, dz = (T.z - me.z) * k, sx = dx * ca - dz * sa, sy = dx * sa + dz * ca;
    const inside = round ? Math.hypot(sx, sy) < edge : Math.abs(sx) < edge && Math.abs(sy) < edge;
    if (inside) { mx.save(); mx.translate(W / 2 + sx, W / 2 + sy); mx.rotate(Math.PI / 4); mx.fillStyle = `rgba(255,214,96,${pulse})`; mx.strokeStyle = '#2a1600'; mx.lineWidth = 2.5; mx.fillRect(-6, -6, 12, 12); mx.strokeRect(-6, -6, 12, 12); mx.restore(); }
    else if (near.get(T.q)?.T === T) {
      const a = Math.atan2(sy, sx), f = round ? edge / Math.hypot(sx, sy) : edge / Math.max(Math.abs(sx), Math.abs(sy)), ex = W / 2 + sx * f, ey = W / 2 + sy * f;
      mx.save(); mx.translate(ex, ey); mx.rotate(a); mx.beginPath(); mx.moveTo(11, 0); mx.lineTo(-7, -9); mx.lineTo(-3, 0); mx.lineTo(-7, 9); mx.closePath();
      mx.fillStyle = `rgba(255,214,96,${pulse})`; mx.fill(); mx.strokeStyle = '#2a1600'; mx.lineWidth = 2.5; mx.stroke(); mx.restore();
    }
  }
}
// "F  Light the brazier" over the bar when you stand beside an unlit one (Frostfang Glacier)
const promptEl = Object.assign(document.createElement('div'), { className: 'interact-prompt', innerHTML: '<b>F</b>Light the brazier' }); document.body.appendChild(promptEl);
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
  zone: () => myZone,
  me: () => me && { x: me.x, z: me.z, rot: ents.get(myId)?.rot || 0 },
  myId: () => myId,
  ents: function* () { for (const v of ents.values()) yield { zone: v.zone, id: v.d.id, k: v.d.k, hp: v.d.hp, x: v.x, z: v.z, elite: !!ENEMY[v.d.k]?.elite }; },
  questPlayer: () => meQ(),
  zoneTitle: z => THEME.zones?.[z] || ZONES[z].name,
  portals: () => lastTps,
  onTravel: (x, z) => { if (!me || me.hp <= 0) return; net.send({ t: 'move', x, z }); fx.clickAt(x, z, 0xffd27a); },
});
mmc.style.pointerEvents = 'auto'; mmc.style.cursor = 'pointer'; mmc.title = 'Open the map (M)'; mmc.addEventListener('click', () => worldMap.open());
// the quest journal (J): opens from the key, the quest tracker under the minimap, or the Quests button on the HUD
{ const tr = $('quest'); tr.style.pointerEvents = 'auto'; tr.style.cursor = 'pointer'; tr.title = 'Open the quest journal (J)'; tr.addEventListener('click', () => journal.open());
  const scroll = '<path d="M14 8 H34 Q38 8 38 12 V36 Q38 40 34 40 H14 Q10 40 10 36 V12 Q10 8 14 8Z M16 16 H32 M16 22 H32 M16 28 H26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="33" cy="31" r="4" fill="currentColor"/>';
  const menu = document.querySelector('.hb-menu'), old = document.querySelector('.gmenu');
  if (menu) { const b = document.createElement('button'); b.className = 'hbm'; b.innerHTML = `<svg class="mi" viewBox="0 0 48 48">${scroll}</svg><span>Quests</span><kbd>J</kbd>`; b.onclick = () => journal.toggle(); menu.insertBefore(b, menu.children[3] || null); }
  else if (old) { const b = document.createElement('button'); b.className = 'gmb'; b.innerHTML = 'Quests<kbd>J</kbd>'; b.onclick = () => journal.toggle(); old.appendChild(b); } }

// ------------------------------------------------------------------ HUD
function updateHud() {
  if (!me) return;
  $('hpfill').style.height = (Math.max(0, me.hp / me.mhp) * 100).toFixed(1) + '%'; $('hptxt').textContent = `${Math.max(0, me.hp)} / ${me.mhp}`;
  const mmp = me.mmp || 100, mp = me.mp ?? mmp;
  $('mpfill').style.height = (Math.max(0, mp / mmp) * 100).toFixed(1) + '%'; $('mptxt').textContent = `${mp} / ${mmp}`;
  $('lvl').textContent = me.lv; const need = me.xpn || me.lv * 100; $('xpfill').style.width = (me.xp / need * 100) + '%'; $('xptxt').textContent = `${me.xp} / ${need} xp`;
  ui.tickBar(); ui.setVitals(me.hp, me.mhp, mp, mmp, me.lv, me.xp, need, ui.state.me?.hpp || 0, ui.state.me?.mpp || 0);
  const t = targetId && ents.get(targetId); if (t && t.d.hp <= 0) targetId = null;
  ui.setTarget(t && t.d.hp > 0 ? { name: dname(t.d), lv: t.d.lv, hp: t.d.hp, mhp: t.d.mhp } : null);
  $('targetbox').innerHTML = t ? `${esc(dname(t.d))} · level ${t.d.lv}<br>${t.d.hp} / ${t.d.mhp}` : '';
  $('death').style.display = me.hp <= 0 ? 'flex' : 'none'; $('deathT').textContent = Math.max(0, Math.ceil(me.dt));
  $('online').textContent = online;
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock(); let frames = 0, fpsT = 0, time = 0, hoverT = 0, mapT = 0;
const proj = new THREE.Vector3();
const VIEW = new THREE.Frustum(), VIEW_M = new THREE.Matrix4(), VIEW_S = new THREE.Sphere(new THREE.Vector3(), 6); // what the camera sees (with a margin, so shadows at the edge stay)
function toScreen(p) { proj.copy(p).project(camera); return [(proj.x * 0.5 + 0.5) * innerWidth, (-proj.y * 0.5 + 0.5) * innerHeight, proj.z]; }

// frame pacing: at most 60 frames a second (ProMotion screens would otherwise ask for 120), and 20 while the window
// isn't in focus; the sun's shadow map is redrawn every other frame (it's about a third of the frame's GPU time)
let lastFrameAt = 0, frameNo = 0;
renderer.shadowMap.autoUpdate = false;
// Balanced (16 Nov 2026): 30 frames a second while it's calm: a window open (the bag, skills, the map, the journal), or the
// hero standing still for 1.5 s with no creature within 20 m and no input. Any click, key, wheel or mouse move, or the
// hero moving, brings 60 back on the next frame. Checked four times a second.
let calm = false, calmAt = 0, heroAt = [NaN, NaN], heroMovedAt = 0, inputAt = 0;
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) addEventListener(ev, () => { inputAt = performance.now(); if (calm) { calm = false; calmAt = inputAt; } }, { passive: true, capture: true });
function checkCalm(now) {
  calmAt = now; const me = ents.get(myId); if (!me) { calm = false; return; }
  if (Math.hypot(me.x - heroAt[0], me.z - heroAt[1]) > 0.05 || !(heroAt[0] === heroAt[0])) { heroAt = [me.x, me.z]; heroMovedAt = now; }
  let foe = false; for (const v of ents.values()) if (v !== me && v.d?.k !== 'player' && v.d?.hp > 0 && v.zone === me.zone && Math.abs(v.x - me.x) < 20 && Math.abs(v.z - me.z) < 20 && Math.hypot(v.x - me.x, v.z - me.z) < 20) { foe = true; break; }
  calm = ui.isOpen() || worldMap.isOpen() || journal.isOpen() || (!foe && now - heroMovedAt > 1500 && now - inputAt > 1500);
}
function frame(now = performance.now()) {
  if (gfx.calm30 && now - calmAt > 250) checkCalm(now);
  const minGap = !document.hasFocus() ? 1000 / 20 : gfx.fps >= 60 && !(gfx.calm30 && calm) ? 1000 / 70 : 1000 / 35;   // 70: a 60 Hz screen never skips, a 120 Hz one draws every other refresh; 35: every other (every fourth at 120 Hz)
  if (now - lastFrameAt < minGap) { requestAnimationFrame(frame); return; }
  lastFrameAt = now; frameNo++;
  renderer.shadowMap.needsUpdate = gfx.fps < 60 || (gfx.calm30 && calm) || frameNo % 2 === 0 || frameNo < 3;   // at 30 a second, every frame (the shadows still move 30 times a second)
  const dt = Math.min(0.05, clock.getDelta()); time += dt; shared.uTime.value = time;
  const mv = ents.get(myId);
  if (mv && mv.zone !== myZone) { myZone = mv.zone;
    // building the cave takes about a second the first time: let the loading screen paint first, then build it behind it
    // building a dungeon takes about a second the first time: let the loading screen paint first, then build it behind it
    const dgz = DGN(myZone);
    if (dgz && !world.dg[myZone] && !caveWait) { caveWait = true; world.town.visible = false; const want = myZone; requestAnimationFrame(() => setTimeout(() => ensureDungeon(want).then(g => { caveWait = false; if (myZone !== want) return; g.visible = true; sun.castShadow = false; renderer.compile(scene, camera); loadScreen.hide(); }, e => { caveWait = false; console.error('dungeon failed to load', e); loadScreen.hide(); }), 30)); }
    else { for (const [k, g] of Object.entries(world.dg)) g.visible = myZone === k; if (dgz || Object.keys(world.dg).length) { sun.castShadow = !dgz; renderer.compile(scene, camera); } loadScreen.hide(); } world.town.visible = myZone === 'town'; world.tavern.visible = myZone === 'tavern'; world.home.visible = myZone === 'home'; $('zone').textContent = THEME.zones?.[myZone] || ZONES[myZone].name; if (world.fireplaceLight) world.fireplaceLight.shadow.autoUpdate = myZone === 'tavern'; if (world.homeHearth) world.homeHearth.shadow.autoUpdate = myZone === 'home'; }
  zoom = damp(zoom, zoomT, 8, dt);
  if (PERSP) { camera.aspect = aspect(); camera.updateProjectionMatrix(); }
  else { const vh = CAM.viewH / zoom; camera.left = -vh * aspect() / 2; camera.right = vh * aspect() / 2; camera.top = vh / 2; camera.bottom = -vh / 2; camera.updateProjectionMatrix(); }
  if (mv) { const k = Math.hypot(mv.x - camTarget.x, mv.z - camTarget.z) > 20 ? 1 : 1 - Math.exp(-6 * dt); camTarget.x = lerp(camTarget.x, mv.x, k); camTarget.z = lerp(camTarget.z, mv.z, k); }
  shake = Math.max(0, shake - dt); const sh = shake * shake * (PERSP ? 0.6 : 1.2);
  camera.position.copy(camTarget).addScaledVector(CAM_DIR, camDist()).add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, 0));
  camera.lookAt(camTarget.x, camTarget.y + (PERSP ? 0.6 : 0), camTarget.z);
  // sun follows focus so the shadow map stays sharp around the hero
  if (CYCLE) sunFor(dayHour); else sunOff.copy(SUN_DAY).lerp(SUN_NIGHT, night);
  fitSunShadow(camTarget, sunOff);
  applyLighting(dt);
  motes.pos.copy(camTarget);

  // entities
  townPortals.update(camera); if (tpCasting > 0) tpCasting = Math.max(0, tpCasting - dt);
  snd.setScene({ zone: DGN(myZone)?.theme === 'ice' ? 'glacier' : DGN(myZone) ? 'cave' : myZone, inTown: inTownWalls(), night, boss: !!DGN(myZone) && dgPhase === 'boss' }); snd.tick(dt); footsteps(ents.get(myId));   // every dungeon sounds like one
  ui.setTownPortal({ casting: tpCasting > 0 ? 2.5 : 0, ret: !!myTp && inTownWalls() });
  camera.updateMatrixWorld(); VIEW.setFromProjectionMatrix(VIEW_M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const v of ents.values()) {
    const k = 1 - Math.exp(-14 * dt), ox = v.x, oz = v.z;
    v.x = lerp(v.x, v.tx, k); v.z = lerp(v.z, v.tz, k); v.rot = angLerp(v.rot, v.trot, 1 - Math.exp(-16 * dt));
    const sp = Math.hypot(v.x - ox, v.z - oz) / Math.max(dt, 1e-4);
    v.c.root.position.set(v.x, 0, v.z); v.c.root.rotation.y = v.rot; v.c.root.visible = v.zone === myZone && !(v.gone && v.d.hp <= 0);   // gone: a golem that shattered
    if (v.c.root.visible && v.d.k !== 'player') { VIEW_S.center.set(v.x, 1, v.z); if (!VIEW.intersectsSphere(VIEW_S)) v.c.root.visible = false; } // off screen: don't draw or animate it (character models never cull themselves, and the wilds hold ~90 creatures)
    const frozen = !!(v.d.hp > 0 && (v.d.fx & 8)), [, br, bh] = BODY[v.d.k] || BODY.default;
    if (v.d.ms && !v.shieldM) { v.shieldM = new THREE.Mesh(SHIELD.geo, SHIELD.mat); v.shieldM.position.y = 1.9; v.c.root.add(v.shieldM); }   // the Crystal Matron's shield
    if (v.shieldM) { v.shieldM.visible = !!v.d.ms && v.d.hp > 0; if (v.shieldM.visible) v.shieldM.rotation.y += dt * 0.6; }
    if (v.d.ia && !v.armourM) { v.armourM = new THREE.Mesh(ARMOUR.geo, ARMOUR.mat); v.armourM.position.y = 1.5; v.c.root.add(v.armourM); }   // the Colossus's ice armour
    if (v.armourM) { v.armourM.visible = !!v.d.ia && v.d.hp > 0; if (v.armourM.visible) v.armourM.rotation.y -= dt * 0.3; }
    if (v.c.rift) v.c.setLife(v.d.hp / (v.d.mhp || 1));
    if (!frozen && v.c.root.visible) v.c.update(dt, v.d.hp > 0 ? (v.d.st === 'run' || v.d.st === 'walk' ? Math.max(sp, 0.5) : sp * 0.3) : 0, v.d.st === 'fight');
    if (frozen && !v.ice) { // sized from the creature's body (BODY): a wolf is low, a man tall and narrow
      if (DARK) v.ice = fx.frost.encase(br, bh);   // a block of ice with crystals jutting out of it (frost.js)
      else { const k = 1 / 0.7; v.ice = new THREE.Mesh(ICE_GEO, ICE_MAT); v.ice.userData.sharedMat = true; v.ice.scale.set(br * 1.2 * k, bh * 0.58 * k, br * 1.2 * k); v.ice.position.y = bh * 0.5; } // ICE_GEO has a radius of 0.7
      v.ice.visible = false; v.c.root.add(v.ice); }
    if (v.ice && v.ice.visible !== frozen) { v.ice.visible = frozen; if (!frozen && DARK && v.zone === myZone) { fx.frost.thaw(v.c.root.position, br, bh); snd.play('shatter', v, { gain: 0.55 }); } }   // the ice breaks off as it thaws (or dies)
    if (v.d.fx && v.d.hp > 0 && v.zone === myZone) fx.statusTick(v.c.root.position, v.d.fx, dt, BODY[v.d.k] || BODY.default);
    if (v.d.bf?.length && v.d.hp > 0 && v.zone === myZone) for (const b of v.d.bf) if (ACTIVE[b]?.el) fx.buffAura(v.c.root.position, ACTIVE[b].el, dt);
    const wardOn = !!(v.d.hp > 0 && v.d.bf?.some(b => ACTIVE[b]?.ward));   // Frost Ward: a coat of ice on the Meshy archer, shattering off him when it ends
    if (v.wardOn && !wardOn && DARK && v.zone === myZone) { fx.frost.shards(headPos(v, 1.0), new THREE.Vector3(1, 0, 0), 1.6, Math.PI, 18); snd.play('shatter', v, { gain: 0.6 }); }
    v.wardOn = wardOn; v.c.setWard?.(wardOn);
    if (sp > 3 && v.c.root.visible && myZone === 'town') { v.stepT -= dt; if (v.stepT <= 0) { fx.dust(v.c.root.position); v.stepT = 0.18; } }
    const show = v.c.root.visible && (v.d.k === 'player' || v.c.rift || v.d.hp < v.d.mhp || hover?.view === v || targetId === v.d.id) && v.d.hp > 0;
    v.el.style.display = show ? 'block' : 'none';
    if (show) {
      const [sx, sy] = toScreen(headPos(v, d2label(v.d.k)));
      v.el.style.left = sx + 'px'; v.el.style.top = sy + 'px';
      v.nm.textContent = v.d.k === 'player' ? `${v.d.n}  ·  ${v.d.lv}${v.d.pvp ? '  ⚔' : ''}` : `${dname(v.d)}  ·  ${v.d.lv}`; v.hpb.style.width = (v.d.hp / v.d.mhp * 100) + '%';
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
  // walking to a quest item: pick it up on arrival (the server checks you're there)
  if (gatherTo && me) { const g = gatherViews.get(gatherTo); if (!g) gatherTo = null; else if (Math.hypot(me.x - g.x, me.z - g.z) < 1.6) { net.send({ t: 'gather', q: g.q, i: g.i }); gatherTo = null; } }
  for (const g of gatherViews.values()) { g.ring.material.opacity = 0.35 + Math.sin(time * 3 + g.x) * 0.2; g.ring.scale.setScalar(1 + Math.sin(time * 2 + g.z) * 0.08); }
  for (const q of questNpcs) {
    const vis = myZone === 'town'; q.el.style.display = vis ? 'block' : 'none';
    if (vis) { const [sx, sy] = toScreen(new THREE.Vector3(q.n.x, 2.15, q.n.z)); q.el.style.left = sx + 'px'; q.el.style.top = sy + 'px'; }
    q.has = npcQuests(meQ(), q.n.id).some(x => x.kind !== 'active'); const beamOn = q.has; q.beam.visible = beamOn; q.ring.visible = beamOn; q.ring.rotation.y = time;
    if (false) {}
    if (talkTo === q.n && me && Math.hypot(me.x - q.n.x, me.z - q.n.z) < 2.2) { talkTo = null; q.c.root.rotation.y = Math.atan2(me.x - q.n.x, me.z - q.n.z); openDialog(q.n); }
  }
  if (dialogNpc && me && Math.hypot(me.x - dialogNpc.x, me.z - dialogNpc.z) > 4) { $('dialog').classList.remove('open'); dialogNpc = null; }
  for (const s of world.swing) s.rotation.x = Math.sin(time * 1.7) * 0.08;
  for (const sp of world.spin || []) { if (sp.axis === 'z') sp.obj.rotation.z += dt * sp.speed; else { sp.obj.rotation.y += dt * sp.speed; if (sp.bob) sp.obj.position.y = sp.y + Math.sin(time * 1.3) * sp.bob; } }
  for (const pu of world.pulse || []) { pu.mat.opacity = pu.base + Math.sin(time * pu.speed) * pu.amp; if (pu.rot) pu.rot.rotation.z = time * 0.05; }
  for (const f of world.fireLights) f.light.intensity = f.base * (0.82 + Math.sin(time * 13 + f.base) * 0.06 + Math.sin(time * 7.3) * 0.07 + Math.random() * (f.soft ? 0.04 : 0.1));
  world.water.material.normalMap.offset.set(time * 0.012, time * 0.007);

  // hover
  hoverT -= dt;
  if (mouseIn && net && hoverT <= 0) {
    hoverT = 0.05; const p = pick(); hover = p && p.kind !== 'ground' ? p : null;
    document.body.classList.toggle('c-attack', hover?.kind === 'enemy'); document.body.classList.toggle('c-door', hover?.kind === 'portal' || hover?.kind === 'tp' || hover?.kind === 'chest' || hover?.kind === 'brazier'); document.body.classList.toggle('c-npc', hover?.kind === 'npc');
    if (holding && p?.kind === 'ground' && performance.now() - lastMoveSend > 140) { net.send({ t: 'move', x: p.point.x, z: p.point.z }); lastMoveSend = performance.now(); }
  }
  for (const pk of world.pickables) { const m = pk.glow.material; if (m.emissive) m.emissive.setRGB(hover?.p === pk ? 0.35 : 0, hover?.p === pk ? 0.22 : 0, 0); }
  const hv = hover?.kind === 'enemy' ? hover.view : null; fx.hoverRing.visible = !!hv; if (hv) fx.hoverRing.position.set(hv.x, 0.05, hv.z);
  const tv = targetId && ents.get(targetId); fx.targetRing.visible = !!(tv && tv.zone === myZone && tv.d.hp > 0); if (fx.targetRing.visible) fx.targetRing.position.set(tv.x, 0.06, tv.z);

  updateFades(dt, mv);
  if (PERSP) fx.setScale(renderer.getPixelRatio() * innerHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)), true);
  else fx.setScale(renderer.getPixelRatio() * innerHeight / (camera.top - camera.bottom), false);
  fx.update(dt, myZone, time);

  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i]; f.t += dt; const [sx, sy] = toScreen(f.pos);
    f.el.style.left = (sx + f.dx * f.t) + 'px'; f.el.style.top = (sy - f.t * 60) + 'px'; f.el.style.opacity = Math.min(1, 2.2 - f.t * 2);
    if (f.t > 1.1) { f.el.remove(); floats.splice(i, 1); }
  }
  for (const vn of vendorNpcs) { const vis = (vn.V.zone || 'town') === myZone; vn.el.style.display = vis ? 'block' : 'none'; if (vis) { const [sx, sy] = toScreen(new THREE.Vector3(vn.V.x, vn.V.labelY || 2.15, vn.V.z)); vn.el.style.left = sx + 'px'; vn.el.style.top = sy + 'px'; } }
  if (talkVendor && me && Math.hypot(me.x - talkVendor.x, me.z - talkVendor.z) < 3.2) { ui.openVendor(talkVendor); talkVendor = null; }
  if (ui.state.vendor && me && Math.hypot(me.x - ui.state.vendor.x, me.z - ui.state.vendor.z) > 6) ui.closeAll();
  for (const c of chestViews.values()) { const vis = c.zn === myZone; c.g.visible = vis; if (vis) { VIEW_S.center.set(c.x, 0.5, c.z); if (VIEW.intersectsSphere(VIEW_S)) c.update(dt); } }
  for (const l of lootViews.values()) { const vis = l.zn === myZone && lootShown(l); l.el.style.display = vis ? 'block' : 'none'; l.mesh.visible = vis; if (vis) { const [sx, sy] = toScreen(l.pos.clone().setY(0.55)); l.el.style.left = sx + 'px'; l.el.style.top = sy + 'px'; } l.mesh.rotation.y += dt * 0.6; }
  for (const v of ents.values()) if (v.d.k === 'player') { v.c.setLift?.(v.d.lp != null ? Math.sin(v.d.lp * Math.PI) * 2.2 : 0);
    if (v.d.lp != null && DARK && v.d.cls === 'archer' && v.zone === myZone) fx.fire.trail(LEAP_P.set(v.x, Math.sin(v.d.lp * Math.PI) * 2.2, v.z)); }   // Flame Vault: fire trailing him through the air
  updateHud();
  mapT -= dt; if (mapT <= 0) { mapT = 0.08; drawMinimap(); if (worldMap.isOpen()) worldMap.draw(); updatePrompt(); } updateGuide();
  if (myZone === 'glacier') world.glacierObj?.tick(dt, time, camera);
  if (ICICLE.live.length) tickIcicles(dt);
  if (SHOT.live.size) tickShots(dt);
  post.grade.uniforms.uTime.value = time % 10;
  scene.updateMatrixWorld();   // once a frame (scene.matrixWorldAutoUpdate is off: see `actors`)
  if (fxOn) post.render(); else renderer.render(scene, camera);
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
}, 4000);
// the town's people (Meshy quest givers, vendors, townsfolk): send their textures to the graphics card now, behind the
// loading screen, not the first time each one comes on screen (a small hitch each, and the perf check read them as growth)
{ const up = new Set(); for (const r of [...npcModels.map(M => M.c.root), ...(folk?.people || []).map(P => P.c.root)]) r.traverse(o => { if (o.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) { const t = o.material[k]; if (t && !up.has(t)) { up.add(t); renderer.initTexture(t); } } }); }
gameReady = true; loadMsg = ''; landing.refresh();
// fetch the Blender item models in the background (about 1.6 MB) so weapons and drops show them straight away
setTimeout(() => { preloadItemModels(MODEL_BASES.flatMap(b => [0, 1, 2].map(v => [b, v]))); preloadArmour([0, 1, 2]); }, 1500); // higher armour tiers load when first worn or dropped
requestAnimationFrame(frame);
// debug handle
window.__rh = { THREE, fx, folk, npcModels, snd, CAM_DIR, world, ents, camera, scene, get quests() { const m = meQ(); return Object.fromEntries(ACT1.map(id => [id, questState(m, id)])); }, ui, VENDORS, post, renderer, modelCharacter, get me() { return me; }, get net() { return net; }, setZoom(z) { zoomT = z; } };
