// Adding new things to the town map: pick a type in the palette, then click the map.
//
// `editor.placing` says what the next click does: { group, type } adds a thing (roads also have `points`),
// { door } sets a dungeon's door, { isPlay: true } starts the game there, and null picks what is there.
import { clamp, copy, createId, roundPlace } from '../values.js';
import { isInTown, ROADS } from './lists.js';

const BIGGEST_PACK = 12;
const GOLDEN_ANGLE = 2.39996; // radians: spreads a pack evenly round its middle
const SAME_SPOT = 0.3; // metres

export function createPlacing(editor) {
  const newPack = { size: 4, lowest: 1, highest: 3 }; // set in the palette

  const getLevels = () => {
    const lowest = Math.max(1, Math.trunc(newPack.lowest));
    return [lowest, Math.max(lowest, Math.trunc(newPack.highest))];
  };

  // What each group of the palette adds, as [list, items]. `place` is rounded; `spot` is exactly where the click was.
  const makers = {
    props: (type, place) => ['props', [createProp(editor.map.props, type, place)]],
    decor: (type, place) => ['decor', [{ type, ...place, rot: 0 }]],
    chests: (kind, place) => ['chestSpots', [{ kind, ...place, pack: 'editor' }]],
    region: (_, place) => ['regions', [createRegion(place, newPack)]],
    kinds: (kind, _, spot) => ['enemySpawns', createPack(kind, spot, newPack.size, getLevels())],
  };

  return {
    newPack,

    addAt(x, z) {
      const { group, type } = editor.placing;
      editor.history.remember();
      const [list, items] = makers[group](type, { x: roundPlace(x), z: roundPlace(z) }, { x, z });
      editor.map[list].push(...items);
      editor.selection = items.map(item => ({ list, item }));
      if (group === 'region') editor.placing = null;
      editor.markChanged();
    },

    addRoadPoint(x, z) {
      const { points } = editor.placing;
      const point = [roundPlace(x), roundPlace(z)];
      const last = points.at(-1);
      if (!last || Math.hypot(last[0] - point[0], last[1] - point[1]) > SAME_SPOT) points.push(point);
      editor.refresh();
    },

    finishRoad() {
      const { type, points } = editor.placing;
      editor.placing = null;
      if (points.length < 2) {
        editor.refresh();
        return;
      }
      editor.history.remember();
      const road = { ...(type === 'streets' && { id: createId('st') }), w: ROADS[type].width, pts: points };
      editor.map[type].push(road);
      editor.selection = [{ list: type, item: road }];
      editor.markChanged();
    },
  };
}

// Like the others of its type. A lamp's light is a real one, and costly: off unless asked for.
function createProp(props, type, place) {
  const same = props.filter(prop => prop.type === type);
  const example = same.find(isInTown) ?? same[0] ?? { shape: 'c', r: 0.5 };
  const { light, ...prop } = copy(example);
  return { ...prop, type, zone: 'town', ...place };
}

const createRegion = (place, { lowest, highest }) => ({
  id: createId('r'),
  kind: 'wolf',
  name: 'New region',
  ...place,
  r: 12,
  lvl: [lowest, Math.max(lowest, highest)],
});

function createPack(kind, { x, z }, size, levels) {
  const pack = createId('ed');
  const count = clamp(Math.trunc(size), 1, BIGGEST_PACK);
  return Array.from({ length: count }, (_, index) => {
    const angle = index * GOLDEN_ANGLE;
    const distance = count === 1 ? 0 : 1.2 + 0.55 * Math.sqrt(index);
    return {
      kind,
      x: roundPlace(x + Math.cos(angle) * distance),
      z: roundPlace(z + Math.sin(angle) * distance),
      lvl: [...levels],
      pack,
    };
  });
}
