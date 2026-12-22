// The ground's shader (GLSL). Every point is a mix of grass, dirt and cobbles, in the shares the ground's masks give,
// with ragged borders; Dark fantasy adds ruts, puddles, moss, and flagstones on the market square.
//
// It uses all 16 textures a graphics card allows, so there is no room for another.

const DECLARATIONS = `
varying vec3 vGround;
uniform sampler2D cobbleMap, dirtMap, sharesMap, cobbleHeightMap, cobbleNormalMap, flagstoneMap, meadowMap,
  meadowNormalMap, trackMap, trackNormalMap, meadowArmMap, trackArmMap, cobbleArmMap;
uniform vec2 areaCorner, areaSize;
uniform float hasNormals, cobbleTile, hidesTiling, isDark, hasScans, hasArm, puddleLevel, hasFlagstones, wetness;

// found with the colour, used again for the roughness and the normals: each from 0 to 1
float gCobbles, gDirt, gPuddle, gJoints, gFlagstones = 0.0;
vec3 gFlagNormal = vec3(0.0, 0.0, 1.0);
vec2 gRutSlope;

float groundHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
float groundNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(groundHash(i), groundHash(i + vec2(1, 0)), f.x),
    mix(groundHash(i + vec2(0, 1)), groundHash(i + vec2(1, 1)), f.x),
    f.y);
}
`;

const PAINTED_COLOURS = `
vec2 place = vGround.xz;
vec3 grass = texture2D(map, place / 7.0).rgb;
grass = mix(grass, texture2D(map, place / 29.0 + 0.37).rgb, 0.4);
vec3 cobbles = texture2D(cobbleMap, place / cobbleTile).rgb;
vec3 dirt = texture2D(dirtMap, place / 5.0).rgb;
vec3 shares = texture2D(sharesMap, (place - areaCorner) / areaSize).rgb;
float patchiness = texture2D(dirtMap, place / 37.0).r;
float stoneHeight = texture2D(cobbleHeightMap, place / cobbleTile).r;
float cobbleShare = smoothstep(0.3, 0.62, shares.r + (patchiness - 0.42) * 0.6);
float dirtShare = smoothstep(0.25, 0.7, shares.g + (patchiness - 0.42) * 0.8);
float puddle = 0.0, rut = 0.0;
gRutSlope = vec2(0.0);
gJoints = 0.0;
vec2 grassArm = vec2(1.0, 0.95), dirtArm = vec2(1.0, 0.95), cobbleArm = vec2(1.0, 0.8);
`;

const RAGGED_STREET_EDGES = `
// near a street's edge only the raised stones are left and the joints turn to dirt, with a muddy strip beside them
float raggedCobbles = smoothstep(0.32, 0.6, shares.r + (patchiness - 0.42) * 0.5 + (stoneHeight - 0.35) * 0.9);
float verge = smoothstep(0.03, 0.3, shares.r) * (1.0 - raggedCobbles);
cobbleShare = raggedCobbles;
dirtShare = max(dirtShare, verge * 0.85);
`;

// Each scan is read at two sizes, one turned, so that its repeats don't show.
const SCANNED_GRASS_AND_TRACKS = `
if (hasScans > 0.5 && cobbleShare < 0.999) {
  vec2 turned = vec2(place.x * 0.8 - place.y * 0.6, place.x * 0.6 + place.y * 0.8);
  float strip = texture2D(sharesMap, (place - areaCorner) / areaSize).a;
  if (dirtShare < 0.999 || strip > 0.01)
    grass = mix(texture2D(meadowMap, place / 3.2).rgb, texture2D(meadowMap, turned / 7.7 + 0.31).rgb, 0.4);
  if (dirtShare > 0.001)
    dirt = mix(texture2D(trackMap, place / 3.0).rgb, texture2D(trackMap, turned / 6.9 + 0.57).rgb, 0.35);
  // a third time, small, for detail close up
  if (dirtShare > 0.001)
    dirt *= clamp(
      mix(1.0, dot(texture2D(trackMap, turned / 0.95 + 0.13).rgb, vec3(0.3, 0.59, 0.11)) / 0.11, 0.38), 0.6, 1.45);
  if (hasArm > 0.5) {
    grassArm = texture2D(meadowArmMap, place / 3.2).rg;
    dirtArm = texture2D(trackArmMap, place / 3.0).rg;
  }
  // where grass meets road, bright blades reach into the track and its stones into the grass
  float grassLight = dot(grass, vec3(0.3, 0.59, 0.11)) / 0.055 - 1.0,
    dirtLight = dot(dirt, vec3(0.3, 0.59, 0.11)) / 0.1 - 1.0,
    border = dirtShare * (1.0 - dirtShare) * 4.0;
  dirtShare = clamp(dirtShare + (dirtLight - grassLight) * 0.45 * border, 0.0, 1.0);
  dirtShare *= 1.0 - smoothstep(0.3, 0.7, strip + grassLight * 0.25 + (patchiness - 0.42) * 0.6) * 0.92;
}
`;

