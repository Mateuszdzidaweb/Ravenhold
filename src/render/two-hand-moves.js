// How the warrior moves a two-handed weapon. Two of his clips were captured with both hands on a haft; there his right
// hand leads and the left one follows on the haft (`hold: 'clip'`). For everything else the weapon itself is moved
// through the poses below and both arms follow it (two-hand-hold.js), over a clip that moves the rest of his body.
import * as THREE from 'three';
import { piece } from './meshy/clips.js';

// `left`: the left hand, in metres from the chest joint in the chest's directions (+X his left, +Y up, +Z ahead).
// `up`: the way the haft points, from the left hand to the head of the weapon. `flat`: the way the blade's broad side
// faces. `apart`: metres between the hands: wide to wind up, close together at the end of a swing. `twist`: the
// chest's turn to his left, in radians. `slide`: metres both hands move up a long haft from its lower end.
const pose = (left, up, flat, apart, twist = 0, slide = 0) => {
  const y = new THREE.Vector3(...up).normalize();
  const z = new THREE.Vector3(...flat);
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const rotation = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return { left: new THREE.Vector3(...left), rotation, apart, twist, slide };
};

const ACROSS = [1, 0, 0]; // the edge cuts downwards
const LEVEL = [0, 1, 0]; // the edge cuts sideways

export const POSES = {
  guard: pose([0.06, -0.36, 0.3], [-0.5, 0.8, 0.3], [0.3, 0, 1], 0.4, -0.15),
  carry: pose([0.1, -0.3, 0.32], [-0.62, 0.76, 0.05], [0, 0, 1], 0.4),
  // for the character window: out to the side, clear of his face, and all of it in the picture
  shown: pose([0.13, -0.38, 0.32], [-0.78, 0.62, 0.1], [0.1, 0, 1], 0.38, 0, 0.12),
  raised: pose([-0.08, 0.28, 0.4], [-0.45, 0.5, -0.72], ACROSS, 0.4, -0.2),
  smashed: pose([0, -0.15, 0.34], [0, -0.4, 0.92], ACROSS, 0.15, 0.1),
  driven: pose([0, -0.02, 0.4], [0, 0.45, 0.9], ACROSS, 0.15), // smashed, for a clip that bends him double
  aloft: pose([0.2, 0.52, 0.3], [-1, 0.12, 0], [0, 0, 1], 0.4),
  woundRight: pose([-0.1, -0.1, 0.36], [-0.85, 0.25, -0.45], LEVEL, 0.36, -0.55),
  sweptFront: pose([0.02, -0.16, 0.34], [-0.1, 0.3, 1], LEVEL, 0.16, 0.1),
  woundLeft: pose([0, -0.1, 0.4], [0.85, 0.2, -0.45], LEVEL, 0.3, 0.55),
};

const BLOW = { isBlow: true, stop: 0.08, lunge: 0.14 };
const HEAVY = { isBlow: true, stop: 0.11, lunge: 0.2 };
const SLAM = { isBlow: true, stop: 0.13, lunge: 0 };

const inClip = (clip, from, to, seconds, more) => piece(clip, from, to, seconds, { hold: 'clip', ...more });
// `path`: the names of the poses the weapon goes through during the piece.
const alongPath = (clip, from, to, seconds, path, more) =>
  piece(clip, from, to, seconds, { hold: path.map(name => POSES[name]), ...more });

// The pieces are like those of meshy-warrior/moves.js: each blow lands at the end of the piece marked with it.
export const TWO_HAND_COMBO = [
  [inClip('hammer', 1.25, 1.62, 0.25, BLOW), inClip('hammer', 1.62, 1.83, 0.32)],
  [
    alongPath('reap', 2.3, 2.6, 0.25, ['woundRight', 'woundRight', 'sweptFront'], BLOW),
    alongPath('reap', 2.6, 3.0, 0.34, ['sweptFront', 'woundLeft']),
  ],
  [inClip('two', 0.75, 1.1, 0.25, { ...BLOW, stop: 0.1 }), inClip('two', 1.1, 1.6, 0.4)],
];

const groundSlam = [
  alongPath('slam', 0.25, 0.45, 0.15, ['raised']),
  alongPath('slam', 1.22, 1.78, 0.3, ['raised', 'raised', 'smashed'], SLAM),
  alongPath('slam', 1.78, 2.5, 0.5, ['smashed', 'smashed', 'guard']),
];

export const TWO_HAND_SKILLS = {
  heavy: [inClip('hammer', 1.0, 1.55, 0.4, HEAVY), inClip('hammer', 1.55, 1.83, 0.45)],
  cleave: [
    alongPath('reap', 2.3, 2.6, 0.22, ['woundRight', 'woundRight', 'sweptFront'], BLOW),
    alongPath('reap', 2.6, 3.05, 0.4, ['sweptFront', 'woundLeft', 'woundLeft']),
  ],
  execute: [inClip('two', 0.6, 1.1, 0.4, { isBlow: true, stop: 0.14, lunge: 0.18 }), inClip('two', 1.1, 1.6, 0.45)],
  fault: [inClip('hammer', 1.15, 1.74, 0.35, SLAM), inClip('hammer', 1.74, 1.83, 0.3)],
  tremor: groundSlam,
  rift: groundSlam,
  slam: groundSlam,
  leap: [alongPath('jumpatk', 1.5, 2.4, 0.55, ['guard', 'raised', 'raised', 'raised'])],
  land: [
    alongPath('jumpatk', 2.4, 2.5, 0.08, ['raised', 'driven'], SLAM),
    alongPath('jumpatk', 2.5, 3.2, 0.5, ['driven', 'driven', 'guard']),
  ],
  titan: [
    alongPath('judge', 0.25, 1.08, 0.5, ['raised', 'raised', 'smashed'], { isBlow: true, stop: 0.16, lunge: 0 }),
    alongPath('judge', 1.08, 1.8, 0.6, ['smashed', 'smashed', 'guard']),
  ],
  warcry: [
    alongPath('rage', 0.35, 0.87, 0.35, ['guard', 'aloft'], { isBlow: true, stop: 0.06 }),
    alongPath('rage', 0.87, 2.1, 0.8, ['aloft', 'aloft', 'guard']),
  ],
};

// Whirlwind: he turns on the spot with the weapon held out, a hit each quarter of a second, and ends with a chop.
export function twoHandWhirl(hits) {
  const turn = (Math.PI * 2 * Math.ceil(hits / 2)) / hits;
  const spins = Array.from({ length: hits }, () =>
    alongPath('stance', 0, 0.4, 0.25, ['sweptFront'], { isBlow: true, stop: 0, lunge: 0, turn }),
  );
  return [...spins, ...TWO_HAND_COMBO[0]];
}
