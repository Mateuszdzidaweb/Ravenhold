// Saving: each file is checked here and again on the server, which keeps a backup and takes the new map at once.
import { insideDungeon } from '../../shared/dshape.js';
import { validateDungeons, validateMap } from '../../shared/maps/validate.js';
import { ZONES } from '../../shared/world.js';
import { ALL_LISTS } from './town/lists.js';

const zoneBounds = Object.fromEntries(Object.entries(ZONES).map(([id, { bounds }]) => [id, bounds]));

export function createSaving(editor) {
  const { unsaved } = editor;
  let savedItems = collectItems(editor.map);

  const saving = {
    findTownErrors: () => validateMap(editor.map, editor.known, zoneBounds),
    findDungeonErrors: () =>
      validateDungeons(
        editor.dungeons.file,
        editor.known,
        zoneBounds.town,
        { tavern: zoneBounds.tavern },
        insideDungeon,
      ),

    // Whether the saved map has this item just as it is.
    isSaved: (list, item) => savedItems.has(getItemKey(list, item)),

    // Returns whether everything is saved now.
    async saveAll() {
      if (unsaved.town && !(await saveTown())) return false;
      if (unsaved.dungeons && !(await saveDungeons())) return false;
      if (!unsaved.town && !unsaved.dungeons) editor.showStatus('Nothing to save');
      return true;
    },
  };

  async function saveTown() {
    const isSaved = await save({
      errors: saving.findTownErrors(),
      what: '',
      address: '/editor/api/save',
      content: editor.map,
      file: 'town',
    });
    if (!isSaved) return false;
    savedItems = collectItems(editor.map);
    editor.loadEstimate.forgetSaved();
    editor.refresh();
    return true;
  }

  async function saveDungeons() {
    const isSaved = await save({
      errors: saving.findDungeonErrors(),
      what: ' the dungeons',
      address: '/editor/api/save-dungeons',
      content: editor.dungeons.file,
      file: 'dungeons',
    });
    if (isSaved) editor.refresh();
    return isSaved;
  }

  async function save({ errors, what, address, content, file }) {
    if (errors.length) {
      editor.showStatus(`Can't save${what}: ${errors[0]}`, 'err');
      return false;
    }
    editor.showStatus(`Saving${what}…`);
    const response = await fetch(address, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(content),
    });
    const answer = await response.json().catch(() => ({}));
    if (!response.ok) {
      editor.showStatus(`Save failed: ${(answer.errors || [response.status]).join('; ')}`, 'err');
      return false;
    }
    unsaved[file] = false;
    editor.showStatus(`Saved (backup ${answer.backup})`);
    return true;
  }

  return saving;
}

const getItemKey = (list, item) => list + JSON.stringify(item);

const collectItems = map => new Set(ALL_LISTS.flatMap(list => map[list].map(item => getItemKey(list, item))));
