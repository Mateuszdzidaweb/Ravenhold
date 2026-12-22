// The painted town map (public/img/map/town.webp): a painting made over the drawn picture, so its walls, roads and
// ponds sit where the drawn ones do. If the town's layout changes a lot in the map editor, it needs painting again.
//
// The painter turned the Hollow Deep's mouth into a pond and left out the glacier's gate, so every dungeon's door is
// cut out of the drawn picture and laid over the painting, with a soft edge.
import { CAVE, DUNGEONS, GLACIER } from '../../../../shared/dungeon.js';
import { createCanvas, createGlow, PIXELS_PER_METRE } from './painter.js';

const PAINTING = '/img/map/town.webp';
export const PAINTING_WIDTH = 1273; // pixels
const FINE_PAINTING = '/img/map/town-4k.webp';

// metres round a dungeon's mouth that come from the drawn picture
const CAVE_CUT = 11;
const GLACIER_CUT = 10;
const OTHER_CUT = 5.5;

const doors = []; // { canvas, left, top, size }, in metres from the map's corner
let finePainting = null;

// Lays the painting over the drawn picture once it is in. `onDone` is called either way.
export function coverWithPainting(canvas, bounds, onDone) {
  const painting = new Image();
  painting.onload = () => {
    try {
      cutOutDoors(canvas, bounds);
      const context = canvas.getContext('2d');
      drawPaintedTown(context, painting, { left: 0, top: 0, scale: PIXELS_PER_METRE, bounds });
    } finally {
      onDone();
    }
  };
  painting.onerror = onDone;
  painting.src = PAINTING;
}

export const isPainted = () => doors.length > 0;

function cutOutDoors(canvas, bounds) {
  doors.length = 0;
  for (const dungeon of [CAVE, GLACIER]) {
    doors.push(cutOutDoor(canvas, bounds, dungeon.mouth, dungeon === CAVE ? CAVE_CUT : GLACIER_CUT));
  }
  for (const dungeon of Object.values(DUNGEONS)) {
    if (dungeon !== CAVE && dungeon !== GLACIER) doors.push(cutOutDoor(canvas, bounds, dungeon.mouth, OTHER_CUT));
  }
}

// A circle that fades out over its outer half.
function cutOutDoor(picture, { minX, minZ }, { x, z }, reach) {
  const radius = reach * PIXELS_PER_METRE;
  const size = radius * 2;
  const left = (x - minX) * PIXELS_PER_METRE - radius;
  const top = (z - minZ) * PIXELS_PER_METRE - radius;
  const canvas = createCanvas(Math.ceil(size), Math.ceil(size));
  const context = canvas.getContext('2d');
  context.drawImage(picture, left, top, size, size, 0, 0, size, size);
  context.globalCompositeOperation = 'destination-in';
  context.fillStyle = createGlow(context, [radius, radius], radius, [
    [0.5, '#000'],
    [1, 'rgba(0,0,0,0)'],
  ]);
  context.fillRect(0, 0, size, size);
  return { canvas, left: x - minX - reach, top: z - minZ - reach, size: reach * 2 };
}

function drawPaintedTown(context, painting, { left, top, scale, bounds }) {
  context.save();
  context.translate(left, top);
  context.scale(scale, scale);
  context.imageSmoothingQuality = 'high';
  context.drawImage(painting, 0, 0, bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ);
  for (const door of doors) {
    context.drawImage(door.canvas, door.left, door.top, door.size, door.size);
  }
  context.restore();
}

// The painting in fine detail, for when the map is zoomed in. The first call starts loading it: false until it is
// here, and `onLoad` is called then.
export function drawFinePainting(context, place, onLoad) {
  if (!finePainting) {
    finePainting = new Image();
    finePainting.decoding = 'async';
    finePainting.onload = onLoad;
    finePainting.src = FINE_PAINTING;
  }
  if (!finePainting.complete || !finePainting.naturalWidth) return false;
  drawPaintedTown(context, finePainting, place);
  return true;
}
