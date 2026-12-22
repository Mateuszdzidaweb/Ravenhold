// The note on the marker under the pointer.
const TITLE_FONT = ratio => `700 ${13 * ratio}px Cinzel, Georgia, serif`;
const NOTE_FONT = ratio => `500 ${12.5 * ratio}px 'Alegreya Sans', sans-serif`;

// The nearest of the markers' spots within reach of the pointer, or null.
export function findSpot({ spots, ratio }, [x, y]) {
  let nearest = null;
  let nearestDistance = Infinity;
  for (const spot of spots) {
    const distance = Math.hypot(spot.x - x, spot.y - y);
    if (distance <= spot.radius + 3 * ratio && distance < nearestDistance) {
      nearestDistance = distance;
      nearest = spot;
    }
  }
  return nearest;
}

// Above the marker, or below it at the top of the map.
export function drawTooltip({ context, ratio }, { x, y, radius, title, note }) {
  context.font = TITLE_FONT(ratio);
  const titleWidth = context.measureText(title).width;
  context.font = NOTE_FONT(ratio);
  const width = Math.max(titleWidth, context.measureText(note).width) + 20 * ratio;
  const height = 42 * ratio;
  const left = Math.max(4 * ratio, Math.min(context.canvas.width - width - 4 * ratio, x - width / 2));
  const above = y - radius - height - 6 * ratio;
  const top = above < 4 * ratio ? y + radius + 6 * ratio : above;
  context.fillStyle = 'rgba(16,11,5,0.94)';
  context.strokeStyle = 'rgba(201,168,94,0.9)';
  context.lineWidth = 1.2 * ratio;
  context.beginPath();
  context.roundRect(left, top, width, height, 5 * ratio);
  context.fill();
  context.stroke();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = TITLE_FONT(ratio);
  context.fillStyle = '#f5e6cf';
  context.fillText(title, left + width / 2, top + 13.5 * ratio);
  context.font = NOTE_FONT(ratio);
  context.fillStyle = '#c9b99d';
  context.fillText(note, left + width / 2, top + 30 * ratio);
}
