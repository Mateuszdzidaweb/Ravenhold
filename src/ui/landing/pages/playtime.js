// The dashboard's playtime: three totals and a bar for each of the last seven days.
import { escapeHtml, formatHours } from '../text.js';

const DAY = 86400000; // milliseconds
const DAYS = 7;
const LEAST_PEAK = 60; // seconds: a few seconds' play doesn't fill the chart
const LEAST_HEIGHT = 4; // per cent

export function drawPlaytime(play, hasServer) {
  const days = listDays(play.days || {});
  const week = days.reduce((sum, { seconds }) => sum + seconds, 0);
  const peak = Math.max(LEAST_PEAK, ...days.map(({ seconds }) => seconds));
  const describe = time => (hasServer ? describeTime(time) : 'Playtime unavailable offline');
  const drawTotal = (label, time) => `<div class="kv" tabindex="0" data-tip="${label} · ${describe(time)}">
    <span>${label}</span><b>${escapeHtml(formatHours(time))}</b></div>`;
  const drawDay = ({ weekday, date, seconds }) => {
    const height = Math.max(LEAST_HEIGHT, Math.round((100 * seconds) / peak));
    return `<div tabindex="0" data-tip="${weekday}, ${date} · ${describe(seconds)}">
      <i style="height:${height}%"></i>${weekday}</div>`;
  };
  return `<div class="db-tw">
    ${drawTotal('Total', play.total)}
    ${drawTotal(`Last ${DAYS} days`, week)}
    ${drawTotal('Last session', play.last)}
    <div class="db-chart">${days.map(drawDay).join('')}</div>
  </div>`;
}

// The oldest first. The server counts by days in UTC: `secondsByDay` is by dates such as '2026-12-22'.
function listDays(secondsByDay) {
  const now = Date.now();
  return Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(now - (DAYS - 1 - index) * DAY);
    const format = options => date.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
    return {
      weekday: format({ weekday: 'short' }),
      date: format({ day: 'numeric', month: 'short' }),
      seconds: secondsByDay[date.toISOString().slice(0, 10)] || 0,
    };
  });
}

function describeTime(time) {
  const seconds = Math.round(time || 0);
  if (!seconds) return 'No time played';
  return seconds < 60 ? `${seconds}s` : `${formatHours(seconds)} ${seconds % 60}s`;
}
