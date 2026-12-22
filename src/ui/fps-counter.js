// The frame rate at the top of the screen, twice a second.
const INTERVAL = 0.5; // seconds

let frames = 0;
let seconds = 0;

export function countFrame(dt) {
  frames++;
  seconds += dt;
  if (seconds <= INTERVAL) return;
  document.getElementById('fps').textContent = Math.round(frames / seconds);
  frames = 0;
  seconds = 0;
}
