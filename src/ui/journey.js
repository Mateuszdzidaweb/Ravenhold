const screen = document.getElementById('journey');
const reload = screen.querySelector('button');
const scenes = ['town', 'wilds', 'glacier', 'cave', 'frostfang', 'harbour'];
let phase = screen.hidden ? 'idle' : 'return';
let started = performance.now();
let timeout;

function offerReload(message) {
  screen.querySelector('span').textContent = message;
  reload.hidden = false;
}

function armRecovery() {
  clearTimeout(timeout);
  timeout = setTimeout(() => offerReload('Loading is taking longer than expected.'), 30000);
}

if (phase === 'return') armRecovery();
reload.onclick = () => location.reload();

export function startJourney(direction, { message, backgrounds = scenes } = {}) {
  clearTimeout(timeout);
  screen.classList.remove('depart');
  reload.hidden = true;
  let last = screen.dataset.scene;
  try {
    last = sessionStorage.getItem('rh-scene') || last;
  } catch {}
  const alternatives = backgrounds.filter(scene => scene !== last);
  const choices = alternatives.length ? alternatives : backgrounds;
  const scene = choices[Math.floor(Math.random() * choices.length)];
  try {
    sessionStorage.setItem('rh-scene', scene);
  } catch {}
  phase = direction;
  started = performance.now();
  screen.dataset.scene = scene;
  screen.querySelector('span').textContent =
    message ?? (direction === 'enter' ? 'Entering the world…' : 'Returning to dashboard…');
  screen.hidden = false;
  armRecovery();
}

export function finishJourney(direction, minimum = 750) {
  if (phase !== direction) return;
  phase = 'fading';
  clearTimeout(timeout);
  const delay = Math.max(0, minimum - (performance.now() - started));
  timeout = setTimeout(() => {
    screen.classList.add('depart');
    timeout = setTimeout(() => {
      screen.hidden = true;
      screen.classList.remove('depart');
      phase = 'idle';
    }, 260);
  }, delay);
}

export function failEntry(message) {
  if (phase !== 'enter') return;
  clearTimeout(timeout);
  offerReload(message);
}

export function journeyVisible() {
  return !screen.hidden;
}

export function enteringWorld() {
  return phase === 'enter';
}

window.addEventListener(
  'keydown',
  event => {
    if (screen.hidden || event.target === reload || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key === 'Tab' && !reload.hidden) return;
    if (event.key.startsWith('F') && event.key.length > 1) return;
    event.stopImmediatePropagation();
    event.preventDefault();
  },
  true,
);
