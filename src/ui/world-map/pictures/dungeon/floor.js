// The dungeons' floor, packed snow or worn stone, and the caves' rubble along the walls.
import { insideDungeon } from '../../../../../shared/dshape.js';
import { createCanvas, createGlow, fillCircle, strokeLines } from '../painter.js';

const FLOORS = {
  ice: {
    ground: '#c8d6e0',
    lightGrain: 'rgba(255,255,255,0.18)',
    darkGrain: 'rgba(70,100,130,0.12)',
    hollow: 'rgba(90,120,150,0.22)',
    trail: 'rgba(80,110,140,0.18)',
  },
  rock: {
    ground: '#b49e80',
    lightGrain: 'rgba(150,130,100,0.16)',
    darkGrain: 'rgba(0,0,0,0.16)',
    hollow: 'rgba(30,22,14,0.2)',
    trail: 'rgba(30,22,14,0.25)',
  },
};

export function paintFloor(painter, dungeon, drawShape) {
  const isIce = dungeon.theme === 'ice';
  const floor = isIce ? FLOORS.ice : FLOORS.rock;
  const canvas = createCanvas(painter.width, painter.height);
  const layer = canvas.getContext('2d');
  drawShape(layer, floor.ground, 0.2);
  layer.globalCompositeOperation = 'source-atop'; // the rest only shows on the floor
  paintGrain(painter, layer, floor);
  paintHollows(painter, layer, floor);
  if (isIce) paintWindStreaks(painter, layer);
  paintTrails(painter, layer, dungeon.tunnels, floor);
  painter.context.drawImage(canvas, 0, 0);
}

function paintGrain({ width, height, random, randomBetween }, layer, { lightGrain, darkGrain }) {
  for (let index = 0; index < (width * height) / 260; index++) {
    layer.fillStyle = random() < 0.5 ? lightGrain : darkGrain;
    layer.fillRect(random() * width, random() * height, randomBetween(1, 3), randomBetween(1, 3));
  }
}

function paintHollows({ width, height, metre, random, randomBetween }, layer, { hollow }) {
  for (let index = 0; index < (width * height) / 9000; index++) {
    const x = random() * width;
    const y = random() * height;
    const radius = randomBetween(metre * 1.5, metre * 5);
    layer.fillStyle = createGlow(layer, [x, y], radius, [
      [0, hollow],
      [1, 'rgba(0,0,0,0)'],
    ]);
    layer.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
}

function paintWindStreaks({ width, height, metre, random, randomBetween }, layer) {
  for (let index = 0; index < (width * height) / 3000; index++) {
    const x = random() * width;
    const y = random() * height;
    const length = randomBetween(metre, metre * 4);
    strokeLines(layer, { colour: 'rgba(255,255,255,0.25)', width: randomBetween(1, 2.5) }, [
      [
        [x, y],
        [x + length, y + length * 0.2],
      ],
    ]);
  }
}

// Trodden down the passages.
function paintTrails({ metre, toMap }, layer, tunnels, { trail }) {
  layer.lineCap = 'round';
  for (const { x1, z1, x2, z2, w: width } of tunnels) {
    strokeLines(layer, { colour: trail, width: metre * Math.min(1.6, width * 0.35) }, [
      [toMap(x1, z1), toMap(x2, z2)],
    ]);
  }
}

export function paintCaveRubble({ context, bounds, metre, toMap, random, randomBetween }, dungeon) {
  for (let index = 0; index < 1400; index++) {
    const x = randomBetween(bounds.minX, bounds.maxX);
    const z = randomBetween(bounds.minZ, bounds.maxZ);
    const isAlongWall = insideDungeon(dungeon, x, z, -0.2) && !insideDungeon(dungeon, x, z, 1.2);
    if (!isAlongWall) continue;
    const radius = randomBetween(metre * 0.2, metre * 0.6);
    fillCircle(context, random() < 0.5 ? '#3a3024' : '#57483a', ...toMap(x, z), radius);
  }
}
