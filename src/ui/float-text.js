// The words and numbers that float up from a creature: damage, healing, experience, "Block". Your own hits arc away to
// one side, a critical hit pops out big and gold, and quick hits on one target add into one number that pops again as
// it grows.
const LIFETIME = 1.1; // seconds
const ADD_WINDOW = 0.45; // seconds in which another hit adds to a number
const TIME_AFTER_ADDING = 0.12; // a number that grew goes back to this age
const POP_TIME = 170; // milliseconds
const CRIT_POP_TIME = 230;

const POP = popFrom(1.35);
const CRIT_POP = popFrom(1.9);

const floats = [];

let game; // src/main.js's shared state

export function initFloatText(sharedState) {
  game = sharedState;
}

function popFrom(scale) {
  return [
    { transform: `translate(-50%, -50%) scale(${scale})` },
    { transform: 'translate(-50%, -50%) scale(1)' },
  ];
}

// `running` is given for your own hits, which add up: { key: the target, amt, crit }.
export function floatText(position, text, className, running) {
  if (running && addToRunningNumber(running)) return;
  const element = document.createElement('div');
  element.className = 'float ' + className;
  element.textContent = text;
  game.labels.appendChild(element);
  floats.push({
    element,
    position: position.clone(),
    age: 0,
    drift: sidewaysDrift(!!running),
    key: running?.key,
    total: running?.amt || 0,
    isCrit: !!running?.crit,
    isArcing: !!running,
  });
  if (/\bcrit\b/.test(className)) element.animate?.(CRIT_POP, CRIT_POP_TIME);
}

function sidewaysDrift(isArcing) {
  if (!isArcing) return (Math.random() - 0.5) * 30;
  const side = Math.random() < 0.5 ? -1 : 1;
  return side * (28 + Math.random() * 22);
}

function addToRunningNumber(hit) {
  const float = floats.find(candidate => candidate.key === hit.key && candidate.age < ADD_WINDOW);
  if (!float) return false;
  float.total += hit.amt;
  if (hit.crit && !float.isCrit) {
    float.isCrit = true;
    float.element.className = 'float crit';
  }
  float.element.textContent = float.total + (float.isCrit ? '!' : '');
  float.age = Math.min(float.age, TIME_AFTER_ADDING);
  float.element.animate?.(hit.crit ? CRIT_POP : POP, POP_TIME);
  return true;
}

// `toScreen` turns a point in the world into [x, y] on the page.
export function updateFloatText(dt, toScreen) {
  for (let index = floats.length - 1; index >= 0; index--) {
    const float = floats[index];
    float.age += dt;
    const [screenX, screenY] = toScreen(float.position);
    placeFloat(float, screenX, screenY);
    if (float.age > LIFETIME) {
      float.element.remove();
      floats.splice(index, 1);
    }
  }
}

function placeFloat({ element, age, drift, isArcing }, screenX, screenY) {
  if (isArcing) {
    // up and away to one side, easing
    element.style.left = screenX + drift * age * 1.25 + 'px';
    element.style.top = screenY - age * 78 + age * age * 44 + 'px';
  } else {
    element.style.left = screenX + drift * age + 'px';
    element.style.top = screenY - age * 60 + 'px';
  }
  element.style.opacity = Math.min(1, 2.2 - age * 2);
}
