// Draws the town map: the ground, then each layer, then what is selected, placed or under the pointer.
import { roadPath } from '../../../shared/roads.js';
import { CELL, PIER, QUAY_X, ZONES } from '../../../shared/world.js';
import { fillDot, strokeRing, write } from './brush.js';
import { drawBuildings, drawChests, drawDecor, drawProps, drawRegions, drawRoads } from './draw-items.js';
import { drawCreatures } from './draw-creatures.js';
import { drawPeople, drawWalls } from './draw-fixed.js';
import { getHandles } from './handles.js';
import { getLabel, getPlace, matchesSearch } from './items.js';
import { ROADS } from './lists.js';

const GOLD = '#ecd49a';

export function drawTown(editor, context) {
  const { layers, search } = editor;
  const { view, toScreen } = editor;
  const painter = {
    context,
    toScreen,
    scale: view.k,
    toBox(minX, minZ, maxX, maxZ) {
      const [left, top] = toScreen(minX, minZ);
      const [right, bottom] = toScreen(maxX, maxZ);
      return [left, top, right - left, bottom - top];
    },
    isSelected: editor.isSelected,
    // What the search doesn't find is drawn faint.
    fade(list, item, strength) {
      context.globalAlpha = search && !matchesSearch(list, item, search) ? strength : 1;
    },
  };
  const drawLayer = (isShown, draw) => {
    if (isShown) draw(painter, editor);
    context.globalAlpha = 1;
  };

  drawGround(painter);
  drawLayer(layers.grid && editor.walkable.current, drawGrid);
  drawLayer(layers.regions, drawRegions);
  drawLayer(layers.paths, drawRoads);
  drawLayer(layers.fixed, drawWalls);
  drawLayer(layers.buildings, drawBuildings);
  drawLayer(layers.props, drawProps);
  drawLayer(layers.decor, drawDecor);
  drawLayer(layers.chestSpots, drawChests);
  drawLayer(layers.enemySpawns, drawCreatures);
  drawLayer(layers.fixed, drawPeople);
  drawHandles(painter, editor);
  if (editor.placing?.points?.length) drawNewRoad(painter, editor);
  if (editor.hovered) drawName(painter, editor);
  if (editor.pointer.box) drawBox(painter, editor.pointer.box);
  if (editor.placing && editor.pointer.at) strokeRing(context, editor.pointer.at, 8, GOLD);
}

function drawGround({ context, toBox }) {
  const { minX, minZ, maxX, maxZ } = ZONES.town.bounds;
  context.fillStyle = '#1c1a14';
  context.fillRect(...toBox(minX, minZ, maxX, maxZ));
  context.fillStyle = '#10202c'; // the sea
  context.fillRect(...toBox(minX, minZ, QUAY_X, maxZ));
  context.fillStyle = '#4a3a28';
  context.fillRect(...toBox(PIER.minX, PIER.minZ, PIER.maxX, PIER.maxZ));
}

function drawGrid({ context, toScreen, scale }, { walkable }) {
  const { picture, grid } = walkable.current;
  context.save();
  context.imageSmoothingEnabled = false;
  context.globalAlpha = 0.35;
  const [left, top] = toScreen(grid.minX, grid.minZ);
  context.drawImage(picture, left, top, picture.width * CELL * scale, picture.height * CELL * scale);
  context.restore();
}

function drawHandles({ context, toScreen }, { selection }) {
  for (const handle of getHandles(selection, toScreen)) {
    const [left, top] = handle.at;
    context.lineWidth = 1.5;
    if (handle.kind === 'point') {
      const isPicked = selection.some(({ item, point }) => item === handle.item && point === handle.index);
      context.fillStyle = isPicked ? '#ffe7a0' : '#2a1f12';
      context.strokeStyle = '#ffe7a0';
      context.fillRect(left - 5, top - 5, 10, 10);
      context.strokeRect(left - 5, top - 5, 10, 10);
      continue;
    }
    const isRim = handle.kind === 'rim';
    context.strokeStyle = isRim ? '#000' : GOLD;
    fillDot(context, handle.at, 5, isRim ? '#bcd0f4' : '#0a0806cc');
    context.stroke();
    if (!isRim) strokePlus(context, left, top);
  }
}

function strokePlus(context, left, top) {
  context.beginPath();
  context.moveTo(left - 3, top);
  context.lineTo(left + 3, top);
  context.moveTo(left, top - 3);
  context.lineTo(left, top + 3);
  context.stroke();
}

// The road being drawn, up to the pointer.
function drawNewRoad({ context, toScreen, scale }, { placing, pointer, toWorld }) {
  const pts = pointer.at ? [...placing.points, toWorld(...pointer.at)] : placing.points;
  context.beginPath();
  roadPath(context, { w: ROADS[placing.type].width, pts }, toScreen, scale);
  context.fillStyle = '#ecd49a44';
  context.fill();
  context.strokeStyle = GOLD;
  context.lineWidth = 1.5;
  context.beginPath();
  for (const point of pts) {
    context.lineTo(...toScreen(...point));
  }
  context.stroke();
  context.fillStyle = GOLD;
  for (const point of placing.points) {
    const [left, top] = toScreen(...point);
    context.fillRect(left - 4, top - 4, 8, 8);
  }
}

function drawName({ context, toScreen }, { hovered: { list, item }, creatures }) {
  const { x, z } = getPlace(list, item);
  const [left, top] = toScreen(x, z);
  const label = getLabel(list, item, creatures);
  write(context, label, [left + 10, top - 8], { colour: '#fff', font: '12px Alegreya Sans', align: 'left' });
}

function drawBox({ context }, { from, to }) {
  context.strokeStyle = GOLD;
  context.setLineDash([4, 4]);
  context.strokeRect(from[0], from[1], to[0] - from[0], to[1] - from[1]);
  context.setLineDash([]);
}
