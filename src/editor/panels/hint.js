// The line over the map that says what a click does now.
import { getDungeonHint } from '../dungeon/hint.js';
import { ROADS } from '../town/lists.js';

export function showHint(editor) {
  document.querySelector('#hint').textContent = getHint(editor);
}

function getHint(editor) {
  const { placing, mode, dungeons } = editor;
  if (placing?.isPlay) {
    const where = mode === 'dungeon' ? ', inside the dungeon' : '';
    return `Click where you want to start: it saves, then opens the game there${where}.`;
  }
  if (placing?.door) {
    const dungeon = dungeons.file.dungeons.find(({ key }) => key === placing.door);
    return `Click the main map where the door of ${dungeon?.name} goes. Esc to cancel.`;
  }
  if (mode === 'dungeon') return getDungeonHint(editor);
  return placing ? getPlacingHint(editor) : '';
}

function getPlacingHint({ placing: { group, type, points }, placer, creatures }) {
  if (group === 'road') {
    const road = ROADS[type].name.toLowerCase();
    const count = `${points.length} so far`;
    return `Drawing a ${road}: click to add points (${count}). Enter or double-click to finish, Esc to stop.`;
  }
  if (group === 'region') {
    return "Click the map where the new region's middle goes. Drag its rim handle to size it.";
  }
  const { size, lowest, highest } = placer.newPack;
  const what =
    group === 'kinds'
      ? `a pack of ${size} ${creatures[type].name} (levels ${lowest}–${highest})`
      : type.replace(/_/g, ' ');
  return `Placing ${what}: click the map. Esc to stop.`;
}
