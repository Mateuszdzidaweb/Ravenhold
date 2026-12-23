// What every figure of one model shares, made once: its clips, and its closed hands.
import { createClipCutter } from './clips.js';
import { closeHands } from './closed-hands.js';

const prepared = new WeakMap();

// `steady`: keeps the clips that travel in place (given all of them by name). `fists`: see closeHands.
export function prepareModel(model, { steady, fists }) {
  if (!prepared.has(model)) {
    const sources = Object.fromEntries(model.gltf.animations.map(clip => [clip.name, clip]));
    steady(sources);
    prepared.set(model, { sources, cutClip: createClipCutter(sources), hands: closeHands(model, fists) });
  }
  return prepared.get(model);
}
