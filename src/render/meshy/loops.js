// The clips that run beneath his moves: standing, walking, running, and lying dead. One shows at a time.
import * as THREE from 'three';

const FADE_SECONDS = 0.22;
const FALL_SECONDS = 0.12;

// `clips`: by name, with at least `idle` and `death`.
export function createLoops(mixer, clips) {
  const actions = {};
  for (const [name, clip] of Object.entries(clips)) actions[name] = mixer.clipAction(clip);
  actions.death.setLoop(THREE.LoopOnce, 1);
  actions.death.clampWhenFinished = true;

  const loops = {
    actions,
    shown: null,

    show(name, seconds = FADE_SECONDS) {
      const next = actions[name];
      if (next === loops.shown) return;
      next.reset().setEffectiveWeight(1).fadeIn(seconds).play();
      loops.shown?.fadeOut(seconds);
      loops.shown = next;
    },

    fall() {
      loops.show('death', FALL_SECONDS);
    },

    rise() {
      actions.death.stop();
      loops.shown = null;
      loops.show('idle');
    },
  };
  loops.show('idle');
  return loops;
}
