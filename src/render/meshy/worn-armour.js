// The armour he wears: pieces made for his body where there are any, else the sets every figure shares (armour.js).
import { attachArmourDetails, removeArmour } from '../armour-details.js';
import { makeArmour } from '../armour.js';
import { addRim } from '../hero/rim-light.js';
import { fitArmourJoints } from '../meshy-armour.js';
import { dressPiece } from './armour-finish.js';
import { curlFingers } from './closed-hands.js';

const SLOTS = ['helmet', 'body', 'gloves', 'boots', 'legs'];
const LEGENDARY = 3;

export const tierOf = code => Math.floor((code - 1) / 4);
export const rarityOf = code => (code - 1) % 4;

// `figure`: see createBody. `fists`: the radius each hand is closed to, and `hands` their frames (closed-hands.js).
// `choose(slot, code)` returns null for the shared set, or what he wears:
//   name: the piece in the `library`; none for a slot that is drawn by armour-details.js alone
//   isFromSet: a set's own piece, worn as it was made; the others are dyed and trimmed by tier and rarity
//   standIn: the piece worn when that one can't be loaded
// `onChange(worn)` is called when what he wears has changed: { slot: { name, code, isFromSet, isOn, covers } }.
export function createWornArmour({ figure, library, hands, fists, isArcher, choose, onChange, onWorn }) {
  const { root, body, bones, materials } = figure;
  const fit = fitArmourJoints(root, body);
  const sharedSets = makeArmour({ ...fit, allMats: materials });
  const worn = {};
  let codes = null;
  let shownCodes = null;

  // `next`: a code for each slot, tier * 4 + rarity + 1, or 0 for nothing.
  function set(next) {
    if (String(next || '') === shownCodes) return;
    shownCodes = String(next || '');
    codes = next || [];
    wearAll();
  }

  function wearAll() {
    const shared = SLOTS.map((slot, index) => {
      const code = codes[index] | 0;
      const choice = code ? choose(slot, code) : null;
      wear(slot, code, choice);
      return choice ? 0 : code;
    });
    sharedSets.set(shared);
    onChange(worn);
    for (const material of materials) addRim(material);
  }

  function wear(slot, code, choice) {
    const before = worn[slot];
    const name = choice?.name ?? null;
    if (before && before.name === name && before.code === code) return;
    removeArmour(before?.objects, materials);
    const item = { slot, code, name, isFromSet: Boolean(choice?.isFromSet), objects: [], isOn: false, covers: [] };
    worn[slot] = item;
    if (name) item.loading = putOn(item, choice.standIn);
    else if (choice) addDetails(item);
  }

  async function putOn(item, standIn) {
    let model = await library.load(item.name);
    let piece = item.name;
    if (!model && standIn && worn[item.slot] === item) {
      piece = standIn;
      item.isFromSet = false;
      model = await library.load(standIn);
    }
    if (!model || worn[item.slot] !== item) return;
    item.objects = fit.wear(item.slot, model);
    if (item.slot === 'gloves') item.objects.forEach(closeGlove);
    const { slot, code, isFromSet } = item;
    dressPiece(item.objects, { slot, code, isFromSet, materials });
    if (!isFromSet) addDetails(item);
    item.isOn = item.objects.length > 0;
    item.covers = library.coversOf(piece);
    onWorn?.(item, model);
    onChange(worn);
  }

  function addDetails({ slot, code, objects }) {
    attachArmourDetails(fit, slot, code, isArcher, objects, materials);
  }

  function closeGlove(glove) {
    for (const [name, radius] of Object.entries(fists)) curlFingers(glove, bones[name], hands[name], radius);
  }

  // Dresses him again once the index is there: he may have been dressed before it.
  const indexReady = library.loadIndex().then(() => {
    if (codes) wearAll();
  });

  // Resolves to whether everything he wears is on him.
  async function whenReady() {
    await indexReady;
    await Promise.all(Object.values(worn).map(item => item.loading));
    return SLOTS.every((slot, index) => !codes?.[index] || worn[slot].objects.length > 0);
  }

  return {
    worn,
    set,
    whenReady,
    dispose: sharedSets.dispose,
    get isLegendary() {
      return (codes ?? []).some(code => code && rarityOf(code) === LEGENDARY);
    },
  };
}

export const coveredParts = worn => Object.values(worn).flatMap(item => item.covers);
