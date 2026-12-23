// The colours of each drawing, and what is in it.
//   seed: for its random shapes, so that they are the same every time
//   glow: the light at the far end; mid and dark: how it falls off
//   rock: the cave's walls, from far to near; rim: the light on their edges
//   ember: the sparks, and the card's own colour
//   hasRays: shafts of daylight; hasTorches; isPortal: rings of light instead of a cave
const LOOKS = {
  enter: {
    seed: 1000,
    glow: '#c9772e',
    mid: '#3a1f12',
    dark: '#050303',
    rock: ['#3b2a20', '#22180f', '#120c08', '#060403'],
    rim: '#e09a50',
    ember: '#ffb25a',
    hasTorches: true,
  },
  leave: {
    seed: 1077,
    glow: '#c8d4dc',
    mid: '#3b4650',
    dark: '#06080a',
    rock: ['#4a5258', '#2a3036', '#14181c', '#06080a'],
    rim: '#e8f0f4',
    ember: '#e8eef2',
    hasRays: true,
  },
  cleared: {
    seed: 1154,
    glow: '#f0c870',
    mid: '#4a3a1a',
    dark: '#070604',
    rock: ['#5a4a30', '#30261a', '#16110a', '#070503'],
    rim: '#ffe2a0',
    ember: '#ffd27a',
    hasRays: true,
  },
  death: {
    seed: 1462,
    glow: '#a8231c',
    mid: '#2a0806',
    dark: '#030101',
    rock: ['#3a1512', '#200b09', '#100504', '#050202'],
    rim: '#e0503a',
    ember: '#ff5a3a',
  },
  tptown: {
    seed: 1231,
    glow: '#5ab0ff',
    mid: '#0c1e3a',
    dark: '#020409',
    rim: '#bfe0ff',
    ember: '#9ad0ff',
    isPortal: true,
  },
  tpback: {
    seed: 1385,
    glow: '#7a9cff',
    mid: '#141a3e',
    dark: '#030309',
    rim: '#d0d8ff',
    ember: '#b8c8ff',
    isPortal: true,
  },
  channel: {
    seed: 1308,
    glow: '#c9a24a',
    mid: '#2a2010',
    dark: '#050403',
    rim: '#f0d890',
    ember: '#ffd27a',
    isPortal: true,
  },
};

// Going into a dungeon of ice, and dying there.
const ICE_LOOKS = {
  enter: {
    seed: 1000,
    glow: '#bfe6ff',
    mid: '#1c3a52',
    dark: '#03070c',
    rock: ['#5a7e96', '#34536a', '#182b3a', '#060c12'],
    rim: '#e8f6ff',
    ember: '#ffffff',
    hasRays: true,
  },
  death: {
    seed: 1462,
    glow: '#6ab4e0',
    mid: '#0e2234',
    dark: '#020508',
    rock: ['#2c4a60', '#1a3042', '#0c1822', '#04080c'],
    rim: '#bfe6ff',
    ember: '#dff2ff',
  },
};

export const getLook = (kind, dungeon) => (dungeon?.theme === 'ice' && ICE_LOOKS[kind]) || LOOKS[kind];
