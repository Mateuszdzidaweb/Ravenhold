// The list of layers to show or hide.
import { LAYERS as DUNGEON_LAYERS } from '../dungeon/lists.js';
import { LAYERS as TOWN_LAYERS } from '../town/lists.js';

export function buildLayerList(editor) {
  const isTown = editor.mode === 'town';
  const { layers } = isTown ? editor : editor.dungeons;
  const list = document.querySelector('#layers');
  const rows = Object.entries(isTown ? TOWN_LAYERS : DUNGEON_LAYERS).map(([layer, { name, colour }]) => {
    const box = `<input type="checkbox" data-l="${layer}" ${layers[layer] ? 'checked' : ''}>`;
    return `<label>${box}${colour ? `<i style="background:${colour}"></i>` : ''}${name}</label>`;
  });
  list.innerHTML = rows.join('');
  for (const box of list.querySelectorAll('input')) {
    box.onchange = () => {
      const { l: layer } = box.dataset;
      layers[layer] = box.checked;
      if (layer === 'grid' && box.checked) editor.walkable.update();
      if (layer === 'reach' && box.checked) editor.dungeons.updateReach();
      editor.refresh();
    };
  }
}
