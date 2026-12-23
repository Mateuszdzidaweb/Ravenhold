// A living High fantasy figure's body, piece by piece, for the joints of body.js.
import {
  addPiece,
  createBox,
  createCapsule,
  createCone,
  createCylinder,
  createDome,
  createSphere,
  createTube,
} from '../hero/shapes.js';
import { isPlated } from './looks.js';
import { addOutfit } from './outfits.js';

export const LIVING = { addLeg, addTorso: addOutfit, addHead, addArm };

// What covers the arms, by outfit.
const SLEEVES = {
  plate: { upper: 'metal', lower: 'metal', hand: 'metal' },
  robe: { upper: 'cloth', lower: 'cloth', hand: 'skin' },
  leather: { upper: 'leather', lower: 'under', hand: 'skin' },
  tunic: { upper: 'cloth', lower: 'under', hand: 'skin' },
};

function addLeg({ hip, knee }, look, { metal, under, boot }) {
  const hasPlate = isPlated(look);
  const shoe = hasPlate ? metal : boot;
  addPiece(hip, createCapsule(0.075, 0.3), hasPlate ? metal : under, { at: [0, -0.21, 0] });
  addPiece(knee, createCapsule(0.064, 0.22), shoe, { at: [0, -0.2, 0] });
  if (hasPlate) addPiece(knee, createSphere(0.07, 8, 6), metal, { at: [0, 0, 0.03], scale: [1, 1, 1.2] });
  else addPiece(knee, createCylinder(0.085, 0.07, 0.16, 10), boot, { at: [0, -0.08, 0] }); // the boot's cuff
  addPiece(knee, createBox(0.11, 0.08, 0.25), shoe, { at: [0, -0.44, 0.04] });
}

function addArm({ shoulder, elbow, hand }, { outfit }, materials) {
  const sleeve = SLEEVES[outfit];
  const upper = materials[sleeve.upper];
  addPiece(shoulder, createCapsule(0.055, 0.2), upper, { at: [0, -0.15, 0] });
  addPiece(elbow, createCapsule(0.048, 0.18), materials[sleeve.lower], { at: [0, -0.12, 0] });
  if (outfit === 'robe') addPiece(elbow, createTube(0.06, 0.1, 0.18, 10), materials.cloth, { at: [0, -0.2, 0] });
  addPiece(hand, createSphere(0.047, 8, 6), materials[sleeve.hand], { scale: [1, 1.2, 0.9] });
  if (outfit !== 'plate') addPiece(shoulder, createSphere(0.068, 10, 8), upper);
}

function addHead({ neck, head }, { long: hasLongHair, beard: hasBeard }, { skin, hair, dark }) {
  addPiece(neck, createCylinder(0.045, 0.05, 0.08, 8), skin, { at: [0, 0.02, 0] });
  addPiece(head, createSphere(0.105, 16, 12), skin, { scale: [0.92, 1.05, 1] });
  addPiece(head, createDome(0.108, 14, 10, 0.55), hair, { at: [0, 0.012, -0.012], turn: [-0.25, 0, 0] });
  if (hasLongHair) {
    addPiece(head, createCapsule(0.08, 0.2), hair, { at: [0, -0.12, -0.06], turn: [0.2, 0, 0], scale: [1, 1, 0.6] });
  }
  for (const side of [-1, 1]) addPiece(head, createSphere(0.015, 6, 4), dark, { at: [side * 0.035, 0.015, 0.093] });
  addPiece(head, createCone(0.018, 0.05, 5), skin, { at: [0, -0.01, 0.105], turn: [Math.PI / 2, 0, 0] });
  if (!hasBeard) return;
  addPiece(head, createCone(0.07, 0.16, 10), hair, { at: [0, -0.1, 0.05], turn: [Math.PI, 0, 0], scale: [1, 1, 0.7] });
}
