// The map editor (/editor, on dev servers only: RAVENHOLD_DEV=1). It edits the town map (shared/maps/town.json) and,
// through dungeon.js, the dungeons (shared/maps/dungeons.json).
//
// This file connects the parts: town/ (the town map: its items, drawing, editing and problems), panels/ (what is round
// the map), and the mouse, keys, history and saving. They share the `editor` object made here.
import { createDungeonEditor } from './dungeon.js';
import { createHistory } from './history.js';
import { connectKeys } from './keys.js';
import { keepLastPlace, returnToLastPlace } from './last-place.js';
import { loadMaps } from './load.js';
import { showHint } from './panels/hint.js';
import { buildLayerList } from './panels/layer-list.js';
import { createLoadEstimate } from './panels/load-estimate.js';
import { createMapPicker } from './panels/map-picker.js';
import { buildPalette, markPalette } from './panels/palette.js';
import { getCreaturePreview } from './panels/pictures.js';
import { showSelection } from './panels/selection-panel.js';
import { createWarnings } from './panels/warnings.js';
import { createPlayAt } from './play-here.js';
import { connectPointer } from './pointer.js';
import { createSaving } from './saving.js';
import { strokeRing } from './town/brush.js';
import { drawTown } from './town/drawing.js';
import { createEdits } from './town/edits.js';
import { LAYERS } from './town/lists.js';
import { createPlacing } from './town/placing.js';
import { createTownPointer } from './town/pointer.js';
import { createWalkable } from './town/walkable.js';
import { getHue, roundPlace } from './values.js';
import { createViewSwitch } from './view-switch.js';
import { createView } from './view.js';

const SETTLE_TIME = 250; // milliseconds after the last change before the slow counts

const find = selector => document.querySelector(selector);
const canvas = find('#map');
const context = canvas.getContext('2d');
const { meta, map, dungeonFile } = await loadMaps();

const editor = {
  canvas,
  ...createView(canvas),
  mode: 'town', // or 'dungeon': then dungeons.key says which
  map,
  known: meta.known, // what may be placed
  creatures: meta.enemy, // what each kind of creature is
  selection: [], // { list, item }, and `point` for one point of a road
  placing: null, // what the next click does (town/placing.js)
  hovered: null, // { list, item } under the pointer
  pointer: { at: null, box: null }, // [left, top] on the canvas; the box being drawn, { from, to }
  layers: Object.fromEntries(Object.keys(LAYERS).map(layer => [layer, layer !== 'grid'])),
  search: '',
  unsaved: { town: false, dungeons: false },

  isSelected: item => editor.selection.some(selected => selected.item === item),
  draw,
  refresh,
  fitCanvas,
  showStatus,
  showChange,
  markChanged,
  setMode,
  setDungeonDoor,
  selectCreatures(isWanted) {
    editor.selection = editor.map.enemySpawns.filter(isWanted).map(item => ({ list: 'enemySpawns', item }));
    refresh();
  },
};

editor.dungeons = createDungeonEditor({
  view: editor.view,
  toS: editor.toScreen,
  W: editor.getWidth,
  H: editor.getHeight,
  r1: roundPlace,
  hue: getHue,
  kindPic: getCreaturePreview,
  META: meta,
  snapshot: () => editor.history.remember(),
  changed: () => markChanged('dungeons'),
  refresh,
  draw,
  status: showStatus,
  mouseW: () => editor.pointer.at && editor.toWorld(...editor.pointer.at),
  pickDoor(dungeon) {
    setMode('town');
    editor.placing = { door: dungeon.key };
    refresh();
  },
});
editor.dungeons.file = dungeonFile;

editor.history = createHistory(editor);
editor.walkable = createWalkable(editor);
editor.loadEstimate = createLoadEstimate(editor);
editor.saving = createSaving(editor);
editor.edits = createEdits(editor);
editor.placer = createPlacing(editor);
editor.playAt = createPlayAt(editor);
editor.viewSwitch = createViewSwitch(editor);
editor.keys = connectKeys(editor);
connectPointer(editor, createTownPointer(editor));
const warnings = createWarnings(editor);
const mapPicker = createMapPicker(editor);
let settling = 0; // the timer of the slow counts

function draw() {
  context.fillStyle = '#0a0806';
  context.fillRect(0, 0, editor.getWidth(), editor.getHeight());
  if (editor.mode === 'town') drawTown(editor, context);
  else drawDungeon();
}

