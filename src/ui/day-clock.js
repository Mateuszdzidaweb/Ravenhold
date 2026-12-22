// The time of day under the minimap: a sun or a moon, the part of the day and the hour.
import { daylight, HAS_DAY_CYCLE } from '../game/picture/day-cycle.js';

const REDRAW_INTERVAL = 1; // seconds
const MINUTE_STEP = 10;
const SUN_ICON = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="currentColor"/>
  <g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1
  2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>`;
const MOON_ICON = `<svg viewBox="0 0 24 24">
  <path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" fill="currentColor"/></svg>`;

let element = null; // none in themes without a day and night cycle
let untilRedraw = 0; // seconds
let shownText = '';

export function initDayClock() {
  if (!HAS_DAY_CYCLE) return;
  element = document.createElement('div');
  element.className = 'mm-time';
  (document.getElementById('mapbox') || document.body).appendChild(element);
}

export function updateDayClock(dt) {
  if (!element) return;
  untilRedraw -= dt;
  if (untilRedraw > 0) return;
  untilRedraw = REDRAW_INTERVAL;
  const part = partOfDay();
  const time = clockTime(daylight.hour);
  if (part + time === shownText) return;
  shownText = part + time;
  element.className = `mm-time ${part.toLowerCase()}`;
  element.innerHTML = `${part === 'Night' ? MOON_ICON : SUN_ICON}<span>${part}</span><b>${time}</b>`;
}

function partOfDay() {
  if (daylight.night > 0.6) return 'Night';
  if (daylight.dusk > 0.25) return daylight.hour < 12 ? 'Dawn' : 'Dusk';
  return 'Day';
}

// To the last ten minutes, such as 09:40.
function clockTime(hour) {
  const hours = Math.floor(hour);
  const minutes = Math.floor(((hour - hours) * 60) / MINUTE_STEP) * MINUTE_STEP;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
