// Chances and shares as the guide writes them.

// `share`: 0 to 1.
export const percent = share => `${Math.round(share * 100)}%`;

// For small chances: 0.4%.
export const finePercent = share => `${(share * 100).toFixed(1)}%`;

// How much of the whole a part is, in percent: 12.5.
export const percentOf = (part, whole) => Math.round((part / whole) * 1000) / 10;

export const range = ([low, high]) => (low === high ? `${low}` : `${low}–${high}`);

export const sumOf = numbers => numbers.reduce((total, number) => total + number, 0);
