// What players type, made safe to show others: no control characters, invisible ones or characters that turn the
// direction of the text round, and single spaces.
const HIDDEN_RANGES = [
  [0, 31],
  [127, 159],
  [0xad, 0xad], // the soft hyphen
  [0x61c, 0x61c],
  [0x115f, 0x1160], // empty letters
  [0x3164, 0x3164],
  [0x200b, 0x200f],
  [0x2028, 0x202e],
  [0x2060, 0x206f],
  [0xfeff, 0xfeff],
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
