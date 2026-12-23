// Dragging things about on either map. A drag is { move, finish }: called with where the pointer is, and when the
// button is let go. It becomes an edit, one step to undo, once something has moved.
import { copy } from './values.js';

const DRAG_START = 3; // pixels

// Moves what is selected. `moveFrom`: the map's own way to move one thing. `isStarted`: the edit it belongs to is
// already in the history.
export function dragSelection(editor, { selection, moveFrom, from, isStarted = false }) {
  const moved = selection.map(selected => ({ selected, before: copy(selected.item) }));
  let hasMoved = isStarted;
  return {
    move({ x, z }) {
      const [dx, dz] = [x - from.x, z - from.z];
      if (!hasMoved) {
        if (Math.hypot(dx, dz) * editor.view.k < DRAG_START) return;
        editor.history.remember();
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

// For a handle: `change` is called with each spot.
export function dragHandle(editor, change) {
  let hasMoved = false;
  return {
    move(spot) {
      if (!hasMoved) editor.history.remember();
      hasMoved = true;
      change(spot);
      editor.draw();
    },
    finish: () => hasMoved && editor.markChanged(),
  };
}
