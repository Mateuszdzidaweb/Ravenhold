// Draws what can be edited on the town map, except for the creatures (draw-creatures.js).
import { roadPath } from '../../../shared/roads.js';
import { fillDot, traceCircle, write } from './brush.js';
import { getRadius } from './items.js';
import { getChestColour, isInTown, ROADS } from './lists.js';

const TYPE_FONT = '11px Alegreya Sans';
const TYPES_FROM = 7; // pixels per metre: closer than this, things show their type

const ROAD_COLOURS = { streets: '#4a4134', dirtPaths: '#3a3024' };

// A circle with its name and levels.
export function drawRegions({ context, toScreen, scale, isSelected, fade }, { map }) {
  for (const region of map.regions) {
    const at = toScreen(region.x, region.z);
    const radius = region.r * scale;
    const isOn = isSelected(region);
    fade('regions', region, 0.3);
    fillDot(context, at, radius, isOn ? '#6a8ac030' : '#6a8ac014');
    context.strokeStyle = isOn ? '#bcd0f4' : '#6a8ac066';
    context.lineWidth = isOn ? 2 : 1;
    context.setLineDash(isOn ? [] : [6, 6]);
    context.stroke();
    context.setLineDash([]);
    fillDot(context, at, isOn ? 4 : 2.5, isOn ? '#bcd0f4' : '#6a8ac0aa');
    if (scale <= 1.6) continue;
    const name = `${region.name} · ${region.lvl[0]}–${region.lvl[1]}`;
    const font = `600 ${Math.min(16, 6 + scale * 1.2)}px Cinzel`;
    write(context, name, [at[0], at[1] - radius - 4], { colour: '#9ab4e0', font });
  }
}

// As the game lays them.
export function drawRoads({ context, toScreen, scale, isSelected, fade }, { map }) {
  for (const list of ['dirtPaths', 'streets']) {
    for (const road of map[list]) {
      const isOn = isSelected(road);
      fade(list, road, 0.3);
      context.beginPath();
      roadPath(context, road, toScreen, scale);
      context.fillStyle = isOn ? ROADS[list].colour : ROAD_COLOURS[list];
      context.fill();
      if (!isOn) continue;
      context.strokeStyle = '#ffe7a0aa';
      context.lineWidth = 1.2;
      context.stroke();
    }
  }
}

const getBox = (x, z, { w, d }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];

export function drawBuildings({ context, toBox, scale, isSelected }, { map }) {
  for (const building of map.buildings) {
    const box = toBox(...getBox(building.cx, building.cz, building));
    const [left, top, width, height] = box;
    const isOn = isSelected(building);
    context.fillStyle = '#3a2c1e';
    context.fillRect(...box);
    context.strokeStyle = isOn ? '#ffe7a0' : '#9a7a52';
    context.lineWidth = isOn ? 3 : 1.5;
    context.strokeRect(...box);
    if (scale <= 2.5) continue;
    const font = `600 ${Math.min(14, 4 + scale)}px Cinzel`;
    const middle = [left + width / 2, top + height / 2 + 4];
    write(context, building.name || building.id, middle, { colour: '#d8c09a', font });
  }
}

// The shapes that block the way.
export function drawProps({ context, toScreen, toBox, scale, isSelected, fade }, { map }) {
  for (const prop of map.props.filter(isInTown)) {
    const isOn = isSelected(prop);
    const [left, top] = toScreen(prop.x, prop.z);
    fade('props', prop, 0.2);
    context.beginPath();
    if (prop.shape === 'c') traceCircle(context, [left, top], Math.max(2, prop.r * scale));
    else context.rect(...toBox(...getBox(prop.x, prop.z, prop)));
    context.fillStyle = isOn ? '#ffe7a088' : '#d8b06055';
    context.fill();
    context.strokeStyle = isOn ? '#ffe7a0' : '#d8b060';
    context.lineWidth = isOn ? 2.5 : 1.2;
    context.stroke();
    if (scale > TYPES_FROM) write(context, prop.type, [left, top + 3], { colour: '#f0dcb0', font: TYPE_FONT });
  }
}

// A circle, with a line that shows which way it faces.
export function drawDecor({ context, toScreen, scale, isSelected, fade }, { map }) {
  for (const decoration of map.decor) {
    const [left, top] = toScreen(decoration.x, decoration.z);
    const radius = Math.max(2.5, getRadius('decor', decoration) * scale);
    const isOn = isSelected(decoration);
    const turn = decoration.rot || 0;
    fade('decor', decoration, 0.2);
    fillDot(context, [left, top], radius, isOn ? '#c8f0a088' : '#7cae5a44');
    context.strokeStyle = isOn ? '#e8ffc8' : '#7cae5a';
    context.lineWidth = isOn ? 2.5 : 1;
    context.stroke();
    context.beginPath();
    context.moveTo(left, top);
    context.lineTo(left + Math.sin(turn) * radius, top + Math.cos(turn) * radius);
    context.stroke();
    if (scale <= TYPES_FROM) continue;
    write(context, decoration.type, [left, top - radius - 3], { colour: '#d0e8b8', font: TYPE_FONT });
  }
}

export function drawChests({ context, toScreen, scale, isSelected, fade }, { map }) {
  const size = Math.max(5, 0.9 * scale);
  for (const chest of map.chestSpots) {
    const [left, top] = toScreen(chest.x, chest.z);
    const isOn = isSelected(chest);
    const box = [left - size / 2, top - size / 2, size, size];
    fade('chestSpots', chest, 0.2);
    context.fillStyle = getChestColour(chest.kind);
    context.fillRect(...box);
    context.strokeStyle = isOn ? '#fff' : '#f0c040';
    context.lineWidth = isOn ? 3 : 1.5;
    context.strokeRect(...box);
  }
}
