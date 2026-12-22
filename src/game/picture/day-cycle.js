// What time it is in the world. The server says so with every update, and between updates the clock runs on here.
// Themes without a day and night cycle switch between the two with a key instead.
import { DAY, dayLight } from '../../../shared/world.js';
import { THEME } from '../../theme.js';
import { damp } from '../easing.js';

export const HAS_DAY_CYCLE = Boolean(THEME.dusk);
const SWITCH_SPEED = 2.5;

// hour: 0 to 24. night and dusk (dawn too): how much of each there is, 0 to 1.
export const daylight = { hour: 9, night: 0, dusk: 0 };

let dayPart = 0.375; // 0 to 1 through the day, as last told
let toldAt = performance.now();
let wantedNight = 0;

export function setDayPart(part) {
  dayPart = part;
  toldAt = performance.now();
}

export function toggleNight() {
  if (!HAS_DAY_CYCLE) wantedNight = wantedNight ? 0 : 1;
}

export function updateDaylight(dt) {
  if (!HAS_DAY_CYCLE) {
    daylight.night = damp(daylight.night, wantedNight, SWITCH_SPEED, dt);
    return;
  }
  const secondsSince = (performance.now() - toldAt) / 1000;
  const [hour, night, dusk] = dayLight(dayPart + secondsSince / DAY.len);
  daylight.hour = hour;
  daylight.night = night;
  daylight.dusk = dusk;
}
