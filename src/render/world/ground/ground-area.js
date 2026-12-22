// The ground the town and the wilds stand on, and pictures of it seen from above ("masks": where the cobbles are, the
// dirt, ...), white where there is something and black where there is not.
import { BUILDINGS } from '../../../../shared/world.js';

// Metres. It covers everywhere a player can go (the bounds in shared/world.js).
export const GROUND_AREA = { minX: -60, minZ: -100, sizeX: 216, sizeZ: 200 };
export const MASK_SIZE = 1024; // pixels
export const MASK_SCALE = [MASK_SIZE / GROUND_AREA.sizeX, MASK_SIZE / GROUND_AREA.sizeZ]; // pixels to a metre

const FULL_TURN = 7; // radians, a little over one turn, so the circle closes

export const toMaskX = x => ((x - GROUND_AREA.minX) / GROUND_AREA.sizeX) * MASK_SIZE;
export const toMaskZ = z => ((z - GROUND_AREA.minZ) / GROUND_AREA.sizeZ) * MASK_SIZE;
export const widthOnMask = metres => (metres / GROUND_AREA.sizeX) * MASK_SIZE;
const depthOnMask = metres => (metres / GROUND_AREA.sizeZ) * MASK_SIZE;

// The masks are blurred once, when everything is drawn. With the filter set before the drawing, Chrome blurs the whole
// picture on the graphics card for every shape: about 2,000 of them crashed it. They are read back, so they are kept
// off the graphics card.
export function createMask(draw, blur = 3) {
  const shapes = createContext();
  fillBlack(shapes);
  shapes.fillStyle = '#fff';
  draw(shapes);
  return readPixels(blurOnBlack(shapes.canvas, blur)).data;
}

// A picture of the shapes with their corners rounded, the inside ones too: blurred, then cut sharp again half way.
export function drawRounded(draw, blur) {
  const shapes = createContext();
  shapes.fillStyle = '#fff';
  draw(shapes);
  const rounded = blurOnBlack(shapes.canvas, blur);
  const pixels = readPixels(rounded);
  const { data } = pixels;
  for (let index = 0; index < data.length; index += 4) {
    const shade = data[index] > 127 ? 255 : 0;
    data[index] = shade;
    data[index + 1] = shade;
    data[index + 2] = shade;
  }
  rounded.putImageData(pixels, 0, 0);
  return rounded.canvas;
}

function createContext() {
  const canvas = document.createElement('canvas');
  canvas.width = MASK_SIZE;
  canvas.height = MASK_SIZE;
  return canvas.getContext('2d', { willReadFrequently: true });
}

function fillBlack(context) {
  context.fillStyle = '#000';
  context.fillRect(0, 0, MASK_SIZE, MASK_SIZE);
}

function blurOnBlack(canvas, radius) {
  const context = createContext();
  fillBlack(context);
  context.filter = `blur(${radius}px)`;
  context.drawImage(canvas, 0, 0);
  return context;
}

const readPixels = context => context.getImageData(0, 0, MASK_SIZE, MASK_SIZE);

// 0 to 1: how much of what the mask shows there is at a point of the world.
export function sampleMask(mask, x, z) {
  const pixel = Math.floor(toMaskZ(z)) * MASK_SIZE + Math.floor(toMaskX(x));
  return pixel >= 0 && pixel < MASK_SIZE * MASK_SIZE ? mask[pixel * 4] / 255 : 0;
}

// `box` is { minX, maxX, minZ, maxZ } in metres, `margin` the metres added on every side.
export function fillBox(context, { minX, maxX, minZ, maxZ }, margin = 0) {
  const width = widthOnMask(maxX - minX + 2 * margin);
  const depth = depthOnMask(maxZ - minZ + 2 * margin);
  context.fillRect(toMaskX(minX - margin), toMaskZ(minZ - margin), width, depth);
}

export function fillEllipse(context, x, z, radiusX, radiusZ) {
  context.beginPath();
  context.ellipse(toMaskX(x), toMaskZ(z), widthOnMask(radiusX), depthOnMask(radiusZ), 0, 0, FULL_TURN);
  context.fill();
}

export const boxAround = (x, z, width, depth) => ({
  minX: x - width / 2,
  maxX: x + width / 2,
  minZ: z - depth / 2,
  maxZ: z + depth / 2,
});

export const isInBuilding = (x, z, margin = 0) =>
  BUILDINGS.some(
    building =>
      Math.abs(x - building.cx) < building.w / 2 + margin && Math.abs(z - building.cz) < building.d / 2 + margin,
  );
