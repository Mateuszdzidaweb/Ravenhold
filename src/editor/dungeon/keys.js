// The editor's keys while a dungeon is open. Those that work on either map are in ../keys.js.
import { SHAPES } from './lists.js';

const FEWEST_CORNERS = SHAPES.area.corners;

export function createDungeonKeys(editor) {
  const { dungeons } = editor;
  const { edits } = dungeons;

  // Keeps the area being drawn, or stops placing and selects nothing.
  function leave() {
    if (editor.placing?.isPlay) {
      editor.placing = null;
    } else if (dungeons.placing?.points?.length >= FEWEST_CORNERS) {
      dungeons.placer.finishShape();
      return;
    } else {
      dungeons.placing = null;
      dungeons.selection = [];
    }
    editor.refresh();
  }

  return {
    Enter: () => dungeons.placing?.points && dungeons.placer.finishShape(),
    Escape: leave,
    Delete: edits.remove,
    Backspace: edits.remove,
  };
}
