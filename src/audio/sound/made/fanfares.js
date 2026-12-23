// The level-up and quest fanfares, in D major.
import { randomBetween } from '../../../render/random.js';
import { crashCymbal, hitKettleDrum, playBrass, playInHall, singAh, tollBell } from './instruments.js';
import { makeRing, makeTone, mix, setPeak, strike, trimEnd } from './signal.js';

// Hz
const LOW_D = 73.4;
const D3 = 146.8;
const A3 = 220;
const D4 = 293.7;
const F_SHARP_4 = 370;
const A4 = 440;
const D5 = 587.3;

const LEVEL_UP_HORNS = [
  { note: LOW_D, start: 0.04, seconds: 3.3, loudness: 0.35, brightness: 900 },
  { note: D3, start: 0.05, seconds: 3.3, loudness: 0.5, brightness: 1800 },
  { note: A3, start: 0.06, seconds: 3.25, loudness: 0.42, brightness: 2000 },
  { note: D4, start: 0.08, seconds: 3.2, loudness: 0.36, brightness: 2200 },
  { note: F_SHARP_4, start: 0.1, seconds: 3.1, loudness: 0.3, brightness: 2300 },
  // the top note lifts in a moment later
  { note: A4, start: 0.42, seconds: 2.8, loudness: 0.3, brightness: 2500 },
];

const LEVEL_UP_CHOIR = [
  { note: D4, loudness: 0.25 },
  { note: F_SHARP_4, loudness: 0.22 },
  { note: A4, loudness: 0.2 },
  { note: D5, loudness: 0.12 },
];

// A kettle drum and a crash, then a brass choir swelling with voices above it, a tolling bell and a few sparkles. About
// 3.6 seconds and a tail.
export function makeLevelUp() {
  const boom = strike(makeTone(1.2, time => 34 + 26 * Math.exp(-time * 6)), 0.004, 0.42);
  const horns = LEVEL_UP_HORNS.map(({ note, start, seconds, loudness, brightness }) => {
    return [playBrass(note, seconds, { attack: 0.32, release: 1.1, brightness }), loudness, start];
  });
  const choir = LEVEL_UP_CHOIR.map(({ note, loudness }, index) => {
    return [singAh(note, 3.3, { attack: 0.7, release: 1.4 }), loudness, 0.2 + index * 0.05];
  });
  const sparkles = Array.from({ length: 7 }, (_, index) => makeSparkle(0.7 + index * 0.15));
  const played = mix(
    [hitKettleDrum(LOW_D), 0.9],
    [boom, 0.55],
    [crashCymbal(2.4, 0.6), 0.09],
    ...horns,
    ...choir,
    [tollBell(4.6, D5, 588.1), 0.16, 0.42],
    ...sparkles,
  );
  return trimEnd(setPeak(playInHall(played, 0.32, 2), 0.85));
}

function makeSparkle(start) {
  const ring = makeRing(0.8, randomBetween(2200, 3800), [
    [1, 0.5, 0.22],
    [2.01, 0.15, 0.1],
  ]);
  return [ring, 0.06, start + randomBetween(0, 0.06)];
}

const QUEST_HORNS = [
  { note: D3, loudness: 0.42 },
  { note: A3, loudness: 0.36 },
  { note: D4, loudness: 0.3 },
  { note: F_SHARP_4, loudness: 0.22 },
];

const QUEST_CHOIR = [
  { note: D4, loudness: 0.16 },
  { note: A4, loudness: 0.12 },
];

// A horn's first note leading into a soft drum, a bell, and the brass and choir settling below it. About 2 seconds and
// a tail.
export function makeQuestDone() {
  const leadIn = playBrass(A3, 0.42, { attack: 0.07, release: 0.2, brightness: 1700 });
  const horns = QUEST_HORNS.map(({ note, loudness }) => {
    return [playBrass(note, 1.9, { attack: 0.14, release: 1, brightness: 1600 }), loudness, 0.34];
  });
  const choir = QUEST_CHOIR.map(({ note, loudness }) => {
    return [singAh(note, 1.9, { attack: 0.35, release: 1 }), loudness, 0.38];
  });
  const played = mix(
    [leadIn, 0.42],
    ...horns,
    ...choir,
    [hitKettleDrum(LOW_D, 2.2), 0.5, 0.33],
    [tollBell(3.4, D5, 588.2), 0.12, 0.35],
  );
  return trimEnd(setPeak(playInHall(played, 0.3, 1.8), 0.8));
}
