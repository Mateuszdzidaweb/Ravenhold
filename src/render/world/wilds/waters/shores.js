// The shapes of the waters: a lake's rim and a stream's banks, and how each kind looks.
import { streamPath, waterRim } from '../../../../../shared/world.js';

export const FULL_TURN = Math.PI * 2;
export const RIM_POINTS = 80; // round a lake

// The colour and opacity at the shore and in the deep, how far in it gets deep and how wide the mud is (metres; a
// stream's mud in half widths), and how thick the reeds and lily pads grow.
const LAKE_KINDS = {
  lake: {
    shoreColour: 0x4a4632,
    deepColour: 0x0c1f22,
    shoreOpacity: 0.5,
    deepOpacity: 0.95,
    deepAt: 4.5,
    mudWidth: 2.4,
    reeds: 1,
    lilies: 1,
  },
  pond: {
    shoreColour: 0x4a4630,
    deepColour: 0x15251a,
    shoreOpacity: 0.5,
    deepOpacity: 0.93,
    deepAt: 2.2,
    mudWidth: 1.6,
    reeds: 1.3,
    lilies: 1.4,
  },
  bog: {
    shoreColour: 0x34301a,
    deepColour: 0x080b06,
    shoreOpacity: 0.65,
    deepOpacity: 0.97,
    deepAt: 2,
    mudWidth: 2.2,
    reeds: 1.2,
    lilies: 0,
  },
};

export const STREAM = {
  shoreColour: 0x4a4632,
  deepColour: 0x16261f,
  shoreOpacity: 0.45,
  deepOpacity: 0.86,
  mudWidth: 1.3,
  reeds: 0.35,
};

export const getLakeKind = ({ kind }) => LAKE_KINDS[kind] || LAKE_KINDS.lake;
export const isBog = ({ kind }) => kind === 'bog';

// The point on a lake at `angle`: `share` of the way from the middle to the rim, then `out` metres further.
export function getLakePoint(lake, angle, share, out = 0) {
  const alongX = (Math.cos(angle) * lake.w) / 2;
  const alongZ = (Math.sin(angle) * lake.d) / 2;
  const scale = waterRim(lake, angle) * share * (1 + out / Math.hypot(alongX, alongZ));
  return [lake.x + alongX * scale, lake.z + alongZ * scale];
}

// A stream's course, a place every half metre: its middle, the direction to one side and downstream, half its width and
// the metres from its spring.
export function listBanks(stream) {
  const course = streamPath(stream);
  return course.map(([x, z, distance, halfWidth], index) => {
    const [nextX, nextZ] = course[Math.min(course.length - 1, index + 1)];
    const [lastX, lastZ] = course[Math.max(0, index - 1)];
    const length = Math.hypot(nextX - lastX, nextZ - lastZ) || 1;
    const flowX = (nextX - lastX) / length;
    const flowZ = (nextZ - lastZ) / length;
    return { x, z, sideX: -flowZ, sideZ: flowX, flowX, flowZ, halfWidth, distance };
  });
}
