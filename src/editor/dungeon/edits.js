// What the keys and buttons do to the selected parts.
import { copy } from '../values.js';
import { growBounds } from './bounds.js';
import { getFreeId, getFreePackName, isFixed } from './lists.js';
import { moveFrom } from './parts.js';

const COPY_STEP = 3; // metres a copy stands from the original
const FEWEST_CORNERS = 3;

const isCorner = ({ list, point }) => point != null && list !== 'packs';

// So that removing one leaves the others' numbers as they are.
const lastPointFirst = (first, second) => (second.point ?? -1) - (first.point ?? -1);

export function createEdits(editor, dungeons) {
  const { history } = editor;

  function removeCorners(corners) {
    const isTooFew = corners.some(({ item }) => {
      const removed = corners.filter(corner => corner.item === item).length;
      return item.pts.length - removed < FEWEST_CORNERS;
    });
    if (isTooFew) {
      editor.showStatus('An area needs three points. To remove it, click inside it and press Delete.', 'err');
      return;
    }
    history.remember();
    for (const { item, point } of corners.sort(lastPointFirst)) {
      item.pts.splice(point, 1);
    }
    dungeons.selection = [];
    editor.markChanged();
  }

  // A creature, or the whole pack with its last one.
  function removePart({ list, item, point }) {
    if (list === 'packs' && point != null && item.pts.length > 1) {
      item.pts.splice(point, 1);
      return;
    }
    const items = dungeons.current[list];
    const index = items.indexOf(item);
    if (index >= 0) items.splice(index, 1);
  }

  return {
    remove() {
      const { selection } = dungeons;
      const corners = selection.filter(isCorner);
      if (corners.length) {
        removeCorners(corners);
        return;
      }
      const parts = selection.filter(part => !isFixed(part));
      if (!parts.length) {
        if (!selection.length) return;
        const refusal = "The start, the way out, the boss and the glacier's objectives can be moved, not removed.";
        editor.showStatus(refusal, 'err');
        return;
      }
      history.remember();
      parts.sort(lastPointFirst).forEach(removePart);
      dungeons.selection = [];
      editor.markChanged();
    },

    duplicate() {
      const lists = new Map(dungeons.selection.filter(part => !isFixed(part)).map(({ list, item }) => [item, list]));
      if (!lists.size) return;
      history.remember();
      dungeons.selection = [...lists].map(([item, list]) => {
        const twin = createTwin(dungeons.current, list, item);
        dungeons.current[list].push(twin);
        return { list, item: twin };
      });
      growBounds(dungeons.current);
      editor.markChanged();
    },

    nudge(dx, dz) {
      if (!dungeons.selection.length) return;
      history.remember();
      for (const part of dungeons.selection) {
        moveFrom(copy(part.item), part, dx, dz);
      }
      editor.markChanged();
    },
  };
}

function createTwin(dungeon, list, item) {
  const twin = copy(item);
  moveFrom(item, { item: twin }, COPY_STEP, COPY_STEP);
  if (list === 'packs') twin.pack = getFreePackName(dungeon);
  if (list === 'rooms') twin.id = getFreeId(dungeon.rooms, 'room');
  if (list === 'polys') twin.id = getFreeId(dungeon.polys, 'area');
  return twin;
}
