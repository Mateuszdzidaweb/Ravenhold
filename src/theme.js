// Visual themes. Same town, rules and netcode; only presentation changes.
// Players get Dark fantasy; ?theme=classic | ?theme=fantasy opens the others for testing
const C = h => h;

export const THEMES = {
  classic: {
    id: 'classic',
    label: 'Classic',
    sub: 'Anno 1648 · painted, warm, isometric',
    camera: { type: 'ortho', viewH: 24, pitch: 0.66, yaw: Math.PI / 4, zoomMin: 0.55, zoomMax: 1.9 },
    day: {
      sun: C(0xffd2a0),
      sunI: 3.4,
      hemiS: C(0xbfd2ff),
      hemiG: C(0x6a5238),
      hemiI: 0.8,
      fog: C(0xcbb898),
      env: 0.55,
      exp: 1.05,
    },
    night: {
      sun: C(0x7f9cff),
      sunI: 0.55,
      hemiS: C(0x2a3a66),
      hemiG: C(0x1a140e),
      hemiI: 0.35,
      fog: C(0x0a1020),
      env: 0.12,
      exp: 1.25,
    },
    sunDir: [-28, 46, 22],
    shadowRadius: 2,
    fogRange: [110, 190],
    grade: { sat: 1.08, contrast: 1.0, vignette: 0.35, warm: 1.0, teal: 0.0 },
    ao: 0.85,
    bloom: [0.45, 0.55, 0.92],
    tex: {},
    normalMaps: false,
    world: {
      grass: 1,
      clutter: false,
      banners: false,
      dust: false,
      roofs: null,
      plasterL: [0.82, 0.95],
      plasterS: 0.25,
      stoneTint: null,
    },
    desat: 0,
  },
  dark: {
    id: 'dark',
    label: 'Dark fantasy',
    sub: 'gritty · hard light · close action camera',
    camera: { type: 'persp', fov: 34, pitch: 0.92, yaw: Math.PI / 4, dist: 16.5, zoomMin: 0.72, zoomMax: 1.75 },
    cobbleScale: 3.8,
    aa: true,
    sharpen: 0.32,
    day: {
      sun: C(0xffeed4),
      sunI: 5.0,
      hemiS: C(0xa8b8d4),
      hemiG: C(0x5a4a3a),
      hemiI: 1.05,
      fog: C(0x7a7468),
      env: 0.5,
      exp: 1.0,
    },
    // night (brightened the wilds were near black, ~2% screen brightness against 15% at noon): a strong silver-blue
    // moon, a clear blue sky light, and more exposure, so it reads as moonlight, not darkness
    night: {
      sun: C(0xa0b6ff),
      sunI: 1.9,
      hemiS: C(0x40548a),
      hemiG: C(0x201c16),
      hemiI: 0.8,
      fog: C(0x0c1424),
      env: 0.22,
      exp: 1.38,
      lampMul: 2.2,
    },
    // dawn and dusk (the day/night cycle, DAY in shared/world.js): a low amber sun, a violet sky, long warm light
    dusk: {
      sun: C(0xffc488),
      sunI: 3.8,
      hemiS: C(0xa09ca8),
      hemiG: C(0x4a3e32),
      hemiI: 1.05,
      fog: C(0x6a5848),
      env: 0.36,
      exp: 1.15,
    },
    sunDir: [30, 30, 4],
    shadowRadius: 1,
    fogRange: [50, 110],
    grade: { sat: 0.8, contrast: 1.12, vignette: 0.55, warm: 1.06, teal: 0.08 },
    ao: 1.0,
    bloom: [0.55, 0.5, 0.9],
    tex: { grim: true, photoCobble: true, photoNature: true },
    normalMaps: true,
    world: {
      grass: 0.85,
      clutter: true,
      banners: true,
      dust: true,
      roofs: [0x4b4f55, 0x5c4b40, 0x41454c, 0x664a3a, 0x50504c],
      plasterL: [0.6, 0.72],
      plasterS: 0.08,
      stoneTint: 0x9a9286,
    },
    desat: 0.45,
  },
  fantasy: {
    id: 'fantasy',
    label: 'High fantasy',
    sub: 'gothic spires · magic · the restless dead',
    hud: 'dark',
    camera: { type: 'persp', fov: 34, pitch: 0.92, yaw: Math.PI / 4, dist: 16.5, zoomMin: 0.72, zoomMax: 1.75 },
    cobbleScale: 2.7,
    aa: true,
    sharpen: 0.32,
    day: {
      sun: C(0xffd9a8),
      sunI: 4.6,
      hemiS: C(0x9ab0e0),
      hemiG: C(0x5a4636),
      hemiI: 1.0,
      fog: C(0x6a6a7a),
      env: 0.5,
      exp: 1.02,
    },
    night: {
      sun: C(0x8a9aff),
      sunI: 1.5,
      hemiS: C(0x3a3a8a),
      hemiG: C(0x1e1424),
      hemiI: 0.8,
      fog: C(0x0c0a1c),
      env: 0.2,
      exp: 1.45,
      lampMul: 2.0,
    },
    sunDir: [32, 24, 10],
    shadowRadius: 1.5,
    fogRange: [45, 105],
    grade: { sat: 1.05, contrast: 1.1, vignette: 0.5, warm: 1.08, teal: 0.12 },
    ao: 1.0,
    bloom: [0.75, 0.55, 0.85],
    tex: { grim: true },
    normalMaps: true,
    world: {
      style: 'fantasy',
      buildings: 'storybook',
      grass: 0.6,
      clutter: true,
      banners: true,
      dust: false,
      wisps: true,
      roofs: [0x3a3f5a, 0x4a3a5a, 0x2e4a52, 0x5a3a34, 0x3a4a3a],
      plasterL: [0.7, 0.82],
      plasterS: 0.12,
      stoneTint: 0xa09aa0,
    },
    desat: 0,
    names: { bandit: 'Risen Skeleton', captain: 'Grave Knight' },
    skill: { name: 'Arcane Bolt', bolt: 0x9a7aff },
    useModels: false,
    town: 'Ravenhold',
    zones: { town: 'Ravenhold — Old Town', tavern: 'The Drowned Raven — Tavern' },
    quest: {
      giver: 'Warden Wend',
      title: 'The Restless Dead',
      objective: 'Undead destroyed',
      offer: [
        'You have the look of someone who has walked through worse than fog. Good. I need such a one.',
        'Beyond the east gate lies the old barrow-field. Three nights ago the witch-fire was lit there again, and the dead began to walk.',
        'Destroy the risen and the Grave Knight who commands them, and the town will remember your name.',
      ],
      active: 'The witch-fire still burns beyond the gate. Go, before it spreads.',
      turnIn: 'The green light is gone from the barrows. Ravenhold owes you a debt — take this, with our thanks.',
      done: 'The dead sleep again. May they stay that way.',
    },
  },
};

const q = new URLSearchParams(location.search).get('theme');
// Dark fantasy only for players: a look picked earlier in this browser is forgotten; ?theme= still opens the others for
// testing
let id = q || 'dark';
try {
  localStorage.removeItem('rh-theme');
} catch {}
if (!THEMES[id]) id = 'dark';
export const THEME = THEMES[id];

export function setTheme(next) {
  try {
    localStorage.setItem('rh-theme', next);
  } catch {}
  const url = new URL(location.href);
  url.searchParams.delete('theme');
  location.href = url.toString();
}

document.documentElement.classList.add('theme-' + (THEME.hud || THEME.id), 'world-' + THEME.id);
