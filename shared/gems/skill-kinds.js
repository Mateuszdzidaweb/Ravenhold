// The kinds of skill a gem can work on.
export const ONE_ARROW = new Set(['single', 'cone']);

export const ARROW_AND_AREA = new Set([
  'single',
  'fork',
  'cone',
  'pierce',
  'multishot',
  'barrage',
  'selfAoe',
  'groundAoe',
]);

export const SHOOTS_ARROWS = new Set(['single', 'cone', 'pierce', 'multishot', 'barrage']);
export const NOT_PIERCING_YET = new Set(['single', 'cone', 'multishot', 'barrage']);
export const ARROW_CAN_RETURN = new Set(['single', 'cone', 'pierce']);

// All but the buffs.
export const HITS_ENEMIES = new Set([...ARROW_AND_AREA, 'zone', 'orb', 'vault']);
export const WARRIOR_HITS = new Set(['single', 'selfAoe', 'leap', 'charge', 'fissure', 'groundAoe']);

// How a text says it. The reaction gems' HITS_ENEMIES is said with their element instead (gemWhere).
export const KINDS_IN_WORDS = new Map([
  [ONE_ARROW, 'skills that fire one arrow at an enemy'],
  [ARROW_AND_AREA, 'arrow and area skills (not zones, buffs or the orb)'],
  [SHOOTS_ARROWS, 'skills that shoot arrows at enemies'],
  [NOT_PIERCING_YET, 'skills that shoot arrows at enemies (not ones that pierce already)'],
  [ARROW_CAN_RETURN, 'skills that shoot one arrow at an enemy, and the piercing shots'],
]);
