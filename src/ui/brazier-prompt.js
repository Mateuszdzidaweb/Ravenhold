// The hint to press F, shown while you stand by an unlit brazier in Frostfang Glacier.
import { GLACIER } from '../../shared/dungeon.js';

const REACH = 2.6; // metres

let game; // src/main.js's shared state
let prompt;

export function initBrazierPrompt(sharedState) {
  game = sharedState;
  prompt = document.createElement('div');
  prompt.className = 'interact-prompt';
  prompt.innerHTML = '<b>F</b>Light the brazier';
  document.body.appendChild(prompt);
}

export function updateBrazierPrompt() {
  prompt.classList.toggle('on', isByUnlitBrazier());
}

function isByUnlitBrazier() {
  const { me, myZone, world } = game;
  if (myZone !== 'glacier' || !(me?.hp > 0) || !world.glacierObj) return false;
  return world.glacierObj.braziers.some((brazier, index) => {
    const { x, z } = GLACIER.braziers[index];
    return !brazier.lit && Math.hypot(x - me.x, z - me.z) < REACH;
  });
}
