// The boss fight's drums, the deep thump under slams, and lightning: things no recording fitted.
import { SAMPLE_RATE, TURN, filter, makeNoise, makeSaw, makeTone, mix, setPeak, strike, trimEnd } from './signal.js';

export function makeDrum() {
  const skin = strike(makeTone(0.45, time => 42 + 50 * Math.exp(-time * 14)), 0.002, 0.16);
  const stick = strike(filter(makeNoise(0.08), 'low', 400), 0.001, 0.02);
  return setPeak(mix([skin, 1], [stick, 0.5]), 0.8);
}

export function makeThump() {
  const blow = strike(makeTone(0.7, time => 30 + 60 * Math.exp(-time * 8)), 0.003, 0.25);
  const rubble = strike(filter(makeNoise(1), 'low', time => 700 * Math.exp(-time * 3) + 100), 0.004, 0.3);
  return setPeak(mix([blow, 1], [rubble, 0.7]), 0.9);
}

export function makeLightning() {
  const crack = strike(filter(makeNoise(0.08), 'high', 900), 0.0005, 0.02);
  const rumble = strike(filter(makeNoise(0.9), 'low', 220), 0.02, 0.35);
  const sizzle = strike(filter(makeNoise(0.2), 'band', 3200, 2), 0.001, 0.04);
  return setPeak(mix([crack, 1.2], [rumble, 0.9, 0.03], [sizzle, 0.5, 0.01]), 0.9);
}

// ---------------------------------------------------------------- the archer's Lightning skills
const STUTTER = 58; // times a second, about the hum of mains electricity

// A buzz that stutters, with a snap on top.
export function makeZap() {
  const buzz = filter(makeNoise(0.24), 'band', 2600, 1.1);
  for (let index = 0; index < buzz.length; index++) {
    const isOn = Math.sin((TURN * STUTTER * index) / SAMPLE_RATE) > -0.2;
    const isBroken = Math.random() >= 0.985;
    buzz[index] *= isBroken ? 0 : 1;
    if (!isOn) buzz[index] *= 0.15;
  }
  const crackle = strike(buzz, 0.001, 0.07);
  const snap = strike(filter(makeNoise(0.03), 'high', 2400), 0.0004, 0.007);
  const body = strike(filter(makeNoise(0.12), 'low', 400), 0.002, 0.05);
  return trimEnd(setPeak(mix([crackle, 1], [snap, 0.9], [body, 0.35]), 0.8));
}

// Power gathering: a buzz rising in pitch and brightness, with crackles through it.
export function makeCharge() {
  const seconds = 0.55;
  const saw = makeSaw(seconds, time => 70 + 240 * (time / seconds) ** 1.4);
  const buzz = filter(saw, 'band', time => 500 + 2600 * (time / seconds), 1.6);
  const crackles = filter(makeNoise(seconds), 'high', 3000);
  for (let index = 0; index < buzz.length; index++) {
    const time = index / SAMPLE_RATE;
    const ending = time > seconds - 0.04 ? (seconds - time) / 0.04 : 1;
    const power = Math.min(1, time / (seconds * 0.85)) * ending;
    buzz[index] *= power * power;
    crackles[index] *= power * (Math.random() < 0.02 ? 1 : 0.04);
  }
  return trimEnd(setPeak(mix([buzz, 1], [crackles, 0.7]), 0.7));
}

// A crack, then a long low rumble.
export function makeThunder() {
  const rumble = makeRumble(2.8);
  const crack = strike(filter(makeNoise(0.09), 'high', 1200), 0.0005, 0.025);
  const tear = strike(filter(makeNoise(0.35), 'band', 900, 0.9), 0.002, 0.09);
  const blow = strike(makeTone(0.9, time => 34 + 30 * Math.exp(-time * 5)), 0.005, 0.35);
  return trimEnd(setPeak(mix([crack, 1.1], [tear, 0.7, 0.01], [rumble, 1.2, 0.03], [blow, 0.8, 0.02]), 0.9));
}

// Swelling and fading unevenly: three slow waves, each starting anywhere, make its loudness.
function makeRumble(seconds) {
  const rumble = filter(makeNoise(seconds), 'low', time => 90 + 380 * Math.exp(-time * 1.6), 0.8);
  const starts = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
  for (let index = 0; index < rumble.length; index++) {
    const time = index / SAMPLE_RATE;
    const wave = (perSecond, start) => Math.sin(TURN * perSecond * time + start);
    const swell = 0.55 + 0.45 * wave(2.1, starts[0]) * wave(0.7, starts[1]) + 0.25 * wave(4.3, starts[2]);
    rumble[index] *= Math.max(0.1, swell) * Math.min(1, time / 0.05) * Math.exp(-time / 1.1);
  }
  return rumble;
}
