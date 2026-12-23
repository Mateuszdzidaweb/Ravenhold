// The editor's keys.
import { createDungeonKeys } from './dungeon/keys.js';

const NUDGES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const NUDGE = 0.5; // metres
const BIG_NUDGE = 2;
const SIZE_STEP = 1.1;

export function connectKeys(editor) {
  const { edits, history, dungeons } = editor;
  const dungeonKeys = createDungeonKeys(editor);
  const keys = { isSpaceHeld: false };

  // With Ctrl or Cmd held, in either mode.
  const commands = {
    z: event => (event.shiftKey ? history.redo() : history.undo()),
    y: () => history.redo(),
    s: () => editor.saving.saveAll(),
  };

  const townKeys = {
    Enter: () => editor.placing?.points && editor.placer.finishRoad(),
    Escape: leave,
    Delete: edits.remove,
    Backspace: edits.remove,
    r: event => edits.rotate(event.shiftKey ? -1 : 1),
    '[': () => edits.resize(1 / SIZE_STEP),
    ']': () => edits.resize(SIZE_STEP),
  };

  // Keeps the road being drawn, or stops placing and selects nothing.
  function leave() {
    if (editor.placing?.points?.length >= 2) {
      editor.placer.finishRoad();
      return;
    }
    editor.placing = null;
    editor.selection = [];
    editor.refresh();
  }

  function nudge(event, { nudge: move }) {
    const [x, z] = NUDGES[event.key];
    const step = event.shiftKey ? BIG_NUDGE : NUDGE;
    move(x * step, z * step);
  }

  function pressInDungeon(event, letter) {
    const isDuplicate = (event.metaKey || event.ctrlKey) && letter === 'd';
    const action = isDuplicate ? dungeons.edits.duplicate : dungeonKeys[event.key];
    const isNudge = event.key in NUDGES && dungeons.selection.length > 0;
    if (!action && !isNudge) return;
    event.preventDefault();
    if (isNudge) nudge(event, dungeons.edits);
    else action(event);
  }

  function pressInTown(event, letter) {
    const isCommand = event.metaKey || event.ctrlKey;
    const action = isCommand && letter === 'd' ? edits.duplicate : (townKeys[event.key] ?? townKeys[letter]);
    const isNudge = event.key in NUDGES && editor.selection.length > 0;
    if (!action && !isNudge) return;
    if (!isCommand || letter === 'd') event.preventDefault();
    if (isNudge) nudge(event, edits);
    else action(event);
  }

  addEventListener('keydown', event => {
    if (event.target.matches?.('input, select, textarea')) return;
    const letter = event.key.toLowerCase();
    const command = (event.metaKey || event.ctrlKey) && commands[letter];
    if (event.key === ' ') {
      keys.isSpaceHeld = true;
      event.preventDefault();
    } else if (command) {
      event.preventDefault();
      command(event);
    } else if (editor.mode === 'dungeon') {
      pressInDungeon(event, letter);
    } else {
      pressInTown(event, letter);
    }
  });

  addEventListener('keyup', event => {
    if (event.key === ' ') keys.isSpaceHeld = false;
  });

  return keys;
}
