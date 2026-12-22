// What the keys and buttons do to the selected items. Buildings can be moved, but not copied or removed.
import { clamp, copy, createId, roundPlace } from '../values.js';
import { moveFrom } from './items.js';
import { isRoad } from './lists.js';

const TURN_STEP = Math.PI / 12;
const FULL_TURN = Math.PI * 2;

const isOneOfAKind = ({ item }, index, all) => all.findIndex(other => other.item === item) === index;

export function createEdits(editor) {
  const { history } = editor;

  function removePoints(picked) {
    const roads = new Map();
    for (const { list, item, point } of picked) {
      const road = roads.get(item) ?? { list, item, points: new Set() };
      road.points.add(point);
      roads.set(item, road);
    }
    const isTooShort = [...roads.values()].some(({ item, points }) => item.pts.length - points.size < 2);
    if (isTooShort) {
      editor.showStatus('A road needs two points. To remove the road, click it and press Delete.', 'err');
      return;
    }
    history.remember();
    for (const { item, points } of roads.values()) {
      item.pts = item.pts.filter((_, index) => !points.has(index));
    }
    editor.selection = [...roads.values()].map(({ list, item }) => ({ list, item }));
    editor.markChanged();
  }

  // Changes the selected items that `isMeant` picks, as one step to undo.
  function change(isMeant, apply) {
    const picked = editor.selection.filter(isMeant);
    if (!picked.length) return;
    history.remember();
    picked.forEach(apply);
    editor.markChanged();
  }

  return {
    remove() {
      const points = editor.selection.filter(({ point }) => point != null);
      if (points.length) {
        removePoints(points);
        return;
      }
      change(
        ({ list }) => list !== 'buildings',
        ({ list, item }) => {
          const index = editor.map[list].indexOf(item);
          if (index >= 0) editor.map[list].splice(index, 1);
          editor.selection = editor.selection.filter(selected => selected.item !== item);
        },
      );
    },

    duplicate() {
      const originals = editor.selection.filter(({ list }) => list !== 'buildings').filter(isOneOfAKind);
      if (!originals.length) return;
      history.remember();
      const newPacks = new Map();
      editor.selection = originals.map(({ list, item }) => {
        const twin = createTwin(list, item, newPacks);
        editor.map[list].push(twin);
        return { list, item: twin };
      });
      editor.markChanged();
    },

    // `direction`: 1 or -1.
    rotate(direction) {
      change(
        ({ list }) => list === 'decor',
        ({ item }) => {
          item.rot = Number((((item.rot || 0) + direction * TURN_STEP) % FULL_TURN).toFixed(3));
        },
      );
    },

    resize(factor) {
      change(
        ({ list, item }) => list === 'decor' || (list === 'props' && item.shape === 'c'),
        ({ list, item }) => {
          if (list === 'decor') item.s = Number(clamp((item.s || 1) * factor, 0.3, 3).toFixed(2));
          else item.r = Number(clamp(item.r * factor, 0.1, 5).toFixed(2));
        },
      );
    },

    nudge(dx, dz) {
      change(
        () => true,
        selected => moveFrom(copy(selected.item), selected, dx, dz),
      );
    },
  };
}

// A copy beside the original. Copied creatures of one pack make a new pack together.
function createTwin(list, item, newPacks) {
  const twin = copy(item);
  const move = step => {
    twin.x = roundPlace(twin.x + step);
    twin.z = roundPlace(twin.z + step);
  };
  if (isRoad(list)) {
    twin.pts = twin.pts.map(([x, z]) => [roundPlace(x + 3), roundPlace(z + 3)]);
    if (twin.id) twin.id = createId('st');
  } else if (list === 'regions') {
    move(5);
    twin.id = createId('r');
    twin.name += ' (copy)';
    delete twin.lx;
    delete twin.lz;
  } else {
    move(1.5);
  }
  if (list === 'enemySpawns' && twin.pack) {
    if (!newPacks.has(twin.pack)) newPacks.set(twin.pack, createId('ed'));
    twin.pack = newPacks.get(twin.pack);
    delete twin.grown;
  }
  return twin;
}
