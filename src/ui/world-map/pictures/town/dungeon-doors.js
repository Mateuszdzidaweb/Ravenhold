// The ways into the dungeons, on the town's picture.
import { CAVE, DUNGEONS, GLACIER } from '../../../../../shared/dungeon.js';
import { createGlow, fillCircle, fillEllipse, fillShape } from '../painter.js';

const ICE_DARK = '#0a1a26';

export function paintDungeonDoors(painter) {
  const { metre, toMap, ink } = painter;
  if (ink) {
    for (const { theme, mouth } of Object.values(DUNGEONS)) {
      ink.stamp(theme === 'ice' ? 'glacier' : 'cave', ...toMap(mouth.x, mouth.z), metre * 8, metre * 7, 0.64);
    }
    return;
  }
  paintGlacierMouth(painter);
  // those made in the map editor
  for (const dungeon of Object.values(DUNGEONS)) {
    if (dungeon !== CAVE && dungeon !== GLACIER) paintPlainMouth(painter, dungeon);
  }
}

// A patch of snow, blue shards and the dark way in.
function paintGlacierMouth({ context, metre, toMap, randomBetween }) {
  const [x, y] = toMap(GLACIER.mouth.x, GLACIER.mouth.z);
  const snow = createGlow(context, [x, y], metre * 8, [
    [0, 'rgba(232,240,246,0.95)'],
    [0.6, 'rgba(210,224,234,0.6)'],
    [1, 'rgba(210,224,234,0)'],
  ]);
  fillCircle(context, snow, x, y, metre * 8);
  const middleX = x + metre * 1.2;
  for (let index = 0; index < 9; index++) {
    const angle = -1.3 + index * 0.32;
    const reach = metre * randomBetween(2.6, 4);
    const foot = reach - metre * 1.4;
    fillShape(context, index % 2 ? '#7fc6e6' : '#b8e4f6', [
      [middleX + Math.cos(angle) * reach, y + Math.sin(angle) * reach],
      [middleX + Math.cos(angle - 0.12) * foot, y + Math.sin(angle - 0.12) * foot],
      [middleX + Math.cos(angle + 0.12) * foot, y + Math.sin(angle + 0.12) * foot],
    ]);
  }
  fillEllipse(context, ICE_DARK, [x + metre * 0.4, y], [metre * 1.5, metre * 1.9]);
}

// Draws nothing by chance, so the rest of the map looks the same with it or without.
function paintPlainMouth({ context, metre, toMap }, { theme, mouth }) {
  const isIce = theme === 'ice';
  const [x, y] = toMap(mouth.x, mouth.z);
  fillCircle(context, isIce ? 'rgba(222,234,244,0.9)' : 'rgba(70,60,50,0.9)', x, y, metre * 3.2);
  fillEllipse(context, isIce ? ICE_DARK : '#0b0806', [x, y], [metre * 1.4, metre * 1.8]);
}
