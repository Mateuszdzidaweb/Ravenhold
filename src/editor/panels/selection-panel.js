// The panel about what is selected: its fields and buttons.
import { showDungeonPanel } from '../dungeon/panel.js';
import { getLabel, getPlace, isInRegion } from '../town/items.js';
import { ROADS } from '../town/lists.js';
import { createFields } from './selection-fields.js';
import { setField } from './set-field.js';

const CLOSE_UP = 10; // pixels per metre

export function showSelection(editor) {
  const panel = document.querySelector('#props');
  const { mode, selection } = editor;
  if (mode === 'dungeon') {
    showDungeonPanel(panel, editor);
    return;
  }
  if (!selection.length) {
    panel.innerHTML =
      '<div class="none">Nothing selected. Click something on the map, or drag a box.</div>';
    return;
  }
  panel.innerHTML = createTitle(editor) + createFields(editor) + createButtons(selection);
  connectFields(panel, editor);
  connectButtons(panel, editor);
}

function createTitle({ selection, creatures }) {
  const [{ list, item, point }] = selection;
  let title = getLabel(list, item, creatures);
  if (selection.length > 1) title = `${selection.length} selected`;
  else if (point != null) title = `${ROADS[list].name}: point ${point + 1} of ${item.pts.length}`;
  return `<div class="ttl">${title}</div>`;
}

function createButtons(selection) {
  const has = list => selection.some(selected => selected.list === list);
  const isPoint = selection.length === 1 && selection[0].point != null;
  const buttons = [
    has('enemySpawns') && ['pack', 'Whole pack'],
    has('regions') && ['inside', 'Creatures inside'],
    !isPoint && ['dup', 'Duplicate'],
    ['del', isPoint ? 'Delete point' : 'Delete'],
    ['go', 'Show'],
  ];
  const html = buttons.filter(Boolean).map(([action, name]) => `<button data-a="${action}">${name}</button>`);
  return `<div class="btns">${html.join('')}</div>`;
}

function connectFields(panel, editor) {
  for (const field of panel.querySelectorAll('[data-k]')) {
    field.onchange = () => {
      editor.history.remember();
      const value = field.type === 'checkbox' ? field.checked : field.value;
      for (const selected of editor.selection) {
        setField(editor.map, selected, field.dataset.k, value);
      }
      editor.markChanged();
    };
  }
}

function connectButtons(panel, editor) {
  const { edits, selection } = editor;
  const actions = {
    del: edits.remove,
    dup: edits.duplicate,
    inside() {
      const regions = selection.filter(({ list }) => list === 'regions').map(({ item }) => item);
      editor.selectCreatures(spawn => regions.some(region => isInRegion(region, spawn)));
    },
    pack() {
      const packs = new Set(selection.map(({ item }) => item.pack).filter(Boolean));
      editor.selectCreatures(spawn => packs.has(spawn.pack));
    },
    go() {
      const [{ list, item }] = selection;
      editor.centreOn(getPlace(list, item), CLOSE_UP);
      editor.draw();
    },
  };
  for (const button of panel.querySelectorAll('[data-a]')) {
    button.onclick = () => actions[button.dataset.a]();
  }
}
