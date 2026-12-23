// The cultists' banners on the walls of their chambers.
import { FULL_TURN } from '../../angles.js';

const PLACES = [
  { id: 'forge', count: 4 },
  { id: 'shrine', count: 3 },
  { id: 'hall', count: 2 },
  { id: 'gate', count: 2 },
];
const FROM_WALL = 0.55; // metres

export function addBanners({ findRoom, isInside, pieces }) {
  for (const { id, count } of PLACES) {
    const room = findRoom(id);
    if (!room) continue;
    for (let index = 0; index < count; index++) {
      const angle = (index / count) * FULL_TURN + 0.6;
      const x = room.x + Math.cos(angle) * (room.r - FROM_WALL);
      const z = room.z + Math.sin(angle) * (room.r - FROM_WALL);
      if (!isInside(x, z, 0.1)) continue;
      pieces.cloth.push({ x, y: 1.5, z, sx: 0.9, sy: 2.2, sz: 0.04, ry: -angle + Math.PI / 2 });
    }
  }
}
