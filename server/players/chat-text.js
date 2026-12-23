// What players type to each other, made safe to show: no control characters, zero-width marks or characters that turn
// the direction of the text round, and single spaces. (The world chat's own: shared/sim/client-input.js.)
const HIDDEN_RANGES = [
  [0, 31],
  [127, 127],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
];
const HIDDEN = new RegExp(`[${HIDDEN_RANGES.map(writeRange).join('')}]`, 'g');

function writeRange([from, to]) {
  return `${String.fromCharCode(from)}-${String.fromCharCode(to)}`;
}

export function cleanText(text) {
  return String(text || '')
    .replace(HIDDEN, '')
    .replace(/\s+/g, ' ')
    .trim();
}
