// Every frame, for each player and creature near you: move it, dress it in what is happening to it, animate it and put
// its name over it. The order matters: what is on the figure comes after its place, and the name after both.
import { animate, initAnimation } from './animation.js';
import { initCreateView } from './create-view.js';
import { initEmbers, updateEmbers } from './embers.js';
import { initLeaps } from './leaps.js';
import { initMovement, moveFigure } from './movement.js';
import { initNameplates, updateNameplate, updateSpeechBubble } from './nameplates.js';
import { initShells, updateBossShells, updateFrostWard, updateFrozenBlock } from './shells.js';
import { initStatusEffects, kickUpDust, updateStatusEffects } from './status-effects.js';

let game; // src/main.js's shared state

export function initEntityDrawing(sharedState) {
  game = sharedState;
  initCreateView(game);
  initMovement(game);
  initShells(game);
  initEmbers(game);
  initAnimation(game);
  initStatusEffects(game);
  initNameplates(game);
  initLeaps(game);
}

export function drawEntities(dt) {
  for (const view of game.ents.values()) {
    const isHeld = view.stopT > 0;
    const speed = moveFigure(view, dt, isHeld);
    updateBossShells(view, dt);
    updateEmbers(view);
    animate(view, isHeld ? 0 : dt, speed);
    updateFrozenBlock(view);
    updateStatusEffects(view, dt);
    updateFrostWard(view);
    kickUpDust(view, dt, speed);
    updateNameplate(view);
    updateSpeechBubble(view, dt);
  }
}
