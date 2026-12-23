// The live figure on the dashboard and the new-character page: the same as in the game (src/render/preview.js). One is
// kept for all the pages, and stopped while it isn't shown.
import { armourCode, forgeGlints } from '../../../shared/items.js';
import { weaponLook } from '../../../shared/looks.js';
import { createPreview } from '../../render/preview.js';
import { screenFit } from '../ui-scale.js';
import { getCurrent, isSummaryLoading, peekSummary } from './roster.js';

const SIZE = { width: 270, height: 350 };
const CAMERA_DISTANCE = 5.15;
const NEW_PAGE_ZOOM = 1.25; // it is shown bigger there
const MOST_DENSITY = 3;
const ARMOUR_SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
const LOADING = '<div class="db-fig-load" role="status"><i></i><span>Loading…</span></div>';

export function createPortrait(landing) {
  let preview = null;
  let shown = {}; // what the figure is dressed as: { who, isReady }

  function getDensity() {
    const zoom = landing.view === 'new' ? NEW_PAGE_ZOOM : 1;
    return Math.min(MOST_DENSITY, devicePixelRatio * screenFit() * zoom);
  }

  // Null where 3D doesn't work.
  function getPreview() {
    try {
      preview ||= createPreview(SIZE.width, SIZE.height, {
        pixelRatio: getDensity(),
        cameraDistance: CAMERA_DISTANCE,
      });
    } catch {
      return null;
    }
    return preview;
  }

  // Without a character, it is the one being made. Returns whether there is a figure.
  function dress(character, summary) {
    if (!getPreview()) return false;
    const { cls, look } = character || landing.draft;
    const who = character ? `${character.id}:${summary?.savedAt || 0}` : `draft:${cls}${look}`;
    const isReady = landing.isReady();
    if (who !== shown.who || isReady !== shown.isReady) {
      // Before the models are loaded it is a plain stand-in, so it is built again then.
      preview.setLook(landing.lookId(cls, look | 0), isReady && !shown.isReady);
      preview.setEquip(...describeGear(cls, summary));
      shown = { who, isReady };
    }
    preview.setPixelRatio(getDensity());
    if (!character) preview.start();
    return true;
  }

  // Puts the figure in its place on the page, with a loading sign until it is dressed.
  async function mount(slot) {
    stop();
    const character = landing.view === 'dash' ? getCurrent(landing) : null;
    if (!slot || (!character && landing.view !== 'new')) return;
    slot.classList.add('loading');
    slot.insertAdjacentHTML('afterbegin', LOADING);
    if (!landing.isReady() || isSummaryLoading(landing, character)) return;
    const loader = slot.querySelector('.db-fig-load');
    const isDressed = await dressFully(character);
    if (!slot.isConnected) return; // the page has been drawn again
    if (!isDressed) {
      loader.textContent = 'Character preview unavailable';
      return;
    }
    if (character) preview.start();
    slot.prepend(preview.el);
    loader.remove();
    slot.classList.remove('loading');
  }

  async function dressFully(character) {
    const summary = peekSummary(landing, character);
    if (character && landing.hasServer && !summary) return false;
    if (!dress(character, summary)) return false;
    return !character || preview.renderEquipped().catch(() => false);
  }

  function stop() {
    preview?.stop();
  }

  return {
    mount,
    stop,
    showDraft() {
      if (landing.isReady()) dress(null, null);
    },
    turn(direction) {
      preview?.turn(direction);
    },
    fit() {
      preview?.setPixelRatio(getDensity());
    },
  };
}

// As preview.setEquip takes it. Without anything known, they have what a new character of the class has.
function describeGear(cls, summary) {
  const { weapon, offhand, ...worn } = summary?.equip || {};
  return [
    weapon?.base || (cls === 'archer' ? 'bow' : 'sword1'),
    offhand?.base === 'shield' || (!summary && cls === 'warrior'),
    ARMOUR_SLOTS.map(slot => armourCode(worn[slot])),
    armourCode(weapon),
    armourCode(offhand),
    weaponLook(weapon),
    forgeGlints(summary?.equip || {}),
  ];
}
