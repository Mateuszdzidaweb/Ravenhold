// Where you were: which map, and which part of it. Kept in this tab, so the page comes back to it after a refresh or a
// save (Vite reloads every open page when a map file changes).
const STORAGE_KEY = 'ravenhold-editor-ui';
const KEEP_EVERY = 1000; // milliseconds

export function keepLastPlace(editor) {
  const { view, dungeons } = editor;
  const keep = () => {
    try {
      const { x, z, k } = view;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: editor.mode, key: dungeons.key, view: { x, z, k } }));
    } catch {
      // private windows may not allow it
    }
  };
  setInterval(keep, KEEP_EVERY);
  addEventListener('pagehide', keep);
}

export function returnToLastPlace(editor) {
  const last = readLastPlace();
  if (!last) return;
  const hasDungeon = editor.dungeons.file.dungeons.some(({ key }) => key === last.key);
  if (last.mode === 'dungeon' && hasDungeon) editor.setMode('dungeon', last.key);
  if (last.mode === editor.mode) Object.assign(editor.view, last.view);
}

function readLastPlace() {
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
