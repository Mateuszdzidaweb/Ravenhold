// GLSL that the cave's materials share to read the photographed scans.

// Most of a scan's colour taken out, `kept` of it left: the colours are the material's own.
export const FADE_GLSL = `
vec3 fadeColour(vec3 scan, float kept) {
  return mix(vec3(dot(scan, vec3(0.299, 0.587, 0.114))), scan, kept);
}`;

// Projected from three sides, for shapes that have no texture coordinates.
export const THREE_SIDES_GLSL = `
vec3 readFromThreeSides(sampler2D scan, vec3 tile, vec3 facing) {
  vec3 weight = pow(abs(facing), vec3(4.0));
  weight /= weight.x + weight.y + weight.z;
  return texture2D(scan, tile.zy).rgb * weight.x
    + texture2D(scan, tile.xz).rgb * weight.y
    + texture2D(scan, tile.xy).rgb * weight.z;
}`;
