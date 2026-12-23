// The joints of a High fantasy figure, with a living body or a skeleton's bones on them.
import { HIP_HEIGHT } from '../classic/body.js';
import { addPiece, createDome, createJoint } from '../hero/shapes.js';
import { LIVING } from './living.js';
import { isPlated } from './looks.js';
import { SKELETON } from './skeleton.js';

const SIDES = [-1, 1]; // the off hand's, then the weapon hand's

// Legs and arms are in the order of SIDES. ../classic/motion.js has the arm's joints under short names: `sh` shoulder,
// `el` elbow.
export function buildBody(body, look, materials) {
  const parts = look.body === 'skeleton' ? SKELETON : LIVING;
  const hips = createJoint(body, 0, HIP_HEIGHT);
  const torso = createJoint(hips);
  const legs = SIDES.map(side => {
    const hip = createJoint(hips, side * 0.1);
    const knee = createJoint(hip, 0, -0.44);
    parts.addLeg({ hip, knee }, look, materials);
    return { hip, knee };
  });
  parts.addTorso(torso, look, materials);
  const neck = createJoint(torso, 0, 0.6);
  const head = createJoint(neck, 0, 0.15);
  parts.addHead({ neck, head }, look, materials);
  const arms = SIDES.map(side => {
    const shoulder = createJoint(torso, side * 0.2, 0.52);
    const elbow = createJoint(shoulder, 0, -0.3);
    const hand = createJoint(elbow, 0, -0.27);
    parts.addArm({ shoulder, elbow, hand }, look, materials);
    if (isPlated(look)) addPauldron(shoulder, side, materials);
    return { sh: shoulder, el: elbow, hand };
  });
  return { hips, torso, neck, head, legs, arms };
}

function addPauldron(shoulder, side, { metal, trim }) {
  const turn = [0, 0, -side * 0.4];
  addPiece(shoulder, createDome(0.1, 12, 8, 0.5), metal, { at: [side * 0.02, 0.02, 0], turn, scale: [1.1, 0.9, 1.1] });
  addPiece(shoulder, createDome(0.1, 12, 8, 0.5), trim, { at: [side * 0.02, 0, 0], turn, scale: [1.14, 0.3, 1.14] });
}
