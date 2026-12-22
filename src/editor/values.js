// Small helpers for the values in the map files.
export const copy = value => JSON.parse(JSON.stringify(value));

// Places are kept to 10 cm.
export const roundPlace = value => Math.round(value * 10) / 10;

export const createId = prefix =>
  `${prefix}_${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`;

export const clamp = (value, lowest, highest) => Math.max(lowest, Math.min(highest, value));

// A colour for each kind of creature: the same name always gives the same hue, 0 to 359.
export function getHue(name) {
  let hue = 0;
  for (const letter of name) {
    hue = (hue * 31 + letter.charCodeAt(0)) % 360;
  }
  return hue;
}
