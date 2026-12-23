// Adding to a dungeon: pick something in the palette, then click the map.
//
// `dungeons.placing` is { group, type }: a 'shape' (see SHAPES), a 'marker', a kind of 'chest', or a 'pack' of a kind
// of creature. A shape drawn click by click also has its `points` so far.
import { clamp, roundPlace } from '../values.js';
import { growBounds } from './bounds.js';
import { SHAPES, getFreeId, getFreePackName } from './lists.js';
import { getMarker } from './parts.js';

const BIGGEST_PACK = 14;
const GOLDEN_ANGLE = 2.39996; // radians: spreads a pack evenly round its middle
const SAME_SPOT = 0.3; // metres
const NEW_ROOM_RADIUS = 8;
const NEW_HOLE_RADIUS = 3;

export function createPlacing(editor, dungeons) {
  const newPack = { size: 5, up: 0 }; // set in the palette; `up`: levels above the player

  // What a click adds, as [list, item].
  const makers = {
    shape: (type, place) =>
      type === 'room'
        ? ['rooms', { id: getFreeId(dungeons.current.rooms, 'room'), ...place, r: NEW_ROOM_RADIUS }]
        : ['holes', { ...place, r: NEW_HOLE_RADIUS }],
    chest: (kind, place) => ['chests', { ...place, kind }],
    pack: (kind, place) => ['packs', createPack(dungeons.current, kind, place, newPack)],
  };

  function add(list, item) {
    const dungeon = dungeons.current;
    dungeon[list] ||= [];
    dungeon[list].push(item);
    finish({ list, item });
  }

  function finish(part) {
    dungeons.selection = [part];
    growBounds(dungeons.current);
    editor.markChanged();
  }

  function addPoint(points, place) {
    const last = points.at(-1);
    const isSame = last && Math.hypot(last[0] - place.x, last[1] - place.z) <= SAME_SPOT;
    if (!isSame) points.push([place.x, place.z]);
    const { width, corners } = SHAPES[dungeons.placing.type];
    if (width && points.length === corners) placer.finishShape();
    else editor.refresh();
  }

  const placer = {
    newPack,

    click(x, z) {
      const { group, type, points } = dungeons.placing;
      const place = { x: roundPlace(x), z: roundPlace(z) };
      if (points) {
        addPoint(points, place);
        return;
      }
      editor.history.remember();
      if (group === 'marker') {
        Object.assign(dungeons.current[type], place);
        dungeons.placing = null;
        finish(getMarker(dungeons.current, type));
      } else {
        add(...makers[group](type, place));
      }
    },

    // Drops it if it has too few points.
    finishShape() {
      const { type, points } = dungeons.placing;
      dungeons.placing = null;
      if (points.length < SHAPES[type].corners) {
        editor.refresh();
        return;
      }
      editor.history.remember();
      add(SHAPES[type].list, createDrawn(type, points, dungeons.current));
    },
  };
  return placer;
}

function createDrawn(type, points, { polys = [] }) {
  const { width } = SHAPES[type];
  if (width) {
    const [[x1, z1], [x2, z2]] = points;
    return { x1, z1, x2, z2, w: width };
  }
  return type === 'area' ? { id: getFreeId(polys, 'area'), ...findMiddle(points), pts: points } : { pts: points };
}

// An area's middle, and a radius well inside it.
function findMiddle(points) {
  const average = index => points.reduce((sum, point) => sum + point[index], 0) / points.length;
  const [x, z] = [average(0), average(1)];
  const furthest = Math.max(...points.map(point => Math.hypot(point[0] - x, point[1] - z)));
  return { x: roundPlace(x), z: roundPlace(z), r: roundPlace(furthest * 0.7) };
}

function createPack(dungeon, kind, { x, z }, { size, up }) {
  const count = clamp(Math.trunc(size), 1, BIGGEST_PACK);
  const pts = Array.from({ length: count }, (_, index) => {
    const angle = index * GOLDEN_ANGLE;
    const distance = count === 1 ? 0 : 1.3 + 0.6 * Math.sqrt(index);
    return [roundPlace(x + Math.cos(angle) * distance), roundPlace(z + Math.sin(angle) * distance)];
  });
  return { kind, pack: getFreePackName(dungeon), pts, ...(up && { up: Math.trunc(up) }) };
}
