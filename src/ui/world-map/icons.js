// The map's icons, drawn in a box of 24 x 24: on the map (drawIcon) and in its buttons and legend (iconSvg).
const BOX = 24;
const EDGE = '#1a0b06';

const OUTLINES = {
  bag:
    'M8.5 3 H15.5 L14 6.5 C18.5 8.5 20.5 12.5 20.5 16.5 C20.5 20 17 21.5 12 21.5 ' +
    'C7 21.5 3.5 20 3.5 16.5 C3.5 12.5 5.5 8.5 10 6.5 Z',
  house: 'M12 2.5 L22 11 H19 V21.5 H5 V11 H2 Z',
  chest: 'M3 9 Q3 5 7 5 H17 Q21 5 21 9 V20 H3 Z',
  waystone: 'M8.5 21.5 L7.5 7 L12 2.5 L16.5 7 L15.5 21.5 Z',
};

const SHAPES = Object.fromEntries(Object.entries(OUTLINES).map(([kind, outline]) => [kind, new Path2D(outline)]));

const DETAILS = { bag: drawBagTie, house: drawDoor, chest: drawChestLid };

function drawBagTie(context, colour) {
  context.strokeStyle = colour;
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(9.5, 6.8);
  context.lineTo(14.5, 6.8);
  context.stroke();
}

function drawDoor(context, colour) {
  context.fillStyle = colour;
  context.fillRect(10, 14.5, 4, 7);
}

function drawChestLid(context, colour) {
  context.fillStyle = colour;
  context.fillRect(3, 10.5, 18, 1.8);
  context.fillRect(10.5, 9, 3, 5);
}

// With its middle at x, y.
export function drawIcon(context, kind, [x, y], { size, fill, edge, detail }) {
  context.save();
  context.translate(x - size / 2, y - size / 2);
  context.scale(size / BOX, size / BOX);
  context.lineJoin = 'round';
  context.lineWidth = 3.2;
  context.strokeStyle = edge;
  context.stroke(SHAPES[kind]);
  context.fillStyle = fill;
  context.fill(SHAPES[kind]);
  DETAILS[kind]?.(context, detail);
  context.restore();
}

export function iconSvg(kind, fill) {
  return `<svg viewBox="0 0 24 24" width="18" height="18">
    <g fill="${fill}" stroke="${EDGE}" stroke-width="1.6" stroke-linejoin="round"><path d="${OUTLINES[kind]}"/></g>
  </svg>`;
}
