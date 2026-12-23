// The game's sound: the effects (sound/effects.js), and the ambience and music of the place you are in. Most are
// recordings in public/sfx/, prepared by tools/blender_sfx.py, with their sources in CREDITS.md there; the fanfares,
// the drums and lightning are made in code (sound/made/).
import { createAmbience } from './sound/ambience.js';
import { createEffects, loadTakes } from './sound/effects.js';
import { createMixer } from './sound/mixer.js';
import { createMusic } from './sound/music.js';
import { createStreams } from './sound/streams.js';
import { loadVolumes, saveVolumes } from './sound/volumes.js';

const UPDATE_EVERY = 0.25; // seconds between changes of the ambience and the music
const HEARING_DISTANCE = 30; // metres
const WIDEST_PAN = 0.85;

// `main`: whether to play Dark fantasy's own music.
export function makeSound({ main: hasOwnMusic = false } = {}) {
  const vol = loadVolumes();
  const scene = { zone: 'town', inTown: true, night: 0, boss: false };
  let locate = () => [0, 0];
  let mixer = null; // from the first click or key on
  let place = null; // once everything has loaded: { effects, streams, ambience, music }
  let sinceUpdate = 0;

  async function start() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const context = new Context();
    mixer = createMixer(context, vol);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        context.suspend();
        place?.streams.pauseAll();
      } else {
        resume();
      }
    });
    place = await loadPlace(mixer, hasOwnMusic);
  }

  function resume() {
    if (document.hidden) return;
    if (mixer.context.state !== 'running') mixer.context.resume();
    place?.streams.resumeAll();
  }

  return {
    vol,
    // On a click or a key press, as browsers allow no sound before one.
    unlock() {
      if (mixer) resume();
      else start();
    },
    // `kind`: 'fx', 'music' or 'voice'.
    setVolume(kind, volume) {
      vol[kind] = volume;
      saveVolumes(vol);
      mixer?.applyVolumes();
    },
    // `locator(x, z)`: where a place in the world is heard, as [-1 left to 1 right, metres away].
    setLocator(locator) {
      locate = locator;
    },
    // Where you are: { zone, inTown, night (0 to 1), boss }.
    setScene(changes) {
      Object.assign(scene, changes);
    },
    // Every frame.
    tick(dt) {
      if (!place) return;
      sinceUpdate += dt;
      if (sinceUpdate < UPDATE_EVERY) return;
      place.music.update(scene);
      place.ambience.update(sinceUpdate, scene);
      sinceUpdate = 0;
    },
    // A sound in the world, quieter with distance and silent beyond `far` metres; without a `position`, close by.
    // `gain`, `rate` and `at`: see sound/effects.js.
    play(name, position, { far = HEARING_DISTANCE, gain = 1, rate, at } = {}) {
      if (!place) return;
      if (!position) {
        place.effects.play(name, mixer.effects, { gain, rate, at });
        return;
      }
      const [side, distance] = locate(position.x, position.z);
      if (distance > far) return;
      const pan = Math.max(-WIDEST_PAN, Math.min(WIDEST_PAN, side));
      const nearness = Math.pow(1 - distance / far, 1.4);
      place.effects.play(name, mixer.effects, { gain: gain * nearness, pan, rate, at });
    },
    // A sound of the windows and buttons.
    ui(name, { gain, rate } = {}) {
      place?.effects.play(name, mixer.effects, { gain, rate });
    },
  };
}

// Null if the list of recordings can't be read: the game is then silent.
async function loadPlace(mixer, hasOwnMusic) {
  const { context } = mixer;
  let recordings;
  try {
    recordings = await (await fetch('/sfx/index.json')).json();
  } catch {
    return null;
  }
  const effects = createEffects(context, await loadTakes(context, recordings.fx));
  const streams = createStreams(context);
  return {
    effects,
    streams,
    ambience: createAmbience({ mixer, streams, effects }),
    music: createMusic({ streams, output: mixer.music, hasOwnMusic }),
  };
}
