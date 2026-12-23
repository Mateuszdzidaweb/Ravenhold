// A picture of a dungeon's ground from above, painted at places given in metres.

export function createGroundCanvas({ bounds }, pixelsPerMetre) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round((bounds.maxX - bounds.minX) * pixelsPerMetre);
  canvas.height = Math.round((bounds.maxZ - bounds.minZ) * pixelsPerMetre);
  return {
    canvas,
    context: canvas.getContext('2d'),
    pixelsPerMetre,
    toPixels: (x, z) => [(x - bounds.minX) * pixelsPerMetre, (z - bounds.minZ) * pixelsPerMetre],
  };
}

export function traceArea({ context, toPixels }, points) {
  context.beginPath();
  for (const [x, z] of points) {
    context.lineTo(...toPixels(x, z));
  }
  context.closePath();
}

// Down the middle of a tunnel. The width is in metres.
export function strokeTunnel({ context, toPixels, pixelsPerMetre }, { x1, z1, x2, z2 }, width) {
  context.lineWidth = width * pixelsPerMetre;
  context.beginPath();
  context.moveTo(...toPixels(x1, z1));
  context.lineTo(...toPixels(x2, z2));
  context.stroke();
}

// A blurred copy. Blurring the finished picture once is safe; a filter on every shape crashes graphics cards.
export function blurPicture(picture, radius) {
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d');
  context.filter = `blur(${radius}px)`;
  context.drawImage(picture, 0, 0);
  return canvas;
}
