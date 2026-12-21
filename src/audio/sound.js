// Sound (recorded since the same day): real recordings, all CC0, prepared by tools/blender_sfx.py into public/sfx/
// (sources in public/sfx/CREDITS.md). A few things the packs don't have are still made in code: the level-up and quest
// fanfares (synthesized brass, choir and a hall:), the boss drums, and a deep thump under lightning and slams.
// const snd = makeSound; snd.unlock on the first click or key (browsers allow no sound before one);
//   snd.play('hit', { x, z }) for a sound in the world (quieter and panned with distance), snd.ui('click') for the UI;
//   snd.setScene({ zone, inTown, night, boss }) and snd.tick(dt) every frame, for the ambience, echo and music.
// How it stays cheap (PERFORMANCE.md):
// - short effects (about 90 takes, 0.2-1 s each) are fetched and decoded once, after the first click: ~8 MB of samples;
//   - ambience and music aren't decoded into memory: they stream from <audio> elements through the mixer, and an
//     element that has faded out is paused;
//   - playing an effect is a buffer source, a gain and a panner, freed when it ends; each sound has a minimum gap and a
//     cap on copies, and there's a cap on all voices; levels change 4 times a second, not every frame;
//   - everything is suspended while the tab is hidden.

const SR = 44100;
const TAU = Math.PI * 2;

// our own tracks (Dark fantasy), each brought down to the wilds piece's loudness (RMS -20.9 dB): [file, level]
const OWN_MUSIC = {
  mus_main: ['/music/ravenhold.mp3', 0.62], // Ravenhold: the wilds and the glacier; 3:16, RMS -16.5 dB
  mus_lone: ['/music/lone-path.mp3', 0.58], // Lone Path: takes turns with Ravenhold in the wilds; 3:17, RMS -16.1 dB
  mus_night: ['/music/nocturne-stillness.mp3', 0.63], // Nocturne Stillness; 2:27, RMS -16.9 dB
  mus_ice: ['/music/frozen-slumber.mp3', 0.62], // Frozen Slumber; 3:30, RMS -16.8 dB
  mus_deep: ['/music/depths-below.mp3', 0.59], // Depths Below: the Hollow Deep; 3:15, RMS -16.3 dB
  mus_grey: ['/music/greyhaven.mp3', 0.63], // Greyhaven: the streets inside the walls; 2:30, RMS -16.7 dB
};

const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- the few sounds still made in code
const arr = s => new Float32Array(Math.max(1, Math.ceil(s * SR)));

function noise(s) {
  const x = arr(s);
  for (let index = 0; index < x.length; index++) {
    x[index] = Math.random() * 2 - 1;
  }
  return x;
}

