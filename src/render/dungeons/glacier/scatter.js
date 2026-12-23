// Small helpers for placing many copies of a shape by chance.
import { R, TAU } from '../../glacier.js';

// Turned any way round, and leaning at most `most` radians to any side.
export const leanAtRandom = most => ({ rx: R(-most, most), ry: R(0, TAU), rz: R(-most, most) });
