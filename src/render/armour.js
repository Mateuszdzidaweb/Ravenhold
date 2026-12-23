// The armour worn by the figures: helmet, body armour, gloves and boots, in five looks each that follow the item tier
// names in shared/items.js. The parts are in armour/, one file for each slot.
import { addBodyArmour } from './armour/body-armour.js';
import { addBoots } from './armour/boots.js';
import { addGloves } from './armour/gloves.js';
import { addHelmet } from './armour/helmets.js';
import { createArmourMaterials } from './armour/materials.js';
import { addPiece } from './hero/shapes.js';
import { armourModel, onItemModel } from './item-models.js';

const RARITIES = 4;
const HIGHEST_TIER = 4;
const COVERS_FACE = 3; // from this tier on a helmet hides a beard

// In the order the server sends them.
const DRAWN = { helmet: addHelmet, body: addBodyArmour, gloves: addGloves, boots: addBoots };
const SLOTS = Object.keys(DRAWN);

// `rig`: { head, torso, arms: [{ sh: shoulder, el: elbow, hand }], legs: [{ knee, ankle? }], allMats, joints? }.
// `allMats`: the materials that flash red when the figure is hit; the armour's are added.
// `joints`: where the pieces of a Blender model go, by the piece's name. Without them the armour is always drawn in
// code.
export function makeArmour(rig) {
  const { joints } = rig;
  const { materials, trims } = createArmourMaterials(rig.allMats);
  const { hoods, beards } = findHidden(rig.head.parent);
  const worn = SLOTS.map(slot => ({ slot, code: 0, isStandIn: false, pieces: [] }));
  let lastCodes = null;
  let stopListening = null;

  // `codes`: one for each slot, 0 for nothing or tier * 4 + rarity + 1.
  function set(codes) {
    lastCodes = codes;
    worn.forEach((place, index) => {
      const code = codes?.[index] | 0;
      if (code !== place.code || place.isStandIn) change(place, code);
    });
  }

  function change(place, code) {
    takeOff(place);
    const item = decode(code);
    const isModel = item !== null && attachModel(place, item);
    if (item && !isModel) draw(place, item);
    place.code = code;
    place.isStandIn = Boolean(joints && item && !isModel); // until its model has loaded
    if (place.slot === 'helmet') hideUnderHelmet(item);
  }

  // Returns false while the model isn't there.
  function attachModel({ slot, pieces }, { tier, rarity }) {
    const model = joints && armourModel(slot, tier);
    if (!model) return false;
    for (const [name, piece] of Object.entries(model)) {
      if (!joints[name]) continue;
      paintTrim(piece, trims[rarity]);
      joints[name].add(piece);
      pieces.push(piece);
    }
    return true;
  }

  function draw({ slot, pieces }, { tier, rarity }) {
    const wear = (...piece) => pieces.push(addPiece(...piece));
    DRAWN[slot](tier, wear, rig, { ...materials, trim: trims[rarity] });
  }

  function hideUnderHelmet(helmet) {
    for (const hood of hoods) hood.visible = !helmet;
    for (const beard of beards) beard.visible = !helmet || helmet.tier < COVERS_FACE;
  }

  if (joints) {
    stopListening = onItemModel(id => {
      if (id.startsWith('armour/') && worn.some(({ isStandIn }) => isStandIn)) set(lastCodes);
    });
  }

  function dispose() {
    stopListening?.();
    worn.forEach(takeOff);
  }

  return { set, dispose };
}

function decode(code) {
  if (!code) return null;
  return { tier: Math.min(HIGHEST_TIER, Math.floor((code - 1) / RARITIES)), rarity: (code - 1) % RARITIES };
}

function takeOff(place) {
  for (const piece of place.pieces) {
    piece.removeFromParent();
    if (!piece.userData.shared) piece.geometry?.dispose(); // the models share theirs
  }
  place.pieces = [];
}

function paintTrim(piece, trim) {
  piece.traverse(part => {
    if (part.isMesh && part.material?.name === 'trim') part.material = trim;
  });
}

function findHidden(neck) {
  const hoods = [];
  const beards = [];
  neck.traverse(part => {
    if (part.userData.hood) hoods.push(part);
    if (part.userData.beard) beards.push(part);
  });
  return { hoods, beards };
}