function filt(x, type, f, q = 0.7) {
  const y = new Float32Array(x.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let a1 = 0;
  let a2 = 0;
  const set = fc => {
    const w = (TAU * Math.min(Math.max(fc, 10), SR * 0.45)) / SR;
    const cosine = Math.cos(w);
    const sine = Math.sin(w);
    const al = sine / (2 * q);
    const A0 = 1 + al;
    let B0, B1, B2;
    if (type === 'lp') {
      B0 = (1 - cosine) / 2;
      B1 = 1 - cosine;
      B2 = B0;
    } else if (type === 'hp') {
      B0 = (1 + cosine) / 2;
      B1 = -(1 + cosine);
      B2 = B0;
    } else {
      B0 = al;
      B1 = 0;
      B2 = -al;
    }
    b0 = B0 / A0;
    b1 = B1 / A0;
    b2 = B2 / A0;
    a1 = (-2 * cosine) / A0;
    a2 = (1 - al) / A0;
  };
  const dyn = typeof f === 'function';
  if (!dyn) set(f);
  for (let index = 0; index < x.length; index++) {
    if (dyn && (index & 31) === 0) set(f(index / SR));
    const v = b0 * x[index] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x[index];
    y2 = y1;
    y1 = v;
    y[index] = v;
  }
  return y;
}

function env(x, a, d) {
  for (let index = 0; index < x.length; index++) {
    const t = index / SR;
    x[index] *= t < a ? t / a : Math.exp(-(t - a) / d);
  }
  return x;
}

function osc(s, f) {
  const x = arr(s);
  let ph = 0;
  for (let index = 0; index < x.length; index++) {
    ph += f(index / SR) / SR;
    x[index] = Math.sin(TAU * (ph - Math.floor(ph)));
  }
  return x;
}

function ring(s, f, parts) {
  const x = arr(s);
  for (const [r, g, d] of parts) {
    const w = (TAU * f * r) / SR;
    for (let index = 0; index < x.length; index++) {
      x[index] += g * Math.sin(w * index) * Math.exp(-index / SR / d);
    }
  }
  return x;
}

// (each part's last 25 ms fades out, so a ring or a drum cut off before it has died away doesn't click:)
function mix(...xs) {
  const n = Math.max(...xs.map(([x, , at = 0]) => x.length + Math.round(at * SR)));
  const y = new Float32Array(n);
  for (const [x, g = 1, at = 0] of xs) {
    const o = Math.round(at * SR);
    const T = Math.min(x.length, Math.round(0.025 * SR));
    const e = x.length - T;
    for (let index = 0; index < x.length; index++) {
      y[index + o] += x[index] * g * (index < e ? 1 : (x.length - index) / T);
    }
  }
  return y;
}

// drop the near-silent end (after norm)
function trim(x, floor = 0.002) {
  let n = x.length;
  while (n > 1 && Math.abs(x[n - 1]) < floor) {
    n--;
  }
  const y = n < x.length ? x.slice(0, n) : x;
  const T = Math.min(y.length, 441);
  for (let index = 0; index < T; index++) {
    y[y.length - 1 - index] *= index / T;
  }
  return y;
}

function norm(x, peak = 0.8) {
  let m = 0;
  for (const v of x) {
    m = Math.max(m, Math.abs(v));
  }
  if (m > 0) {
    for (let index = 0; index < x.length; index++) {
      x[index] *= peak / m;
    }
  }
  return x;
}

// a band-limited sawtooth (polyBLEP), its pitch a function of time: the raw tone for the brass and the choir
function saw(s, f) {
  const x = arr(s);
  let ph = Math.random();
  for (let index = 0; index < x.length; index++) {
    const dt = f(index / SR) / SR;
    ph += dt;
    if (ph >= 1) ph -= 1;
    let v = 2 * ph - 1;
    if (ph < dt) {
      const t = ph / dt;
      v -= t + t - t * t - 1;
    } else if (ph > 1 - dt) {
      const t = (ph - 1) / dt;
      v -= t * t + t + t + 1;
    }
    x[index] = v;
  }
  return x;
}

const fade = (t, dur, att, rel) => Math.min(1, t / att) * (t < dur - rel ? 1 : Math.max(0, (dur - t) / rel));

// brass: three saws a few cents apart; the filter opens as it swells (the blare) and closes as it dies; a late, slight
// vibrato
function brass(f, dur, { att = 0.25, rel = 0.9, bright = 2200, g = 1 } = {}) {
  const x = arr(dur);
  for (const d of [0.9965, 1, 1.0035]) {
    const s = saw(dur, t => f * d * (1 + 0.0045 * Math.sin(TAU * 5.2 * t + d * 40) * Math.min(1, t / 0.9)));
    for (let index = 0; index < x.length; index++) {
      x[index] += s[index] / 3;
    }
  }
  const y = filt(x, 'lp', t => 160 + f * 1.4 + bright * Math.pow(fade(t, dur, att, rel), 1.3), 0.9);
  for (let index = 0; index < y.length; index++) {
    y[index] *= g * Math.pow(fade(index / SR, dur, att, rel), 1.4);
  }
  return y;
}

// a choir singing "ah": four saws a little apart through the vowel's three formants, breathing in slowly
const AH = [
  [780, 1, 5],
  [1150, 0.55, 7],
  [2850, 0.2, 9],
]; // [Hz, gain, Q]

function choir(f, dur, { att = 0.6, rel = 1.3, g = 1 } = {}) {
  const x = arr(dur);
  for (const d of [0.993, 0.998, 1.003, 1.008]) {
    const s = saw(dur, t => f * d * (1 + 0.005 * Math.sin(TAU * (4.4 + d) * t + d * 11)));
    for (let index = 0; index < x.length; index++) {
      x[index] += s[index] / 4;
    }
  }
  const y = arr(dur);
  for (const [F, gg, q] of AH) {
    const b = filt(x, 'bp', F, q);
    for (let index = 0; index < y.length; index++) {
      y[index] += b[index] * gg;
    }
  }
  for (let index = 0; index < y.length; index++) {
    y[index] *= g * fade(index / SR, dur, att, rel);
  }
  return y;
}

// a kettle drum: a low note that sags a little as it rings, two of its inharmonic partials, and the felt mallet's thud
function timp(f, dur = 1.8) {
  const p = (r, d, sag) =>
    env(
      osc(dur, t => f * r * (1 + sag * Math.exp(-t * 7))),
      0.003,
      d,
    );
  return mix(
    [p(1, 0.75, 0.05), 1],
    [p(1.5, 0.4, 0.04), 0.45],
    [p(1.98, 0.28, 0.03), 0.22],
    [env(filt(noise(0.2), 'lp', 320), 0.002, 0.05), 0.7],
  );
}

const cymbal = (dur, dec) => env(filt(filt(noise(dur), 'hp', 3800), 'lp', 10500), 0.004, dec);

// a hall round it all (a small Freeverb: eight damped combs into four allpasses); the result is the dry sound plus its
// tail
function hall(x, wet = 0.3, tail = 2.2, size = 0.85, damp = 0.3) {
  const n = x.length + Math.round(tail * SR);
  const y = new Float32Array(n);
  const C = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map(d => [new Float32Array(d), 0, 0]);
  const A = [556, 441, 341, 225].map(d => [new Float32Array(d), 0]);
  for (let k = 0; k < n; k++) {
    const dry = k < x.length ? x[k] : 0;
    const inp = dry * 0.015;
    let out = 0;
    for (const c of C) {
      const b = c[0];
      const o = b[c[1]];
      c[2] = o * (1 - damp) + c[2] * damp;
      b[c[1]] = inp + c[2] * size;
      if (++c[1] >= b.length) c[1] = 0;
      out += o;
    }
    for (const a of A) {
      const b = a[0];
      const bo = b[a[1]];
      const o = bo - out;
      b[a[1]] = out + bo * 0.5;
      if (++a[1] >= b.length) a[1] = 0;
      out = o;
    }
    y[k] = dry + out * wet * 3;
  }
  return y;
}

const BELL = [
  [0.5, 0.35, 3.2],
  [1, 0.5, 2.6],
  [1.2, 0.32, 1.9],
  [1.5, 0.22, 1.5],
  [2, 0.3, 1.3],
  [2.51, 0.14, 0.8],
  [3, 0.1, 0.6],
  [4.07, 0.06, 0.4],
]; // a church bell's partials: [ratio, gain, seconds]

const MADE = {
  // level up (redone the same evening): a kettle drum and a crash, then a brass choir swelling on D major (D, A, D, F#,
  // with the top A lifting in a moment later), a sung "ah" above it, a tolling bell and a few sparkles, all in a hall.
  // About 3.6 s and a 2 s tail; built once when sound is unlocked.
  levelup: () => {
    const boom = env(
      osc(1.2, t => 34 + 26 * Math.exp(-t * 6)),
      0.004,
      0.42,
    );
    const horns = [
      [73.4, 0.04, 3.3, 0.35, 900],
      [146.8, 0.05, 3.3, 0.5, 1800],
      [220, 0.06, 3.25, 0.42, 2000],
      [293.7, 0.08, 3.2, 0.36, 2200],
      [370, 0.1, 3.1, 0.3, 2300],
      [440, 0.42, 2.8, 0.3, 2500],
    ].map(([f, at, dur, g, br]) => [brass(f, dur, { att: 0.32, rel: 1.1, bright: br }), g, at]);
    const voices = [
      [293.7, 0.25],
      [370, 0.22],
      [440, 0.2],
      [587.3, 0.12],
    ].map(([f, g], index) => [choir(f, 3.3, { att: 0.7, rel: 1.4 }), g, 0.2 + index * 0.05]);
    const bell = mix([ring(4.6, 587.3, BELL), 1], [ring(4.6, 588.1, BELL), 0.6]);
    const sparkles = [];
    for (let k = 0; k < 7; k++) {
      sparkles.push([
        ring(0.8, rnd(2200, 3800), [
          [1, 0.5, 0.22],
          [2.01, 0.15, 0.1],
        ]),
        0.06,
        0.7 + k * 0.15 + rnd(0, 0.06),
      ]);
    }
    const dry = mix(
      [timp(73.4), 0.9],
      [boom, 0.55],
      [cymbal(2.4, 0.6), 0.09],
      ...horns,
      ...voices,
      [bell, 0.16, 0.42],
      ...sparkles,
    );
    return trim(norm(hall(dry, 0.32, 2.0), 0.85));
  },
  // a quest done: a horn's pick-up on A, then a soft drum, a bell and the brass and choir settling on D major below it,
  // in the same hall. About 2 s and a tail.
  quest: () => {
    const pick = [brass(220, 0.42, { att: 0.07, rel: 0.2, bright: 1700 }), 0.42, 0];
    const chord = [
      [146.8, 0.42],
      [220, 0.36],
      [293.7, 0.3],
      [370, 0.22],
    ].map(([f, g]) => [brass(f, 1.9, { att: 0.14, rel: 1.0, bright: 1600 }), g, 0.34]);
    const ah = [
      [293.7, 0.16],
      [440, 0.12],
    ].map(([f, g]) => [choir(f, 1.9, { att: 0.35, rel: 1.0 }), g, 0.38]);
    const dry = mix(
      pick,
      ...chord,
      ...ah,
      [timp(73.4, 2.2), 0.5, 0.33],
      [mix([ring(3.4, 587.3, BELL), 1], [ring(3.4, 588.2, BELL), 0.6]), 0.12, 0.35],
    );
    return trim(norm(hall(dry, 0.3, 1.8), 0.8));
  },
  drum: () =>
    norm(
      mix(
        [
          env(
            osc(0.45, t => 42 + 50 * Math.exp(-t * 14)),
            0.002,
            0.16,
          ),
          1,
        ],
        [env(filt(noise(0.08), 'lp', 400), 0.001, 0.02), 0.5],
      ),
      0.8,
    ),
  thump: () =>
    norm(
      mix(
        [
          env(
            osc(0.7, t => 30 + 60 * Math.exp(-t * 8)),
            0.003,
            0.25,
          ),
          1,
        ],
        [
          env(
            filt(noise(1.0), 'lp', t => 700 * Math.exp(-t * 3) + 100),
            0.004,
            0.3,
          ),
          0.7,
        ],
      ),
      0.9,
    ),
  lightning: () =>
    norm(
      mix(
        [env(filt(noise(0.08), 'hp', 900), 0.0005, 0.02), 1.2],
        [env(filt(noise(0.9), 'lp', 220), 0.02, 0.35), 0.9, 0.03],
        [env(filt(noise(0.2), 'bp', 3200, 2), 0.001, 0.04), 0.5, 0.01],
      ),
      0.9,
    ),
  // the archer's Lightning skills: a crackling zap (a buzz that stutters at mains hum rate, a snap on top), power
  // gathering (a buzz rising in pitch and brightness, crackles through it) and thunder (a crack, then a long low rumble
  // that swells and fades unevenly)
  zap: () => {
    const b = filt(noise(0.24), 'bp', 2600, 1.1);
    for (let index = 0; index < b.length; index++) {
      b[index] *= (Math.sin((TAU * 58 * index) / SR) > -0.2 ? 1 : 0.15) * (Math.random() < 0.985 ? 1 : 0);
    }
    return trim(
      norm(
        mix(
          [env(b, 0.001, 0.07), 1],
          [env(filt(noise(0.03), 'hp', 2400), 0.0004, 0.007), 0.9],
          [env(filt(noise(0.12), 'lp', 400), 0.002, 0.05), 0.35],
        ),
        0.8,
      ),
    );
  },
  charge: () => {
    const d = 0.55;
    const x = saw(d, t => 70 + 240 * (t / d) ** 1.4);
    const y = filt(x, 'bp', t => 500 + 2600 * (t / d), 1.6);
    const c = filt(noise(d), 'hp', 3000);
    for (let index = 0; index < y.length; index++) {
      const t = index / SR;
      const f = Math.min(1, t / (d * 0.85)) * (t > d - 0.04 ? (d - t) / 0.04 : 1);
      y[index] *= f * f;
      c[index] *= f * (Math.random() < 0.02 ? 1 : 0.04);
    }
    return trim(norm(mix([y, 1], [c, 0.7]), 0.7));
  },
  thunder: () => {
    const d = 2.8;
    const r = filt(noise(d), 'lp', t => 90 + 380 * Math.exp(-t * 1.6), 0.8);
    const w = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
    for (let index = 0; index < r.length; index++) {
      const t = index / SR;
      const sw =
        0.55 +
        0.45 * Math.sin(TAU * 2.1 * t + w[0]) * Math.sin(TAU * 0.7 * t + w[1]) +
        0.25 * Math.sin(TAU * 4.3 * t + w[2]);
      r[index] *= Math.max(0.1, sw) * Math.min(1, t / 0.05) * Math.exp(-t / 1.1);
    }
    return trim(
      norm(
        mix(
          [env(filt(noise(0.09), 'hp', 1200), 0.0005, 0.025), 1.1],
          [env(filt(noise(0.35), 'bp', 900, 0.9), 0.002, 0.09), 0.7, 0.01],
          [r, 1.2, 0.03],
          [
            env(
              osc(0.9, t => 34 + 30 * Math.exp(-t * 5)),
              0.005,
              0.35,
            ),
            0.8,
            0.02,
          ],
        ),
        0.9,
      ),
    );
  },
};

// how loud each recording sits in the mix (the files are all levelled to the same peak)
const LEVEL = {
  swing: 0.55,
  hit: 0.75,
  crit: 0.6,
  block: 0.55,
  bow: 0.6,
  arrow: 0.3,
  thunk: 0.6,
  roll: 0.5,
  fire: 0.6,
  frost: 0.55,
  magic: 0.55,
  poison: 0.5,
  rubble: 0.8,
  potion: 0.55,
  warcry: 0.7,
  growl: 0.5,
  howl: 0.5,
  roar: 0.75,
  grunt: 0.5,
  wdeath: 0.55,
  bdeath: 0.7,
  hdeath: 0.6,
  step_stone: 0.28,
  step_grass: 0.3,
  coins: 0.55,
  drop: 0.45,
  rare: 0.6,
  deny: 0.5,
  click: 0.35,
  page: 0.45,
  close: 0.4,
  anvil: 0.7,
  crack: 0.7,
  gull: 0.35,
  levelup: 0.9,
  quest: 0.9,
  drum: 0.8,
  thump: 0.7,
  lightning: 0.8,
  icecast: 0.6,
  freeze: 0.7,
  shatter: 0.65,
  icecrack: 0.6,
  gale: 0.55, // the archer's Frost skills
  zap: 0.5,
  charge: 0.4,
  thunder: 0.85,
}; // the archer's Lightning skills

// opts.main: the Ravenhold theme as the general music (Dark fantasy)
export function makeSound(opts = {}) {
  let ctx = null;
  let ready = false;
  const B = {};
  // two sliders that don't touch each other: fx scales the effects and the ambience, music only the music; nothing
  // above them both any more (master stays 1). An older save's master becomes its effects level.
  const vol = { master: 1, fx: 0.8, music: 0.35, sfx: 0.9, amb: 0.7 };
  try {
    const s = JSON.parse(localStorage.getItem('rh-sound') || '{}');
    if (s.fx == null && s.master != null) s.fx = s.master;
    delete s.master;
    Object.assign(vol, s);
  } catch {}
  const bus = {};
  let locate = () => [0, 0];
  const scene = { zone: 'town', inTown: true, night: 0, boss: false };
  const lastAt = {};
  const playing = {};
  let voices = 0;
  const beds = {};

  // fetch and decode the effects (a few at a time); then the beds can start
  async function load() {
    let index;
    try {
      index = await (await fetch('/sfx/index.json')).json();
    } catch {
      return;
    }
    const jobs = [];
    for (const [key, value] of Object.entries(index.fx)) {
      for (let index = 1; index <= value; index++) {
        jobs.push([key, `/sfx/${key}_${index}.ogg`]);
      }
    }
    const one = async ([k, url]) => {
      try {
        const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
        (B[k] ||= []).push(buf);
      } catch (error) {
        console.warn('sound', url, error?.message);
      }
    };
    for (let index = 0; index < jobs.length; index += 6) {
      await Promise.all(jobs.slice(index, index + 6).map(one));
    }
    // one at a time, so the page keeps drawing between them (the fanfares take 0.1-0.2 s each)
    for (const [key, value] of Object.entries(MADE)) {
      await new Promise(r => setTimeout(r, 0));
      const x = value();
      const buffer = ctx.createBuffer(1, x.length, SR);
      buffer.copyToChannel(x, 0);
      B[key] = [buffer];
    }
    for (const name of index.beds) {
      beds[name] = makeBed(name);
    }
    // our own tracks (Dark fantasy): Greyhaven in the town's streets, Ravenhold in the wilds and on the glacier; the
    // inn tune stays indoors, the cave piece in dungeons. mp3s, streamed like the other beds
    if (opts.main) {
      for (const [key, [url]] of Object.entries(OWN_MUSIC)) {
        beds[key] = makeBed(key, url);
      }
    }
    ready = true;
  }
  function impulse(len, decay) {
    const n = Math.floor(len * ctx.sampleRate);
    const buffer = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const channelData = buffer.getChannelData(c);
      for (let index = 0; index < n; index++) {
        channelData[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / n, decay);
      }
    }
    return buffer;
  }

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
      for (const bed of Object.values(beds)) {
        if (bed.want > 0.001 && bed.el.paused) bed.el.play().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const g = (to, v = 1) => {
      const gain = ctx.createGain();
      gain.gain.value = v;
      gain.connect(to);
      return gain;
    };
    bus.master = g(ctx.destination, vol.master);
    bus.comp = ctx.createDynamicsCompressor();
    bus.comp.threshold.value = -12;
    bus.comp.ratio.value = 4;
    bus.comp.connect(bus.master);
    bus.sfx = g(bus.comp, vol.sfx * vol.fx);
    bus.amb = g(bus.comp, vol.amb * vol.fx);
    bus.music = g(bus.comp, vol.music);
    // echo: one convolver per kind of place, fed by sends whose level follows where you are
    bus.send = {};
    for (const [k, len, dec, wet] of [
      ['cave', 2.8, 2.2, 0.5],
      ['hall', 1.0, 3, 0.3],
      ['open', 0.6, 4, 0.1],
    ]) {
      const convolver = ctx.createConvolver();
      convolver.buffer = impulse(len, dec);
      convolver.connect(g(bus.comp, wet));
      bus.send[k] = g(convolver, 0);
      bus.sfx.connect(bus.send[k]);
    }
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) {
        ctx.suspend();
        for (const bed of Object.values(beds)) {
          bed.el.pause();
        }
      } else {
        ctx.resume();
        for (const bed of Object.values(beds)) {
          if (bed.want > 0.001) bed.el.play().catch(() => {});
        }
      }
    });
    load();
  }

  function voice(name, out, { gain = 1, pan = 0, rate = 1, at = 0 } = {}) {
    if (!ready || !B[name]) return;
    const now = ctx.currentTime;
    const when = now + at;
    const gap = name.startsWith('step') ? 0.05 : 0.035;
    if (Math.abs(when - (lastAt[name] ?? -9)) < gap || (playing[name] || 0) >= 4 || voices >= 28) {
      return;
    }
    lastAt[name] = when;
    playing[name] = (playing[name] || 0) + 1;
    voices++;
    const list = B[name];
    const src = ctx.createBufferSource();
    src.buffer = list[Math.floor(Math.random() * list.length)];
    src.playbackRate.value = rate * rnd(0.95, 1.05);
    const gn = ctx.createGain();
    gn.gain.value = gain * (LEVEL[name] ?? 0.6);
    const stereoPanner = ctx.createStereoPanner();
    stereoPanner.pan.value = pan;
    src.connect(gn).connect(stereoPanner).connect(out);
    src.onended = () => {
      playing[name]--;
      voices--;
      src.disconnect();
      gn.disconnect();
      stereoPanner.disconnect();
    };
    src.start(when);
  }

  // ---------------------------------------------------------------- beds: ambience and music, streamed
  function makeBed(name, url = `/sfx/${name}.ogg`) {
    const audio = new Audio(url);
    audio.loop = true;
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    const src = ctx.createMediaElementSource(audio);
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(name.startsWith('mus') ? bus.music : bus.amb);
    return { el: audio, g: gain, want: 0, quiet: 0 };
  }
  function bed(name, target) {
    const b = beds[name];
    if (!b) return;
    b.want = target;
    b.g.gain.setTargetAtTime(target, ctx.currentTime, name.startsWith('mus') ? 2.5 : 1.2);
    if (target > 0.001) {
      b.quiet = 0;
      if (b.el.paused && !document.hidden) b.el.play().catch(() => {});
    } else if (!b.el.paused && ++b.quiet > 32) b.el.pause(); // faded out for ~8 s: stop streaming it
  }
  // wildPick: which of the wilds' two day tracks is playing; wildNight: the night track's turn
  let oneT = 3;
  let drumT = 0;
  let acc = 0;
  let wildPick = 'mus_main';
  let wildNight = false;
  function tick(dt) {
    const z = scene.zone;
    const night = scene.night;
    const town = z === 'town' && scene.inTown;
    const wild = z === 'town' && !scene.inTown;
    const day = 1 - night;
    const currentTime = ctx.currentTime;
    bus.send.cave.gain.setTargetAtTime(z === 'cave' ? 0.6 : 0, currentTime, 0.3);
    bus.send.hall.gain.setTargetAtTime(
      z === 'tavern' ? 0.5 : z === 'farm' ? 0.3 : z === 'market' ? 0.45 : 0,
      currentTime,
      0.3,
    );
    bus.send.open.gain.setTargetAtTime(z === 'town' || z === 'glacier' ? 0.4 : 0, currentTime, 0.3);
    bed('amb_birds', z === 'town' ? (town ? 0.35 : 0.55) * day * day : 0);
    // the glacier: a cold wind that never drops
    bed('amb_wind', z === 'town' ? (wild ? 0.45 : 0.18) * (1 + 0.4 * night) : z === 'glacier' ? 0.75 : 0);
    bed('amb_crickets', z === 'town' ? 0.5 * Math.max(0, night * 1.4 - 0.4) : 0);
    bed('amb_cave', z === 'cave' ? 0.8 : 0);
    bed('amb_fire', z === 'tavern' ? 0.55 : z === 'farm' || z === 'market' ? 0.35 : 0);
    let mk;
    if (z === 'cave') {
      if (beds.mus_deep) {
        mk = 'mus_deep';
      } else {
        mk = 'mus_cave';
      }
    } else if (beds.mus_ice && z === 'glacier') {
      mk = 'mus_ice';
    } else if (beds.mus_grey && town) {
      mk = 'mus_grey';
    } else if (beds.mus_main && (z === 'town' || z === 'glacier')) {
      mk = 'mus_main';
    } else if (wild || z === 'glacier') {
      mk = 'mus_wilds';
    } else {
      mk = 'mus_town';
    }
    // the wilds take turns: 4 s before Ravenhold or Lone Path ends, the other starts from the top and the two
    // cross-fade; back from the town, the one that was playing goes on. The glacier keeps Ravenhold alone.
    if (mk === 'mus_main' && wild && beds.mus_lone) {
      const cur = beds[wildPick];
      const duration = cur.el.duration;
      if (cur.want > 0.001 && duration > 10 && cur.el.currentTime > duration - 4) {
        wildPick = wildPick === 'mus_main' ? 'mus_lone' : 'mus_main';
        beds[wildPick].el.currentTime = 0;
      }
      mk = wildPick;
      // by night the wilds have their own track, looping; dusk past 0.6 brings it in, dawn under 0.4 takes it out (the
      // gap keeps it from flicking), and the day track picks up where it stopped
      if (beds.mus_night) {
        if (night > 0.6 && !wildNight) {
          wildNight = true;
          if (beds.mus_night.want < 0.001) beds.mus_night.el.currentTime = 0;
        } else if (night < 0.4) wildNight = false;
        if (wildNight) mk = 'mus_night';
      }
    }
    // (0.8 / 0.55 until)
    for (const k of [
      'mus_town',
      'mus_wilds',
      'mus_cave',
      'mus_main',
      'mus_grey',
      'mus_lone',
      'mus_night',
      'mus_ice',
      'mus_deep',
    ]) {
      bed(k, k === mk ? (scene.boss ? 1.2 : 0.9) * (OWN_MUSIC[k]?.[1] ?? 1) : 0);
    }
    // now and then: gulls over the town by day, a far-off howl in the wilds at night
    if ((oneT -= dt) <= 0) {
      oneT = rnd(5, 12);
      if (town && night < 0.5 && Math.random() < 0.6) {
        voice('gull', bus.amb, { gain: rnd(0.5, 1), pan: rnd(-0.8, 0.8), rate: rnd(0.9, 1.1) });
      } else if (wild && night > 0.6 && Math.random() < 0.3) {
        voice('howl', bus.amb, { gain: rnd(0.25, 0.45), pan: rnd(-0.8, 0.8), rate: rnd(0.85, 1) });
      }
    }
    // drums under the boss fight
    if (scene.boss && (drumT -= dt) <= 0) {
      drumT = 1.5;
      voice('drum', bus.music, { gain: 0.6 });
      voice('drum', bus.music, { gain: 0.4, at: 0.375, rate: 1.2 });
      voice('drum', bus.music, { gain: 0.5, at: 0.75 });
    }
  }

  const save = () => {
    try {
      localStorage.setItem('rh-sound', JSON.stringify(vol));
    } catch {}
  };
  return {
    unlock,
    get ready() {
      return ready;
    },
    get ctx() {
      return ctx;
    },
    get bus() {
      return bus;
    },
    get voices() {
      return voices;
    },
    get beds() {
      return beds;
    }, // for tests and debugging
    vol,
    setVolume(k, v) {
      vol[k] = v;
      save();
      if (!ctx) return;
      const set = (b, x) => bus[b]?.gain.setTargetAtTime(x, ctx.currentTime, 0.05);
      if (k === 'fx') {
        set('sfx', vol.sfx * v);
        set('amb', vol.amb * v);
      } else {
        set(k, v);
      }
    },
    setLocator(fn) {
      locate = fn;
    }, // main.js: where a world point is, as [pan -1..1, distance from the camera's focus in m]
    setScene(s) {
      Object.assign(scene, s);
    },
    tick(dt) {
      if (!ctx || !ready) return;
      acc += dt;
      if (acc >= 0.25) {
        tick(acc);
        acc = 0;
      }
    },
    // a sound in the world: quieter with distance (silent beyond `far` m) and panned by where it is on screen
    play(name, p, o = {}) {
      if (!ready) return;
      let gain = o.gain ?? 1;
      let pan = 0;
      if (p) {
        const [px, d] = locate(p.x, p.z);
        const far = o.far || 30;
        if (d > far) return;
        gain *= Math.pow(1 - d / far, 1.4);
        pan = Math.max(-0.85, Math.min(0.85, px));
      }
      voice(name, bus.sfx, { gain, pan, rate: o.rate || 1, at: o.at || 0 });
    },
    ui(name, o = {}) {
      if (ready) voice(name, bus.sfx, { gain: o.gain ?? 1, rate: o.rate || 1 });
    },
  };
}
