// The list of layers to show or hide.
import { LAYERS } from '../town/lists.js';

export function buildLayerList(editor) {
  const { mode, layers, dungeons, walkable } = editor;
  const list = document.querySelector('#layers');
  const isTown = mode === 'town';
  list.innerHTML = isTown ? createTownLayers(layers) : dungeons.layersHtml();
  for (const box of list.querySelectorAll('input')) {
    box.onchange = () => {
      if (isTown) layers[box.dataset.l] = box.checked;
      else dungeons.setLayer(box.dataset.dl, box.checked);
      if (isTown && box.dataset.l === 'grid' && box.checked) walkable.update();
      editor.refresh();
    };
  }
}

function createTownLayers(layers) {
  const rows = Object.entries(LAYERS).map(([layer, { name, colour }]) => {
    const box = `<input type="checkbox" data-l="${layer}" ${layers[layer] ? 'checked' : ''}>`;
    return `<label>${box}<i style="background:${colour}"></i>${name}</label>`;
  });
  return rows.join('');
}
