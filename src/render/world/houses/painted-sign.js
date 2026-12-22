// The paintings on the tavern's and the Exchange's signs: the name, with a raven or a few coins under it.
import { textTexture } from '../../textures.js';

const GOLD = '#c9a25a';

export function createSignTexture(building) {
  const isTavern = building.portal === 'tavern';
  const [firstLine, secondLine] = isTavern ? ['The Drowned', 'Raven'] : splitName(building.name);
  return textTexture(
    (context, width, height) => {
      paintBoard(context, width, height);
      context.fillStyle = '#e8cf8a';
      context.textAlign = 'center';
      context.font = 'italic bold 54px Georgia, serif';
      context.fillText(firstLine, width / 2, 98);
      context.fillText(secondLine, width / 2, 170);
      if (isTavern) paintRaven(context, width / 2);
      else paintCoins(context, width / 2);
    },
    512,
    256,
  );
}

function splitName(name) {
  const [first, ...others] = name.split(' ');
  return [first, others.join(' ')];
}

function paintBoard(context, width, height) {
  const wood = context.createLinearGradient(0, 0, 0, height);
  wood.addColorStop(0, '#5a3d24');
  wood.addColorStop(1, '#3a2716');
  context.fillStyle = wood;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = GOLD;
  context.lineWidth = 10;
  context.strokeRect(12, 12, width - 24, height - 24);
}

function paintRaven(context, middle) {
  context.fillStyle = '#111';
  context.beginPath();
  context.ellipse(middle, 214, 46, 16, 0, 0, 7);
  context.fill();
  context.beginPath();
  context.moveTo(middle + 40, 210);
  context.lineTo(middle + 70, 200);
  context.lineTo(middle + 44, 220);
  context.fill();
}

function paintCoins(context, middle) {
  context.strokeStyle = '#6a4a1a';
  context.lineWidth = 3;
  context.fillStyle = GOLD;
  for (const [x, y] of [
    [-40, 214],
    [0, 204],
    [40, 214],
  ]) {
    context.beginPath();
    context.ellipse(middle + x, y, 22, 9, 0, 0, 7);
    context.fill();
    context.stroke();
  }
}
