// Where every sound goes on its way out: the effects, the ambience and the music each have their own level, the effects
// also echo, and all of it goes through a compressor that keeps loud moments from distorting.
const EFFECTS_LEVEL = 0.9;
const AMBIENCE_LEVEL = 0.7;

// `seconds` long; the higher `fading`, the sooner it dies away; `level` is how loud it comes back.
const ECHOES = {
  cave: { seconds: 2.8, fading: 2.2, level: 0.5 },
  hall: { seconds: 1, fading: 3, level: 0.3 },
  open: { seconds: 0.6, fading: 4, level: 0.1 },
};

export function createMixer(context, volumes) {
  const output = context.createDynamicsCompressor();
  output.threshold.value = -12; // dB
  output.ratio.value = 4;
  output.connect(context.destination);

  const effects = createLevel(context, output, EFFECTS_LEVEL * volumes.fx);
  const ambience = createLevel(context, output, AMBIENCE_LEVEL * volumes.fx);
  const music = createLevel(context, output, volumes.music);

  // how much of the effects each echo gets
  const echoes = {};
  for (const [name, { seconds, fading, level }] of Object.entries(ECHOES)) {
    const echo = context.createConvolver();
    echo.buffer = createEchoShape(context, seconds, fading);
    echo.connect(createLevel(context, output, level));
    echoes[name] = createLevel(context, echo, 0);
    effects.connect(echoes[name]);
  }

  const change = (node, level, seconds) => node.gain.setTargetAtTime(level, context.currentTime, seconds);

  return {
    context,
    effects,
    ambience,
    music,
    applyVolumes() {
      change(effects, EFFECTS_LEVEL * volumes.fx, 0.05);
      change(ambience, AMBIENCE_LEVEL * volumes.fx, 0.05);
      change(music, volumes.music, 0.05);
    },
    // `levels`: how strong each echo is here, by name; the others fall silent.
    setEchoes(levels) {
      for (const [name, node] of Object.entries(echoes)) {
        change(node, levels[name] ?? 0, 0.3);
      }
    },
  };
}

function createLevel(context, output, level) {
  const node = context.createGain();
  node.gain.value = level;
  node.connect(output);
  return node;
}

// Noise dying away, in both ears: what the echo of a single click would be.
function createEchoShape(context, seconds, fading) {
  const length = Math.floor(seconds * context.sampleRate);
  const buffer = context.createBuffer(2, length, context.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let index = 0; index < length; index++) {
      samples[index] = (Math.random() * 2 - 1) * Math.pow(1 - index / length, fading);
    }
  }
  return buffer;
}
