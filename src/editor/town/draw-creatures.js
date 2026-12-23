// Draws the creatures' spawns: a dot each, coloured by kind.
import { getHue } from '../values.js';
import { fillDot, strokeRing } from '../brush.js';
import { isInRegion } from './items.js';

export function drawCreatures(painter, editor) {
  drawPackLines(painter, editor);
  const { context, toScreen, scale, isSelected, fade } = painter;
  const { map, selection, creatures } = editor;
  const regions = selection.filter(({ list }) => list === 'regions').map(({ item }) => item);
  const radius = Math.max(2.5, 0.55 * scale);
  for (const spawn of map.enemySpawns) {
    const at = toScreen(spawn.x, spawn.z);
    const isOn = isSelected(spawn);
    fade('enemySpawns', spawn, 0.15);
    // inside a selected region
    if (regions.some(region => isInRegion(region, spawn))) {
      context.lineWidth = 1.5;
      strokeRing(context, at, radius + 3, '#bcd0f4');
    }
    fillDot(context, at, radius, getColour(spawn.kind, creatures));
    context.strokeStyle = isOn ? '#fff' : '#000';
    context.lineWidth = isOn ? 2.5 : 1;
    context.stroke();
  }
}

const getColour = (kind, creatures) => `hsl(${getHue(kind)} 65% ${creatures[kind]?.elite ? 62 : 48}%)`;

// Joins each selected creature's pack to the pack's middle.
function drawPackLines({ context, toScreen }, { map, selection }) {
  const packs = new Set(selection.filter(({ list }) => list === 'enemySpawns').map(({ item }) => item.pack));
  context.strokeStyle = '#ffffff55';
  context.lineWidth = 1;
  for (const pack of packs) {
    const members = map.enemySpawns.filter(spawn => spawn.pack === pack);
    if (members.length < 2) continue;
    const getMiddle = axis => members.reduce((sum, member) => sum + member[axis], 0) / members.length;
    const middle = toScreen(getMiddle('x'), getMiddle('z'));
    for (const member of members) {
      context.beginPath();
      context.moveTo(...middle);
      context.lineTo(...toScreen(member.x, member.z));
      context.stroke();
    }
  }
}
