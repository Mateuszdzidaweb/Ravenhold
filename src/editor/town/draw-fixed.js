// Draws what is on the town map but can't be edited here: the walls, the people, the ways out and where you arrive.
import { NPCS, PORTALS, TOWERS, WALL_THICK, WALLS, ZONES } from '../../../shared/world.js';
import { fillDiamond, fillDot, strokeRing, write } from '../brush.js';

export function drawWalls({ context, toScreen, toBox, scale }) {
  const half = WALL_THICK / 2;
  context.fillStyle = '#5a5248';
  for (const { x1, z1, x2, z2 } of WALLS) {
    const [minX, maxX] = [Math.min(x1, x2), Math.max(x1, x2)];
    const [minZ, maxZ] = [Math.min(z1, z2), Math.max(z1, z2)];
    context.fillRect(...toBox(minX - half, minZ - half, maxX + half, maxZ + half));
  }
  for (const tower of TOWERS) {
    fillDot(context, toScreen(tower.x, tower.z), tower.r * scale, '#6a6258');
  }
}

const isTown = ({ zone }) => zone === 'town';

export function drawPeople(painter, { dungeons }) {
  const { context, toScreen } = painter;
  for (const portal of PORTALS.filter(isTown)) {
    fillDiamond(context, toScreen(portal.x, portal.z), 6, 7, '#5ab0ff');
  }
  for (const person of NPCS.filter(isTown)) {
    fillDot(context, toScreen(person.x, person.z), 3.5, '#e8e0f0');
  }
  for (const dungeon of dungeons.file.dungeons) {
    drawDungeonDoor(painter, dungeon);
  }
  const { spawn } = ZONES.town;
  context.lineWidth = 2;
  strokeRing(context, toScreen(spawn.x, spawn.z), 7, '#7ad07a');
}

function drawDungeonDoor({ context, toScreen, scale }, { mouth, theme, name }) {
  const [left, top] = toScreen(mouth.x, mouth.z);
  const isIce = theme === 'ice';
  fillDiamond(context, [left, top], 8, 9, isIce ? '#bfe6ff' : '#d8a060');
  context.strokeStyle = '#000';
  context.lineWidth = 1.5;
  context.stroke();
  if (scale <= 1.6) return;
  const font = `600 ${Math.min(14, 6 + scale)}px Cinzel`;
  write(context, name, [left, top - 13], { colour: isIce ? '#c8e4f8' : '#f3c8a4', font });
}
