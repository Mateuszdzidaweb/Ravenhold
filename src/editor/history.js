// Undo and redo. Each step holds both files, the town map and the dungeons, so it works the same in either.
const MOST_STEPS = 200;

export function createHistory(editor) {
  const undoSteps = [];
  let redoSteps = [];

  const capture = () =>
    JSON.stringify({ map: editor.map, file: editor.dungeons.file, dungeon: editor.dungeons.key });

  function restore(step) {
    const { map, file, dungeon } = JSON.parse(step);
    editor.map = map;
    editor.dungeons.file = file;
    if (dungeon !== editor.dungeons.key) editor.dungeons.key = dungeon;
    editor.selection = [];
    editor.unsaved.town = true;
    editor.unsaved.dungeons = true;
    editor.showChange();
  }

  return {
    canUndo: () => undoSteps.length > 0,
    canRedo: () => redoSteps.length > 0,

    // Call before every edit.
    remember() {
      undoSteps.push(capture());
      if (undoSteps.length > MOST_STEPS) undoSteps.shift();
      redoSteps = [];
    },
    undo() {
      if (!undoSteps.length) return;
      redoSteps.push(capture());
      restore(undoSteps.pop());
    },
    redo() {
      if (!redoSteps.length) return;
      undoSteps.push(capture());
      restore(redoSteps.pop());
    },
  };
}
