// The archer's armour: a set's own pieces at their tier, else his standard piece of that rarity.
import { ARCHER_TIER_MODELS } from '../../../shared/gear-models.js';
import { createPieceLibrary } from '../meshy/piece-library.js';
import { coveredParts, createWornArmour, rarityOf, tierOf } from '../meshy/worn-armour.js';
import { createCapeMotion } from '../sentinel-cape.js';

const CAPE = 'cape_sentinel'; // the cloth's name in a piece that has one
const library = createPieceLibrary('archer');

// `covered`: what stops drawing under it (covered-body.js).
export function createArcherArmour({ figure, hands, fists, covered }) {
  let cape = null; // { item, move }

  const armour = createWornArmour({
    figure,
    library,
    hands,
    fists,
    isArcher: true,
    choose: choosePiece,
    onChange: hideCovered,
    onWorn: addCape,
  });

  // The hair goes under any hood: it poked through the loose ones' tops as dark holes.
  function hideCovered(worn) {
    const { body, helmet, boots } = worn;
    covered.show({ chest: body.isOn, hair: helmet.isOn, shins: boots.isOn, parts: coveredParts(worn) });
  }

  function addCape(item, model) {
    const cloth = model.getObjectByName(CAPE);
    const mesh = cloth && item.objects.find(({ geometry }) => geometry === cloth.geometry);
    if (mesh) cape = { item, move: createCapeMotion(mesh, figure.root) };
  }

  // `pace`: how fast he goes, 1 for a run.
  function moveCape(seconds, pace, isDead) {
    if (cape && armour.worn.body === cape.item) cape.move(seconds, pace, isDead);
  }

  return Object.assign(armour, { moveCape });
}

function choosePiece(slot, code) {
  const own = ARCHER_TIER_MODELS[slot][tierOf(code)];
  const standard = `${slot}_r${rarityOf(code)}`;
  const standIn = library.has(standard) ? standard : null;
  if (own) return { name: own, isFromSet: true, standIn };
  return standIn && { name: standIn };
}
