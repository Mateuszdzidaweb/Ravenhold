// The dungeons' photo-scanned surfaces (Poly Haven, CC0). They load as the first dungeon is built, so that the graphics
// card holds them only once somebody has gone into one.
import { loadPhoto } from './photos.js';

const FOLDER = '/img/dungeon/';

let scans = null;
const cliff = {};

export function dungeonTextures() {
  scans ||= {
    caveFloor: loadPair('cavefloor'),
    caveWall: loadPair('cavewall'),
    cliff: { map: cliffTex('c'), normal: cliffTex('n') },
    crypt: loadPair('crypt'),
    trail: loadPair('trail'),
    ice: loadPair('ice'),
    // the glacier's open snow
    snowC: loadPhoto(`${FOLDER}snowc.webp`, { isColour: true }),
    snowN: loadPhoto(`${FOLDER}snow_n.webp`),
  };
  return scans;
}

const loadPair = name => ({
  map: loadPhoto(`${FOLDER}${name}_c.webp`, { isColour: true }),
  normal: loadPhoto(`${FOLDER}${name}_n.webp`),
});

// The cliff's colour ('c') or slopes ('n'). The Earthbreaker's stone (earth.js) shares it with the dungeons.
export function cliffTex(kind) {
  cliff[kind] ||= loadPhoto(`${FOLDER}cliff_${kind}.webp`, { isColour: kind === 'c' });
  return cliff[kind];
}
