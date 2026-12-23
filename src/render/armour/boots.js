// The boots, by tier. On the knee the shin goes down to y -0.33, and the foot is at y -0.44.
import { createBox, createCone, createCylinder, createRing, createSphere } from '../hero/shapes.js';

const FLAT = Math.PI / 2; // a ring lying down
const FOOT_HEIGHT = -0.44; // from the knee
const BOOTS = [addWraps, addLeatherBoots, addRidingBoots, addGreaves, addSabatons];

// `wear(joint, geometry, material, { at, turn, scale })` puts a piece on the figure.
export function addBoots(tier, wear, { legs }, materials) {
  for (const { knee, ankle } of legs) {
    // a figure without ankles has its feet on the knees
    const foot = ankle ? { joint: ankle, y: FOOT_HEIGHT - ankle.position.y } : { joint: knee, y: FOOT_HEIGHT };
    BOOTS[tier](wear, { knee, foot }, materials);
  }
}

function addWraps(wear, { knee, foot }, { cloth, clothDark }) {
  wear(knee, createCylinder(0.07, 0.066, 0.3, 10), cloth, { at: [0, -0.25, 0] });
  for (const y of [-0.14, -0.21, -0.28, -0.35]) {
    wear(knee, createRing(0.069, 0.006, 3, 12), clothDark, { at: [0, y, 0], turn: [FLAT + 0.25, 0, 0] });
  }
  wear(foot.joint, createBox(0.12, 0.075, 0.25), cloth, { at: [0, foot.y, 0.04] });
}

function addLeatherBoots(wear, { knee, foot }, { leather, leatherDark }) {
  wear(knee, createCylinder(0.073, 0.067, 0.3, 10), leather, { at: [0, -0.26, 0] });
  wear(knee, createCylinder(0.08, 0.074, 0.05, 10), leatherDark, { at: [0, -0.1, 0] });
  wear(foot.joint, createBox(0.125, 0.08, 0.26), leather, { at: [0, foot.y, 0.045] });
}

// Tall, with a turned-down cuff and a buckle.
function addRidingBoots(wear, { knee, foot }, { leatherDark, trim }) {
  wear(knee, createCylinder(0.076, 0.068, 0.42, 12), leatherDark, { at: [0, -0.2, 0] });
  wear(knee, createCylinder(0.098, 0.08, 0.09, 12), leatherDark, { at: [0, 0.02, 0] });
  wear(knee, createBox(0.03, 0.03, 0.012), trim, { at: [0, -0.3, 0.074] });
  wear(foot.joint, createBox(0.128, 0.085, 0.27), leatherDark, { at: [0, foot.y, 0.05] });
}

// Steel shins and knees over leather.
function addGreaves(wear, { knee, foot }, { steel, leatherDark, trim }) {
  wear(knee, createCylinder(0.078, 0.07, 0.34, 12), steel, { at: [0, -0.22, 0.004] });
  wear(knee, createSphere(0.072, 10, 8), steel, { at: [0, 0, 0.02], scale: [1, 1, 1.1] });
  wear(knee, createRing(0.072, 0.007, 4, 14), trim, { at: [0, -0.06, 0.004], turn: [FLAT, 0, 0] });
  wear(foot.joint, createBox(0.125, 0.08, 0.26), leatherDark, { at: [0, foot.y, 0.045] });
}

// All steel, with a pointed knee and a foot of three plates.
function addSabatons(wear, { knee, foot }, { steel, trim }) {
  wear(knee, createCylinder(0.082, 0.072, 0.36, 14), steel, { at: [0, -0.21, 0.004] });
  wear(knee, createSphere(0.078, 12, 8), steel, { at: [0, 0, 0.025], scale: [1, 1, 1.15] });
  wear(knee, createCone(0.035, 0.05, 4), trim, { at: [0, 0, 0.11], turn: [Math.PI / 2, 0, 0] });
  wear(knee, createRing(0.08, 0.008, 4, 16), trim, { at: [0, -0.04, 0.004], turn: [FLAT, 0, 0] });
  for (let plate = 0; plate < 3; plate++) {
    const shape = createBox(0.13 - plate * 0.012, 0.085 - plate * 0.012, 0.09);
    wear(foot.joint, shape, steel, { at: [0, foot.y + plate * 0.004, -0.04 + plate * 0.08] });
  }
}
