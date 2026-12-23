// The numbers, colours and curves that three.quarks takes, under shorter names, and the ones several effects share.
import {
  Bezier,
  ConstantColor,
  ConstantValue,
  Gradient,
  IntervalValue,
  PiecewiseBezier,
  Vector3,
  Vector4,
} from 'three.quarks';

export const UP = new Vector3(0, 1, 0);
export const DOWN = new Vector3(0, -1, 0);

export const constant = value => new ConstantValue(value);
export const between = (low, high) => new IntervalValue(low, high);
export const color = (red, green, blue, alpha = 1) => new ConstantColor(new Vector4(red, green, blue, alpha));

// Four values spread over a particle's life.
export const overLife = (...values) => new PiecewiseBezier([[new Bezier(...values), 0]]);

// All at once, when the system starts.
export const burst = count => [
  { time: 0, count: new ConstantValue(count), cycle: 1, interval: 0.01, probability: 1 },
];

export const ANY_ANGLE = between(0, 6.28);

// Two colours each: a particle takes one between them. The last number is how solid it is.
export const DUST = [new Vector4(0.24, 0.2, 0.17, 0.7), new Vector4(0.34, 0.29, 0.24, 0.55)];
export const SOOT = [new Vector4(0.12, 0.1, 0.09, 0.75), new Vector4(0.2, 0.17, 0.15, 0.6)];
export const COLD_MIST = [new Vector4(0.5, 0.58, 0.66, 0.55), new Vector4(0.68, 0.76, 0.84, 0.45)];
export const POISON_MIST = [new Vector4(0.2, 0.28, 0.07, 0.6), new Vector4(0.3, 0.38, 0.11, 0.5)];

const WHITE = new Vector3(1, 1, 1);
const UNCHANGED = [
  [WHITE, 0],
  [WHITE, 1],
];

// Keeps the particle's own colour and fades out from early on.
export const fadeOut = (opacity = 1) =>
  new Gradient(UNCHANGED, [
    [opacity, 0],
    [opacity, 0.15],
    [0, 1],
  ]);

// Stays solid for most of its life.
export const GRIT_FADE = new Gradient(UNCHANGED, [
  [1, 0],
  [1, 0.7],
  [0, 1],
]);

// White-hot to dull red.
export const SPARKS_COOLING = new Gradient(
  [
    [new Vector3(1, 0.95, 0.8), 0],
    [new Vector3(1, 0.55, 0.15), 0.5],
    [new Vector3(0.8, 0.2, 0.05), 1],
  ],
  [
    [1, 0],
    [1, 0.6],
    [0, 1],
  ],
);
