// The zone's picture under the minimap. In Dark fantasy it is the world map's (pictures/zone-pictures.js) at the
// minimap's own scale; until that is painted, and in the other themes, it is a plain map.
import { ZONES } from '../../../shared/world.js';
import { BORDER_WIDTH, zoneBorder } from '../world-map/pictures/border-picture.js';
import { zoneArt, zoneArtReady } from '../world-map/pictures/zone-pictures.js';
import { paintPlainMap } from './plain-map.js';
import { IS_PAINTED, PIXELS_PER_METRE } from './shapes.js';

const plainMaps = new Map(); // by zone
const pictures = new Map(); // by zone: { source: the world map's, small }
let zoneToPaint = null; // when the browser is next idle

const runWhenIdle = window.requestIdleCallback || setTimeout;

export function drawZonePicture(context, zone) {
  const { minX, minZ } = ZONES[zone].bounds;
  if (IS_PAINTED && zoneArtReady(zone)) drawBorder(context, zone);
  context.drawImage(getPicture(zone), minX * PIXELS_PER_METRE, minZ * PIXELS_PER_METRE);
}

// The ridges past the edges.
function drawBorder(context, zone) {
  const border = zoneBorder(zone);
  if (!border) return;
  const { minX, maxX, minZ, maxZ } = ZONES[zone].bounds;
  context.drawImage(
    border,
    (minX - BORDER_WIDTH) * PIXELS_PER_METRE,
    (minZ - BORDER_WIDTH) * PIXELS_PER_METRE,
    (maxX - minX + 2 * BORDER_WIDTH) * PIXELS_PER_METRE,
    (maxZ - minZ + 2 * BORDER_WIDTH) * PIXELS_PER_METRE,
  );
}

function getPicture(zone) {
  if (!IS_PAINTED) return getPlainMap(zone);
  if (!zoneArtReady(zone)) {
    paintSoon(zone);
    return getPlainMap(zone);
  }
  const source = zoneArt(zone);
  if (pictures.get(zone)?.source !== source) pictures.set(zone, { source, small: scaleDown(source, zone) });
  return pictures.get(zone).small;
}

function getPlainMap(zone) {
  if (!plainMaps.has(zone)) plainMaps.set(zone, paintPlainMap(zone));
  return plainMaps.get(zone);
}

function paintSoon(zone) {
  if (zoneToPaint) return;
  zoneToPaint = zone;
  runWhenIdle(() => {
    zoneToPaint = null;
    zoneArt(zone);
  });
}

function scaleDown(source, zone) {
  const { minX, maxX, minZ, maxZ } = ZONES[zone].bounds;
  const small = document.createElement('canvas');
  small.width = Math.round((maxX - minX) * PIXELS_PER_METRE);
  small.height = Math.round((maxZ - minZ) * PIXELS_PER_METRE);
  const context = small.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, small.width, small.height);
  return small;
}
