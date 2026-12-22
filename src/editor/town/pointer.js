// The mouse on the town map: selecting, moving, and drawing a box round things.
import { copy, roundPlace } from '../values.js';
import { findHandle } from './handles.js';
import { findItemAt, getPlace, moveFrom } from './items.js';
import { isInTown, PLACED_LISTS } from './lists.js';

const DRAG_START = 3; // pixels
const SMALLEST_REGION = 2; // metres

// A drag is { move, finish }: called with where the pointer is, and when the button is let go.
export function createTownPointer(editor) {
  const { history, pointer } = editor;

  // `isStarted`: the edit it belongs to is already in the history.
  function dragSelection({ x: startX, z: startZ }, isStarted = false) {
    const moved = editor.selection.map(selected => ({ selected, before: copy(selected.item) }));
    let hasMoved = isStarted;
    return {
      move({ x, z }) {
        const [dx, dz] = [x - startX, z - startZ];
        if (!hasMoved) {
          if (Math.hypot(dx, dz) * editor.view.k < DRAG_START) return;
          history.remember();
          hasMoved = true;
        }
        for (const { selected, before } of moved) {
          moveFrom(before, selected, dx, dz);
        }
        editor.draw();
      },
      finish: () => hasMoved && editor.markChanged(),
    };
  }

  function dragRim(region) {
    let hasMoved = false;
    return {
      move({ x, z }) {
        if (!hasMoved) history.remember();
        hasMoved = true;
        region.r = roundPlace(Math.max(SMALLEST_REGION, Math.hypot(x - region.x, z - region.z)));
        editor.draw();
      },
      finish: () => hasMoved && editor.markChanged(),
    };
  }

  function dragBox({ at: from }) {
    pointer.box = { from, to: from };
    return {
      move({ at }) {
        pointer.box.to = at;
        editor.draw();
      },
      finish() {
        const { to } = pointer.box;
        pointer.box = null;
        if (Math.abs(to[0] - from[0]) > DRAG_START) selectInBox(from, to);
      },
    };
  }

  function selectInBox(from, to) {
    const [minX, minZ] = editor.toWorld(Math.min(from[0], to[0]), Math.min(from[1], to[1]));
    const [maxX, maxZ] = editor.toWorld(Math.max(from[0], to[0]), Math.max(from[1], to[1]));
    for (const list of PLACED_LISTS.filter(name => editor.layers[name])) {
      for (const item of editor.map[list]) {
        if ((list === 'props' && !isInTown(item)) || editor.isSelected(item)) continue;
        const { x, z } = getPlace(list, item);
        if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) editor.selection.push({ list, item });
      }
    }
  }

  function pressHandle({ kind, list, item, index }, spot) {
    if (kind === 'rim') return dragRim(item);
    editor.selection = [{ list, item, point: index }];
    if (kind === 'point') {
      const drag = dragSelection(spot);
      editor.refresh();
      return drag;
    }
    history.remember();
    item.pts.splice(index, 0, [roundPlace(spot.x), roundPlace(spot.z)]);
    editor.markChanged();
    return dragSelection(spot, true);
  }

  function pressItem(found, spot, isAdding) {
    if (!editor.isSelected(found.item)) {
      editor.selection = isAdding ? [...editor.selection, found] : [found];
    } else if (isAdding) {
      editor.selection = editor.selection.filter(({ item }) => item !== found.item);
      editor.refresh();
      return null;
    } else {
      // where only a point of the road was selected: the whole road again
      const others = editor.selection.filter(({ item }) => item !== found.item);
      editor.selection = [...others, found];
    }
    const drag = dragSelection(spot);
    editor.refresh();
    return drag;
  }

  return {
    // `spot`: { x, z } on the map and `at`, [left, top] on the canvas. Returns the drag it starts, or null.
    press(spot, isAdding) {
      const { placing, placer } = editor;
      if (placing?.door) {
        editor.setDungeonDoor(spot.x, spot.z);
        return null;
      }
      if (placing) {
        if (placing.points) placer.addRoadPoint(spot.x, spot.z);
        else placer.addAt(spot.x, spot.z);
        return null;
      }
      const handle = findHandle(editor, ...spot.at);
      if (handle) return pressHandle(handle, spot);
      const found = findItemAt(editor, spot.x, spot.z, editor.view.k);
      if (found) return pressItem(found, spot, isAdding);
      if (!isAdding) editor.selection = [];
      const drag = dragBox(spot);
      editor.refresh();
      return drag;
    },

    hover({ x, z }) {
      editor.hovered = findItemAt(editor, x, z, editor.view.k);
      editor.draw();
    },

    // Ends the road being drawn, or selects a creature's whole pack.
    doubleClick({ x, z }) {
      if (editor.placing?.points) {
        editor.placer.finishRoad();
        return;
      }
      const found = findItemAt(editor, x, z, editor.view.k);
      if (found?.list === 'enemySpawns' && found.item.pack) {
        editor.selectCreatures(spawn => spawn.pack === found.item.pack);
      }
    },
  };
}
