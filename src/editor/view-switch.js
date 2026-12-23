// The 2D / Split / 3D switch, and the 3D view (view3d.js): the map as the game draws it, beside the plan or instead of
// it. A click in it selects what is there, as on the plan. In Split, moving either one moves the other.
import { findItemAt } from './town/items.js';
import { getHue } from './values.js';
import { createView3D } from './view3d.js';

export function createViewSwitch(editor) {
  const { view, dungeons } = editor;
  const frame = document.querySelector('#mapwrap');
  const buttons = document.querySelectorAll('#vmode button');
  let shown = '2d';

  // What it shows of either map.
  const getShown = () => {
    const isTown = editor.mode === 'town';
    const { selection } = isTown ? editor : dungeons;
    return {
      layers: isTown ? editor.layers : { packs: true },
      sel: selection.map(({ list, item, point }) => ({ L: list, o: item, pt: point })),
    };
  };

  // Null deselects, unless something is being added to the selection.
  const pickFrom = (selection, found, isSame, isAdding) => {
    if (!found) return [];
    return isAdding ? [...selection.filter(other => !isSame(other)), found] : [found];
  };

  function pick(x, z, isAdding) {
    if (editor.mode === 'dungeon') {
      dungeons.selection = pickFrom(dungeons.selection, dungeons.findAt(x, z), () => false, isAdding);
    } else {
      const found = findItemAt(editor, x, z, view.k);
      editor.selection = pickFrom(editor.selection, found, ({ item }) => item === found.item, isAdding);
    }
    if (shown === 'split') Object.assign(view, { x, z });
    editor.refresh();
  }

  const view3d = createView3D({
    el: document.querySelector('#view3d'),
    hue: getHue,
    S: () => ({
      mode: editor.mode,
      map: editor.map,
      dfile: dungeons.file,
      key: dungeons.key,
      ...getShown(),
    }),
    onPick: pick,
    onMove(x, z) {
      if (shown !== 'split') return;
      Object.assign(view, { x, z });
      editor.draw();
    },
    status: message => editor.showStatus(message),
  });

  function show(next) {
    shown = next;
    for (const button of buttons) {
      button.classList.toggle('on', button.dataset.v === next);
    }
    frame.classList.toggle('split', next === 'split');
    frame.classList.toggle('v3', next === '3d');
    editor.fitCanvas();
    view3d.show(next !== '2d', view.x, view.z);
    if (next !== '2d') view3d.focus(view.x, view.z);
  }

  document.querySelector('#vmode').onclick = event => {
    const { v: next } = event.target.dataset;
    if (next) show(next);
  };

  return {
    view3d,
    follow() {
      if (shown === 'split') view3d.focus(view.x, view.z);
    },
  };
}
