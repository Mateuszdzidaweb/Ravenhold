// The warrior's armour: a set's own piece at its tier, else his one standard piece for the slot. A plain helmet is a
// crown drawn by armour-details.js.
import { WARRIOR_TIER_MODELS } from '../../../shared/gear-models.js';
import { BACK_DEPTH } from '../back-carry.js';
import { createPieceLibrary } from '../meshy/piece-library.js';
import { coveredParts, createWornArmour, tierOf } from '../meshy/worn-armour.js';

const CROWN = {};
const library = createPieceLibrary('warrior');

// `covered`: what stops drawing under it (covered-body.js). `carry`: what hangs on his back.
export function createWarriorArmour({ figure, hands, fists, covered, carry }) {
  // A set's breastplate sits outside his jerkin, which shows behind the shoulders, so that stays.
  function hideCovered(worn) {
    const { body, helmet, boots } = worn;
    covered.show({
      chest: body.code && !body.isFromSet,
      hair: helmet.code,
      shins: boots.code,
      parts: coveredParts(worn),
    });
    carry.setBackDepth(body.isFromSet ? BACK_DEPTH.setArmour : BACK_DEPTH.ordinary);
  }

  return createWornArmour({
    figure,
    library,
    hands,
    fists,
    isArcher: false,
    choose: choosePiece,
    onChange: hideCovered,
  });
}

function choosePiece(slot, code) {
  const own = WARRIOR_TIER_MODELS[slot][tierOf(code)];
  if (library.has(own)) return { name: own, isFromSet: true };
  if (slot === 'helmet') return CROWN;
  const standard = `${slot}_r0`;
  return library.has(standard) ? { name: standard } : null;
}
