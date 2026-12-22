// The name and health bar over a head, and the speech bubble. Players always show theirs; a creature when it is hurt,
// selected or hunted, or when Settings → Names shows them all (src/ui/game-ui/hud-settings.js).
import { isSelected } from '../input/selection.js';
import { toScreen } from '../picture/camera.js';
import { bodyOf } from './bodies.js';

const NAMES_KEY = 'rh-names';
const ALL_NAMES_DISTANCE = 30; // metres
const HUNTED_DISTANCE = 40; // a bounty's creature (shared/bounty.js)
const BUBBLE_HEIGHT = 2.5; // metres; Dark fantasy puts it just above the name
const BUBBLE_FADE = 0.4; // seconds

let game; // src/main.js's shared state
let showsAllNames = false;

export function initNameplates(sharedState) {
  game = sharedState;
  try {
    showsAllNames = localStorage.getItem(NAMES_KEY) === 'all';
  } catch {
    // Storage is blocked (a private window): the setting lasts until the page is closed.
  }
  addEventListener(NAMES_KEY, event => {
    showsAllNames = event.detail === 'all';
  });
}

export function updateNameplate(view) {
  const isHunted = Boolean(view.d.hn) && isWithin(view, HUNTED_DISTANCE);
  if (isHunted !== view.hunted) {
    view.hunted = isHunted;
    view.el.classList.toggle('hunted', isHunted);
  }
  const isShown = isDrawnAlive(view) && (isHunted || wantsName(view));
  view.el.style.display = isShown ? 'block' : 'none';
  if (!isShown) return;
  const [nameHeight] = bodyOf(view.d.k);
  placeAbove(view, view.el, nameHeight);
  writeName(view);
  showHealth(view);
}

export function updateSpeechBubble(view, dt) {
  const { bubble } = view;
  if (!bubble) return;
  bubble.t -= dt;
  const [nameHeight] = bodyOf(view.d.k);
  placeAbove(view, bubble.el, game.DARK ? nameHeight : BUBBLE_HEIGHT);
  bubble.el.style.display = view.c.root.visible && view.zone === game.myZone ? 'block' : 'none';
  if (bubble.t < BUBBLE_FADE) bubble.el.classList.add('out');
  if (bubble.t > 0) return;
  bubble.el.remove();
  view.bubble = null;
}

function isDrawnAlive(view) {
  return view.c.root.visible && view.d.hp > 0;
}

function wantsName(view) {
  const { k: kind, hp, mhp: maxHp } = view.d;
  if (kind === 'player' || view.c.rift || hp < maxHp || isSelected(view)) return true;
  return showsAllNames && isWithin(view, ALL_NAMES_DISTANCE);
}

// Within this many metres of you.
function isWithin(view, distance) {
  const you = game.ents.get(game.myId);
  if (!you) return false;
  return (view.x - you.x) ** 2 + (view.z - you.z) ** 2 < distance ** 2;
}

function placeAbove(view, element, height) {
  const [left, top] = toScreen(game.headPos(view, height));
  element.style.left = left + 'px';
  element.style.top = top + 'px';
}

// The page is changed only when the text is: this runs every frame.
function writeName(view) {
  const text = nameText(view.d);
  if (text !== view.nmText) {
    view.nm.textContent = text;
    view.nmText = text;
  }
  // creatures that leave you alone have yellow names
  const isCalm = view.d.k !== 'player' && view.d.k !== 'escort' && !view.d.ag && !view.c.rift;
  if (isCalm !== view.calm) {
    view.el.classList.toggle('calm', isCalm);
    view.calm = isCalm;
  }
}

function nameText(details) {
  if (details.k !== 'player') return `${game.dname(details)}  ·  ${details.lv}`;
  return `${details.n}  ·  ${details.lv}${details.pvp ? '  ⚔' : ''}`;
}

function showHealth(view) {
  const { k: kind, hp, mhp: maxHp } = view.d;
  view.hpb.style.width = (hp / maxHp) * 100 + '%';
  view.hpw.style.display = kind === 'player' && hp >= maxHp ? 'none' : 'block';
}
