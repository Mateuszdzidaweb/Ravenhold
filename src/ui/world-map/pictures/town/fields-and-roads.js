// The farm's striped fields and haystacks, and the dirt roads, on the town's picture.
import { roadWalk } from '../../../../../shared/roads.js';
import { DIRT_PATHS, PROPS } from '../../../../../shared/world.js';
import { fillEllipse, traceLine } from '../painter.js';
import { layTexture } from './ground.js';

const VEGETABLE_GREENS = ['#6a7a40', '#5c6c38'];
const WIDEST_ROAD = 4.4; // metres

export function paintFields(painter) {
  PROPS.filter(prop => prop.type === 'field').forEach((field, index) => paintField(painter, field, index));
  PROPS.filter(prop => prop.type === 'hay').forEach(hay => paintHaystack(painter, hay));
}

function paintField({ context, metre, toMap, ink }, field, index) {
  const width = field.w * metre;
  const height = field.d * metre;
  context.save();
  context.translate(...toMap(field.x - field.w / 2, field.z - field.d / 2));
  context.fillStyle = field.crop === 'wheat' ? '#c8a850' : VEGETABLE_GREENS[index % VEGETABLE_GREENS.length];
  context.fillRect(0, 0, width, height);
  if (ink) layTexture(context, ink.grass, 0.34, width, height);
  // the rows
  context.strokeStyle = 'rgba(90,70,30,0.35)';
  context.lineWidth = metre * 0.15;
  for (let y = metre * 0.6; y < height; y += metre * 0.7) {
    traceLine(context, [
      [0, y],
      [width, y],
    ]);
    context.stroke();
  }
  // the fence
  context.strokeStyle = '#6a5034';
  context.lineWidth = metre * 0.18;
  context.setLineDash([metre * 0.6, metre * 0.3]);
  context.strokeRect(0, 0, width, height);
  context.setLineDash([]);
  context.restore();
}

function paintHaystack({ context, metre, toMap }, { x, z }) {
  context.strokeStyle = '#5a4424';
  context.lineWidth = metre * 0.12;
  fillEllipse(context, '#d9c27a', toMap(x, z), [metre * 0.7, metre * 0.5]);
  context.stroke();
}

// A dark rim, the dirt, then a lighter middle worn by wheels.
export function paintRoads({ context, metre, toMap, ink }) {
  const roads = DIRT_PATHS.map(road => ({ points: findMiddle(road), width: Math.min(road.w, WIDEST_ROAD) }));
  const layers = [
    { share: 1.25, colour: 'rgba(60,42,22,0.8)' },
    { share: 1, colour: ink?.dirt ?? '#a5875a' },
    { share: 0.45, colour: 'rgba(200,175,130,0.55)' },
  ];
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const { share, colour } of layers) {
    for (const { points, width } of roads) {
      traceLine(
        context,
        points.map(([x, z]) => toMap(x, z)),
      );
      context.strokeStyle = colour;
      context.lineWidth = width * metre * share * 0.62;
      context.stroke();
    }
  }
}

// The line down the middle, winding as the 3D tracks do.
function findMiddle(road) {
  const points = [];
  const wind = (distance, { phase }) => Math.sin(distance * 0.21 + phase) * 1.1 + Math.sin(distance * 0.67) * 0.25;
  roadWalk(road, 1.5, wind, (x, z) => points.push([x, z]));
  return points;
}
