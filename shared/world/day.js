// Day and night: one clock for everyone, kept by the server (Sim.dayPhase).
export const DAY = {
  len: 2400, // seconds a whole day takes, so an hour in the game is 100
  // [hour, how far into the night, how much dawn or dusk], each 0 to 1. The client mixes its colours by them.
  keys: [
    [0, 1, 0],
    [4, 1, 0],
    [5.2, 0.4, 1],
    [6.5, 0, 0],
    [18, 0, 0],
    [19.5, 0.3, 1],
    [21, 1, 0],
    [24, 1, 0],
  ],
};

// [hour, night, dawn or dusk] at a `phase` of the day: 0 is midnight, 0.5 noon.
export function dayLight(phase) {
  const hour = (((phase % 1) + 1) % 1) * 24;
  const next = DAY.keys.findIndex(([keyHour], index) => index > 0 && hour <= keyHour);
  const [fromHour, fromNight, fromDusk] = DAY.keys[next - 1];
  const [toHour, toNight, toDusk] = DAY.keys[next];
  const share = (hour - fromHour) / (toHour - fromHour);
  const eased = share * share * (3 - 2 * share);
  return [hour, fromNight + (toNight - fromNight) * eased, fromDusk + (toDusk - fromDusk) * eased];
}
