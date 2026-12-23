// Bones lying about where things died.
import { R, TAU } from '../../cave.js';

const PLACES = [
  { id: 'throne', count: 50 },
  { id: 'ossuary', count: 18 },
  { id: 'catacomb', count: 18 },
  { id: 'den', count: 18 },
];

export function scatterBones({ findRoom, pieces }) {
  for (const { id, count } of PLACES) {
    const room = findRoom(id);
    if (!room) continue;
    for (let index = 0; index < count; index++) {
      const angle = R(0, TAU);
      const distance = R(1.5, room.r * 0.88);
      const x = room.x + Math.cos(angle) * distance;
      const z = room.z + Math.sin(angle) * distance;
      pieces.bones.push({ x, y: 0.04, z, s: R(0.7, 1.4), ry: R(0, TAU) });
    }
  }
}
