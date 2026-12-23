// A figure built in code, for people and for creatures without a model of their own.
import { THEME } from '../theme.js';
import { makeCharacter } from './characters.js';
import { createFantasyFigure } from './fantasy/figure.js';

const IS_FANTASY = THEME.world.style === 'fantasy';

export function createDrawnFigure(look) {
  return IS_FANTASY ? createFantasyFigure(look) : makeCharacter(look);
}
