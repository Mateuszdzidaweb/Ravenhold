// Puts a value typed in the selection panel into the map.
import { getPlace, setPlace } from '../town/items.js';
import { isRoad } from '../town/lists.js';
import { createId } from '../values.js';

const setNumber = key => ({ item }, value) => {
  item[key] = Number(value);
};

const SETTERS = {
  r: setNumber('r'),
  w: setNumber('w'),
  d: setNumber('d'),
  s: setNumber('s'),
  x: ({ list, item }, value) => setPlace(list, item, Number(value), getPlace(list, item).z),
  z: ({ list, item }, value) => setPlace(list, item, getPlace(list, item).x, Number(value)),
  px: ({ item, point }, value) => {
    item.pts[point] = [Number(value), item.pts[point][1]];
  },
  pz: ({ item, point }, value) => {
    item.pts[point] = [item.pts[point][0], Number(value)];
  },
  rotd: ({ item }, value) => {
    item.rot = Number(((Number(value) * Math.PI) / 180).toFixed(3));
  },
  lo: ({ item }, value) => {
    if (value !== '') item.lvl = [Number(value), Math.max(Number(value), item.lvl[1])];
  },
  hi: ({ item }, value) => {
    if (value !== '') item.lvl = [Math.min(item.lvl[0], Number(value)), Number(value)];
  },
  light: ({ item }, isLit) => {
    if (isLit) item.light = true;
    else delete item.light;
  },
  kind: ({ item }, value) => {
    if (value !== '(mixed)') item.kind = value;
  },
  id: ({ list, item }, value) => {
    if (isRoad(list) && !value) delete item.id;
    else item.id = value;
  },
  type: setType,
  roadkind: setRoadKind,
};

export function setField(map, selected, key, value) {
  if (SETTERS[key]) SETTERS[key](selected, value, map);
  else selected.item[key] = value;
}

// A prop takes the shape of the others of its new type.
function setType({ list, item }, type, map) {
  const example = list === 'props' && map.props.find(prop => prop.type === type && prop !== item);
  if (example) {
    item.shape = example.shape;
    for (const key of ['r', 'w', 'd']) {
      if (example[key] == null) delete item[key];
      else item[key] = example[key];
    }
  }
  item.type = type;
}

// Only streets have an id.
function setRoadKind(selected, list, map) {
  const { item } = selected;
  if (list === selected.list) return;
  map[selected.list].splice(map[selected.list].indexOf(item), 1);
  if (list === 'streets') item.id ??= createId('st');
  else delete item.id;
  map[list].push(item);
  selected.list = list;
}
