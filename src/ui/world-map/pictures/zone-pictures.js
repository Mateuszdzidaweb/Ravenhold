// One picture for each zone, made the first time it is needed and shared by the world map and the minimap.
//
// Dark fantasy has two styles. The live one is painted here with the brushes' textures (map-brushes.js, dungeon-map.js)
// from the world as it is now; the other is a painting of the town (painted-town.js) and the plain drawn dungeons. The
// live style falls back to the other while its textures load, or if they can't be loaded.
import { DUNGEONS } from '../../../../shared/dungeon.js';
import { ZONES } from '../../../../shared/world.js';
import { MAP_MARKS } from '../../../render/world/map-marks.js';
import { THEME } from '../../../theme.js';
import { loadDungeonPainter } from '../../dungeon-map.js';
import { loadMapBrushes } from '../../map-brushes.js';
import { paintDungeon } from './dungeon-picture.js';
import { coverWithPainting } from './painted-town.js';
import { createZoneCanvas, PIXELS_PER_METRE } from './painter.js';
import { paintRoom } from './room-picture.js';
import { paintTown } from './town-picture.js';

const STYLE_KEY = 'rh-map-style';
const isDark = THEME.id === 'dark';

let isLive = readStyle();

const drawn = {}; // zone -> its drawn picture
const finished = new Set(); // zones whose drawn picture won't change any more

let brushes = null;
let brushesLoading = null;
let liveTown = null;
let liveTownTree = null; // the first tree of the world it was painted from: another world, another first tree

let paintLiveDungeon = null;
let dungeonPainterLoading = null;
const liveDungeons = new Map(); // zone -> its live picture

function readStyle() {
  try {
    return localStorage.getItem(STYLE_KEY) !== 'painted';
  } catch {
    return true; // no storage in this browser
  }
}

export const isLiveStyle = () => isLive;

export function switchStyle() {
  isLive = !isLive;
  try {
    localStorage.setItem(STYLE_KEY, isLive ? 'live' : 'painted');
  } catch {
    // no storage: the choice lasts until the page is closed
  }
}

const wantsLiveTown = zone => zone === 'town' && isDark && isLive;

export function zoneArt(zone) {
  return findLiveDungeon(zone) ?? findLiveTown(zone) ?? findDrawnPicture(zone);
}

export function zoneArtReady(zone) {
  if (wantsLiveTown(zone) && brushes) return true;
  return Boolean(drawn[zone]) && finished.has(zone);
}

export const isLiveTown = picture => picture === liveTown;
export const isLiveDungeon = (zone, picture) => liveDungeons.get(zone) === picture;

// Paints a zone's picture again, for a canvas that shows it at another size.
export function repaint(canvas, zone, picture) {
  const { bounds } = ZONES[zone];
  if (isLiveTown(picture)) paintTown(canvas, bounds, brushes);
  else if (isLiveDungeon(zone, picture)) paintLiveDungeon(canvas, bounds, DUNGEONS[zone], PIXELS_PER_METRE);
  else paintDrawnPicture(canvas, zone);
}

function paintDrawnPicture(canvas, zone) {
  const { bounds } = ZONES[zone];
  if (zone === 'town') paintTown(canvas, bounds);
  else if (DUNGEONS[zone]) paintDungeon(canvas, bounds, DUNGEONS[zone]);
  else paintRoom(canvas, bounds, zone);
}

function findDrawnPicture(zone) {
  if (drawn[zone]) return drawn[zone];
  const { bounds } = ZONES[zone];
  const canvas = createZoneCanvas(bounds);
  paintDrawnPicture(canvas, zone);
  drawn[zone] = canvas;
  if (isDark && zone === 'town') coverWithPainting(canvas, bounds, () => finished.add(zone));
  else finished.add(zone);
  return canvas;
}

function findLiveDungeon(zone) {
  if (!isLive || !isDark || !DUNGEONS[zone]) return null;
  dungeonPainterLoading ??= loadDungeonPainter()
    .then(paint => {
      paintLiveDungeon = paint;
    })
    .catch(error => {
      console.warn('Using the original dungeon maps because the illustrated textures could not load.', error);
    });
  if (!paintLiveDungeon) return null;
  if (!liveDungeons.has(zone)) {
    const { bounds } = ZONES[zone];
    const canvas = createZoneCanvas(bounds);
    paintLiveDungeon(canvas, bounds, DUNGEONS[zone], PIXELS_PER_METRE);
    liveDungeons.set(zone, canvas);
  }
  return liveDungeons.get(zone);
}

function findLiveTown(zone) {
  if (!wantsLiveTown(zone)) return null;
  brushesLoading ??= loadMapBrushes()
    .then(loaded => {
      brushes = loaded;
    })
    .catch(error => {
      console.warn('Using the painted map because the map textures could not load.', error);
      isLive = false;
      brushesLoading = null;
    });
  if (!brushes) return null;
  if (!liveTown || liveTownTree !== MAP_MARKS.trees[0]) {
    const { bounds } = ZONES.town;
    liveTown = createZoneCanvas(bounds);
    paintTown(liveTown, bounds, brushes);
    [liveTownTree] = MAP_MARKS.trees;
  }
  return liveTown;
}
