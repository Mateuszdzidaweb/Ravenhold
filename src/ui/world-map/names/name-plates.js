// Names on the map, on dark enamel plates that never cover each other or a marker. Each one tries where it belongs,
// then close round it; failing that the name alone, without its second line; failing that it is left out until the map
// is zoomed in.
const TRIES = [
  [0, 0],
  [0, -1.1],
  [0, 1.1],
  [0.35, 0],
  [-0.35, 0],
  [0.35, -1.1],
  [-0.35, -1.1],
  [0.35, 1.1],
  [-0.35, 1.1],
  [0, -2.2],
  [0, 2.2],
]; // [plates to the right, plates down]

const NOTE_SIZE = 0.6; // of the name's

const createFont = (size, weight) => `${weight} ${size}px Cinzel, Georgia, serif`;

const overlaps = (box, other) =>
  box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top;

const boxAround = ({ x, y }, radius) => ({ left: x - radius, right: x + radius, top: y - radius, bottom: y + radius });

export function writeName(context, text, x, y, { size, colour, weight = 700 }) {
  context.font = createFont(size, weight);
  context.lineWidth = Math.max(3, size / 3.4);
  context.strokeStyle = 'rgba(12,8,4,0.92)';
  context.strokeText(text, x, y);
  context.fillStyle = colour;
  context.fillText(text, x, y);
}

// `edges` is the map's own rectangle on the screen, `player` your place on it (null when you look at another zone).
// Returns place(name, note, x, y, look): true if it found a spot.
export function createNamePlates(frame, edges, player) {
  const { context, ratio, zoomLevel, spots } = frame;
  const taken = [...findControls(context.canvas, ratio), ...spots.map(spot => boxAround(spot, spot.radius))];
  if (player) taken.push(boxAround(player, 12 * ratio));
  const margin = 4 * ratio;

  function measure(text, size, weight) {
    context.font = createFont(size, weight);
    return context.measureText(text).width;
  }

  function placePlate(name, note, x, y, look) {
    const { size } = look;
    const noteWidth = note ? measure(note, size * NOTE_SIZE, 500) : 0;
    const width = Math.max(measure(name, size, 700), noteWidth) + size * 1.7;
    const height = size * (note ? 2.5 : 1.75);
    const [halfWidth, halfHeight] = [width / 2, height / 2];
    for (const [across, down] of TRIES) {
      const rightmost = edges.right - margin - halfWidth;
      const lowest = edges.bottom - margin - halfHeight;
      const middleX = Math.max(edges.left + margin + halfWidth, Math.min(rightmost, x + across * width));
      const middleY = Math.max(edges.top + margin + halfHeight, Math.min(lowest, y + down * height));
      const box = {
        left: middleX - halfWidth,
        right: middleX + halfWidth,
        top: middleY - halfHeight,
        bottom: middleY + halfHeight,
      };
      if (taken.some(other => overlaps(box, other))) continue;
      taken.push(box);
      drawPlate(frame, name, note, { ...look, middleX, middleY, width, height });
      return true;
    }
    return false;
  }

  return (name, note, x, y, look) => {
    const hasPlace = placePlate(name, zoomLevel ? note : null, x, y, look);
    return hasPlace || (Boolean(note) && placePlate(name, null, x, y - look.size * 0.5, look));
  };
}

// The compass and the zoom buttons lie over the map's right side.
function findControls({ width }, ratio) {
  return [
    { left: width - 106 * ratio, right: width, top: 8 * ratio, bottom: 106 * ratio },
    { left: width - 68 * ratio, right: width - 26 * ratio, top: 112 * ratio, bottom: 232 * ratio },
  ];
}

function drawPlate({ context, ratio }, name, note, plate) {
  const { middleX, middleY, width, height, size, colour, noteColour } = plate;
  context.save();
  context.translate(middleX, middleY);
  drawEnamel(context, { edge: width / 2, rim: height / 2 - ratio, point: size * 0.52, line: ratio });
  writeName(context, name, 0, note ? -size * 0.4 : 0, { size, colour });
  if (note) writeName(context, note, 0, size * 0.57, { size: size * NOTE_SIZE, colour: noteColour, weight: 500 });
  context.restore();
}

// Six-sided, with a point on the left and right.
function drawEnamel(context, { edge, rim, point, line }) {
  const enamel = context.createLinearGradient(0, -rim, 0, rim);
  enamel.addColorStop(0, '#372a16ec');
  enamel.addColorStop(1, '#100d09f2');
  context.beginPath();
  context.moveTo(-edge, 0);
  context.lineTo(-edge + point, -rim);
  context.lineTo(edge - point, -rim);
  context.lineTo(edge, 0);
  context.lineTo(edge - point, rim);
  context.lineTo(-edge + point, rim);
  context.closePath();
  context.fillStyle = enamel;
  context.fill();
  context.strokeStyle = '#c69d60cc';
  context.lineWidth = line;
  context.stroke();
}
