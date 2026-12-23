// What happened in the cave, painted into the floor: old blood where the beasts and the king feed, bone dust in the
// burial chambers, soot round the forge's pit, and the cultists' rune in the shrine.
import { FULL_TURN } from '../../angles.js';
import { randomBetween } from '../../random.js';
import { paintSpot } from '../ground-canvas.js';

const STAINS = [
  { id: 'den', count: 9, colour: 'rgba(60,8,6,0.55)' },
  { id: 'nest', count: 7, colour: 'rgba(60,8,6,0.5)' },
  { id: 'throne', count: 14, colour: 'rgba(70,6,6,0.5)' },
  { id: 'pit', count: 5, colour: 'rgba(50,8,6,0.45)' },
  { id: 'catacomb', count: 10, colour: 'rgba(200,190,170,0.16)' },
  { id: 'ossuary', count: 10, colour: 'rgba(200,190,170,0.16)' },
];
const SOOT = 'rgba(6,4,3,0.85)';
const SOOT_RADIUS = 6; // metres
const RUNE_RADII = [3.4, 2.6]; // metres
const CLEAR = 'rgba(0,0,0,0)';

export function paintHistory(ground, { rooms }) {
  const findRoom = id => rooms.find(room => room.id === id);
  for (const { id, count, colour } of STAINS) {
    const room = findRoom(id);
    if (room) paintStains(ground, room, count, colour);
  }
  const forge = findRoom('forge');
  if (forge) paintSoot(ground, forge);
  const shrine = findRoom('shrine');
  if (shrine) paintRune(ground, shrine);
}

function paintStains({ context, toPixels }, room, count, colour) {
  for (let index = 0; index < count; index++) {
    const angle = randomBetween(0, FULL_TURN);
    const distance = randomBetween(0, room.r * 0.75);
    const [x, y] = toPixels(room.x + Math.cos(angle) * distance, room.z + Math.sin(angle) * distance);
    paintSpot(context, { x, y, radius: randomBetween(5, 16) }, colour, CLEAR);
  }
}

function paintSoot({ context, toPixels, pixelsPerMetre }, forge) {
  const [x, y] = toPixels(forge.x, forge.z);
  paintSpot(context, { x, y, radius: SOOT_RADIUS * pixelsPerMetre }, SOOT, CLEAR);
}

// A five-pointed star in two circles.
function paintRune({ context, toPixels, pixelsPerMetre }, shrine) {
  const [x, y] = toPixels(shrine.x, shrine.z);
  context.strokeStyle = 'rgba(30,6,30,0.6)';
  context.lineWidth = 3;
  for (const radius of RUNE_RADII) {
    context.beginPath();
    context.arc(x, y, radius * pixelsPerMetre, 0, FULL_TURN);
    context.stroke();
  }
  const starRadius = RUNE_RADII[1] * pixelsPerMetre;
  context.beginPath();
  for (let point = 0; point <= 5; point++) {
    const angle = -Math.PI / 2 + (point * FULL_TURN * 2) / 5;
    context.lineTo(x + Math.cos(angle) * starRadius, y + Math.sin(angle) * starRadius);
  }
  context.stroke();
}
