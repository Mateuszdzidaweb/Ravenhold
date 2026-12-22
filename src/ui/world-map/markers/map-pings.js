// The pings on the map (src/game/pings.js): a gold ring rippling out, and who made it.
import { drawPersonName, fillCircle, strokeCircle } from './shapes.js';

const DOT = 6;
const NAME = { size: 12, baseline: 'top', edge: 'rgba(20,10,0,0.9)', colour: '#ffd77a' };

// The ring, in CSS pixels
const RING_START = 8;
const RING_REACH = 22;
const RING_SPEED = 20; // a second

export function drawPings(frame, pings) {
  const { context, zone, ratio, toScreen, drawOnTop } = frame;
  for (const ping of pings) {
    if (ping.zone !== zone) continue;
    const place = toScreen(ping.x, ping.z);
    const age = (performance.now() - ping.t0) / 1000;
    const grown = (age * RING_SPEED) % RING_REACH;
    const ringColour = `rgba(255,192,64,${0.9 - grown / 24})`;
    strokeCircle(context, ringColour, place, (RING_START + grown) * ratio, 3 * ratio);
    fillCircle(context, '#ffc040', place, DOT * ratio);
    strokeCircle(context, '#2a1600', place, DOT * ratio, 2 * ratio);
    if (!ping.own && ping.name) {
      drawOnTop(() => drawPersonName(frame, ping.name, [place[0], place[1] + 9 * ratio], NAME));
    }
  }
}
