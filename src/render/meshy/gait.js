// Whether he stands, walks or runs, and his footsteps.
const PACE_CATCH_UP = 10; // how fast his pace follows the game's, per second
// Metres a second. Each switch has a margin, so that a speed near one doesn't flip him between two gaits.
const START_WALKING = 0.5;
const STOP_WALKING = 0.3;
const START_RUNNING = 1.9;
const STOP_RUNNING = 1.5;
// Metres a second the clips cover as recorded, measured from the planted foot; and how far they may be slowed and
// hurried.
const WALK = { pace: 1.1, slowest: 0.6, fastest: 2.2 };
export const RUN_PACE = 3.5;
const RUN = { pace: RUN_PACE, slowest: 0.55, fastest: 1.6 };

// `loops`: see createLoops. `walks`: the names of the loops he may walk with.
export function createGait(loops, walks) {
  const walkActions = walks.map(name => loops.actions[name]);
  const runActions = [loops.actions.run];
  let lastStep = null;

  const gait = {
    name: 'idle',
    speed: 0, // metres a second

    follow(seconds, groundSpeed) {
      gait.speed += (groundSpeed - gait.speed) * Math.min(1, seconds * PACE_CATCH_UP);
    },

    change() {
      gait.name = nextGait(gait.name, gait.speed);
    },

    // Fits the walk or the run to the ground, and tells `onStep` of each footstep: 0 or 1 for which foot.
    step(onStep) {
      if (gait.name === 'idle') return;
      const isRunning = gait.name === 'run';
      const { pace, slowest, fastest } = isRunning ? RUN : WALK;
      const rate = Math.max(slowest, Math.min(fastest, gait.speed / pace));
      for (const action of isRunning ? runActions : walkActions) action.timeScale = rate;
      if (!onStep) return;
      const { time } = loops.shown;
      const step = Math.floor((time / loops.shown.getClip().duration) * 2);
      if (step === lastStep) return;
      lastStep = step;
      onStep(step & 1);
    },
  };
  return gait;
}

function nextGait(gait, speed) {
  if (gait === 'run') return speed < STOP_RUNNING ? 'walk' : 'run';
  if (speed > START_RUNNING) return 'run';
  if (gait === 'walk') return speed < STOP_WALKING ? 'idle' : 'walk';
  return speed > START_WALKING ? 'walk' : 'idle';
}
