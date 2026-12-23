// The panel about what is selected in a dungeon, or about the dungeon itself: its fields and buttons.
import { roundPlace } from '../values.js';
import { growBounds } from './bounds.js';
import { DUNGEON_SETTERS, createDungeonFields } from './dungeon-fields.js';
import { isFixed } from './lists.js';
import { createPartFields, setPartField } from './part-fields.js';

const EDIT_BUTTONS = '<button data-a="dup">Duplicate</button><button data-a="del">Delete</button>';

export function showDungeonPanel(panel, editor) {
  panel.innerHTML = createPanel(editor);
  connectFields(panel, editor);
  connectButtons(panel, editor);
}

function createPanel(editor) {
  const { selection, current } = editor.dungeons;
  if (!selection.length) return createDungeonFields(current, editor);
  const [first] = selection;
  const fields =
    selection.length === 1 ? createPartFields(first, editor) : `<div class="ttl">${selection.length} selected</div>`;
  const edits = isFixed(first) ? '' : EDIT_BUTTONS;
  return `${fields}<div class="btns">${edits}<button data-a="go">Show</button></div>`;
}

function connectFields(panel, editor) {
  const { dungeons } = editor;
  for (const field of panel.querySelectorAll('[data-k]')) {
    field.onchange = () => {
      const { selection, current } = dungeons;
      const { k: key } = field.dataset;
      const value = field.type === 'checkbox' ? field.checked : field.value;
      editor.history.remember();
      if (!selection.length) DUNGEON_SETTERS[key](current, value, dungeons);
      for (const part of selection) {
        setPartField(part, key, value);
      }
      growBounds(current);
      editor.markChanged();
    };
  }
}

function connectButtons(panel, editor) {
  const { dungeons } = editor;
  const [first] = dungeons.selection;
  const actions = {
    del: dungeons.edits.remove,
    dup: dungeons.edits.duplicate,
    deldg: dungeons.removeCurrent,
    door() {
      editor.setMode('town');
      editor.placing = { door: dungeons.current.key };
      editor.refresh();
    },
    whole: () => dungeons.select({ list: 'packs', item: first.item }),
    addc() {
      const { pts } = first.item;
      const [x, z] = pts.at(-1);
      editor.history.remember();
      pts.push([roundPlace(x + 1.4), roundPlace(z + 0.6)]);
      editor.markChanged();
    },
    go() {
      dungeons.show(first);
      editor.draw();
    },
  };
  for (const button of panel.querySelectorAll('[data-a]')) {
    button.onclick = () => actions[button.dataset.a]();
  }
}
