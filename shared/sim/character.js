// What every character has: the size of the bag, the slots of the skill bar and the climb from level to level.
export const INV_SIZE = 40;
export const BAR_KEYS = ['rmb', 'k1', 'k2', 'k3', 'k4', 'k5'];

// Experience to the next level. Creatures give more at higher levels, so the climb steepens to keep up: twice the kills
// a level at 20, nearly five times at 40.
export const xpNeed = level => Math.round(100 * Math.pow(level, 1.25) * (1 + Math.pow((level - 1) / 18, 1.7)));