function drawDungeon() {
  const { dungeons, placing, pointer } = editor;
  dungeons.draw(context);
  if (!pointer.at) return;
  if (dungeons.place && !dungeons.place.pts) strokeRing(context, pointer.at, 8, '#ecd49a');
  if (placing?.isPlay) strokeRing(context, pointer.at, 9, '#7ad07a');
}

function fitCanvas() {
  const density = devicePixelRatio || 1;
  canvas.width = editor.getWidth() * density;
  canvas.height = editor.getHeight() * density;
  context.setTransform(density, 0, 0, density, 0, 0);
  draw();
}

// Without a message, says whether anything is unsaved.
function showStatus(message, state) {
  const { town, dungeons } = editor.unsaved;
  const files = [town && 'town', dungeons && 'dungeons'].filter(Boolean);
  const element = find('#status');
  element.className = state || (files.length ? 'dirty' : '');
  element.textContent = message || (files.length ? `Unsaved changes (${files.join(' and ')})` : 'Saved');
}

// Call after every edit. `file`: the one that changed, 'town' or 'dungeons'.
function markChanged(file = editor.mode === 'town' ? 'town' : 'dungeons') {
  editor.unsaved[file] = true;
  showChange();
}

function showChange() {
  showStatus();
  editor.viewSwitch.view3d.changed(true);
  refresh();
}

// Brings everything round the map up to date, and the slow counts once things settle.
function refresh() {
  const { mode, placing, dungeons, history } = editor;
  const isInDungeon = mode === 'dungeon';
  markPalette(editor);
  showHint(editor);
  find('#play').classList.toggle('on', !!placing?.isPlay);
  canvas.classList.toggle('place', !!placing || (isInDungeon && !!dungeons.place));
  find('#undo').disabled = !history.canUndo();
  find('#redo').disabled = !history.canRedo();
  mapPicker.update();
  showSelection(editor);
  draw();
  editor.viewSwitch.view3d.selection();
  clearTimeout(settling);
  settling = setTimeout(() => {
    warnings.update();
    editor.loadEstimate.show();
    draw();
  }, SETTLE_TIME);
}

function setMode(mode, dungeonKey) {
  const { dungeons, view } = editor;
  editor.mode = mode;
  if (dungeonKey) dungeons.key = dungeonKey;
  editor.selection = [];
  editor.hovered = null;
  if (!editor.placing?.door) editor.placing = null;
  dungeons.place = null;
  document.body.dataset.mode = mode;
  buildPalette(editor);
  buildLayerList(editor);
  if (mode === 'dungeon') dungeons.fit();
  else editor.showTown();
  refresh();
  editor.viewSwitch.view3d.modeChanged(view.x, view.z);
}

// "Pick on the main map" in a dungeon's panel: you come out in front of the door, or behind it if that is blocked.
function setDungeonDoor(x, z) {
  const { dungeons, walkable } = editor;
  const dungeon = dungeons.file.dungeons.find(({ key }) => key === editor.placing.door);
  if (!dungeon) return;
  if (!walkable.isOpen(x, z)) {
    showStatus('The door needs open ground on the main map.', 'err');
    return;
  }
  editor.history.remember();
  const step = walkable.isOpen(x, z + 3) ? 3 : -3;
  dungeon.mouth = { x: roundPlace(x), z: roundPlace(z) };
  dungeon.outside = { x: roundPlace(x), z: roundPlace(z + step) };
  editor.unsaved.dungeons = true;
  editor.placing = null;
  setMode('dungeon', dungeon.key);
  showStatus(`${dungeon.name}'s door is at ${dungeon.mouth.x}, ${dungeon.mouth.z}.`, 'dirty');
}

find('#save').onclick = () => editor.saving.saveAll();
find('#undo').onclick = () => editor.history.undo();
find('#redo').onclick = () => editor.history.redo();
find('#play').onclick = () => {
  editor.placing = editor.placing?.isPlay ? null : { isPlay: true };
  refresh();
};
find('#search').oninput = event => {
  editor.search = event.target.value.trim().toLowerCase();
  draw();
};

addEventListener('resize', fitCanvas);
addEventListener('beforeunload', event => {
  if (editor.unsaved.town || editor.unsaved.dungeons) event.preventDefault();
});

buildPalette(editor);
buildLayerList(editor);
editor.showTown();
fitCanvas();
showStatus();
returnToLastPlace(editor);
refresh();
keepLastPlace(editor);
