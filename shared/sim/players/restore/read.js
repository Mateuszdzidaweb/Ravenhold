// Reading values from a save that may be damaged.
export const isObject = value => !!value && typeof value === 'object';

// A whole number between `min` and `max`, or `fallback` when it isn't a number at all.
export function toNumber(value, fallback, min = 0, max = 1e9) {
  return Number.isFinite(value) ? Math.max(min, Math.min(max, Math.floor(value))) : fallback;
}

export const toWholeNumbers = value => (Array.isArray(value) ? value.filter(Number.isInteger) : []);

// A save's object as pairs; none when there is no such object.
export const entriesOf = value => (isObject(value) ? Object.entries(value) : []);
