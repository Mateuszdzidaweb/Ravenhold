// The loot filter, chosen in the settings and remembered in this browser: gear below this rarity lies on the ground
// unseen and drops without a sound. Everything else always shows, and holding Alt shows it all.
const STORAGE_NAME = 'rh-loot';
const LEAST_RARITY = { all: 0, rare: 1, unique: 2 };

export let lootMin = loadLeastRarity();
let showsAll = false;

// `isGear` and `r`, its rarity: of what lies on the ground.
export const lootShown = ({ isGear, r }) => !isGear || showsAll || r >= lootMin;

function loadLeastRarity() {
  try {
    return LEAST_RARITY[localStorage.getItem(STORAGE_NAME)] || 0;
  } catch {
    return 0; // storage is blocked: show everything
  }
}

// hud-settings.js sends this when the player chooses.
addEventListener(STORAGE_NAME, event => {
  lootMin = LEAST_RARITY[event.detail] || 0;
});

addEventListener('keydown', event => {
  if (event.key !== 'Alt') return;
  showsAll = true;
  event.preventDefault();
});
addEventListener('keyup', event => {
  if (event.key === 'Alt') showsAll = false;
});
addEventListener('blur', () => {
  showsAll = false;
});
