// The world map (M): an atlas of the world's regions, and a painted map of each zone with live markers on it: quests,
// traders, waystones, players and you. The map zooms (wheel, + and −) and drags; a click walks there, an Alt-click
// pings the place for your party. Its parts are in src/ui/world-map/.
import { DUNGEONS, GLACIER } from '../../shared/dungeon.js';
import { hasHome } from '../../shared/quests.js';
import { PORTALS, ZONES } from '../../shared/world.js';
import { THEME } from '../theme.js';
import { drawGlacierState } from './dungeon-map.js';
import { WORLD_AREAS } from './world-areas.js';
import { drawPings } from './world-map/markers/map-pings.js';
import { drawPeople, drawYou } from './world-map/markers/people.js';
import {
  addDungeonSpots,
  drawDoors,
  drawHouse,
  drawStash,
  drawTraders,
  drawWaystones,
} from './world-map/markers/places.js';
import { drawQuests } from './world-map/markers/quests.js';
import { drawTooltip, findSpot } from './world-map/markers/tooltip.js';
import { drawTownPortals } from './world-map/markers/town-portals.js';
import { drawNames } from './world-map/names/place-names.js';
import { createPictureLayer } from './world-map/picture-layer.js';
import { isLiveDungeon, isLiveStyle, switchStyle, zoneArt } from './world-map/pictures/zone-pictures.js';
import { createMapPointer } from './world-map/pointer.js';
import { describeTownPlace, splitTitle } from './world-map/region-notes.js';
import { createMapView } from './world-map/view.js';
import { createWindowHtml } from './world-map/window-html.js';

const FILTERS_KEY = 'rh-map-filter';
const ENTRANCE_ZOOM = 2; // zoom level a dungeon's entrance is shown at
const TRAVEL_TIP = 'Click to travel · Alt-click to ping · drag to look around · M / Esc to close';
const PREVIEW_TIP = 'Viewing another area · drag to look around';

