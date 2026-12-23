// The relief of the rock scan on the dungeons' rocks, as GLSL: its normal map projected from three sides.

// triRelief: the world normal n (a flat face's own, so the facets stay) bent by the scan at world position p. `tile`:
// metres to one repeat; `k`: how strongly.
export const RELIEF_GLSL = `
vec3 triRelief(sampler2D t, vec3 p, vec3 n, float tile, float k) {
  vec3 w = pow(abs(n), vec3(4.0));
  w /= w.x + w.y + w.z;
  vec3 q = p / tile;
  vec2 a = (texture2D(t, q.zy).xy * 2.0 - 1.0) * k,
    b = (texture2D(t, q.xz).xy * 2.0 - 1.0) * k,
    c = (texture2D(t, q.xy).xy * 2.0 - 1.0) * k;
  return normalize(vec3(n.x, n.y + a.y, n.z + a.x) * w.x
    + vec3(n.x + b.x, n.y, n.z + b.y) * w.y
    + vec3(n.x + c.x, n.y + c.y, n.z) * w.z);
}`;

// For after a material's normal_fragment_maps: bends its normal. It needs vWp, the world position, and uRockN, the
// scan's normal map. `share`: GLSL for how much of the spot is rock.
export function bendNormal(tile, strength, share = '1.0') {
  return `
{
  vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
  vec3 bent = triRelief(uRockN, vWp, nW, ${tile.toFixed(2)}, ${strength.toFixed(2)});
  normal = normalize(mix(normal, (viewMatrix * vec4(bent, 0.0)).xyz, ${share}));
}`;
}
