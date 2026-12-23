// The time of day, the same for everyone (its length is DAY in shared/world/day.js). Part of the Sim (shared/sim.js
// copies these methods onto it, so `this` is the Sim).
import { DAY } from '../world.js';

const HOURS = 24;

export class DayPart {
  // From 0 (midnight) to 1. It goes by the real clock, so a restart keeps it.
  dayPhase() {
    const seconds = Date.now() / 1000 + (this.dayShift || 0);
    return wrap(seconds, DAY.len) / DAY.len;
  }

  // For testing: moves everyone on to the next time it is this hour.
  setHour(hour) {
    this.dayShift = (this.dayShift || 0) + wrap(hour / HOURS - this.dayPhase(), 1) * DAY.len;
  }
}

// The remainder, never below 0.
const wrap = (value, length) => ((value % length) + length) % length;
