// Dark fantasy's photo-scanned surfaces (Poly Haven and ambientCG, CC0), by the name the world knows them by. The
// scripts in tools/ that made the files say which scan each comes from.
import { sharpable } from '../sharp-textures.js';
import { loadPhoto, loadScan } from './photos.js';

const NATURE = '/img/nature/';
const BUILDINGS = '/img/buildings/';

const loadCards = name => loadPhoto(`${NATURE}${name}.webp`, { isColour: true, repeats: false });

export const SCANS = {
  // ---------------------------------------------------------------- the wilds
  meadowP: () => loadScan(`${NATURE}meadow`, { hasSharp: true }),
  trackP: () => loadScan(`${NATURE}track`, { hasSharp: true }),
  // small on screen, so without the sharp files
  barkP: () => loadScan(`${NATURE}bark`, { hasArm: false }),
  rockP: () => loadScan(`${NATURE}rock`, { hasArm: false }),
  birchP: () => loadScan(`${NATURE}birch`, { hasArm: false }),
  // the shore past the quay wall, and the leaves under the wild trees
  coastP: () => loadScan(`${NATURE}coast`, { hasArm: false }),
  litterP: () => loadScan(`${NATURE}litter`, { hasArm: false }),
  // the wet mud round the lake, the pond and the bog
  mudP: () => loadScan(`${BUILDINGS}mud`),
  // the farm's fields, and their ploughed beds
  soilP: () => loadScan(`${NATURE}soil`),
  furrowP: () => loadScan(`${BUILDINGS}furrow`),
  // patches of ground
  leavesP: () => loadScan(`${BUILDINGS}leaves`),
  rockyP: () => loadScan(`${BUILDINGS}rocky`),
  burntP: () => loadScan(`${BUILDINGS}burnt`),
  // photographed plants
  grassTufts: () => loadCards('grass_tufts'),
  bushCards: () => loadCards('bush_clusters'),
  fernCards: () => loadCards('fern_fronds'),
  treeSprays: () => loadCards('tree_sprays'),

  // ---------------------------------------------------------------- the town
  cobble: loadCobbles,
  // the market square: its colour, and its height in alpha
  flagsP: () => loadPhoto(`${BUILDINGS}flags_ch.webp`, { isColour: true }),
  paveP: () => loadScan(`${BUILDINGS}pave`),
  quayP: () => loadScan(`${BUILDINGS}quay`),
  stoneP: () => loadScan(`${BUILDINGS}stone`, { hasSharp: true }),
  // the town walls' larger stones: a 2 m scan on 3 m to a unit, laid at about 1.2 times its size like the other stone
  fortP: () => loadScan(`${BUILDINGS}fort`, { repeat: [1.25, 1.25] }),
  // the rooms' plaster, at 2 m on 3 m to a unit
  clayP: () => loadScan(`${BUILDINGS}clayp`, { repeat: [1.5, 1.5] }),
  // the stalls' linen and the banners: a 40 cm scan laid at about 85 cm, so that the weave shows from the camera
  clothP: () => loadScan(`${BUILDINGS}cloth`, { repeat: [4, 4] }),
  // a sack's UVs go once round it (about 2 m) and once from top to bottom (about 1 m)
  sackP: () => loadScan(`${BUILDINGS}sack`, { repeat: [4, 2] }),
  wood: loadPlanks,
  iron: () => ({ ...loadScan('/img/iron/iron'), photo: true }),
};

function loadCobbles() {
  const path = '/img/ground/cobble';
  const bump = loadPhoto(`${path}_h.webp`);
  sharpable(bump, `${path}_h_2k.webp`);
  return { ...loadScan(path, { hasSharp: true }), bump };
}

// Turned a quarter, so that the planks run along u as the painted ones do.
function loadPlanks() {
  const scan = loadScan('/img/wood/planks');
  for (const texture of Object.values(scan)) {
    texture.center.set(0.5, 0.5);
    texture.rotation = Math.PI / 2;
  }
  return { ...scan, photo: true };
}
