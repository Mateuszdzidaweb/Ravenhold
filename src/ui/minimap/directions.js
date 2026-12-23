// Where to go, on the minimap: quests, your party and pings. In view each has a mark on its place; out of view, an
// arrow on the rim towards it.
// `map`: { context: with its origin in the middle, half: of the canvas's width, me, scale: pixels to a metre }.
import { getQuestGoals } from '../../game/quest-goals.js';
import { questGivers } from '../../game/townspeople/quest-givers.js';
import { THEME } from '../../theme.js';
import { drawDiamond, drawDisc, drawPolygon, IS_ROUND } from './shapes.js';

const RIM = 14; // pixels from the edge
const PARTY_COLOUR = '#5ee07a';
const PING_COLOUR = '#ffc040';
const DARK_BROWN = '#2a1600';

// Pointing right, from the middle
const ARROW = [
  [9, 0],
  [-6, -7],
  [-3, 0],
  [-6, 7],
];
const QUEST_ARROW = [
  [11, 0],
  [-7, -9],
  [-3, 0],
  [-7, 9],
];

const OFFER = { back: '#c9962e', ring: '#ffe6a0' }; // a new quest to take
const GO_BACK = { back: '#3d8a2a', ring: '#c8f0a0' }; // someone your quest sends you to

// The ring of a ping, in pixels
const RING_START = 6;
const RING_REACH = 14;
const RING_SPEED = 14; // a second

// Of someone to talk to or to hand a quest in to.
const isPerson = ({ kind }) => kind === 'turnin' || kind === 'talk';

// From the middle, turned like the camera.
function findSpot({ me, scale }, { x, z }) {
  const { yaw } = THEME.camera;
  const east = (x - me.x) * scale;
  const south = (z - me.z) * scale;
  return [east * Math.cos(yaw) - south * Math.sin(yaw), east * Math.sin(yaw) + south * Math.cos(yaw)];
}

// The map's middle to the spot, as the shape of the map measures it.
const getReach = ([x, y]) => (IS_ROUND ? Math.hypot(x, y) : Math.max(Math.abs(x), Math.abs(y)));

const isInView = ({ half }, spot) => getReach(spot) < half - RIM;

function drawRimArrow({ context, half }, spot, corners, look) {
  const [x, y] = spot;
  const share = (half - RIM) / getReach(spot);
  context.save();
  context.translate(x * share, y * share);
  context.rotate(Math.atan2(y, x));
  drawPolygon(context, corners, look);
  context.restore();
}

// ---------------------------------------------------------------- party and pings
export function drawPartyArrows(map, zone, everyone, partyIds) {
  if (!partyIds.size) return;
  for (const entity of everyone) {
    if (entity.zone !== zone || !partyIds.has(entity.d.id) || entity.d.hp <= 0) continue;
    const spot = findSpot(map, entity);
    if (!isInView(map, spot)) drawSmallArrow(map, spot, PARTY_COLOUR);
  }
}

const drawSmallArrow = (map, spot, fill) => drawRimArrow(map, spot, ARROW, { fill, edge: '#0a1a08', edgeWidth: 2 });

export function drawPings(map, zone, pings) {
  for (const ping of pings) {
    if (ping.zone !== zone) continue;
    const spot = findSpot(map, ping);
    if (isInView(map, spot)) drawPing(map, spot, (performance.now() - ping.t0) / 1000);
    else drawSmallArrow(map, spot, PING_COLOUR);
  }
}

// `age` in seconds. Its ring ripples out again and again.
function drawPing({ context }, [x, y], age) {
  const grown = (age * RING_SPEED) % RING_REACH;
  const edge = `rgba(255,192,64,${0.9 - grown / 16})`;
  drawDisc(context, x, y, { radius: RING_START + grown, edge, edgeWidth: 3 });
  drawDisc(context, x, y, { radius: 4.5, fill: PING_COLOUR, edge: DARK_BROWN, edgeWidth: 1.5 });
}

// ---------------------------------------------------------------- quests
// Over whoever has a new quest for you, unless the quests you follow lead to them already.
export function drawOffers(map) {
  const people = getQuestGoals().filter(isPerson);
  for (const { npc, hasOffer } of questGivers) {
    if (!hasOffer || people.some(({ x, z }) => x === npc.x && z === npc.z)) continue;
    const spot = findSpot(map, npc);
    if (isInView(map, spot)) drawInfoSign(map, spot, OFFER);
  }
}

// `time` in seconds. The rim shows the way to each quest's nearest place only.
export function drawQuestGoals(map, time) {
  const goals = getQuestGoals();
  const nearest = findNearestGoals(goals, map.me);
  const pulse = 0.6 + 0.4 * Math.sin(time * 5);
  for (const goal of goals) {
    const spot = findSpot(map, goal);
    const fill = goal.main ? `rgba(255,214,96,${pulse})` : `rgba(214,222,232,${pulse})`;
    const look = { fill, edge: DARK_BROWN, edgeWidth: 2.5 };
    if (!isInView(map, spot)) {
      if (nearest.get(goal.q) === goal) drawRimArrow(map, spot, QUEST_ARROW, look);
    } else if (isPerson(goal)) {
      drawInfoSign(map, spot, GO_BACK);
    } else {
      drawGoal(map, spot, look);
    }
  }
}

// By quest.
function findNearestGoals(goals, me) {
  const nearest = new Map();
  const getDistance = ({ x, z, r: radius, kind }) => {
    return Math.hypot(x - me.x, z - me.z) - (kind === 'hunt' ? radius : 0);
  };
  for (const goal of goals) {
    const best = nearest.get(goal.q);
    if (!best || getDistance(goal) < getDistance(best)) nearest.set(goal.q, goal);
  }
  return nearest;
}

function drawGoal({ context }, [x, y], look) {
  context.save();
  context.translate(x, y);
  drawDiamond(context, { half: 6, ...look, isFilledFirst: true });
  context.restore();
}

// An "i" on a round sign.
function drawInfoSign({ context }, [x, y], { back, ring }) {
  drawDisc(context, x, y, { radius: 15, fill: back, edge: '#1a1206', edgeWidth: 3 });
  drawDisc(context, x, y, { radius: 12, edge: ring, edgeWidth: 1.5 });
  context.fillStyle = '#fff8e6';
  context.font = "700 22px Georgia, 'Times New Roman', serif";
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('i', x, y + 1);
}
