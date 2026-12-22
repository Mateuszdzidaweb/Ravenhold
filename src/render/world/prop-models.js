// Props that have a model of their own (Dark fantasy only; the other themes' are built in code).
import { THEME } from '../../theme.js';
import { propInstance } from '../models.js';
import { randomBetween } from './world-random.js';

// Puts a prop's model into a group. False if there is none, so the caller builds the prop in code instead.
export function placeModel(group, type, x, z, turn = randomBetween(0, Math.PI * 2), y = 0) {
  if (THEME.id !== 'dark') return false;
  const model = propInstance(type, x, z, turn);
  if (!model) return false;
  model.position.y += y;
  group.add(model);
  return true;
}
