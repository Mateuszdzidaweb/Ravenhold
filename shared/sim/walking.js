// Walking: the way to a spot, and the steps along it. Part of the Sim (shared/sim.js copies these methods onto it, so
// `this` is the Sim).
import { findPath } from '../path.js';

const ARRIVED = 1e-4; // metres

export class WalkingPart {
  // Without a way there, the path is empty.
  pathTo(walker, x, z) {
    walker.path = findPath(this.grids[walker.zone], walker.x, walker.z, x, z) || [];
  }

  // Returns whether they are on their way.
  stepPath(walker, speed, dt) {
    if (!walker.path.length) return false;
    let budget = speed * dt; // metres left to go
    while (budget > 0 && walker.path.length) {
      const next = walker.path[0];
      const dx = next.x - walker.x;
      const dz = next.z - walker.z;
      const distance = Math.hypot(dx, dz);
      if (distance < ARRIVED) {
        walker.path.shift();
        continue;
      }
      walker.rot = Math.atan2(dx, dz);
      if (distance <= budget) {
        walker.x = next.x;
        walker.z = next.z;
        budget -= distance;
        walker.path.shift();
      } else {
        walker.x += (dx / distance) * budget;
        walker.z += (dz / distance) * budget;
        budget = 0;
      }
    }
    return true;
  }
}
