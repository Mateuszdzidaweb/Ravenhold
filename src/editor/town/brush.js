// The marks the map is drawn with. `at` is [left, top] in pixels.
export function traceCircle(context, [left, top], radius) {
  context.beginPath();
  context.arc(left, top, radius, 0, Math.PI * 2);
}

export function fillDot(context, at, radius, colour) {
  traceCircle(context, at, radius);
  context.fillStyle = colour;
  context.fill();
}

export function strokeRing(context, at, radius, colour) {
  traceCircle(context, at, radius);
  context.strokeStyle = colour;
  context.stroke();
}

export function fillDiamond(context, [left, top], width, height, colour) {
  context.beginPath();
  context.moveTo(left, top - height);
  context.lineTo(left + width, top);
  context.lineTo(left, top + height);
  context.lineTo(left - width, top);
  context.closePath();
  context.fillStyle = colour;
  context.fill();
}

export function write(context, text, [left, top], { colour, font, align = 'center' }) {
  context.fillStyle = colour;
  context.font = font;
  context.textAlign = align;
  context.fillText(text, left, top);
}
