// The curves the figures move by.
export const lerp = (from, to, share) => from + (to - from) * share;

export const clamp01 = value => Math.max(0, Math.min(1, value));

// Slow at both ends. `share` is 0 to 1.
export const smooth = share => share * share * (3 - 2 * share);

export const easeIn = share => share * share * share;

export const easeOut = share => 1 - (1 - share) ** 3;
