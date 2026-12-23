// What a place sounds like: its birds, wind or fire, its echo, a gull or a wolf now and then, and the drums of a boss
// fight.
import { randomBetween } from '../../render/random.js';

const FADE = 1.2; // seconds
const LAYERS = ['amb_birds', 'amb_wind', 'amb_crickets', 'amb_cave', 'amb_fire'];

const ECHOES = {
  cave: { cave: 0.6 },
  tavern: { hall: 0.5 },
  market: { hall: 0.45 },
  farm: { hall: 0.3 },
  town: { open: 0.4 },
  glacier: { open: 0.4 },
};

// Outside the town map, where the hour makes no difference.
const STEADY_LAYERS = {
  cave: { amb_cave: 0.8 },
  glacier: { amb_wind: 0.75 },
  tavern: { amb_fire: 0.55 },
  market: { amb_fire: 0.35 },
  farm: { amb_fire: 0.35 },
};

const DRUM_BAR = 1.5; // seconds

export function createAmbience({ mixer, streams, effects }) {
  let nextCall = 3; // seconds to the next chance of a gull or a wolf
  let nextDrums = 0;
  for (const name of LAYERS) {
    streams.add(name, `/sfx/${name}.ogg`, { output: mixer.ambience, fade: FADE });
  }

  function updateCalls(dt, scene) {
    nextCall -= dt;
    if (nextCall > 0) return;
    nextCall = randomBetween(5, 12);
    if (scene.zone !== 'town') return;
    if (scene.inTown && scene.night < 0.5 && Math.random() < 0.6) {
      call('gull', { gain: [0.5, 1], rate: [0.9, 1.1] });
    } else if (!scene.inTown && scene.night > 0.6 && Math.random() < 0.3) {
      call('howl', { gain: [0.25, 0.45], rate: [0.85, 1] });
    }
  }

  // From anywhere, nearer or farther off.
  function call(name, { gain, rate }) {
    effects.play(name, mixer.ambience, {
      gain: randomBetween(...gain),
      pan: randomBetween(-0.8, 0.8),
      rate: randomBetween(...rate),
    });
  }

  function updateBossDrums(dt, scene) {
    if (!scene.boss) return;
    nextDrums -= dt;
    if (nextDrums > 0) return;
    nextDrums = DRUM_BAR;
    effects.play('drum', mixer.music, { gain: 0.6 });
    effects.play('drum', mixer.music, { gain: 0.4, at: DRUM_BAR / 4, rate: 1.2 });
    effects.play('drum', mixer.music, { gain: 0.5, at: DRUM_BAR / 2 });
  }

  return {
    update(dt, scene) {
      mixer.setEchoes(ECHOES[scene.zone] ?? {});
      const levels = scene.zone === 'town' ? getOpenAirLayers(scene) : (STEADY_LAYERS[scene.zone] ?? {});
      for (const name of LAYERS) {
        streams.setLevel(name, levels[name] ?? 0);
      }
      updateCalls(dt, scene);
      updateBossDrums(dt, scene);
    },
  };
}

// The streets are quieter than the wilds. Birds by day, crickets by night, and more wind then.
function getOpenAirLayers({ inTown, night }) {
  const day = 1 - night;
  return {
    amb_birds: (inTown ? 0.35 : 0.55) * day * day,
    amb_wind: (inTown ? 0.18 : 0.45) * (1 + 0.4 * night),
    amb_crickets: 0.5 * Math.max(0, night * 1.4 - 0.4),
  };
}
