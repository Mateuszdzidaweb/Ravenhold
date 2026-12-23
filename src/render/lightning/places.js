// Where the arcs round someone or something go.

const HALF_WIDTH = 0.5; // metres, of a body whose size isn't given
const HEIGHT = 1.8; // metres, of the same

export const GROUND = 0.03; // metres: how high an arc ends that goes into the ground

// `body`: its [label height, half-width, height] in metres, if known (BODY in src/main.js).
export function halfWidthOf(body) {
  return body?.[1] ?? HALF_WIDTH;
}

export function heightOf(body) {
  return body?.[2] ?? HEIGHT;
}

// Sets `point` that far from a place, on that side of it (radians), `height` metres up. Returns it.
export function placeRound(point, { x, z }, angle, distance, height) {
  return point.set(x + Math.cos(angle) * distance, height, z + Math.sin(angle) * distance);
}
