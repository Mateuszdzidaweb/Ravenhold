// The dungeons (shared/maps/dungeons.json) in the map editor: which one is open and what is selected in it. The other
// files here draw it and change it.
//
// The glacier's objectives (braziers, the Ice Wall and the Seal, the guardians) can be moved, not added: how they work
// is code (shared/sim/dungeons/). The server checks a saved file, keeps a backup and takes the new dungeons at once.
import { createEdits } from './edits.js';
import { LAYERS } from './lists.js';
import { createNewDungeon } from './new-dungeon.js';
import { findPartAt, getPlace } from './parts.js';
import { createPlacing } from './placing.js';
import { findReach } from './reach.js';

const FIRST = 'cave';
const CLOSE_UP = 10; // pixels per metre
const MARGIN = 0.94;

export function createDungeons(editor, firstFile) {
  let file = firstFile;
  let key = FIRST;

  const dungeons = {
    selection: [], // see parts.js
    placing: null, // see placing.js
    reach: null, // see reach.js: worked out a moment after a change
    layers: Object.fromEntries(Object.keys(LAYERS).map(layer => [layer, layer !== 'reach'])),

    get file() {
      return file;
    },
    // For undo: what was selected may be gone.
    set file(restored) {
      file = restored;
      if (!file.dungeons.some(dungeon => dungeon.key === key)) key = FIRST;
      dungeons.selection = [];
    },
    get key() {
      return key;
    },
    set key(opened) {
      key = opened;
      dungeons.selection = [];
      dungeons.placing = null;
      dungeons.reach = null;
    },
    get current() {
      return file.dungeons.find(dungeon => dungeon.key === key) || file.dungeons[0];
    },

    isSelected: item => dungeons.selection.some(part => part.item === item),
    findAt: (x, z) => findPartAt(dungeons.current, dungeons.layers, x, z, editor.view.k),

    select(part) {
      dungeons.selection = [part];
      editor.refresh();
    },

    show(part) {
      editor.centreOn(getPlace(part), CLOSE_UP);
    },

    showAll() {
      const { minX, maxX, minZ, maxZ } = dungeons.current.bounds;
      const scale = Math.min(editor.getWidth() / (maxX - minX), editor.getHeight() / (maxZ - minZ));
      Object.assign(editor.view, { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, k: scale * MARGIN });
    },

    updateReach() {
      dungeons.reach = findReach(dungeons.current);
      return dungeons.reach;
    },

    add(theme) {
      const dungeon = createNewDungeon(file.dungeons, theme);
      editor.history.remember();
      file.dungeons.push(dungeon);
      dungeons.key = dungeon.key;
      editor.markChanged('dungeons');
    },

    removeCurrent() {
      editor.history.remember();
      file.dungeons.splice(file.dungeons.indexOf(dungeons.current), 1);
      dungeons.key = FIRST;
      editor.markChanged('dungeons');
    },

    // Unless another has that key.
    renameCurrent(wanted) {
      const { current } = dungeons;
      if (file.dungeons.some(dungeon => dungeon !== current && dungeon.key === wanted)) return;
      current.key = wanted;
      current.zone = wanted;
      key = wanted;
    },
  };

  dungeons.placer = createPlacing(editor, dungeons);
  dungeons.edits = createEdits(editor, dungeons);
  return dungeons;
}
