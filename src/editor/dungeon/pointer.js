// The mouse on a dungeon: drawing shapes, selecting, moving, and dragging handles.
import { dragHandle, dragSelection } from '../drags.js';
import { findHandle } from '../handles.js';
import { roundPlace } from '../values.js';
import { getHandles } from './handles.js';
import { isSamePart, moveFrom } from './parts.js';

const SMALLEST_RADIUS = 1; // metres

export function createDungeonPointer(editor) {
  const { dungeons } = editor;

  const startDrag = (from, isStarted) =>
    dragSelection(editor, { selection: dungeons.selection, moveFrom, from, isStarted });

  const dragRim = circle =>
    dragHandle(editor, ({ x, z }) => {
      circle.r = roundPlace(Math.max(SMALLEST_RADIUS, Math.hypot(x - circle.x, z - circle.z)));
    });

  const dragEnd = (line, index) =>
    dragHandle(editor, ({ x, z }) => {
      line[`x${index}`] = roundPlace(x);
      line[`z${index}`] = roundPlace(z);
    });

  function pressHandle({ kind, list, item, index }, spot) {
    if (kind === 'rim') return dragRim(item);
    if (kind === 'end') return dragEnd(item, index);
    dungeons.selection = [{ list, item, point: index }];
    if (kind === 'point') {
      const drag = startDrag(spot);
      editor.refresh();
      return drag;
    }
    editor.history.remember();
    item.pts.splice(index, 0, [roundPlace(spot.x), roundPlace(spot.z)]);
    editor.markChanged();
    return startDrag(spot, true);
  }

  function pressPart(found, spot, isAdding) {
    const isFound = part => isSamePart(part, found);
    const isSelected = dungeons.selection.some(isFound);
    if (isSelected && isAdding) {
      dungeons.selection = dungeons.selection.filter(part => !isFound(part));
      editor.refresh();
      return null;
    }
    if (!isSelected) dungeons.selection = isAdding ? [...dungeons.selection, found] : [found];
    const drag = startDrag(spot);
    editor.refresh();
    return drag;
  }

  return {
    // `spot`: { x, z } on the map and `at`, [left, top] on the canvas. Returns the drag it starts, or null.
    press(spot, isAdding) {
      if (dungeons.placing) {
        dungeons.placer.click(spot.x, spot.z);
        return null;
      }
      const handle = findHandle(getHandles(dungeons.selection, editor.toScreen), ...spot.at);
      if (handle) return pressHandle(handle, spot);
      const found = dungeons.findAt(spot.x, spot.z);
      if (found) return pressPart(found, spot, isAdding);
      dungeons.selection = [];
      editor.refresh();
      return null;
    },

    hover: () => editor.draw(),

    // Ends the shape being drawn, or selects a creature's whole pack.
    doubleClick({ x, z }) {
      if (dungeons.placing?.points) {
        dungeons.placer.finishShape();
        return;
      }
      const found = dungeons.findAt(x, z);
      if (found?.list === 'packs') dungeons.select({ list: 'packs', item: found.item });
    },
  };
}
