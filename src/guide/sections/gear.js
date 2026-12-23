// Every piece of gear, to browse and to look at.
import { gearPanel } from '../gear.js';

export const gear = {
  id: 'gear',
  name: 'Gear',
  title: 'Equipment catalogue',
  intro:
    'Browse every base tier, set piece and named Legendary. Each card shows the 3D shape before dyes and effects. ' +
    'Shared pieces reuse another model; generated pieces are built in game. Select a picture to enlarge it. ' +
    'Stats use the nearest level in each tier, before forging and random rolls. Rare names and Unique suffixes vary.',
  body: gearPanel,
};
