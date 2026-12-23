// The minimap: the zone's picture turning under you, with the places, creatures and people around you on it, and marks
// on its rim towards your quests, party and pings.
import { getDungeon } from '../game/places/where.js';
import { findQuestGoals } from '../game/quest-goals.js';
import { THEME } from '../theme.js';
import { drawOffers, drawPartyArrows, drawPings, drawQuestGoals } from './minimap/directions.js';
import { drawBraziers, drawIceWalls } from './minimap/glacier.js';
import { drawEveryone, drawYou } from './minimap/people.js';
import { drawChests, drawDoors, drawHouse, drawStash, drawTownPortals, drawWaystones } from './minimap/places.js';
import { ALL_ROUND, IS_PAINTED, IS_ROUND, PIXELS_PER_METRE } from './minimap/shapes.js';
import { drawZonePicture } from './minimap/zone-picture.js';

const ROUND_BACK = '#5a6a3a';

export function createMinimap(game) {
  const canvas = game.$('minimap');
  const context = canvas.getContext('2d');
  const partyIds = new Set(); // without you
  let shade; // the darker edges, made once

  function draw() {
    if (!game.me) return;
    updatePartyIds();
    context.clearRect(0, 0, canvas.width, canvas.width);
    context.save();
    drawBackground();
    drawWorld();
    context.restore();
    if (IS_PAINTED) darkenEdges();
    context.save();
    drawDirections();
    context.restore();
  }

  function updatePartyIds() {
    partyIds.clear();
    for (const { id } of game.party?.members || []) {
      if (id && id !== game.myId) partyIds.add(id);
    }
  }

  function drawBackground() {
    const size = canvas.width;
    if (IS_ROUND) {
      context.beginPath();
      context.arc(size / 2, size / 2, size / 2, 0, ALL_ROUND);
      context.clip();
    }
    if (!IS_ROUND && !IS_PAINTED) return; // High fantasy's is see-through
    context.fillStyle = IS_ROUND ? ROUND_BACK : getColourPastTheEdge(game.myZone);
    context.fillRect(0, 0, size, size);
  }

  // What lies in the world, turned like the camera. A place is at its x and z times PIXELS_PER_METRE here.
  function drawWorld() {
    const { me, myId, myZone: zone } = game;
    const zoom = getZoom();
    context.translate(canvas.width / 2, canvas.width / 2);
    context.rotate(THEME.camera.yaw);
    context.scale(zoom, zoom);
    context.translate(-me.x * PIXELS_PER_METRE, -me.z * PIXELS_PER_METRE);
    drawZonePicture(context, zone);
    drawHouse(context, zone, game.meQ());
    drawStash(context, zone);
    drawDoors(context, zone);
    if (zone === 'town') drawWaystones(context, game.meQ());
    if (zone === 'glacier' && game.world.glacierObj) {
      drawIceWalls(context, game.world.glacierObj);
      drawBraziers(context, game.world.glacierObj);
    }
    drawTownPortals(context, zone, game.lastTps, myId);
    drawChests(context, zone, game.chestViews.values());
    drawEveryone(context, zone, game.ents.values(), { myId, partyIds });
    drawYou(context, me, game.ents.get(myId)?.rot);
  }

  function darkenEdges() {
    const size = canvas.width;
    shade ??= createShade(context, size);
    context.fillStyle = shade;
    context.fillRect(0, 0, size, size);
  }

  // Upright marks, measured from the middle.
  function drawDirections() {
    const { me, myZone: zone, time } = game;
    const map = { context, half: canvas.width / 2, me, scale: PIXELS_PER_METRE * getZoom() };
    context.translate(map.half, map.half);
    findQuestGoals();
    if (zone === 'town') drawOffers(map);
    drawPartyArrows(map, zone, game.ents.values(), partyIds);
    drawPings(map, zone, game.pings);
    drawQuestGoals(map, time);
  }

  const getZoom = () => game.ui.state.mapZoom || 1;

  return { canvas, draw };
}

function getColourPastTheEdge(zone) {
  const dungeon = getDungeon(zone);
  if (!dungeon) return '#14120c';
  return dungeon.theme === 'ice' ? '#0c1822' : '#0b0907';
}

function createShade(context, size) {
  const middle = size / 2;
  const shade = context.createRadialGradient(middle, middle, size * 0.3, middle, middle, size * 0.74);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.6)');
  return shade;
}
