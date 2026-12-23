// Draws a dungeon: its ground, then each layer, then the handles and the shape being drawn.
import { drawDungeon as drawGround } from '../../../shared/dshape.js';
import { CELL } from '../../../shared/world.js';
import { strokeRing } from '../brush.js';
import { drawHandles } from '../handles.js';
import { drawChests, drawCreatures, drawMarkers, drawObjectives, drawPillars } from './draw-things.js';
import { drawGates, drawShapes } from './draw-shapes.js';
import { getHandles } from './handles.js';
import { SHAPES } from './lists.js';

const GOLD = '#ecd49a';
const RIM = '#ffe7a0';
const COLOURS = {
  cave: { rock: '#0b0907', ground: '#4a3d2e', hole: '#060504' },
  ice: { rock: '#0c1822', ground: '#4a6074', hole: '#081018' },
};

export function drawDungeon(editor, context) {
  const { dungeons, view, toScreen, pointer } = editor;
  const { layers, current: dungeon, selection, placing } = dungeons;
  const painter = { context, toScreen, scale: view.k, isSelected: dungeons.isSelected };
  const colours = COLOURS[dungeon.theme] ?? COLOURS.cave;

  drawRock(painter, dungeon.bounds, colours.rock);
  if (layers.shape) drawGround(context, dungeon, toScreen, view.k, colours.ground, colours.hole);
  if (layers.reach && dungeons.reach?.key === dungeon.key) drawCutOff(painter, dungeons.reach);
  if (layers.shapes) drawShapes(painter, dungeon);
  if (layers.objectives) {
    drawGates(painter, dungeon);
    drawPillars(painter, dungeon);
  }
  if (layers.packs) drawCreatures(painter, dungeons);
  if (layers.objectives) drawObjectives(painter, dungeon, editor.creatures);
  if (layers.things) {
    drawChests(painter, dungeon);
    drawMarkers(painter, dungeon);
  }
  drawHandles(context, getHandles(selection, toScreen), selection, RIM);
  if (placing?.points?.length) drawNewShape(painter, editor);
  if (!pointer.at) return;
  if (placing && !placing.points) strokeRing(context, pointer.at, 8, GOLD);
  if (editor.placing?.isPlay) strokeRing(context, pointer.at, 9, '#7ad07a');
}

function drawRock({ context, toScreen }, { minX, minZ, maxX, maxZ }, colour) {
  const [left, top] = toScreen(minX, minZ);
  const [right, bottom] = toScreen(maxX, maxZ);
  const box = [left, top, right - left, bottom - top];
  context.fillStyle = colour;
  context.fillRect(...box);
  context.strokeStyle = '#5a4a32';
  context.setLineDash([6, 6]);
  context.strokeRect(...box);
  context.setLineDash([]);
}

function drawCutOff({ context, toScreen, scale }, { bounds, picture }) {
  context.save();
  context.imageSmoothingEnabled = false;
  context.globalAlpha = 0.55;
  const [left, top] = toScreen(bounds.minX, bounds.minZ);
  context.drawImage(picture, left, top, picture.width * CELL * scale, picture.height * CELL * scale);
  context.restore();
}

// Up to the pointer.
function drawNewShape({ context, toScreen }, { dungeons, pointer, toWorld }) {
  const { type, points } = dungeons.placing;
  const all = pointer.at ? [...points, toWorld(...pointer.at)] : points;
  context.strokeStyle = GOLD;
  context.lineWidth = 1.5;
  context.beginPath();
  for (const point of all) {
    context.lineTo(...toScreen(...point));
  }
  if (!SHAPES[type].width) context.closePath();
  context.stroke();
}
