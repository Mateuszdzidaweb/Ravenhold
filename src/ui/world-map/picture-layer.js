// The zone's picture under the markers, with the ridges and the sea round it. Zoomed in further than the picture's own
// size, the part on screen is painted again at that size so it stays sharp, and kept until the view moves.
import { ZONES } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { BORDER_WIDTH, zoneBorder } from './pictures/border-picture.js';
import { drawFinePainting, isPainted, PAINTING_WIDTH } from './pictures/painted-town.js';
import { createCanvas, PIXELS_PER_METRE } from './pictures/painter.js';
import { isLiveDungeon, isLiveTown, repaint, zoneArt } from './pictures/zone-pictures.js';

// `redraw` is called when a finer painting has arrived.
export function createPictureLayer(redraw) {
  const sharp = createCanvas(0, 0);
  let sharpKey = '';

  function free() {
    sharp.width = 0;
    sharp.height = 0;
    sharpKey = '';
  }

  function repaintSharp({ context, zone, scale }, picture, [left, top]) {
    const { width, height } = context.canvas;
    const key = [zone, isLiveDungeon(zone, picture), scale, left, top, width, height].join(':');
    if (key === sharpKey) return;
    sharp.width = width;
    sharp.height = height;
    const zoom = scale / PIXELS_PER_METRE;
    sharp.getContext('2d').setTransform(zoom, 0, 0, zoom, left, top);
    repaint(sharp, zone, picture);
    sharpKey = key;
  }

  function draw(frame, isDragging) {
    const { context, zone, scale, zoomLevel, toScreen } = frame;
    const { bounds } = ZONES[zone];
    const [left, top] = toScreen(bounds.minX, bounds.minZ);
    const picture = zoneArt(zone);
    context.fillStyle = '#0b0906';
    context.fillRect(0, 0, context.canvas.width, context.canvas.height);
    context.imageSmoothingQuality = 'high';
    drawBorder(frame, bounds, left, top);

    const isPaintedTown = zone === 'town' && !isLiveTown(picture);
    const needsFine = zoomLevel > 0 || context.canvas.width > PAINTING_WIDTH;
    if (isPaintedTown && THEME.id === 'dark' && isPainted() && needsFine) {
      if (drawFinePainting(context, { left, top, scale, bounds }, redraw)) return;
    }
    if (isPaintedTown || scale <= PIXELS_PER_METRE || isDragging) {
      const width = (bounds.maxX - bounds.minX) * scale;
      context.drawImage(picture, left, top, width, (bounds.maxZ - bounds.minZ) * scale);
      return;
    }
    repaintSharp(frame, picture, [left, top]);
    context.drawImage(sharp, 0, 0);
  }

  return { draw, free };
}

function drawBorder({ context, zone, scale }, { minX, maxX, minZ, maxZ }, left, top) {
  const border = zoneBorder(zone);
  if (!border) return;
  const margin = BORDER_WIDTH * scale;
  const width = (maxX - minX) * scale + 2 * margin;
  context.drawImage(border, left - margin, top - margin, width, (maxZ - minZ) * scale + 2 * margin);
}
