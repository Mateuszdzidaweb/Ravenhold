// The landmarks of the glacier's rooms: glowing crystals, the shrine's ring of statues and its altar, the frozen
// falls, and the Colossus's circle of runes.
import { createGlow, fillShape, strokeLines, traceCircle } from '../painter.js';

const FULL_TURN = 6.28; // radians, near enough
const BLUE_GLOW = 'rgba(110,210,255,0.45)';
const RUNES = 'rgba(150,220,255,0.7)';

// Rooms with crystals round their walls.
const CRYSTAL_ROOMS = [
  { id: 'grotto', count: 9, colour: '#9ff0ff', glow: BLUE_GLOW },
  { id: 'geode', count: 7, colour: '#e2c8ff', glow: 'rgba(170,120,255,0.45)' },
  { id: 'grotto_deep', count: 5, colour: '#9ff0ff', glow: BLUE_GLOW },
  { id: 'frost_hall', count: 4, colour: '#9ff0ff', glow: BLUE_GLOW },
];

// The three spikes of a crystal: [lean, height]
const SPIKES = [
  [-0.45, 0.8],
  [0.4, 0.75],
  [0, 1.15],
];

export function paintLandmarks(painter, rooms) {
  const findRoom = id => rooms.find(room => room.id === id);
  for (const { id, count, colour, glow } of CRYSTAL_ROOMS) {
    const room = findRoom(id);
    if (!room) continue;
    for (const [x, z] of placeRound(room, { count, share: 0.8, start: 0.3 })) {
      paintGlow(painter, x, z, glow);
      paintCrystal(painter, x, z, { scale: painter.randomBetween(0.8, 1.3), colour });
    }
  }
  const [shrine, falls, throne] = ['shrine', 'falls', 'throne'].map(findRoom);
  if (shrine) paintShrine(painter, shrine);
  if (falls) paintFalls(painter, falls);
  if (throne) paintThrone(painter, throne);
}

// Places round a room's middle, `share` of the way to its wall.
function placeRound(room, { count, share, start = 0 }) {
  return Array.from({ length: count }, (_, index) => {
    const angle = (index / count) * FULL_TURN + start;
    return [room.x + Math.cos(angle) * room.r * share, room.z + Math.sin(angle) * room.r * share];
  });
}

function paintGlow({ context, metre, toMap }, x, z, colour) {
  const radius = 3 * metre;
  const [middleX, middleY] = toMap(x, z);
  context.fillStyle = createGlow(context, [middleX, middleY], radius, [
    [0, colour],
    [1, 'rgba(0,0,0,0)'],
  ]);
  context.fillRect(middleX - radius, middleY - radius, 2 * radius, 2 * radius);
}

function paintCrystal({ context, metre, toMap }, x, z, { scale, colour }) {
  const size = metre * scale;
  context.strokeStyle = '#0c2230';
  context.lineWidth = 1.2;
  for (const [lean, height] of SPIKES) {
    context.save();
    context.translate(...toMap(x, z));
    context.rotate(lean);
    fillShape(context, colour, [
      [0, -height * size],
      [0.2 * size, -0.2 * size],
      [0, 0.1 * size],
      [-0.2 * size, -0.2 * size],
    ]);
    context.stroke();
    context.restore();
  }
}

function strokeCircle({ context, toMap }, { x, z }, radius) {
  traceCircle(context, ...toMap(x, z), radius);
  context.stroke();
}

function paintShrine(painter, shrine) {
  const { context, metre, toMap } = painter;
  const [x, y] = toMap(shrine.x, shrine.z);
  context.strokeStyle = 'rgba(160,210,235,0.6)';
  context.lineWidth = metre * 0.25;
  strokeCircle(painter, shrine, shrine.r * 0.72 * metre);
  for (const [statueX, statueZ] of placeRound(shrine, { count: 6, share: 0.72, start: 0.3 })) {
    paintCrystal(painter, statueX, statueZ, { scale: 1.1, colour: '#cfefff' });
  }
  // the altar
  context.fillStyle = '#3e4652';
  context.fillRect(x - metre * 1.1, y - metre * 0.6, metre * 2.2, metre * 1.2);
  context.fillStyle = '#e2eaf0';
  context.fillRect(x - metre, y - metre * 0.5, metre * 2, metre * 0.5);
  paintGlow(painter, shrine.x, shrine.z, 'rgba(110,210,255,0.5)');
}

function paintFalls({ context, metre, toMap, randomBetween }, falls) {
  for (let index = 0; index < 14; index++) {
    const angle = randomBetween(-0.9, 0.9);
    const reach = falls.r + 0.5;
    const [x, y] = toMap(falls.x + Math.cos(angle) * reach, falls.z + Math.sin(angle) * reach);
    const colour = index % 2 ? 'rgba(230,248,255,0.9)' : 'rgba(150,215,240,0.9)';
    const end = [x + metre * randomBetween(1.5, 3), y + metre * randomBetween(-0.4, 0.4)];
    strokeLines(context, { colour, width: metre * 0.5 }, [[[x, y], end]]);
  }
}

function paintThrone(painter, throne) {
  const { context, metre, toMap } = painter;
  context.strokeStyle = RUNES;
  context.lineWidth = metre * 0.3;
  strokeCircle(painter, throne, throne.r * 0.5 * metre);
  strokeCircle(painter, throne, throne.r * 0.56 * metre);
  context.fillStyle = RUNES;
  placeRound(throne, { count: 12, share: 0.53 }).forEach(([x, z], index) => {
    context.save();
    context.translate(...toMap(x, z));
    context.rotate((index / 12) * FULL_TURN);
    context.fillRect(-metre * 0.15, -metre * 0.5, metre * 0.3, metre);
    context.restore();
  });
  for (const [x, z] of placeRound(throne, { count: 10, share: 0.88 })) {
    paintCrystal(painter, x, z, { scale: 1.5, colour: '#e0f6ff' });
  }
}
