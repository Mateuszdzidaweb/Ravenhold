// The building blocks of the sounds made in code. A sound is a Float32Array of samples; most of these make one from a
// length in seconds, or change the one they are given. A frequency (Hz) can be a function of the time in seconds.

export const SAMPLE_RATE = 44100;
export const TURN = Math.PI * 2;

export const createSilence = seconds => new Float32Array(Math.max(1, Math.ceil(seconds * SAMPLE_RATE)));

export function makeNoise(seconds) {
  const samples = createSilence(seconds);
  for (let index = 0; index < samples.length; index++) {
    samples[index] = Math.random() * 2 - 1;
  }
  return samples;
}

export function makeTone(seconds, frequencyAt) {
  const samples = createSilence(seconds);
  let phase = 0; // turns
  for (let index = 0; index < samples.length; index++) {
    phase += frequencyAt(index / SAMPLE_RATE) / SAMPLE_RATE;
    samples[index] = Math.sin(TURN * (phase - Math.floor(phase)));
  }
  return samples;
}

// A buzzing sawtooth, the raw tone of the brass and the choir. Its jumps are rounded off (polyBLEP), as a sharp one
// whistles.
export function makeSaw(seconds, frequencyAt) {
  const samples = createSilence(seconds);
  let phase = Math.random();
  for (let index = 0; index < samples.length; index++) {
    const step = frequencyAt(index / SAMPLE_RATE) / SAMPLE_RATE;
    phase += step;
    if (phase >= 1) phase -= 1;
    samples[index] = 2 * phase - 1 - getJumpRounding(phase, step);
  }
  return samples;
}

function getJumpRounding(phase, step) {
  if (phase < step) {
    const after = phase / step;
    return after + after - after * after - 1;
  }
  if (phase > 1 - step) {
    const before = (phase - 1) / step;
    return before * before + before + before + 1;
  }
  return 0;
}

// Struck metal: `partials` are [times the frequency, loudness, seconds to die away].
export function makeRing(seconds, frequency, partials) {
  const samples = createSilence(seconds);
  for (const [ratio, loudness, decay] of partials) {
    const step = (TURN * frequency * ratio) / SAMPLE_RATE;
    for (let index = 0; index < samples.length; index++) {
      samples[index] += loudness * Math.sin(step * index) * Math.exp(-index / SAMPLE_RATE / decay);
    }
  }
  return samples;
}

// Rises over `attack` seconds, then dies away, by about two thirds every `decay` seconds.
export function strike(samples, attack, decay) {
  for (let index = 0; index < samples.length; index++) {
    const time = index / SAMPLE_RATE;
    samples[index] *= time < attack ? time / attack : Math.exp(-(time - attack) / decay);
  }
  return samples;
}

const FILTER_UPDATE = 32; // samples between changes of a moving filter

// Keeps what is under the frequency ('low'), over it ('high') or round it ('band'). `sharpness` is the filter's Q.
export function filter(samples, kind, frequency, sharpness = 0.7) {
  const filtered = new Float32Array(samples.length);
  const isMoving = typeof frequency === 'function';
  let weights = getFilterWeights(kind, isMoving ? frequency(0) : frequency, sharpness);
  let in1 = 0;
  let in2 = 0;
  let out1 = 0;
  let out2 = 0;
  for (let index = 0; index < samples.length; index++) {
    if (isMoving && index % FILTER_UPDATE === 0) {
      weights = getFilterWeights(kind, frequency(index / SAMPLE_RATE), sharpness);
    }
    const { b0, b1, b2, a1, a2 } = weights;
    const out = b0 * samples[index] + b1 * in1 + b2 * in2 - a1 * out1 - a2 * out2;
    in2 = in1;
    in1 = samples[index];
    out2 = out1;
    out1 = out;
    filtered[index] = out;
  }
  return filtered;
}

// The usual two-pole filter's (a "biquad"), by the names its textbook formula has.
function getFilterWeights(kind, frequency, sharpness) {
  const angle = (TURN * Math.min(Math.max(frequency, 10), SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
  const cosine = Math.cos(angle);
  const alpha = Math.sin(angle) / (2 * sharpness);
  const a0 = 1 + alpha;
  const [b0, b1, b2] = getInputWeights(kind, cosine, alpha);
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: (-2 * cosine) / a0, a2: (1 - alpha) / a0 };
}

function getInputWeights(kind, cosine, alpha) {
  if (kind === 'low') return [(1 - cosine) / 2, 1 - cosine, (1 - cosine) / 2];
  if (kind === 'high') return [(1 + cosine) / 2, -(1 + cosine), (1 + cosine) / 2];
  return [alpha, 0, -alpha];
}

const PART_FADE = 0.025; // seconds

// Parts together: [samples, loudness, seconds in]. Each part's end fades out, so that a ring or a drum cut off before
// it has died away doesn't click.
export function mix(...parts) {
  const starts = parts.map(([, , start = 0]) => Math.round(start * SAMPLE_RATE));
  const mixed = new Float32Array(Math.max(...parts.map(([samples], index) => samples.length + starts[index])));
  parts.forEach(([samples, loudness = 1], part) => {
    const fadeLength = Math.min(samples.length, Math.round(PART_FADE * SAMPLE_RATE));
    const fadeStart = samples.length - fadeLength;
    for (let index = 0; index < samples.length; index++) {
      const fade = index < fadeStart ? 1 : (samples.length - index) / fadeLength;
      mixed[index + starts[part]] += samples[index] * loudness * fade;
    }
  });
  return mixed;
}

// As loud as can be at its loudest: `peak` of 1.
export function setPeak(samples, peak) {
  let loudest = 0;
  for (const sample of samples) {
    loudest = Math.max(loudest, Math.abs(sample));
  }
  if (loudest === 0) return samples;
  for (let index = 0; index < samples.length; index++) {
    samples[index] *= peak / loudest;
  }
  return samples;
}

const SILENT = 0.002;
const END_FADE = 441; // samples, 10 ms

// Without its near-silent end. For a sound whose peak is set.
export function trimEnd(samples) {
  let length = samples.length;
  while (length > 1 && Math.abs(samples[length - 1]) < SILENT) {
    length--;
  }
  const trimmed = samples.slice(0, length);
  const fadeLength = Math.min(length, END_FADE);
  for (let index = 0; index < fadeLength; index++) {
    trimmed[length - 1 - index] *= index / fadeLength;
  }
  return trimmed;
}
