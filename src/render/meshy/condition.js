// How he is: in a fight, dead, sitting, lifted off the ground. The game reads and sets these through the figure.
const FIGHT_SECONDS = 4; // he stays on guard this long after a blow or a hit
const LONGEST_FRAME = 0.05; // seconds; a longer one is played as this
const SHORTEST_FRAME = 1e-4;

export const createCondition = () => ({ combat: 0, dead: false, lift: 0, sit: false });

export function startFighting(state) {
  state.combat = FIGHT_SECONDS;
}

export function calmDown(state, seconds) {
  state.combat = Math.max(0, state.combat - seconds);
}

export const frameSeconds = seconds => Math.max(SHORTEST_FRAME, Math.min(seconds || 0, LONGEST_FRAME));
