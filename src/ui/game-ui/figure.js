// The live 3D figure in the middle of the character window, kept between redraws.
import { armourCode, forgeGlints } from '../../../shared/items.js';
import { createPreview } from '../../render/preview.js';
import { uiScale } from '../ui-scale.js';
import { el } from './dom.js';
import { isDark } from './theme.js';
import { getMe } from './ui-state.js';

export let preview = null;

export const figureBox = el('div', 'figure');

// drawn finer when the interface is zoomed up, so the figure stays sharp
function sharpenPreview() {
  preview?.setPixelRatio(Math.min(3, Math.min(devicePixelRatio, 2) * uiScale()));
}

function createFigure() {
  // (wide enough for a greatsword held out to the side)
  preview = isDark ? createPreview(410, 345, { stage: 'woodland' }) : createPreview(196, 300);
  sharpenPreview();
  figureBox.prepend(preview.el);
}

// dresses the figure in what the player looks like and wears
export function updatePreview(me) {
  if (!getMe) return;
  if (!preview) {
    try {
      createFigure();
    } catch (error) {
      console.warn('Character preview unavailable', error);
      return;
    }
  }
  const look = getMe()?.look;
  if (look) preview.setLook(look);
  const { weapon, offhand } = me.equip;
  const armour = ['helmet', 'body', 'gloves', 'boots', 'legs'].map(slot => armourCode(me.equip[slot]));
  preview.setEquip(
    weapon?.base,
    offhand?.base === 'shield',
    armour,
    armourCode(weapon),
    armourCode(offhand),
    weapon?.leg || weapon?.set || null,
    forgeGlints(me.equip),
  );
  preview.start();
}

export function setUpFigure() {
  figureBox.innerHTML = '<div class="fig-hint">drag to turn</div>';
  addEventListener('resize', sharpenPreview);
}
