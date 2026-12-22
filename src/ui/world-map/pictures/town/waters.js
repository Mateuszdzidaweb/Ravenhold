// The lake, the pond, the bog and the beck on the town's picture: a muddy rim, and water darker towards the middle.
import { PROPS, streamPath, waterRim } from '../../../../../shared/world.js';
import { fillShape, strokeLines, traceLine } from '../painter.js';

const RIM_CORNERS = 48;
const WATER = '#1f4a50';

export function paintWaters(painter) {
  for (const water of PROPS.filter(prop => prop.zone === 'town' && prop.type === 'water')) {
    if (water.pts) paintStream(painter, water);
    else if (water.kind === 'bog') paintBog(painter, water);
    else paintLake(painter, water);
  }
}

function paintStream({ context, metre, toMap, ink }, stream) {
  const course = streamPath(stream).map(([x, z]) => toMap(x, z));
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const { colour, share } of [
    { colour: '#3a3222', share: 1.9 }, // the banks
    { colour: ink?.sea ?? WATER, share: 1 },
  ]) {
    context.strokeStyle = colour;
    context.lineWidth = stream.width * metre * share;
    traceLine(context, course);
    context.stroke();
  }
}

// The water's edge, `share` of the way out from its middle and `beyond` metres further.
function findRim({ toMap }, water, share, beyond = 0) {
  const corners = [];
  for (let index = 0; index <= RIM_CORNERS; index++) {
    const angle = (index / RIM_CORNERS) * Math.PI * 2;
    const reach = waterRim(water, angle) * share;
    const x = water.x + Math.cos(angle) * ((water.w / 2) * reach + beyond);
    corners.push(toMap(x, water.z + Math.sin(angle) * ((water.d / 2) * reach + beyond)));
  }
  return corners;
}

function paintBog(painter, bog) {
  const { context } = painter;
  fillShape(context, '#2c2a1a', findRim(painter, bog, 1, 1.2));
  fillShape(context, '#1a2014', findRim(painter, bog, 1));
  fillShape(context, '#10140c', findRim(painter, bog, 0.6));
}

function paintLake(painter, lake) {
  const { context, metre, toMap, ink, randomBetween } = painter;
  fillShape(context, '#3a3222', findRim(painter, lake, 1, 1.2));
  fillShape(context, ink?.sea ?? WATER, findRim(painter, lake, 1));
  fillShape(context, ink ? '#083b4266' : '#153a42', findRim(painter, lake, 0.6));
  for (let ripple = 0; ripple < 3; ripple++) {
    const rippleX = lake.x + randomBetween(-0.25, 0.25) * lake.w;
    const [x, y] = toMap(rippleX, lake.z + randomBetween(-0.25, 0.25) * lake.d);
    strokeLines(context, { colour: 'rgba(200,230,230,0.25)', width: metre * 0.25 }, [
      [
        [x - metre, y],
        [x + metre, y],
      ],
    ]);
  }
}
