// What every painted map needs: a canvas for a zone, its coordinates, its own chance, and the simple shapes the
// pictures are made of.
import { createRandom } from '../../../render/random.js';

export const PIXELS_PER_METRE = 9;

// Radians: a little more than all the way round, so no seam shows where a circle closes.
const ALL_ROUND = 7;

export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const measure = ({ minX, maxX, minZ, maxZ }) => ({
  width: Math.round((maxX - minX) * PIXELS_PER_METRE),
  height: Math.round((maxZ - minZ) * PIXELS_PER_METRE),
});

export function createZoneCanvas(bounds) {
  const { width, height } = measure(bounds);
  return createCanvas(width, height);
}

// `brushes` are the live map's painted textures and stamps (map-brushes.js). Without them everything is drawn in flat
// shapes; `painter.ink` is null then.
export function createPainter(canvas, bounds, { seed = 1, brushes = null } = {}) {
  const context = canvas.getContext('2d');
  return {
    ...createRandom(seed),
    ...measure(bounds),
    context,
    bounds,
    metre: PIXELS_PER_METRE,
    ink: brushes?.(context, PIXELS_PER_METRE) ?? null,
    toMap: (x, z) => [(x - bounds.minX) * PIXELS_PER_METRE, (z - bounds.minZ) * PIXELS_PER_METRE],
  };
}

export function fillEllipse(context, colour, [x, y], [radiusX, radiusY]) {
  context.fillStyle = colour;
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, ALL_ROUND);
  context.fill();
}

export function traceCircle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, ALL_ROUND);
}

export function fillCircle(context, colour, x, y, radius) {
  context.fillStyle = colour;
  traceCircle(context, x, y, radius);
  context.fill();
}

// Several circles joined into one shape: [x, y, radius] each.
export function fillCircles(context, colour, circles) {
  context.fillStyle = colour;
  context.beginPath();
  for (const [x, y, radius] of circles) {
    context.arc(x, y, radius, 0, ALL_ROUND);
  }
  context.fill();
}

export function traceLine(context, points) {
  context.beginPath();
  addLine(context, points);
}

function addLine(context, points) {
  points.forEach(([x, y], index) => {
    if (index) context.lineTo(x, y);
    else context.moveTo(x, y);
  });
}

export function traceShape(context, corners) {
  traceLine(context, corners);
  context.closePath();
}

export function fillShape(context, colour, corners) {
  context.fillStyle = colour;
  traceShape(context, corners);
  context.fill();
}

// Several lines in one stroke, each a list of points.
export function strokeLines(context, { colour, width }, lines) {
  context.strokeStyle = colour;
  context.lineWidth = width;
  context.beginPath();
  for (const line of lines) {
    addLine(context, line);
  }
  context.stroke();
}

// A glow or a shade: `stops` are [0 to 1 from the middle, colour].
export function createGlow(context, [x, y], radius, stops) {
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  for (const [distance, colour] of stops) {
    glow.addColorStop(distance, colour);
  }
  return glow;
}

// Soft shapes: drawn sharp on a layer, then blurred onto the map in one pass. (A canvas filter set before drawing blurs
// the whole canvas again for every shape, which crashed Chrome's GPU process on a Mac.)
export function paintSoftly({ context, width, height }, blur, paint) {
  const layer = createCanvas(width, height);
  paint(layer.getContext('2d'));
  context.filter = `blur(${blur}px)`;
  context.drawImage(layer, 0, 0);
  context.filter = 'none';
}

// The last touch on every picture: the grain of old paper, and a darkened rim.
export function agePaper({ context, width, height, random }, { lightGrain, rim }) {
  for (let speck = 0; speck < (width * height) / 220; speck++) {
    context.fillStyle = random() < 0.5 ? lightGrain : 'rgba(0,0,0,0.05)';
    context.fillRect(random() * width, random() * height, 2, 2);
  }
  const [x, y] = [width / 2, height / 2];
  const shade = context.createRadialGradient(
    x,
    y,
    Math.min(width, height) * 0.35,
    x,
    y,
    Math.max(width, height) * 0.75,
  );
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, rim);
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
}
