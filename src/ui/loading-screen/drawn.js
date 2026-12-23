// Classic's and High fantasy's loading screen: a drawn cave or portal, embers drifting up, and a card with the place's
// name, what waits there, a progress bar and a tip.
//
// It costs little: each drawing is made once and kept, only transform and opacity are animated, so it keeps moving
// while the dungeon is built, and nothing animates while it is hidden (../style/windows/loading-screen.css).
import { randomBetween } from '../../render/random.js';
import { drawArt } from './drawn/art.js';
import { getLook } from './drawn/looks.js';
import { getWords } from './drawn/words.js';
import { LEAST_TIME } from './least-time.js';

const EMBER_COUNT = 26;
const BAR_FILLS = 280; // ms
const FADES = 600; // ms
const CARD = `
  <div class="ls-label"></div>
  <h1></h1>
  <div class="ls-orn"><span></span><b>◆</b><span></span></div>
  <p class="ls-sub"></p>
  <p class="ls-facts"></p>
  <div class="ls-load">Loading<i>.</i><i>.</i><i>.</i></div>
  <div class="ls-bar"><i></i></div>
  <p class="ls-tip"></p>`;

export function createDrawnScreen() {
  const screen = document.getElementById('dgload');
  const art = createLayer('ls-art');
  const card = createLayer('ls-card');
  card.innerHTML = CARD;
  screen.replaceChildren(art, createEmbers(), card);

  const drawings = new Map(); // by look
  let shownAt = 0;
  let leastTime = 0;
  let fadeTimer = 0;
  let goneTimer = 0;

  return {
    get on() {
      return screen.classList.contains('show');
    },
    show(kind, options = {}) {
      clearTimeout(fadeTimer);
      clearTimeout(goneTimer);
      const look = getLook(kind, options.dg);
      if (!drawings.has(look)) drawings.set(look, drawArt(look));
      art.innerHTML = drawings.get(look);
      screen.style.setProperty('--ember', look.ember);
      screen.style.setProperty('--glow', look.glow);
      write(card, getWords(kind, options));
      leastTime = LEAST_TIME[kind];
      shownAt = performance.now();
      restart(screen);
    },
    // The bar fills, then the screen fades.
    hide() {
      if (!screen.classList.contains('show')) return;
      clearTimeout(fadeTimer);
      const wait = Math.max(0, leastTime - (performance.now() - shownAt));
      fadeTimer = setTimeout(() => {
        screen.classList.add('done');
        fadeTimer = setTimeout(() => {
          screen.classList.remove('on');
          goneTimer = setTimeout(() => screen.classList.remove('show', 'done'), FADES);
        }, BAR_FILLS);
      }, wait);
    },
  };
}

function createLayer(className) {
  const layer = document.createElement('div');
  layer.className = className;
  return layer;
}

function createEmbers() {
  const embers = createLayer('ls-embers');
  for (let count = 0; count < EMBER_COUNT; count++) {
    const ember = document.createElement('i');
    ember.style.left = `${randomBetween(8, 92).toFixed(1)}%`;
    ember.style.animationDuration = `${randomBetween(4, 9).toFixed(2)}s`;
    ember.style.animationDelay = `${(-Math.random() * 8).toFixed(2)}s`;
    ember.style.setProperty('--dx', `${randomBetween(-70, 70).toFixed(0)}px`); // how far it drifts sideways
    ember.style.setProperty('--s', randomBetween(0.5, 1.5).toFixed(2)); // its size
    embers.append(ember);
  }
  return embers;
}

function write(card, { label, heading, line, facts, tip }) {
  card.querySelector('.ls-label').textContent = label;
  card.querySelector('h1').textContent = heading;
  card.querySelector('.ls-sub').textContent = line;
  card.querySelector('.ls-facts').innerHTML = facts;
  card.querySelector('.ls-tip').innerHTML = `<b>Tip</b> ${tip}`;
}

// The fade and the bar start from the beginning, even if the screen was still there.
function restart(screen) {
  screen.classList.remove('on', 'done');
  screen.classList.add('show');
  void screen.offsetWidth; // makes the browser notice
  screen.classList.add('on');
}