const MEADOW_PATCHES = `
// lush, dry and mossy patches
float widePatches = texture2D(dirtMap, place / 61.0 + 0.13).r,
  smallPatches = texture2D(dirtMap, place / 23.0 + 0.71).r;
grass *= mix(vec3(0.82, 0.9, 0.7), vec3(1.18, 1.08, 0.86), smoothstep(0.35, 0.65, widePatches));
grass = mix(grass, grass * vec3(0.72, 0.86, 0.66), smoothstep(0.55, 0.75, smallPatches) * 0.8);
`;

const FLAGSTONES = `
// the market square: big flagstones, the cobbles creeping in over the ragged edge. The texture's alpha is their
// height, which gives the relief too
if (hasFlagstones > 0.5) {
  vec2 q = abs(place);
  gFlagstones = 1.0 - smoothstep(8.2, 10.4, max(q.x, q.y) + (patchiness - 0.42) * 4.0);
}
if (gFlagstones > 0.001) {
  vec2 flagPlace = place / 2.2;
  vec4 f = texture2D(flagstoneMap, flagPlace);
  float texel = 1.0 / 1024.0;
  float slopeX = texture2D(flagstoneMap, flagPlace + vec2(texel, 0.0)).a - f.a,
    slopeZ = texture2D(flagstoneMap, flagPlace + vec2(0.0, texel)).a - f.a;
  gFlagNormal = normalize(vec3(-slopeX * 18.0, -slopeZ * 18.0, 1.0));
  cobbles = mix(cobbles, f.rgb * mix(0.55, 0.8, f.a), gFlagstones);
  stoneHeight = mix(stoneHeight, clamp(0.1 + f.a * 0.5, 0.0, 1.0), gFlagstones);
  gJoints *= 1.0 - gFlagstones;
  cobbleArm = mix(cobbleArm, vec2(mix(0.55, 1.0, f.a), 0.85), gFlagstones);
}
`;

const WORN_COBBLES = `
// stones lighter and darker, dirt and moss in the joints, and earth and grass in them near a street's edge
if (cobbleShare > 0.001) {
  float joints = 1.0 - smoothstep(0.14, 0.42, stoneHeight),
    mossiness = texture2D(dirtMap, place / 13.0 + 0.27).r,
    tone = texture2D(dirtMap, place / 2.9 + 0.61).r;
  float edge = 1.0 - smoothstep(0.55, 0.98, cobbleShare);
  cobbles *= mix(0.8, 1.14, tone) * mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.5, 0.8, widePatches));
  vec3 fill = mix(
    dirt * vec3(0.62, 0.56, 0.48), vec3(0.03, 0.045, 0.018), smoothstep(0.48, 0.72, mossiness) * 0.85);
  fill = mix(fill, grass * 0.8, edge * 0.7);
  gJoints = joints * mix(0.55, 1.0, edge);
  cobbles = mix(cobbles, fill, gJoints);
  if (hasArm > 0.5) cobbleArm = texture2D(cobbleArmMap, place / cobbleTile).rg;
  ${FLAGSTONES}
}
`;

const RUTS_AND_PUDDLES = `
rut = shares.b * dirtShare;
vec2 sharesPlace = (place - areaCorner) / areaSize, texel = vec2(1.5 / 1024.0, 0.0);
gRutSlope = vec2(
  texture2D(sharesMap, sharesPlace + texel.xy).b - texture2D(sharesMap, sharesPlace - texel.xy).b,
  texture2D(sharesMap, sharesPlace + texel.yx).b - texture2D(sharesMap, sharesPlace - texel.yx).b) * dirtShare;
// puddles collect in the ruts and in hollows of the road
float hollows = texture2D(dirtMap, place / 11.0 + 0.4).r * 0.6 + texture2D(dirtMap, place / 4.3 + 0.2).r * 0.4;
puddle = smoothstep(0.55, 0.62, hollows * 0.85 + rut * 0.32)
  * max(dirtShare, cobbleShare * (1.0 - stoneHeight) * 1.3);
// on the cobbles the water fills the joints first, and the highest stones stand out of it. The noise has one octave: a
// second cost 0.6 ms a frame in town
if (cobbleShare > 0.001) {
  float hollow = groundNoise(mat2(0.8, -0.6, 0.6, 0.8) * place / 2.4);
  puddle = max(puddle,
    smoothstep(0.0, 0.04, hollow - puddleLevel + (0.45 - stoneHeight) * 0.25) * cobbleShare * 0.92);
}
dirt *= mix(vec3(1.08, 0.94, 0.78), vec3(0.85, 0.78, 0.68), smoothstep(0.3, 0.7, smallPatches));
`;

