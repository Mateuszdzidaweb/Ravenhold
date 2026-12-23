// People drawn in code. Dark fantasy shows the Meshy models of the heroes once they have loaded, and its own figures
// (hero.js) until then and for everyone else; the other themes have the plainer figures of classic/.
import { THEME } from '../theme.js';
import { createClassicFigure } from './classic/figure.js';
import { makeHero } from './hero.js';
import { makeMeshyHero } from './meshy-hero.js';
import { makeMeshyWarrior } from './meshy-warrior.js';

export function makeCharacter(lookId) {
  if (THEME.id !== 'dark') return createClassicFigure(lookId);
  return makeMeshyWarrior(lookId) || makeMeshyHero(lookId) || makeHero(lookId);
}
