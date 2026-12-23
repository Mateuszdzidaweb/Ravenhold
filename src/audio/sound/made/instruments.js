// The instruments of the fanfares, made in code, and the hall they play in.
import {
  SAMPLE_RATE,
  TURN,
  createSilence,
  filter,
  makeNoise,
  makeRing,
  makeSaw,
  makeTone,
  mix,
  strike,
} from './signal.js';

// 0 to 1: swelling over `attack` seconds, and dying away over the last `release`.
function getSwell(time, seconds, attack, release) {
  const ending = time < seconds - release ? 1 : Math.max(0, (seconds - time) / release);
  return Math.min(1, time / attack) * ending;
}

const BRASS_DETUNES = [0.9965, 1, 1.0035];

// Three saws a few cents apart. The filter opens as the note swells, which is the blare, and closes as it dies; a
// slight vibrato comes in late. `brightness` is how far the filter opens, in Hz.
export function playBrass(note, seconds, { attack, release, brightness }) {
  const raw = createSilence(seconds);
  for (const detune of BRASS_DETUNES) {
    const vibrato = time => 0.0045 * Math.sin(TURN * 5.2 * time + detune * 40) * Math.min(1, time / 0.9);
    const saw = makeSaw(seconds, time => note * detune * (1 + vibrato(time)));
    for (let index = 0; index < raw.length; index++) {
      raw[index] += saw[index] / BRASS_DETUNES.length;
    }
  }
  const swellAt = time => getSwell(time, seconds, attack, release);
  const opening = time => 160 + note * 1.4 + brightness * Math.pow(swellAt(time), 1.3);
  const samples = filter(raw, 'low', opening, 0.9);
  for (let index = 0; index < samples.length; index++) {
    samples[index] *= Math.pow(swellAt(index / SAMPLE_RATE), 1.4);
  }
  return samples;
}

const CHOIR_DETUNES = [0.993, 0.998, 1.003, 1.008];
// What makes a voice say "ah": [Hz, loudness, sharpness].
const AH = [
  [780, 1, 5],
  [1150, 0.55, 7],
  [2850, 0.2, 9],
];

// Four voices a little apart, singing "ah" and breathing in slowly.
export function singAh(note, seconds, { attack, release }) {
  const raw = createSilence(seconds);
  for (const detune of CHOIR_DETUNES) {
    const vibrato = time => 0.005 * Math.sin(TURN * (4.4 + detune) * time + detune * 11);
    const saw = makeSaw(seconds, time => note * detune * (1 + vibrato(time)));
    for (let index = 0; index < raw.length; index++) {
      raw[index] += saw[index] / CHOIR_DETUNES.length;
    }
  }
  const samples = createSilence(seconds);
  for (const [frequency, loudness, sharpness] of AH) {
    const band = filter(raw, 'band', frequency, sharpness);
    for (let index = 0; index < samples.length; index++) {
      samples[index] += band[index] * loudness;
    }
  }
  for (let index = 0; index < samples.length; index++) {
    samples[index] *= getSwell(index / SAMPLE_RATE, seconds, attack, release);
  }
  return samples;
}

// A low note that sags a little as it rings, two higher ones not quite in tune with it, and the felt mallet's thud.
export function hitKettleDrum(note, seconds = 1.8) {
  const ringAt = (ratio, decay, sag) => {
    const tone = makeTone(seconds, time => note * ratio * (1 + sag * Math.exp(-time * 7)));
    return strike(tone, 0.003, decay);
  };
  return mix(
    [ringAt(1, 0.75, 0.05), 1],
    [ringAt(1.5, 0.4, 0.04), 0.45],
    [ringAt(1.98, 0.28, 0.03), 0.22],
    [strike(filter(makeNoise(0.2), 'low', 320), 0.002, 0.05), 0.7],
  );
}

export function crashCymbal(seconds, decay) {
  return strike(filter(filter(makeNoise(seconds), 'high', 3800), 'low', 10500), 0.004, decay);
}

const CHURCH_BELL = [
  [0.5, 0.35, 3.2],
  [1, 0.5, 2.6],
  [1.2, 0.32, 1.9],
  [1.5, 0.22, 1.5],
  [2, 0.3, 1.3],
  [2.51, 0.14, 0.8],
  [3, 0.1, 0.6],
  [4.07, 0.06, 0.4],
];

// Two notes a hair apart, so that it beats as a real one does.
export function tollBell(seconds, note, secondNote) {
  return mix([makeRing(seconds, note, CHURCH_BELL), 1], [makeRing(seconds, secondNote, CHURCH_BELL), 0.6]);
}

const HALL_SIZE = 0.85;
const HALL_DAMPING = 0.3;
// The echoes' lengths in samples (Freeverb's): long ones side by side, then short ones in a row to blur them.
const LONG_ECHOES = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
const SHORT_ECHOES = [556, 441, 341, 225];

// The sound in a hall: itself and `wet` of the echo, which rings on for `tail` seconds.
export function playInHall(samples, wet, tail) {
  const length = samples.length + Math.round(tail * SAMPLE_RATE);
  const result = new Float32Array(length);
  const longEchoes = LONG_ECHOES.map(size => ({ line: new Float32Array(size), place: 0, softened: 0 }));
  const shortEchoes = SHORT_ECHOES.map(size => ({ line: new Float32Array(size), place: 0 }));
  for (let index = 0; index < length; index++) {
    const dry = index < samples.length ? samples[index] : 0;
    let echo = 0;
    for (const long of longEchoes) echo += passLongEcho(long, dry * 0.015);
    for (const short of shortEchoes) echo = passShortEcho(short, echo);
    result[index] = dry + echo * wet * 3;
  }
  return result;
}

function passLongEcho(echo, input) {
  const { line, place } = echo;
  const heard = line[place];
  echo.softened = heard * (1 - HALL_DAMPING) + echo.softened * HALL_DAMPING;
  line[place] = input + echo.softened * HALL_SIZE;
  echo.place = place + 1 < line.length ? place + 1 : 0;
  return heard;
}

function passShortEcho(echo, input) {
  const { line, place } = echo;
  const heard = line[place];
  line[place] = input + heard * 0.5;
  echo.place = place + 1 < line.length ? place + 1 : 0;
  return heard - input;
}