const MIX_COLOURS = `
vec3 colour = mix(grass, dirt * (1.0 - rut * 0.6), dirtShare);
colour = mix(colour, cobbles * mix(0.75, 1.0, stoneHeight), cobbleShare);
colour *= mix(1.0,
  mix(0.7, 1.15, texture2D(dirtMap, place / 19.0 + 0.5).r) * mix(0.85, 1.1, patchiness), hidesTiling);
colour = mix(colour, colour * vec3(0.32, 0.33, 0.35), clamp(puddle, 0.0, 1.0));
diffuseColor.rgb *= colour;
float groundRough = mix(mix(0.95, 0.8, cobbleShare), 0.06, clamp(puddle, 0.0, 1.0));
gCobbles = cobbleShare;
gDirt = dirtShare;
gPuddle = clamp(puddle, 0.0, 1.0);
`;

const OCCLUSION_AND_DEW = `
if (hasArm > 0.5 && hasScans > 0.5) {
  vec2 arm = mix(mix(grassArm, dirtArm, dirtShare), mix(cobbleArm, vec2(cobbleArm.r, 0.97), gJoints), cobbleShare);
  // each map's average (tools/ground_textures_2k.py), divided out so the ground as a whole gets no darker
  float meanOcclusion = mix(0.86, 0.76, cobbleShare * (1.0 - gJoints));
  diffuseColor.rgb *= clamp(mix(1.0, arm.r / meanOcclusion, 0.85), 0.55, 1.2);
  groundRough = mix(clamp(arm.g * 1.05, 0.55, 1.0), 0.06, gPuddle);
}
groundRough *= 1.0 - wetness * 0.35 * cobbleShare;
diffuseColor.rgb *= 1.0 - wetness * 0.12 * cobbleShare;
`;

const COLOUR = `
${PAINTED_COLOURS}
if (isDark > 0.5) {
  ${RAGGED_STREET_EDGES}
  ${SCANNED_GRASS_AND_TRACKS}
  ${MEADOW_PATCHES}
  ${WORN_COBBLES}
  ${RUTS_AND_PUDDLES}
}
${MIX_COLOURS}
${OCCLUSION_AND_DEW}
`;

const NORMALS = `
if (hasNormals > 0.0) {
  vec3 cobbleNormal = texture2D(cobbleNormalMap, vGround.xz / cobbleTile).xyz * 2.0 - 1.0;
  if (gFlagstones > 0.001) cobbleNormal = mix(cobbleNormal, gFlagNormal, gFlagstones);
  vec3 dirtNormal = hasFlagstones > 0.5
    ? vec3(0.0, 0.0, 1.0)
    : texture2D(flagstoneMap, vGround.xz / 5.0).xyz * 2.0 - 1.0;
  vec3 grassNormal = vec3(0.0, 0.0, 1.0);
  if (hasScans > 0.5 && gCobbles < 0.999) {
    if (gDirt > 0.001) {
      dirtNormal = texture2D(trackNormalMap, vGround.xz / 3.0).xyz * 2.0 - 1.0;
      vec2 turned = vec2(vGround.x * 0.8 - vGround.z * 0.6, vGround.x * 0.6 + vGround.z * 0.8);
      dirtNormal.xy += (texture2D(trackNormalMap, turned / 0.95 + 0.13).xy * 2.0 - 1.0) * 0.55;
    }
    if (gDirt < 0.999) grassNormal = texture2D(meadowNormalMap, vGround.xz / 3.2).xyz * 2.0 - 1.0;
  }
  vec3 blended = normalize(mix(
    mix(
      mix(grassNormal * vec3(0.8, 0.8, 1.0), dirtNormal * vec3(0.6, 0.6, 1.0), gDirt),
      cobbleNormal * vec3(1.6, 1.6, 1.0),
      gCobbles),
    vec3(0.0, 0.0, 1.0),
    gPuddle));
  // the sheet is flat, so the texture's x, y and z are the world's x, z and up
  vec3 groundNormal = normalize(
    vec3(blended.x + gRutSlope.x * 2.5, blended.z, blended.y + gRutSlope.y * 2.5));
  normal = normalize((viewMatrix * vec4(groundNormal, 0.0)).xyz);
}
`;

export function addGroundShader(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader =
    'varying vec3 vGround;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vGround = (modelMatrix * vec4(position, 1.0)).xyz;',
    );
  shader.fragmentShader =
    DECLARATIONS +
    shader.fragmentShader
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = groundRough;')
      .replace('#include <normal_fragment_maps>', NORMALS);
}
