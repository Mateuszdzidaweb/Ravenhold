// The picture of a dungeon, drawn from its shape (shared/maps/dungeons.json): the ground beyond the walls, a shaded
// rim, the floor, and what stands in it. Pale stone for the caves, blue and white for the ice.
import { drawDungeon } from '../../../../shared/dshape.js';
import { paintCaveRubble, paintFloor } from './dungeon/floor.js';
import { paintGlacier } from './dungeon/glacier.js';
import { agePaper, createCanvas, createPainter, fillCircle } from './painter.js';

const LOOKS = {
  ice: {
    seed: 811,
    beyond: '#0c1822',
    speckle: '60,90,120',
    speckleStrength: [0.08, 0.2],
    outerRim: '#1e2e3c',
    innerRim: '#4a6074',
    innerShade: 0.35,
  },
  rock: {
    seed: 377,
    beyond: '#0b0907',
    speckle: '70,58,44',
    speckleStrength: [0.1, 0.25],
    outerRim: '#2e251b',
    innerRim: '#6a5a46',
    innerShade: 0.22,
  },
};

// All of it draws from one sequence of chance, so the order matters.
export function paintDungeon(canvas, bounds, dungeon) {
  const isIce = dungeon.theme === 'ice';
  const look = isIce ? LOOKS.ice : LOOKS.rock;
  const painter = createPainter(canvas, bounds, { seed: look.seed });
  const solid = { ...dungeon, holes: [] };
  // the dungeon's shape in one colour, `margin` metres wider
  const drawShape = (context, colour, margin) =>
    drawDungeon(context, solid, painter.toMap, painter.metre, colour, null, margin);
  paintBeyond(painter, look);
  paintRim(painter, look, drawShape);
  paintFloor(painter, dungeon, drawShape);
  paintInnerShade(painter, look, drawShape);
  if (isIce) paintGlacier(painter, dungeon);
  else paintCaveRubble(painter, dungeon);
  agePaper(painter, { lightGrain: 'rgba(255,240,200,0.03)', rim: 'rgba(0,0,0,0.5)' });
}

function paintBeyond({ context, width, height, metre, random, randomBetween }, { beyond, speckle, speckleStrength }) {
  context.fillStyle = beyond;
  context.fillRect(0, 0, width, height);
  for (let index = 0; index < (width * height) / 900; index++) {
    const x = random() * width;
    const y = random() * height;
    const radius = randomBetween(metre * 0.5, metre * 3);
    const tone = random() < 0.5 ? speckle : '0,0,0';
    fillCircle(context, `rgba(${tone},${randomBetween(...speckleStrength)})`, x, y, radius);
  }
}

// Cliffs falling to the paths, lit along their top edge.
function paintRim({ context, width, height }, { outerRim, innerRim }, drawShape) {
  const layer = createCanvas(width, height);
  drawShape(layer.getContext('2d'), outerRim, 2.6);
  drawShape(layer.getContext('2d'), innerRim, 0.8);
  context.save();
  context.filter = 'blur(3px)';
  context.drawImage(layer, 0, 0);
  context.restore();
}

// Where the floor meets the rim.
function paintInnerShade({ context, width, height }, { innerShade }, drawShape) {
  const outside = createCanvas(width, height);
  const cutter = outside.getContext('2d');
  cutter.fillStyle = '#000';
  cutter.fillRect(0, 0, width, height);
  cutter.globalCompositeOperation = 'destination-out';
  drawShape(cutter, '#000', -0.9);
  const shade = createCanvas(width, height);
  const shader = shade.getContext('2d');
  drawShape(shader, '#000', 0.2);
  shader.globalCompositeOperation = 'source-in';
  shader.globalAlpha = innerShade;
  shader.filter = 'blur(5px)';
  shader.drawImage(outside, 0, 0);
  context.drawImage(shade, 0, 0);
}
