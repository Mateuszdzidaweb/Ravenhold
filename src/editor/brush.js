// The marks both maps are drawn with. `at` is [left, top] in pixels.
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

export function drawChest(context, [left, top], { size, colour, isOn }) {
  const box = [left - size / 2, top - size / 2, size, size];
  context.fillStyle = colour;
  context.fillRect(...box);
  context.strokeStyle = isOn ? '#fff' : '#f0c040';
  context.lineWidth = isOn ? 3 : 1.5;
  context.strokeRect(...box);
}

export function write(context, text, [left, top], { colour, font, align = 'center' }) {
  context.fillStyle = colour;
  context.font = font;
  context.textAlign = align;
  context.fillText(text, left, top);
}
