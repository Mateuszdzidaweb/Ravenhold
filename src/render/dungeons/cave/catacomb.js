// The catacomb: stone coffins along the wall, and skulls.
import { R, TAU } from '../../cave.js';

const COFFINS = 6;
const SKULLS = 26;

export function addCatacomb({ findRoom, pieces }) {
  const catacomb = findRoom('catacomb');
  if (!catacomb) return;
  for (let index = 0; index < COFFINS; index++) {
    const angle = (index / COFFINS) * TAU + 0.3;
    const x = catacomb.x + Math.cos(angle) * catacomb.r * 0.78;
    const z = catacomb.z + Math.sin(angle) * catacomb.r * 0.78;
    pieces.stone.push({ x, y: 0.35, z, sx: 0.9, sy: 0.7, sz: 2.1, ry: -angle + Math.PI / 2 });
  }
  for (let count = 0; count < SKULLS; count++) {
    const angle = R(0, TAU);
    const distance = R(1, catacomb.r * 0.8);
    const x = catacomb.x + Math.cos(angle) * distance;
    const z = catacomb.z + Math.sin(angle) * distance;
    pieces.skulls.push({ x, y: 0.1, z, s: R(0.8, 1.1), ry: R(0, TAU) });
  }
}