// What the map needs from the game (src/ui/map-window.js):
//   getZone(), getPlayer() -> { x, z, rot }, getPlayerId(), getQuestPlayer(), getZoneTitle(zone), getEveryone(),
//   getPortals(), getPartyIds() -> Set, getPings(), getGlacier()
//   onTravel(x, z), onPing(x, z)
export function createWorldMap(game) {
  const element = document.createElement('div');
  element.id = 'worldmap';
  element.innerHTML = createWindowHtml();
  document.body.appendChild(element);
  const find = selector => element.querySelector(selector);
  const canvas = find('canvas');
  const context = canvas.getContext('2d');

  let isOpen = false;
  let isAtlas = false; // the world's regions instead of one zone's map
  let selectedZone = null;
  let openedFrom = null; // the zone you were in: the map follows you to the next
  const filters = loadFilters();

  const getShownZone = () => selectedZone ?? game.getZone();
  const isPreview = () => getShownZone() !== game.getZone();
  const view = createMapView(canvas, () => ZONES[getShownZone()].bounds);
  const pictures = createPictureLayer(draw);
  const pointer = createMapPointer(canvas, view, { redraw: draw, onPick: pickPlace });

  function open() {
    isOpen = true;
    element.classList.add('open');
    showZone();
  }

  function close() {
    isOpen = false;
    element.classList.remove('open');
    pictures.free();
    pointer.reset();
  }

  function showAtlas() {
    isAtlas = true;
    pointer.reset();
    element.classList.add('atlas-open');
    updateFilterButtons();
    find('.wm-name').textContent = 'World Map';
    find('.wm-sub').textContent = 'Ravenhold';
    find('.wm-where').textContent = 'Select a region · Locked islands are coming soon';
    find('.wm-area[data-zone]').focus({ preventScroll: true });
  }

  // `entrance` is the door to a dungeon to look at; without one the map opens on you.
  function showZone(zone = game.getZone(), entrance = null) {
    const wasAtlas = isAtlas;
    const isNewPlace = wasAtlas || zone !== getShownZone() || openedFrom !== game.getZone();
    if (entrance) view.zoomLevel = ENTRANCE_ZOOM;
    else if (isNewPlace) view.zoomLevel = 0;
    selectedZone = zone;
    openedFrom = game.getZone();
    isAtlas = false;
    pointer.reset();
    element.classList.remove('atlas-open');
    element.classList.toggle('remote-map', isPreview());
    find('.wm-tip').textContent = isPreview() ? PREVIEW_TIP : TRAVEL_TIP;
    view.layout();
    const middle = entrance ?? (isPreview() ? null : game.getPlayer());
    if (middle) view.lookAt(middle.x, middle.z);
    updateTitle(zone);
    updateStyleButton();
    updateFilterButtons();
    draw();
    if (wasAtlas) find('.wm-world').focus({ preventScroll: true });
  }

  function updateTitle(zone) {
    const [name, subtitle = ''] = splitTitle(game.getZoneTitle(zone));
    find('.wm-name').textContent = name;
    find('.wm-sub').textContent = WORLD_AREAS.find(area => area.zone === zone)?.name ?? subtitle;
  }

  function updateFilterButtons() {
    for (const button of element.querySelectorAll('.wm-f[data-f]')) {
      const isOn = Boolean(filters[button.dataset.f]);
      button.classList.toggle('on', isOn);
      button.setAttribute('aria-pressed', String(isOn));
    }
    element.classList.toggle('hide-dungeons', !filters.dungeons);
  }

  function updateStyleButton() {
    const button = find('.wm-style');
    const isDungeon = Boolean(DUNGEONS[getShownZone()]);
    const hasStyles = THEME.id === 'dark' && (isDungeon || getShownZone() === 'town');
    const otherStyle = isDungeon ? 'Classic map' : 'Painted map';
    button.style.display = hasStyles ? '' : 'none';
    button.textContent = isLiveStyle() ? 'Live map' : otherStyle;
    button.classList.toggle('on', isLiveStyle());
    button.setAttribute('aria-pressed', String(isLiveStyle()));
  }

  function pickPlace(x, z, isPing) {
    if (isPreview()) return;
    if (isPing) {
      game.onPing(x, z);
      return;
    }
    game.onTravel(x, z);
    close();
  }

  function draw() {
    if (!isOpen || isAtlas) return;
    if (openedFrom !== game.getZone()) {
      showZone();
      return;
    }
    const player = game.getPlayer();
    if (!player) return;
    const frame = createFrame(context, view, getShownZone());
    pictures.draw(frame, pointer.isDragging);
    // the live style turns itself off if its textures can't be loaded
    if (find('.wm-style').classList.contains('on') !== isLiveStyle()) updateStyleButton();
    drawMarkers(frame);
    drawPlaceNames(frame, player);
    for (const drawOverlay of frame.overlays) {
      drawOverlay();
    }
    if (!isPreview()) drawYou(frame, player);
    context.strokeStyle = 'rgba(0,0,0,0.7)';
    context.lineWidth = 2 * view.ratio;
    context.strokeRect(1, 1, canvas.width - 2, canvas.height - 2);
    drawPointerNote(frame);
    updateWhereabouts(frame.zone, player);
  }

  function drawMarkers(frame) {
    const player = game.getQuestPlayer();
    if (frame.zone === 'town') {
      if (filters.quests) drawQuests(frame, player);
      if (filters.traders) drawTraders(frame);
      drawWaystones(frame, player);
      if (hasHome(player)) drawHouse(frame);
      addDungeonSpots(frame);
    }
    if (frame.zone === 'home') drawStash(frame);
    drawDoors(frame, game.getZoneTitle);
    drawTownPortals(frame, game.getPortals(), game.getPlayerId());
    drawPeople(frame, game.getEveryone(), game.getPlayerId(), game.getPartyIds());
    drawPings(frame, game.getPings());
  }

  function drawPlaceNames(frame, player) {
    const { zone, ratio, toScreen } = frame;
    const glacier = zone === 'glacier' && game.getGlacier();
    if (glacier) drawGlacierState(context, GLACIER, glacier, toScreen, ratio);
    const hasNames = zone === 'town' || isLiveDungeon(zone, zoneArt(zone));
    if (hasNames && filters.names) drawNames(frame, player, game.getQuestPlayer(), isPreview());
  }

  function drawPointerNote(frame) {
    if (!pointer.place || pointer.isDragging) return;
    const spot = findSpot(frame, view.toScreen(...pointer.place));
    canvas.style.cursor = spot ? 'pointer' : '';
    if (spot) drawTooltip(frame, spot);
  }

  function updateWhereabouts(zone, player) {
    const describe = (x, z) => (zone === 'town' ? describeTownPlace(x, z) : game.getZoneTitle(zone));
    let text = `Current location: ${describe(player.x, player.z)}`;
    if (pointer.place) text = describe(...pointer.place);
    else if (isPreview()) text = 'Preview only · Travel is unavailable here';
    find('.wm-where').textContent = text;
  }

  function connectButtons() {
    find('.wm-world').onclick = showAtlas;
    find('.wm-local').onclick = () => showZone();
    find('.wm-x').onclick = close;
    for (const button of element.querySelectorAll('.wm-area[data-zone]')) {
      button.onclick = () => showZone(button.dataset.zone);
    }
    for (const button of element.querySelectorAll('.wm-entrance')) {
      const entrance = PORTALS.find(portal => portal.id === button.dataset.portal);
      button.onclick = () => showZone(entrance.zone, entrance);
    }
    for (const button of element.querySelectorAll('.wm-f[data-f]')) {
      button.onclick = () => toggleFilter(button.dataset.f);
    }
    for (const button of element.querySelectorAll('.wm-zoom [data-z]')) {
      button.onclick = () => zoomTo(view.zoomLevel + Number(button.dataset.z));
    }
    find('.wm-centre').onclick = centreOnPlayer;
    find('.wm-style').onclick = () => {
      switchStyle();
      pictures.free();
      updateStyleButton();
      draw();
    };
  }

  function toggleFilter(name) {
    filters[name] = !filters[name];
    saveFilters(filters);
    updateFilterButtons();
    draw();
  }

  function zoomTo(level) {
    view.setZoom(level);
    draw();
  }

  function centreOnPlayer() {
    const player = game.getPlayer();
    if (!player) return;
    view.setZoom(Math.max(1, view.zoomLevel));
    view.lookAt(player.x, player.z);
    draw();
  }

  connectButtons();
  element.addEventListener('click', event => {
    if (event.target === element) close();
  });
  // Enter and Space press the map's buttons, not the game's keys
  element.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
  });
  addEventListener('resize', () => {
    if (!isOpen || isAtlas) return;
    view.layout();
    draw();
  });

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    isOpen: () => isOpen,
    draw,
    prepare: () => zoneArt(game.getZone()),
    el: element,
  };
}

// What everything drawn on the map is given. `spots` are what the pointer can find; `drawOnTop` keeps something to be
// drawn over all the markers and names.
function createFrame(context, view, zone) {
  const { scale, ratio, zoomLevel, toScreen } = view;
  const time = performance.now() / 1000;
  const spots = [];
  const overlays = [];
  return {
    context,
    zone,
    scale,
    ratio,
    zoomLevel,
    toScreen,
    time,
    pulse: 0.5 + 0.5 * Math.sin(time * 4),
    spots,
    overlays,
    drawOnTop: drawOverlay => overlays.push(drawOverlay),
    addSpot(place, radius, title, note) {
      const [x, y] = toScreen(place.x, place.z);
      spots.push({ x, y, radius: radius * ratio, title, note });
    },
  };
}

function loadFilters() {
  const filters = { dungeons: true, quests: true, traders: true, names: true };
  try {
    return { ...filters, ...JSON.parse(localStorage.getItem(FILTERS_KEY)) };
  } catch {
    return filters; // no storage in this browser, or something else was saved there
  }
}

function saveFilters(filters) {
  try {
    localStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
  } catch {
    // no storage: the choice lasts until the page is closed
  }
}
