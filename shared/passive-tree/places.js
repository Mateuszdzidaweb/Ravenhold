// Where things are on the passive tree's map, in its own units, from the middle.
export const MEDALLION = 150; // the radius of the class medallion
export const TREE_W = 1560; // half the map's width
export const TREE_H = 1000; // half its height

export const DEGREE = Math.PI / 180;
const STRETCH = 1.5; // sideways, to fill a wide window

// `angle`: degrees, clockwise from the right.
export const placeAt = (angle, radius) => [
  Math.cos(angle * DEGREE) * radius * STRETCH,
  Math.sin(angle * DEGREE) * radius,
];

// Moves a place a little, so the web looks drawn rather than ruled: always the same way for the same node.
export function wobble([x, y], id, amount) {
  return { x: Math.round(x + wobbleOf(`${id}x`) * amount), y: Math.round(y + wobbleOf(`${id}y`) * amount) };
}

// From -1 to 1.
const wobbleOf = text => ((hash(text) % 1000) / 1000 - 0.5) * 2;

function hash(text) {
  let value = 2166136261;
  for (const letter of text) value = Math.imul(value ^ letter.charCodeAt(0), 16777619);
  return value >>> 0;
}
