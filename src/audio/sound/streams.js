// The long sounds, music and ambience: looped and streamed from their files, as in memory they would take hundreds of
// megabytes. Each fades to the level it is given, and stops streaming once it has been silent for a while.
const HEARD = 0.001;
const UPDATES_BEFORE_STOP = 32; // at four a second, about 8 seconds: well after the longest fade

export function createStreams(context) {
  const streams = {};

  // While the page is hidden everything is silent (sound.js).
  const start = stream => {
    if (stream.element.paused && !document.hidden) stream.element.play().catch(() => {});
  };

  return {
    // `fade`: about how fast it changes level, in seconds.
    add(name, url, { output, fade }) {
      const element = new Audio(url);
      element.loop = true;
      element.preload = 'auto';
      element.crossOrigin = 'anonymous';
      const node = context.createGain();
      node.gain.value = 0;
      context.createMediaElementSource(element).connect(node).connect(output);
      streams[name] = { element, node, fade, level: 0, silentUpdates: 0 };
    },
    // Called for each of them at every update of the ambience.
    setLevel(name, level) {
      const stream = streams[name];
      if (!stream) return;
      stream.level = level;
      stream.node.gain.setTargetAtTime(level, context.currentTime, stream.fade);
      if (level > HEARD) {
        stream.silentUpdates = 0;
        start(stream);
      } else if (!stream.element.paused) {
        stream.silentUpdates++;
        if (stream.silentUpdates > UPDATES_BEFORE_STOP) stream.element.pause();
      }
    },
    isHeard: name => streams[name].level > HEARD,
    // Seconds to its end; endless until its length is known.
    getTimeLeft(name) {
      const { duration, currentTime } = streams[name].element;
      return duration > 0 ? duration - currentTime : Infinity;
    },
    rewind(name) {
      streams[name].element.currentTime = 0;
    },
    pauseAll() {
      for (const { element } of Object.values(streams)) element.pause();
    },
    resumeAll() {
      for (const stream of Object.values(streams)) {
        if (stream.level > HEARD) start(stream);
      }
    },
  };
}
