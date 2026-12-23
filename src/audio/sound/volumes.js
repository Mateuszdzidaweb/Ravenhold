// The player's volume sliders, remembered in this browser: `fx` for the effects and the ambience, `music`, and `voice`
// for the spoken dialogue (voice.js).
const STORAGE_KEY = 'rh-sound';
const DEFAULTS = { fx: 0.8, music: 0.35 };

export function loadVolumes() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    // an old save has one slider over everything, which becomes the effects'
    const { master, fx = master, ...others } = saved;
    return { ...DEFAULTS, ...others, ...(fx == null ? {} : { fx }) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveVolumes(volumes) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(volumes));
  } catch {
    // a private window may refuse; the sliders still work until the page closes
  }
}
