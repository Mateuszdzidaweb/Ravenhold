// Frost Ward going up: two strands of glints winding up round the archer.
const RISE_TIME = 0.65; // seconds
const STEPS = 24;
const TURNS = 0.85;
const GLINT = [0.52, 0.93, 1, 0.95];
const GLINT_END = [0.1, 0.42, 1, 0];

// `root`: where the archer stands, followed as they move.
export function raiseWard(frost, root) {
  let steps = 0;
  frost._run(null, RISE_TIME, progress => {
    while (steps < progress * STEPS) {
      const risen = steps / STEPS;
      addStrand(frost.fx, root, risen, -1);
      addStrand(frost.fx, root, risen, 1);
      steps++;
    }
  });
}

// `side`: 1 or -1, the two strands being across from each other.
function addStrand(fx, root, risen, side) {
  const angle = risen * Math.PI * 2 * TURNS;
  const radius = 0.94 - 0.55 * risen;
  const awayX = side * Math.cos(angle);
  const awayZ = side * Math.sin(angle);
  fx.add.spawn(
    root.x + awayX * radius,
    root.y + 0.1 + risen * 1.65,
    root.z + awayZ * radius,
    -awayZ - awayX,
    1.1,
    awayX - awayZ,
    0.32,
    0.16,
    0.015,
    GLINT,
    GLINT_END,
    0,
    2,
  );
}
