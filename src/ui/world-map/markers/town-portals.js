// The open town portals on the map: a ring of blue light at each end, yours brighter.
import { CAVE, DUNGEONS, GLACIER } from '../../../../shared/dungeon.js';
import { fillCircle } from './shapes.js';

const OWN = { radius: 9, fill: '#2a6ad0', edge: '#d8ecff', title: 'Your town portal', note: 'Step in to travel' };
const OTHER = {
  radius: 6.5,
  fill: '#5a4aa8',
  edge: '#d8ccff',
  title: 'A town portal',
  note: 'Opened by another player',
};

// Each portal is [owner, , zone, x, z, is the town end].
export function drawTownPortals(frame, portals, playerId) {
  for (const [owner, , zone, x, z, isTownEnd] of portals) {
    const isOwn = owner === playerId;
    const look = isOwn ? OWN : OTHER;
    if (zone === frame.zone) {
      drawPortal(frame, { x, z }, isOwn, look);
      frame.addSpot({ x, z }, 11, look.title, look.note);
    } else if (frame.zone === 'town' && isOwn && !isTownEnd && (zone === 'away' || DUNGEONS[zone])) {
      drawPortal(frame, findPlaceByMouth(DUNGEONS[zone] || CAVE), isOwn, look);
    }
  }
}

// Your portal's far end, in a dungeon, shows by that dungeon's mouth.
function findPlaceByMouth(dungeon) {
  const { x, z } = dungeon.mouth;
  return dungeon === GLACIER ? { x: x - 3, z } : { x, z: z + 2 };
}

function drawPortal({ context, ratio, toScreen }, { x, z }, isOwn, { radius, fill, edge }) {
  const [middleX, middleY] = toScreen(x, z);
  const size = radius * ratio;
  if (isOwn) {
    const glow = context.createRadialGradient(middleX, middleY, 0, middleX, middleY, size * 1.9);
    glow.addColorStop(0, 'rgba(90,170,255,0.55)');
    glow.addColorStop(1, 'rgba(90,170,255,0)');
    fillCircle(context, glow, [middleX, middleY], size * 1.9);
  }
  context.beginPath();
  context.ellipse(middleX, middleY, size * 0.75, size, 0, 0, 7);
  context.fillStyle = fill;
  context.fill();
  context.lineWidth = 2.4 * ratio;
  context.strokeStyle = edge;
  context.stroke();
  fillCircle(context, '#e8f4ff', [middleX, middleY], size * 0.32);
}
