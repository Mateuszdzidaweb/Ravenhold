// Each map's rifts have a colour of their own.
const COLOURS = { town: 0xa8ff3a, cave: 0xb050ff, glacier: 0x50d8ff };

export const getRiftColour = zone => COLOURS[zone] ?? COLOURS.town;
