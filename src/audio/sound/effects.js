// The short sounds: loaded into memory once, and played from there.
import { randomBetween } from '../../render/random.js';
import { DEFAULT_LEVEL, LEVELS } from './levels.js';
import { makeDrum, makeCharge, makeLightning, makeThump, makeThunder, makeZap } from './made/drums-and-lightning.js';
import { makeLevelUp, makeQuestDone } from './made/fanfares.js';
import { SAMPLE_RATE } from './made/signal.js';

// The rest are recordings.
const MADE_IN_CODE = {
  levelup: makeLevelUp,
  quest: makeQuestDone,
  drum: makeDrum,
  thump: makeThump,
  lightning: makeLightning,
  zap: makeZap,
  charge: makeCharge,
  thunder: makeThunder,
};

const DOWNLOADS_AT_ONCE = 6;
const MOST_AT_ONCE = 28;
const MOST_OF_ONE = 4;
// Seconds before the same sound can start again: two together are only a louder one.
const GAP = 0.035;
const STEP_GAP = 0.05;

// `counts`: how many takes each recording has, by name. Gives every sound's takes, by name.
export async function loadTakes(context, counts) {
  const takes = {};
  const files = Object.entries(counts).flatMap(([name, count]) => {
    return Array.from({ length: count }, (_, index) => ({ name, url: `/sfx/${name}_${index + 1}.ogg` }));
  });
  for (let index = 0; index < files.length; index += DOWNLOADS_AT_ONCE) {
    await Promise.all(files.slice(index, index + DOWNLOADS_AT_ONCE).map(file => loadTake(context, takes, file)));
  }
  for (const [name, make] of Object.entries(MADE_IN_CODE)) {
    // the page can draw in between, as a fanfare takes up to a fifth of a second
    await new Promise(resolve => setTimeout(resolve, 0));
    const samples = make();
    const buffer = context.createBuffer(1, samples.length, SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    takes[name] = [buffer];
  }
  return takes;
}

async function loadTake(context, takes, { name, url }) {
  try {
    const file = await (await fetch(url)).arrayBuffer();
    const buffer = await context.decodeAudioData(file);
    takes[name] ||= [];
    takes[name].push(buffer);
  } catch (error) {
    console.warn('sound', url, error?.message);
  }
}

export function createEffects(context, takes) {
  const lastStarts = {}; // by name, in the context's seconds
  const playing = {}; // how many of each
  let playingCount = 0;

  function canPlay(name, start) {
    if (!takes[name] || playingCount >= MOST_AT_ONCE || (playing[name] ?? 0) >= MOST_OF_ONE) return false;
    const gap = name.startsWith('step') ? STEP_GAP : GAP;
    return !(name in lastStarts) || Math.abs(start - lastStarts[name]) >= gap;
  }

  return {
    // To `output`, one of the mixer's levels. `pan`: -1 left to 1 right. `at`: seconds from now. `rate`: 2 is twice as
    // fast and an octave up; it always varies a little, so that no two sound the same.
    play(name, output, { gain = 1, pan = 0, rate = 1, at = 0 } = {}) {
      const start = context.currentTime + at;
      if (!canPlay(name, start)) return;
      lastStarts[name] = start;
      playing[name] = (playing[name] ?? 0) + 1;
      playingCount++;

      const source = context.createBufferSource();
      source.buffer = takes[name][Math.floor(Math.random() * takes[name].length)];
      source.playbackRate.value = rate * randomBetween(0.95, 1.05);
      const level = context.createGain();
      level.gain.value = gain * (LEVELS[name] ?? DEFAULT_LEVEL);
      const panner = context.createStereoPanner();
      panner.pan.value = pan;
      source.connect(level).connect(panner).connect(output);
      source.onended = () => {
        playing[name]--;
        playingCount--;
        for (const node of [source, level, panner]) node.disconnect();
      };
      source.start(start);
    },
  };
}
