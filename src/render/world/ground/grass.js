// The grass and wildflowers, and where they grow.
import { GLACIER } from '../../../../shared/dungeon.js';
import { PROPS, QUAY_X, inWater } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { makeGrass } from '../../nature.js';
import { isInBuilding, sampleMask } from './ground-area.js';

const isDark = THEME.id === 'dark';

const AREA = { minX: -34, maxX: 154, minZ: -98, maxZ: 98 };
const CLUMPS = 64000;
const SHALLOWS = 0.35; // growth in the mud at a pond's edge
const PATCH_GROWTH = { burnt: 0.12, rocky: 0.45 };

// The colours of the grass and the trees (src/render/nature.js).
export const PLANT_PALETTE = choosePalette();

function choosePalette() {
  if (THEME.world.style === 'fantasy') return 'fae';
  return THEME.tex.grim ? 'dry' : 'lush';
}

export function addGrass({ textures, materials, world, time }, masks, isPaved) {
  const growthAt = createGrowthMap({ masks, isPaved, hasBoardwalk: Boolean(materials.quay) });
  const grass = makeGrass({
    uTime: time,
    count: Math.round(CLUMPS * THEME.world.grass),
    accept: growthAt,
    area: AREA,
    palette: PLANT_PALETTE,
    chunk: isDark ? 10 : 0,
    tufts: isDark ? textures.grassTufts : null,
  });
  world.town.add(grass);
}

// Returns how thick the grass grows at a point: 0 none, 1 a meadow, a little more along the roads.
function createGrowthMap({ masks, isPaved, hasBoardwalk }) {
  const fields = PROPS.filter(prop => prop.type === 'field');
  const townProps = PROPS.filter(prop => prop.zone === 'town');
  const waters = townProps.filter(prop => prop.type === 'water');
  const poorPatches = townProps.filter(prop => prop.type === 'patch' && PATCH_GROWTH[prop.kind]);

  const isBare = (x, z) =>
    x < QUAY_X + 1.5 ||
    isInBuilding(x, z, 0.35) ||
    isInField(fields, x, z) ||
    (hasBoardwalk && x < -33.2 && Math.abs(z) < 33.2) ||
    isPaved(x, z);

  return (x, z) => {
    if (isBare(x, z)) return 0;
    const besideWater = growthInWater(waters, x, z);
    if (besideWater !== null) return besideWater;
    const inSnow = growthInSnow(x, z);
    if (inSnow !== null) return inSnow;
    if (isAtTownWall(x, z)) return 0;
    return growthOnPatch(poorPatches, x, z) ?? growthOnOpenGround(masks, x, z);
  };
}

// The farm's fields have crops of their own.
const isInField = (fields, x, z) =>
  x > 60 &&
  fields.some(field => Math.abs(x - field.x) < field.w / 2 + 0.2 && Math.abs(z - field.z) < field.d / 2 + 0.2);

function growthInWater(waters, x, z) {
  for (const water of waters) {
    const isNear = Math.abs(x - water.x) < water.w && Math.abs(z - water.z) < water.d;
    if (isNear && inWater(water, x, z, 1.6)) return inWater(water, x, z, 0.6) ? 0 : SHALLOWS;
  }
  return null;
}

// Round the glacier's mouth.
function growthInSnow(x, z) {
  const distance = Math.hypot(x - GLACIER.mouth.x - 0.5, z - GLACIER.mouth.z);
  return distance < 7.5 ? Math.max(0, (distance - 5.5) / 2) : null;
}

// The foot of the walls, with a gap at the east gate.
function isAtTownWall(x, z) {
  const isInGate = x > 33 && Math.abs(z) < 3.5;
  return x < 34.8 && Math.abs(z) < 35.4 && (Math.abs(z) > 33.2 || x > 33.2) && !isInGate;
}

function growthOnPatch(patches, x, z) {
  for (const patch of patches) {
    const alongX = ((x - patch.x) / patch.w) * 2;
    const alongZ = ((z - patch.z) / patch.d) * 2;
    if (alongX * alongX + alongZ * alongZ < 0.6) return PATCH_GROWTH[patch.kind];
  }
  return null;
}

function growthOnOpenGround({ cobbles, dirt, grassStrips }, x, z) {
  const cobbleShare = sampleMask(cobbles, x, z);
  let dirtShare = sampleMask(dirt, x, z);
  let verge = 0;
  if (isDark) {
    dirtShare *= 1 - sampleMask(grassStrips, x, z) * 0.85;
    verge = Math.max(0, 1 - Math.abs(dirtShare - 0.32) / 0.22);
  }
  return Math.max(0, 1 - cobbleShare * 6) * Math.max(0, 1 - dirtShare * 1.3) * (1 + verge * 0.9);
}
